"""Receives the balance board's packets over MQTT when the board is on Wi-Fi.

The board (or its Wokwi simulation) publishes each packet, the same JSON object it writes over USB
serial, on ``balancerehab/<board-id>/packets``. The app addresses it with a URL,
``mqtt://broker.emqx.io:1883/<board-id>``, in the place of a serial port.
"""

from __future__ import annotations

import re
import threading
import uuid
from collections.abc import Callable
from urllib.parse import urlsplit

import paho.mqtt.client as mqtt

MQTT_SCHEME = "mqtt://"
DEFAULT_MQTT_PORT = 1883
SUBSCRIBE_TIMEOUT_SECONDS = 6.0
# The firmware's longest packet is about 260 bytes. Anyone can publish on a public broker, so
# anything much larger is not from the board.
MAX_PACKET_BYTES = 512
# No MQTT wildcards or separators: an ID only ever matches one board's topic.
BOARD_ID_PATTERN = re.compile(r"[A-Za-z0-9_-]{3,40}")


def parse_mqtt_url(url: str) -> tuple[str, int, str]:
    """Broker host, broker port and board ID of ``mqtt://host[:port]/board-id``."""
    parts = urlsplit(url)
    board_id = parts.path.removeprefix("/")
    if parts.scheme != "mqtt" or not parts.hostname:
        raise ValueError("the broker address is missing")
    if not BOARD_ID_PATTERN.fullmatch(board_id):
        raise ValueError("a board ID has 3 to 40 letters, digits, dashes or underscores")
    return parts.hostname, parts.port or DEFAULT_MQTT_PORT, board_id


class BoardMqttLink:
    """A subscription to one board. The MQTT client reconnects by itself after a network drop."""

    def __init__(self, url: str, on_packet: Callable[[str], None]) -> None:
        host, port, board_id = parse_mqtt_url(url)
        self._topic = f"balancerehab/{board_id}/packets"
        self._on_packet = on_packet
        self._subscribed = threading.Event()
        self._client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"balancerehab-app-{uuid.uuid4().hex[:12]}")
        self._client.on_connect = self._handle_connect
        self._client.on_subscribe = lambda *_: self._subscribed.set()
        self._client.on_disconnect = lambda *_: self._subscribed.clear()
        self._client.on_message = self._handle_message
        self._client.connect(host, port, keepalive=30)
        self._client.loop_start()
        if not self._subscribed.wait(SUBSCRIBE_TIMEOUT_SECONDS):
            self.close()
            raise OSError("the broker did not answer")

    @property
    def subscribed(self) -> bool:
        return self._subscribed.is_set()

    def close(self) -> None:
        self._client.disconnect()
        self._client.loop_stop()

    def _handle_connect(self, client, _userdata, _flags, reason_code, _properties) -> None:
        if not reason_code.is_failure:
            client.subscribe(self._topic)

    def _handle_message(self, _client, _userdata, message) -> None:
        if len(message.payload) <= MAX_PACKET_BYTES:
            self._on_packet(message.payload.decode("ascii", errors="ignore").strip())
