# BalanceRehab ESP32 Balance Board

This firmware streams four ultrasonic sensor readings from an ESP32 to the
BalanceRehab FastAPI backend, over USB serial and, optionally, over Wi-Fi (MQTT). To try it
without a board, see the [Wokwi simulation](../wokwi/README.md).

## Serial Protocol

Open the ESP32 serial port at:

```text
115200 baud
```

The sketch writes one clean JSON object per line using the current directional
sensor layout:

```json
{"t":12345,"front":12.412,"rear":12.980,"left":12.822,"right":12.103,"status":"ok","quality":{"front":"ok","rear":"ok","left":"ok","right":"ok"}}
```

Fields:

- `t`: ESP32 timestamp in milliseconds.
- `front`, `rear`, `left`, `right`: filtered raw distance readings in centimeters.
- `status`: `ok` or `sensor_warning`.
- `quality`: per-sensor health for the four directional sensors.
- `errors`: present when a sensor is out of range or timing out.

The backend performs baseline subtraction, AP/ML sway proxy estimation and
smoothing, and keeps every packet in a numbered buffer that the web app reads
with `GET /api/esp32/packets?after=<sequence>`, so no packet is lost or counted
twice. Indicators are computed when the session is saved. It also still accepts the previous
corner format (`fl`, `fr`, `rl`, `rr`) if you later move to corner-mounted
sensors. These are estimated board sway indicators, not force-plate
center-of-pressure measurements.

## Wi-Fi (MQTT)

With Wi-Fi settings, the board also publishes every packet, the same JSON object, to an MQTT broker.
The app subscribes to it, so the board needs no cable to the computer, only power.

1. Copy `board_config.example.h` to `board_config.h` and fill in the network, a board ID of your
   choice and the broker. The file is git-ignored: the Wi-Fi password never reaches GitHub.
2. Install the **PubSubClient** library in the Arduino IDE and upload the sketch. The on-board LED
   lights up once the broker is connected.
3. In the app, open Settings → Balance board → **Wi-Fi**, enter the same board ID and broker, and
   connect. The status changes from *Waiting for the board* to *Connected* with the first packet.

| | |
|---|---|
| Topic | `balancerehab/<board-id>/packets` |
| Default broker | `broker.emqx.io:1883`, a free public test broker |
| Delivery | QoS 0; every packet has the board's own timestamp, so network delay does not distort sway velocity |
| Connection lost | the board and the app reconnect by themselves; packets measured meanwhile are not sent |
| Silence | the app shows the board as waiting after 5 s without a packet |

The network runs in its own task on the second core, so it never delays the ultrasonic readings.

**Privacy.** Packets hold four distances and no patient data; names and records stay in the app's own
database. A public broker is not encrypted, though, and anyone who knows a board ID can read its
packets or publish false ones. For anything beyond a demonstration, use your own broker on the
local network (for example Mosquitto) and put its address in both places.

## Sensor Wiring

Default pins in `BalanceRehabBoard.ino`:

| Sensor | Trigger | Echo |
|---|---:|---:|
| Front | GPIO 5 | GPIO 18 |
| Rear | GPIO 17 | GPIO 16 |
| Left | GPIO 19 | GPIO 21 |
| Right | GPIO 23 | GPIO 22 |

Power depends on your ultrasonic module. Many HC-SR04 modules use 5V echo;
protect ESP32 GPIO with a voltage divider or use 3.3V-safe ultrasonic modules.

## Arduino IDE Setup

Install the ESP32 board support package, flash the sketch, and open Serial
Monitor at `115200` to confirm JSON lines are streaming.

## Timing

Each packet reads the four sensors one after the other, 50 ms apart to avoid cross-talk, so the
board sends about 4–5 packets per second (`SAMPLE_INTERVAL_MS` is only a lower bound). A sensor
that times out adds up to 30 ms and is reported as `null`; its previous filtered value is kept for
the next packet. The backend never uses the `-1` in `errors` as a distance.

## Test Flow

1. Start the application from the repository root: `python run.py`. Without the board, use
   `python run.py --board-simulator` and select *BalanceRehab board simulator* in step 2; it
   reproduces this protocol and timing (`backend/app/services/board_simulator.py`).
2. Open Settings → Balance board → USB, scan ports, select the ESP32 port, keep the baud rate at
   `115200` and connect.
3. Run a calibration for 3–5 seconds while the board is still.
4. Start an assessment in "ESP32 balance board" or "Webcam + ESP32 board" mode and watch the live
   sway graphs update.

## Notes

This remains an educational rehabilitation-support prototype. The ultrasonic
readings estimate board motion; they are not force-plate center-of-pressure
measurements.
