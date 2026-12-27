// Settings of the Wokwi simulation. Not a secret: Wokwi-GUEST is Wokwi's open virtual network.
#pragma once

#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""
#define WIFI_CHANNEL 6                  // skips the scan, about 4 s faster in the simulator

// Change this in your copy: everyone running the simulation with the same ID shares one topic.
#define BOARD_ID "balance-wokwi"

#define MQTT_HOST "broker.emqx.io"
#define MQTT_PORT 1883

#define STATUS_LED_PIN 2

// The joystick tilts the plate: up leans to the front, left leans to the left.
#define TILT_JOYSTICK_VERT_PIN 34
#define TILT_JOYSTICK_HORZ_PIN 35
#define TILT_JOYSTICK_RANGE_CM 2.5f     // per side
