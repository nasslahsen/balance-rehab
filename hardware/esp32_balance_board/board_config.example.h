// Wi-Fi settings of the board. Copy this file to board_config.h (same folder) and fill it in.
// board_config.h is git-ignored, so the Wi-Fi password never reaches GitHub.
// Without board_config.h the sketch only uses USB serial.
#pragma once

#define WIFI_SSID "your-network"        // 2.4 GHz network
#define WIFI_PASSWORD "your-password"

// The app connects with the same ID. Anyone who knows it can read the packets on a public
// broker, so choose one that is hard to guess: letters, digits, - and _, 3 to 40 characters.
#define BOARD_ID "balance-choose-your-own"

#define MQTT_HOST "broker.emqx.io"      // public test broker, or the address of your own
#define MQTT_PORT 1883

#define STATUS_LED_PIN 2                // on-board LED, lit while the broker is connected
