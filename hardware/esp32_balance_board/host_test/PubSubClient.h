// Host stand-in for the PubSubClient library: a minimal MQTT 3.1.1 publisher (QoS 0) over TCP.
// Like the library, publish() refuses a packet larger than the configured buffer.
#pragma once

#include <netdb.h>
#include <sys/socket.h>
#include <unistd.h>

#include "WiFi.h"

#include <string>

class PubSubClient {
 public:
  explicit PubSubClient(WiFiClient&) {}
  void setServer(const char* host, uint16_t port) {
    host_ = host;
    port_ = std::to_string(port);
  }
  bool setBufferSize(uint16_t size) {
    bufferSize_ = size;
    return true;
  }
  void setSocketTimeout(uint16_t) {}
  bool connected() const { return socket_ >= 0; }
  bool loop() { return connected(); }

  bool connect(const char* clientId) {
    addrinfo hints{}, *address = nullptr;
    hints.ai_socktype = SOCK_STREAM;
    if (getaddrinfo(host_.c_str(), port_.c_str(), &hints, &address) != 0) return false;
    socket_ = socket(address->ai_family, address->ai_socktype, address->ai_protocol);
    const bool open = ::connect(socket_, address->ai_addr, address->ai_addrlen) == 0;
    freeaddrinfo(address);
    const std::string header("\x00\x04MQTT\x04\x02\x00\x0f", 10);  // clean session, keep alive 15 s
    unsigned char reply[4];
    if (!open || !send(0x10, header + field(clientId)) || recv(socket_, reply, 4, MSG_WAITALL) != 4 || reply[3] != 0) {
      drop();
    }
    return connected();
  }

  bool publish(const char* topic, const char* payload) {
    const std::string body = field(topic) + payload;
    if (!connected() || body.size() + 5 > bufferSize_) return false;
    if (!send(0x30, body)) drop();
    return connected();
  }

 private:
  static std::string field(const std::string& text) {
    return std::string{(char)(text.size() >> 8), (char)(text.size() & 0xff)} + text;
  }
  bool send(unsigned char type, const std::string& body) {
    std::string packet(1, (char)type);
    size_t length = body.size();
    do {
      packet += (char)((length % 128) | (length >= 128 ? 0x80 : 0));
      length /= 128;
    } while (length);
    packet += body;
    return ::send(socket_, packet.data(), packet.size(), MSG_NOSIGNAL) == (ssize_t)packet.size();
  }
  void drop() {
    close(socket_);
    socket_ = -1;
  }

  std::string host_, port_;
  size_t bufferSize_ = 256;
  int socket_ = -1;
};
