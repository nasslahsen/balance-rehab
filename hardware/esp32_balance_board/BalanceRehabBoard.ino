// BalanceRehab ESP32 ultrasonic board
// Sends one clean JSON object per packet:
//   - over USB serial, one per line at 115200 baud, always;
//   - over Wi-Fi to an MQTT broker, when board_config.h exists (see board_config.example.h).
//
// This sketch matches the 4-direction sensor wiring:
// front, rear, left, right.
//
// Example:
// {"t":1234,"front":12.4,"rear":13.0,"left":12.8,"right":12.1,"status":"ok","quality":{"front":"ok","rear":"ok","left":"ok","right":"ok"}}

#if __has_include("board_config.h")
#include "board_config.h"
#include "board_network.h"
#define BOARD_WIFI
#endif

#define SOUND_SPEED 0.0343

// Front
#define TRIG_FRONT 5
#define ECHO_FRONT 18

// Rear
#define TRIG_REAR 17
#define ECHO_REAR 16

// Left
#define TRIG_LEFT 19
#define ECHO_LEFT 21

// Right
#define TRIG_RIGHT 23
#define ECHO_RIGHT 22

const uint32_t SERIAL_BAUD = 115200;
const uint16_t SAMPLE_INTERVAL_MS = 100;  // lower bound: the 4 sequential reads (50 ms apart, against cross-talk) give ~4-5 packets/s
const uint32_t ECHO_TIMEOUT_US = 30000;
const float MIN_DISTANCE_CM = 2.0f;
const float MAX_DISTANCE_CM = 250.0f;
const float EMA_ALPHA = 0.28f;

struct Sensor {
  const char* key;
  uint8_t trigPin;
  uint8_t echoPin;
  float filteredCm;
  bool hasFiltered;
  bool ok;
};

Sensor sensors[] = {
  {"front", TRIG_FRONT, ECHO_FRONT, 0.0f, false, false},
  {"rear", TRIG_REAR, ECHO_REAR, 0.0f, false, false},
  {"left", TRIG_LEFT, ECHO_LEFT, 0.0f, false, false},
  {"right", TRIG_RIGHT, ECHO_RIGHT, 0.0f, false, false},
};

// Longest packet (all four sensors out of range) is about 260 characters.
constexpr size_t PACKET_SIZE = 384;

constexpr size_t SENSOR_COUNT = sizeof(sensors) / sizeof(sensors[0]);
unsigned long lastSampleMs = 0;

float readDistance(int trigPin, int echoPin);
float simulatedTiltCm(size_t sensor);
size_t formatPacket(char* out, size_t size, unsigned long timestampMs, const float* values, bool allOk);

void setup() {
  Serial.begin(SERIAL_BAUD);
  delay(300);

  for (size_t i = 0; i < SENSOR_COUNT; i++) {
    pinMode(sensors[i].trigPin, OUTPUT);
    pinMode(sensors[i].echoPin, INPUT);
    digitalWrite(sensors[i].trigPin, LOW);
  }

#ifdef BOARD_WIFI
  startNetwork();
#endif
}

void loop() {
  const unsigned long now = millis();
  if (now - lastSampleMs < SAMPLE_INTERVAL_MS) {
    return;
  }
  lastSampleMs = now;

  float values[SENSOR_COUNT];
  bool allOk = true;
  for (size_t i = 0; i < SENSOR_COUNT; i++) {
    float reading = readDistance(sensors[i].trigPin, sensors[i].echoPin);
    if (reading > 0) reading += simulatedTiltCm(i);
    bool ok = reading >= MIN_DISTANCE_CM && reading <= MAX_DISTANCE_CM;
    sensors[i].ok = ok;
    if (!ok) {
      allOk = false;
      values[i] = -1.0f;
    } else {
      if (!sensors[i].hasFiltered) {
        sensors[i].filteredCm = reading;
        sensors[i].hasFiltered = true;
      } else {
        sensors[i].filteredCm = sensors[i].filteredCm * (1.0f - EMA_ALPHA) + reading * EMA_ALPHA;
      }
      values[i] = sensors[i].filteredCm;
    }
    delay(50);
  }

  char packet[PACKET_SIZE];
  formatPacket(packet, sizeof(packet), now, values, allOk);
  Serial.println(packet);
#ifdef BOARD_WIFI
  queuePacket(packet);
#endif
}

float readDistance(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long duration = pulseIn(echoPin, HIGH, ECHO_TIMEOUT_US);
  if (duration == 0) return -1.0f;

  return duration * SOUND_SPEED / 2.0f;
}

// In Wokwi the four sensors cannot move together, so a joystick stands in for the person tilting
// the plate. A real board does not define these pins and always gets 0.
float simulatedTiltCm(size_t sensor) {
#if defined(TILT_JOYSTICK_VERT_PIN) && defined(TILT_JOYSTICK_HORZ_PIN)
  const bool frontRear = sensor < 2;
  const float axis = analogRead(frontRear ? TILT_JOYSTICK_VERT_PIN : TILT_JOYSTICK_HORZ_PIN) / 2047.5f - 1.0f;
  // Leaning towards a sensor lowers its side of the plate; the opposite side rises by as much.
  const float towardsSensor = sensor % 2 == 0 ? axis : -axis;
  return -towardsSensor * TILT_JOYSTICK_RANGE_CM;
#else
  (void)sensor;
  return 0.0f;
#endif
}

size_t formatPacket(char* out, size_t size, unsigned long timestampMs, const float* values, bool allOk) {
  size_t n = snprintf(out, size, "{\"t\":%lu", timestampMs);
  for (size_t i = 0; i < SENSOR_COUNT; i++) {
    if (sensors[i].ok) {
      n += snprintf(out + n, size - n, ",\"%s\":%.3f", sensors[i].key, values[i]);
    } else {
      n += snprintf(out + n, size - n, ",\"%s\":null", sensors[i].key);
    }
  }

  n += snprintf(out + n, size - n, ",\"status\":\"%s\",\"quality\":{", allOk ? "ok" : "sensor_warning");
  for (size_t i = 0; i < SENSOR_COUNT; i++) {
    n += snprintf(out + n, size - n, "%s\"%s\":\"%s\"", i ? "," : "", sensors[i].key,
                  sensors[i].ok ? "ok" : "out_of_range");
  }

  if (!allOk) {
    n += snprintf(out + n, size - n, "},\"errors\":{");
    bool first = true;
    for (size_t i = 0; i < SENSOR_COUNT; i++) {
      if (sensors[i].ok) continue;
      n += snprintf(out + n, size - n, "%s\"%s\":-1", first ? "" : ",", sensors[i].key);
      first = false;
    }
  }
  return n + snprintf(out + n, size - n, "}}");
}
