// Host stand-in: the computer is already on a network.
#pragma once
#define WL_CONNECTED 3
#define WIFI_STA 1
struct WiFiClient {};
struct HostWiFi {
  void mode(int) {}
  void begin(const char*, const char*, int) {}
  void disconnect() {}
  int status() { return WL_CONNECTED; }
};
inline HostWiFi WiFi;
