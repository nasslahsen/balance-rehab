"""Reads the ESP32 balance board: one JSON packet per line (see hardware/esp32_balance_board).

The port can be a device (``COM3``, ``/dev/ttyUSB0``) or any pyserial URL, which is how the board
simulator is reached (``socket://127.0.0.1:7700``) without changing this code path. A board on Wi-Fi
is addressed as ``mqtt://broker/board-id`` and feeds the same packets through ``board_mqtt``.
"""

from __future__ import annotations

import json
import math
import os
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from statistics import mean
from typing import Any

import serial
from serial.tools import list_ports

from app.services.board_metrics import stability_from_sway
from app.services.board_mqtt import MQTT_SCHEME, BoardMqttLink

DIRECTIONAL_CHANNELS = ("front", "rear", "left", "right")
CORNER_CHANNELS = ("front_left", "front_right", "rear_left", "rear_right")
CORNER_ALIASES = {"front_left": "fl", "front_right": "fr", "rear_left": "rl", "rear_right": "rr"}
VALID_RANGE_CM = (2.0, 250.0)
EMA_WEIGHT = 0.28
ESP32_BOOT_SECONDS = 1.8
PACKET_BUFFER_SIZE = 3000
# A Wi-Fi board counts as connected while its packets keep arriving (about 4.5 per second).
WIFI_SILENCE_SECONDS = 5.0
SIMULATOR_ENV = "BALANCEREHAB_BOARD_SIMULATOR"


@dataclass
class SerialState:
    connected: bool = False
    port: str | None = None
    baud_rate: int = 115200
    status: str = "disconnected"
    error: str | None = None
    latest_packet: dict[str, Any] | None = None
    sensor_health: dict[str, str] = field(default_factory=dict)
    baseline: dict[str, float] = field(default_factory=dict)
    calibration: dict[str, Any] = field(default_factory=lambda: {"active": False, "samples": 0, "duration_seconds": 0})
    packets_read: int = 0
    invalid_lines: int = 0


