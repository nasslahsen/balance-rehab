// Publishes the board's packets to an MQTT broker over Wi-Fi.
//
// The network runs in its own task on core 0, so a slow connection never delays the ultrasonic
// readings, which stay in loop() on core 1. Packets only wait here while the broker is connected;
// a full queue drops the newest one, and each packet carries the board's own timestamp.
#pragma once

#include <PubSubClient.h>
#include <WiFi.h>

#ifndef WIFI_CHANNEL
#define WIFI_CHANNEL 0  // 0: scan for the network
#endif

constexpr size_t NETWORK_PACKET_SIZE = 384;
constexpr size_t NETWORK_QUEUE_LENGTH = 10;
constexpr uint32_t WIFI_RETRY_MS = 30000;
constexpr uint32_t MQTT_RETRY_MS = 5000;

struct NetworkPacket {
  char text[NETWORK_PACKET_SIZE];
};

WiFiClient networkClient;
PubSubClient mqtt(networkClient);
QueueHandle_t networkQueue = nullptr;
volatile bool brokerConnected = false;
const char* const PACKET_TOPIC = "balancerehab/" BOARD_ID "/packets";

void setBrokerConnected(bool connected) {
  if (connected == brokerConnected) return;
  brokerConnected = connected;
#ifdef STATUS_LED_PIN
  digitalWrite(STATUS_LED_PIN, connected ? HIGH : LOW);
#endif
}

void networkTask(void*) {
  uint32_t lastWifiAttempt = millis();
  uint32_t lastMqttAttempt = millis() - MQTT_RETRY_MS;
  NetworkPacket packet;

  for (;;) {
    const uint32_t now = millis();
    if (WiFi.status() != WL_CONNECTED) {
      setBrokerConnected(false);
      if (now - lastWifiAttempt >= WIFI_RETRY_MS) {
        lastWifiAttempt = now;
        WiFi.disconnect();
        WiFi.begin(WIFI_SSID, WIFI_PASSWORD, WIFI_CHANNEL);
      }
    } else {
      lastWifiAttempt = now;
      if (!mqtt.connected() && now - lastMqttAttempt >= MQTT_RETRY_MS) {
        lastMqttAttempt = now;
        const String clientId = String("balancerehab-") + String((uint32_t)esp_random(), HEX);
        mqtt.connect(clientId.c_str());
      }
      setBrokerConnected(mqtt.connected());
    }

    if (brokerConnected) {
      mqtt.loop();
      while (xQueueReceive(networkQueue, &packet, 0) == pdTRUE) mqtt.publish(PACKET_TOPIC, packet.text);
    } else {
      xQueueReset(networkQueue);
    }
    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

void startNetwork() {
#ifdef STATUS_LED_PIN
  pinMode(STATUS_LED_PIN, OUTPUT);
  digitalWrite(STATUS_LED_PIN, LOW);
#endif
  networkQueue = xQueueCreate(NETWORK_QUEUE_LENGTH, sizeof(NetworkPacket));
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(512);  // the default 256 bytes is smaller than a packet
  mqtt.setSocketTimeout(4);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD, WIFI_CHANNEL);
  xTaskCreatePinnedToCore(networkTask, "network", 8192, nullptr, 1, nullptr, 0);
}

void queuePacket(const char* text) {
  if (!brokerConnected) return;
  NetworkPacket packet;
  strlcpy(packet.text, text, sizeof(packet.text));
  xQueueSend(networkQueue, &packet, 0);
}
