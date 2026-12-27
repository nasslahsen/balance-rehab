// The parts of the ESP32 Arduino core the board firmware uses, on a computer and in real time,
// so the unchanged sketch can be tested without a board. See backend/tests/test_board_firmware.py.
//
// BOARD_DISTANCES="front,rear,left,right" sets the simulated distances in cm (0: no echo);
// BOARD_JOYSTICK="vert,horz" sets the raw 12-bit joystick readings.
#pragma once

#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <mutex>
#include <random>
#include <string>
#include <thread>
#include <vector>

#define OUTPUT 1
#define INPUT 0
#define HIGH 1
#define LOW 0
#define HEX 16

inline uint32_t millis() {
  static const auto start = std::chrono::steady_clock::now();
  return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - start).count();
}
inline void delay(uint32_t ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }
inline void delayMicroseconds(uint32_t) {}
inline void pinMode(int, int) {}
inline void digitalWrite(int, int) {}
inline uint32_t esp_random() { return std::random_device{}(); }

inline std::vector<float> numbersFrom(const char* variable, std::vector<float> fallback) {
  const char* text = getenv(variable);
  if (!text) return fallback;
  std::vector<float> values;
  for (char* next = const_cast<char*>(text); *next;) {
    values.push_back(strtof(next, &next));
    if (*next == ',') next++;
  }
  return values;
}

inline long pulseIn(int echoPin, int, uint32_t) {
  static const auto cm = numbersFrom("BOARD_DISTANCES", {9.8f, 10.4f, 10.1f, 9.6f});
  const int index = echoPin == 18 ? 0 : echoPin == 16 ? 1 : echoPin == 21 ? 2 : echoPin == 22 ? 3 : -1;
  return index < 0 ? 0 : (long)(cm[index] * 2 / 0.0343f + 0.5f);
}
inline int analogRead(int pin) {
  static const auto raw = numbersFrom("BOARD_JOYSTICK", {2048, 2048});
  return (int)raw[pin == 34 ? 0 : 1];
}

inline size_t strlcpy(char* to, const char* from, size_t size) {
  snprintf(to, size, "%s", from);
  return strlen(from);
}

class String {
 public:
  String(const char* text) : text_(text) {}
  String(uint32_t value, int) {
    char hex[9];
    snprintf(hex, sizeof(hex), "%x", value);
    text_ = hex;
  }
  String operator+(const String& other) const { return String((text_ + other.text_).c_str()); }
  const char* c_str() const { return text_.c_str(); }

 private:
  std::string text_;
};

struct HostSerial {
  void begin(uint32_t) {}
  void println(const char* text) {
    printf("%s\r\n", text);
    fflush(stdout);
  }
};
inline HostSerial Serial;

// FreeRTOS: tasks are threads, a queue is a bounded list of byte blocks.
#define pdTRUE 1
#define pdFALSE 0
#define pdMS_TO_TICKS(ms) (ms)
inline void vTaskDelay(uint32_t ms) { delay(ms); }
inline int xTaskCreatePinnedToCore(void (*task)(void*), const char*, uint32_t, void* argument, int, void*, int) {
  std::thread(task, argument).detach();
  return pdTRUE;
}
struct HostQueue {
  size_t length, itemSize;
  std::deque<std::vector<char>> items;
  std::mutex mutex;
};
typedef HostQueue* QueueHandle_t;
inline QueueHandle_t xQueueCreate(size_t length, size_t itemSize) { return new HostQueue{length, itemSize, {}, {}}; }
inline int xQueueSend(QueueHandle_t queue, const void* item, uint32_t) {
  std::lock_guard<std::mutex> lock(queue->mutex);
  if (queue->items.size() >= queue->length) return pdFALSE;
  const char* bytes = static_cast<const char*>(item);
  queue->items.emplace_back(bytes, bytes + queue->itemSize);
  return pdTRUE;
}
inline int xQueueReceive(QueueHandle_t queue, void* item, uint32_t) {
  std::lock_guard<std::mutex> lock(queue->mutex);
  if (queue->items.empty()) return pdFALSE;
  memcpy(item, queue->items.front().data(), queue->itemSize);
  queue->items.pop_front();
  return pdTRUE;
}
inline void xQueueReset(QueueHandle_t queue) {
  std::lock_guard<std::mutex> lock(queue->mutex);
  queue->items.clear();
}