class SerialAcquisitionService:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._state = SerialState()
        self._serial = None
        self._link: BoardMqttLink | None = None
        self._last_packet_at: float | None = None
        self._last_timestamp_ms: int | None = None
        self._clock_offset_ms = 0
        self._thread: threading.Thread | None = None
        self._stop_event = threading.Event()
        self._smoothed: dict[str, float] = {}
        self._calibration_until = 0.0
        self._calibration_samples: list[dict[str, float]] = []
        self._packets: deque[dict[str, Any]] = deque(maxlen=PACKET_BUFFER_SIZE)
        self._sequence = 0

    def list_ports(self) -> list[dict[str, str]]:
        ports = [{"device": port.device, "description": port.description} for port in list_ports.comports()]
        simulator = os.getenv(SIMULATOR_ENV)
        if simulator:
            ports.insert(0, {"device": simulator, "description": "BalanceRehab board simulator"})
        return ports

    def connect(self, port: str, baud_rate: int = 115200) -> dict[str, Any]:
        self.disconnect()
        if port.startswith(MQTT_SCHEME):
            return self._connect_wifi(port)
        try:
            handle = serial.serial_for_url(port, baudrate=baud_rate, timeout=1, write_timeout=1)
            if "://" not in port:
                # Opening the USB port toggles DTR, which reboots the ESP32.
                time.sleep(ESP32_BOOT_SECONDS)
            handle.reset_input_buffer()
        except (serial.SerialException, ValueError, OSError) as exc:
            with self._lock:
                self._state.status = "error"
                self._state.error = f"Could not open {port}: {exc}"
            raise RuntimeError(self._state.error) from exc

        with self._lock:
            self._serial = handle
            self._stop_event.clear()
            self._start_stream()
            self._state = SerialState(connected=True, port=port, baud_rate=baud_rate, status="connected")
        self._thread = threading.Thread(target=self._read_loop, name="esp32-serial-reader", daemon=True)
        self._thread.start()
        return self.status()

    def _connect_wifi(self, url: str) -> dict[str, Any]:
        with self._lock:
            self._start_stream()
            self._state = SerialState(port=url, status="waiting")
        try:
            link = BoardMqttLink(url, self.handle_line)
        except (ValueError, OSError) as exc:
            with self._lock:
                self._state.status = "error"
                self._state.error = f"Could not reach the board over Wi-Fi: {exc}"
            raise RuntimeError(self._state.error) from exc
        with self._lock:
            self._link = link
        return self.status()

    def _start_stream(self) -> None:
        self._smoothed = {}
        self._calibration_samples = []
        self._last_packet_at = None
        self._last_timestamp_ms = None
        self._clock_offset_ms = 0

    def disconnect(self) -> dict[str, Any]:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2)
        with self._lock:
            link, self._link = self._link, None
        if link is not None:
            # Outside the lock: closing waits for the client's thread, which may be handling a packet.
            link.close()
        with self._lock:
            if self._serial is not None:
                self._serial.close()
            self._serial = None
            self._thread = None
            self._state.connected = False
            self._state.status = "disconnected"
            self._state.error = None
        return self.status()

    def start_calibration(self, duration_seconds: float = 4.0) -> dict[str, Any]:
        with self._lock:
            self._calibration_samples = []
            self._calibration_until = time.monotonic() + duration_seconds
            self._state.calibration = {"active": True, "samples": 0, "duration_seconds": duration_seconds}
            self._state.status = "calibrating"
        return self.status()

    def zero_baseline(self) -> dict[str, Any]:
        with self._lock:
            raw = (self._state.latest_packet or {}).get("raw", {})
            if not raw or not all(_in_range(value) for value in raw.values()):
                raise RuntimeError("Cannot zero the baseline until a packet with all four sensors valid is received.")
            self._state.baseline = dict(raw)
            self._smoothed = {}
        return self.status()

    def packets_since(self, sequence: int) -> dict[str, Any]:
        with self._lock:
            packets = [packet for packet in self._packets if packet["sequence"] > sequence]
            return {"packets": packets, "last_sequence": self._sequence, "connected": self._is_connected()}

    def _is_connected(self) -> bool:
        if self._link is None:
            return self._state.connected
        return self._last_packet_at is not None and time.monotonic() - self._last_packet_at < WIFI_SILENCE_SECONDS

    def status(self) -> dict[str, Any]:
        with self._lock:
            state = self._state
            connected = self._is_connected()
            if self._link is not None and not state.calibration["active"]:
                state.status = "connected" if connected else "waiting"
            return {
                "connected": connected,
                "port": state.port,
                "baud_rate": state.baud_rate,
                "status": state.status,
                "error": state.error,
                "latest_packet": state.latest_packet,
                "sensor_health": state.sensor_health,
                "baseline": state.baseline,
                "calibration": state.calibration,
                "packets_read": state.packets_read,
                "invalid_lines": state.invalid_lines,
            }

    def _read_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                raw = self._serial.readline()
            except (serial.SerialException, OSError) as exc:
                with self._lock:
                    self._state.connected = False
                    self._state.status = "error"
                    self._state.error = f"Board disconnected or busy: {exc}"
                return
            line = raw.decode("ascii", errors="ignore").strip()
            if line:
                self.handle_line(line)

    def handle_line(self, line: str) -> None:
        try:
            data = json.loads(line)
        except json.JSONDecodeError:
            data = None
        readings = _readings(data) if isinstance(data, dict) else None
        with self._lock:
            if readings is None:
                self._state.invalid_lines += 1
                return
            timestamp_ms, raw = readings
            timestamp_ms = self._continuous_timestamp(timestamp_ms)
            self._sequence += 1
            packet = self._packet(self._sequence, timestamp_ms, raw)
            self._packets.append(packet)
            self._state.packets_read += 1
            self._state.latest_packet = packet
            self._state.sensor_health = packet["quality"]
            self._state.error = None
            self._update_calibration(raw)

    def _continuous_timestamp(self, board_ms: int) -> int:
        """The board's clock, kept moving forward when the board restarts and counts from 0 again.

        A USB board only restarts on a new connection, but a Wi-Fi board can do so mid-trial.
        """
        now = time.monotonic()
        timestamp_ms = board_ms + self._clock_offset_ms
        if self._last_timestamp_ms is not None and self._last_packet_at is not None and timestamp_ms < self._last_timestamp_ms:
            timestamp_ms = self._last_timestamp_ms + round((now - self._last_packet_at) * 1000)
            self._clock_offset_ms = timestamp_ms - board_ms
        self._last_timestamp_ms = timestamp_ms
        self._last_packet_at = now
        return timestamp_ms

    def _packet(self, sequence: int, timestamp_ms: int, raw: dict[str, float | None]) -> dict[str, Any]:
        quality = {key: "ok" if _in_range(value) else "out_of_range" for key, value in raw.items()}
        for key, value in raw.items():
            if _in_range(value):
                relative = value - self._state.baseline.get(key, value)
                previous = self._smoothed.get(key)
                self._smoothed[key] = relative if previous is None else previous + EMA_WEIGHT * (relative - previous)
        ap = ml = stability = None
        if all(status == "ok" for status in quality.values()):
            ap, ml = _sway(self._smoothed)
            stability = round(stability_from_sway(ap, ml), 1)
            ap, ml = round(ap, 3), round(ml, 3)
        return {
            "sequence": sequence,
            "timestamp_ms": timestamp_ms,
            "raw": raw,
            "quality": quality,
            "anterior_posterior_sway": ap,
            "medial_lateral_sway": ml,
            "stability_score": stability,
        }

    def _update_calibration(self, raw: dict[str, float | None]) -> None:
        calibration = self._state.calibration
        if not calibration["active"]:
            return
        if all(_in_range(value) for value in raw.values()):
            self._calibration_samples.append(raw)
        calibration["samples"] = len(self._calibration_samples)
        if time.monotonic() < self._calibration_until:
            return
        calibration["active"] = False
        self._state.status = "connected"
        if self._calibration_samples:
            self._state.baseline = {key: round(mean(sample[key] for sample in self._calibration_samples), 3) for key in raw}
            self._smoothed = {}
        else:
            self._state.error = "Calibration failed: no packet with all four sensors valid was received."


