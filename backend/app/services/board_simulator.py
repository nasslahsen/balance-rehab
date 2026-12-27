"""Stand-in for the ESP32 balance board, for demos and tests without hardware.

Serves the firmware's exact serial output (hardware/esp32_balance_board) over TCP, so the backend
reads it through the same pyserial code path as the USB board, with ``socket://127.0.0.1:7700``
as the port. Each client gets a freshly booted board.

Board tilt follows an Ornstein-Uhlenbeck process per axis, a standard stochastic model of quiet
standing sway (Collins & De Luca 1993). Each sensor adds measurement noise and occasionally times
out, and the firmware's per-sensor EMA and read timing are reproduced.

    python -m app.services.board_simulator --port 7700 --sway-cm 0.5
"""

from __future__ import annotations

import argparse
import math
import random
import socketserver
import time
from dataclasses import dataclass

SENSORS = ("front", "rear", "left", "right")
BASELINE_CM = {"front": 9.8, "rear": 10.4, "left": 10.1, "right": 9.6}
FIRMWARE_EMA_ALPHA = 0.28
INTER_SENSOR_DELAY_MS = 50
ECHO_TIMEOUT_MS = 30
SOUND_SPEED_CM_PER_MS = 34.3
BOOT_MS = 300
SWAY_TIME_CONSTANT_S = 1.2
SENSOR_NOISE_CM = 0.08


@dataclass(frozen=True)
class SimulatorSettings:
    sway_cm: float = 0.5
    dropout: float = 0.01
    seed: int | None = None


class SimulatedBoard:
    """Produces the firmware's JSON lines and the board time (ms) at which each is written."""

    def __init__(self, settings: SimulatorSettings) -> None:
        self._settings = settings
        self._random = random.Random(settings.seed)
        self._tilt = {"ap": 0.0, "ml": 0.0}
        self._filtered: dict[str, float] = {}
        self.millis = BOOT_MS
        self._tilt_ms = BOOT_MS

    def next_packet(self) -> tuple[int, str]:
        timestamp = self.millis
        values: dict[str, float | None] = {}
        for sensor in SENSORS:
            distance = self._measure(sensor)
            if distance is None:
                values[sensor] = None
                self.millis += ECHO_TIMEOUT_MS
            else:
                previous = self._filtered.get(sensor, distance)
                self._filtered[sensor] = previous * (1 - FIRMWARE_EMA_ALPHA) + distance * FIRMWARE_EMA_ALPHA
                values[sensor] = self._filtered[sensor]
                self.millis += round(2 * distance / SOUND_SPEED_CM_PER_MS)
            self.millis += INTER_SENSOR_DELAY_MS + self._random.randint(0, 2)
            self._advance_tilt(self.millis)
        return self.millis, format_packet(timestamp, values)

    def _measure(self, sensor: str) -> float | None:
        if self._random.random() < self._settings.dropout:
            return None
        ap, ml = self._tilt["ap"], self._tilt["ml"]
        offset = {"front": ap / 2, "rear": -ap / 2, "left": ml / 2, "right": -ml / 2}[sensor]
        return BASELINE_CM[sensor] + offset + self._random.gauss(0, SENSOR_NOISE_CM)

    def _advance_tilt(self, millis: int) -> None:
        dt = (millis - self._tilt_ms) / 1000
        self._tilt_ms = millis
        decay = math.exp(-dt / SWAY_TIME_CONSTANT_S)
        spread = self._settings.sway_cm * math.sqrt(1 - decay**2)
        for axis in self._tilt:
            self._tilt[axis] = self._tilt[axis] * decay + self._random.gauss(0, spread)


def format_packet(timestamp_ms: int, values: dict[str, float | None]) -> str:
    """One line exactly as ``writeJsonPacket`` prints it, including the CRLF of ``Serial.println``."""
    readings = ",".join(f'"{key}":{"null" if value is None else f"{value:.3f}"}' for key, value in values.items())
    all_ok = all(value is not None for value in values.values())
    quality = ",".join(f'"{key}":"{"out_of_range" if value is None else "ok"}"' for key, value in values.items())
    line = f'{{"t":{timestamp_ms},{readings},"status":"{"ok" if all_ok else "sensor_warning"}","quality":{{{quality}}}'
    if not all_ok:
        errors = ",".join(f'"{key}":-1' for key, value in values.items() if value is None)
        line += f',"errors":{{{errors}}}'
    return line + "}\r\n"


class _BoardHandler(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        board = SimulatedBoard(self.server.settings)
        started = time.monotonic()
        try:
            while True:
                written_at_ms, line = board.next_packet()
                time.sleep(max(0.0, started + written_at_ms / 1000 - time.monotonic()))
                self.request.sendall(line.encode("ascii"))
        except OSError:
            return


class BoardSimulatorServer(socketserver.ThreadingTCPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, host: str, port: int, settings: SimulatorSettings) -> None:
        self.settings = settings
        super().__init__((host, port), _BoardHandler)


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulate the ESP32 balance board over TCP.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7700)
    parser.add_argument("--sway-cm", type=float, default=0.5, help="standard deviation of the board tilt per axis")
    parser.add_argument("--dropout", type=float, default=0.01, help="probability that a sensor read times out")
    parser.add_argument("--seed", type=int)
    args = parser.parse_args()
    settings = SimulatorSettings(sway_cm=args.sway_cm, dropout=args.dropout, seed=args.seed)
    with BoardSimulatorServer(args.host, args.port, settings) as server:
        print(f"Board simulator on socket://{args.host}:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