def _readings(data: dict[str, Any]) -> tuple[int, dict[str, float | None]] | None:
    """Timestamp and raw distances (cm, None when invalid) of a directional or corner packet."""
    timestamp = data.get("t", data.get("timestamp_ms"))
    if not _is_number(timestamp):
        return None
    if all(key in data for key in DIRECTIONAL_CHANNELS):
        channels = {key: data[key] for key in DIRECTIONAL_CHANNELS}
    elif all(key in data or alias in data for key, alias in CORNER_ALIASES.items()):
        channels = {key: data.get(key, data.get(alias)) for key, alias in CORNER_ALIASES.items()}
    else:
        return None
    return int(timestamp), {key: float(value) if _is_number(value) else None for key, value in channels.items()}


def _sway(relative: dict[str, float]) -> tuple[float, float]:
    """AP/ML displacement (cm) from baseline-relative distances, for either sensor layout.

    Leaning to a side brings it closer to the floor, so AP is positive to the front and ML to the right."""
    if "front" in relative:
        return relative["rear"] - relative["front"], relative["left"] - relative["right"]
    front = (relative["front_left"] + relative["front_right"]) / 2
    rear = (relative["rear_left"] + relative["rear_right"]) / 2
    left = (relative["front_left"] + relative["rear_left"]) / 2
    right = (relative["front_right"] + relative["rear_right"]) / 2
    return rear - front, left - right


def _in_range(value: float | None) -> bool:
    return value is not None and VALID_RANGE_CM[0] <= value <= VALID_RANGE_CM[1]


def _is_number(value: Any) -> bool:
    try:
        return math.isfinite(float(value))
    except (TypeError, ValueError, OverflowError):
        return False


serial_service = SerialAcquisitionService()
