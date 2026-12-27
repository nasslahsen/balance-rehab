"""The Wi-Fi board end to end: the real firmware, compiled for this computer, publishes through a
local MQTT broker to the service the app reads. Skipped without g++ or mosquitto; CI has both."""

import json
import re
import shutil
import socket
import subprocess
import time
from pathlib import Path

import pytest

from app.services import serial_acquisition
from app.services.board_mqtt import parse_mqtt_url
from app.services.board_simulator import format_packet
from app.services.serial_acquisition import SerialAcquisitionService

HARDWARE = Path(__file__).resolve().parents[2] / "hardware"
FIRMWARE = HARDWARE / "esp32_balance_board"
SENSORS = ("front", "rear", "left", "right")
PACKET = '{{"t":{t},"front":10.0,"rear":10.0,"left":10.0,"right":10.0}}'

needs_compiler = pytest.mark.skipif(not shutil.which("g++"), reason="needs g++")
needs_broker = pytest.mark.skipif(not shutil.which("mosquitto"), reason="needs mosquitto")


def build(folder: Path, *extra: str) -> Path:
    binary = folder / "board"
    subprocess.run(
        ["g++", "-std=c++17", "-Wall", "-Wextra", "-Werror", "-pthread", f"-I{FIRMWARE / 'host_test'}", *extra,
         str(FIRMWARE / "host_test" / "main.cpp"), "-o", str(binary)],
        check=True, capture_output=True, text=True,
    )
    return binary


def run(binary: Path, milliseconds: int, **env: str) -> list[str]:
    output = subprocess.run([binary, str(milliseconds)], env=env, check=True, capture_output=True).stdout.decode()
    return output.split("\r\n")[:-1]


def wait_until(condition, seconds: float = 8.0) -> bool:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if condition():
            return True
        time.sleep(0.05)
    return False


@pytest.fixture(scope="module")
def usb_board(tmp_path_factory):
    return build(tmp_path_factory.mktemp("usb"))


@pytest.fixture(scope="module")
def broker_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    # Without a configuration file mosquitto accepts anonymous clients from this computer only
    # (and Ubuntu's AppArmor profile would not let it read one from a temporary folder).
    process = subprocess.Popen(["mosquitto", "-p", str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def answers() -> bool:
        with socket.socket() as client:
            return client.connect_ex(("127.0.0.1", port)) == 0

    assert wait_until(answers)
    yield port
    process.terminate()
    process.wait()


@pytest.fixture(scope="module")
def wokwi_board(tmp_path_factory, broker_port):
    """The Wokwi configuration, joystick included, with only the broker address changed."""
    folder = tmp_path_factory.mktemp("wokwi")
    config = (HARDWARE / "wokwi" / "board_config.h").read_text()
    config = config.replace('"broker.emqx.io"', '"127.0.0.1"').replace("MQTT_PORT 1883", f"MQTT_PORT {broker_port}")
    (folder / "board_config.h").write_text(config)
    return build(folder, f"-I{folder}")


@needs_compiler
@pytest.mark.parametrize("distances", ["9.8,10.4,10.1,9.6", "9.8,0,10.1,0", "0,0,0,0"])
def test_firmware_serial_output_matches_the_board_simulator(usb_board, distances):
    line = run(usb_board, 700, BOARD_DISTANCES=distances)[0]
    packet = json.loads(line)
    assert line + "\r\n" == format_packet(packet["t"], {key: packet[key] for key in SENSORS})
    assert [packet[key] is None for key in SENSORS] == [value == "0" for value in distances.split(",")]


@needs_compiler
@needs_broker
def test_firmware_reaches_the_app_over_mqtt(wokwi_board, broker_port):
    service = SerialAcquisitionService()
    status = service.connect(f"mqtt://127.0.0.1:{broker_port}/balance-wokwi")
    assert (status["connected"], status["status"]) == (False, "waiting")

    written = [json.loads(line) for line in run(wokwi_board, 2500)]
    received = service.packets_since(0)["packets"]
    status = service.status()
    service.disconnect()

    assert (status["connected"], status["status"], status["invalid_lines"]) == (True, "connected", 0)
    assert len(received) >= 8
    # Every packet from the first published one on, in order; the last may still be queued at exit.
    sent = [(packet["t"], packet["front"], packet["right"]) for packet in written]
    got = [(packet["timestamp_ms"], packet["raw"]["front"], packet["raw"]["right"]) for packet in received]
    start = sent.index(got[0])
    assert got == sent[start : start + len(got)]
    assert len(sent) - start - len(got) <= 1


@needs_compiler
@needs_broker
@pytest.mark.parametrize(("joystick", "low", "high"), [("4095,2048", "front", "rear"), ("2048,0", "right", "left")])
def test_wokwi_joystick_lowers_the_side_it_points_to(wokwi_board, joystick, low, high):
    level = json.loads(run(wokwi_board, 400, BOARD_DISTANCES="10,10,10,10")[0])
    tilted = json.loads(run(wokwi_board, 400, BOARD_DISTANCES="10,10,10,10", BOARD_JOYSTICK=joystick)[0])
    assert tilted[low] - level[low] == pytest.approx(-2.5, abs=0.01)
    assert tilted[high] - level[high] == pytest.approx(2.5, abs=0.01)


@needs_broker
def test_other_boards_and_oversized_messages_are_ignored(broker_port):
    import paho.mqtt.publish as publish

    service = SerialAcquisitionService()
    service.connect(f"mqtt://127.0.0.1:{broker_port}/my-board")
    packet = PACKET.format(t=100)
    for topic, payload in [("other-board", packet), ("my-board", packet + " " * 600), ("my-board", packet)]:
        publish.single(f"balancerehab/{topic}/packets", payload, hostname="127.0.0.1", port=broker_port)
    assert wait_until(lambda: service.status()["packets_read"] == 1)
    time.sleep(0.2)
    status = service.status()
    service.disconnect()
    assert (status["packets_read"], status["invalid_lines"]) == (1, 0)
    assert service.status()["connected"] is False


@needs_broker
def test_silent_board_is_reported_as_waiting(broker_port, monkeypatch):
    service = SerialAcquisitionService()
    service.connect(f"mqtt://127.0.0.1:{broker_port}/my-board")
    service.handle_line(PACKET.format(t=100))
    assert service.status()["connected"] is True

    monkeypatch.setattr(serial_acquisition, "WIFI_SILENCE_SECONDS", 0.0)
    status = service.status()
    assert (status["connected"], status["status"]) == (False, "waiting")
    assert service.packets_since(0)["connected"] is False
    service.disconnect()


def test_board_restart_keeps_time_moving_forward():
    service = SerialAcquisitionService()
    for timestamp in (60_000, 60_220, 300, 520):
        service.handle_line(PACKET.format(t=timestamp))
    times = [packet["timestamp_ms"] for packet in service.packets_since(0)["packets"]]
    assert times[:2] == [60_000, 60_220]
    assert 60_220 <= times[2] < 61_220
    assert times[3] - times[2] == 220


@pytest.mark.parametrize("packet", ["[" * 500, '{"t":1' + "0" * 400 + ',"front":1,"rear":1,"left":1,"right":1}'])
def test_hostile_packets_are_counted_as_invalid(packet):
    service = SerialAcquisitionService()
    service.handle_line(packet)
    assert service.status()["invalid_lines"] == 1


def test_mqtt_url():
    assert parse_mqtt_url("mqtt://broker.emqx.io/balance-wokwi") == ("broker.emqx.io", 1883, "balance-wokwi")
    for url in ("mqtt:///balance-wokwi", "mqtt://broker/#", "mqtt://broker/+", "mqtt://broker/a/b", "mqtt://broker/", "mqtt://broker:x/abc"):
        with pytest.raises(ValueError):
            parse_mqtt_url(url)


def test_unreachable_broker_is_a_conflict_not_a_crash(client):
    response = client.post("/api/esp32/connect", json={"port": "mqtt://127.0.0.1:1/my-board"})
    assert response.status_code == 409
    assert "Could not reach the board over Wi-Fi" in response.json()["detail"]
    client.post("/api/esp32/disconnect")


def test_wokwi_circuit_matches_the_firmware():
    circuit = json.loads((HARDWARE / "wokwi" / "diagram.json").read_text())
    wires = {frozenset(wire[:2]) for wire in circuit["connections"]}
    pins = {name: pin for name, pin in re.findall(r"#define ((?:TRIG|ECHO)_\w+) (\d+)", (FIRMWARE / "BalanceRehabBoard.ino").read_text())}
    # GPIO 16 and 17 are printed RX2 and TX2 on this dev kit.
    label = lambda gpio: {"16": "RX2", "17": "TX2"}.get(gpio, f"D{gpio}")
    for sensor in SENSORS:
        for signal in ("TRIG", "ECHO"):
            assert frozenset((f"{sensor}:{signal}", f"esp:{label(pins[f'{signal}_{sensor.upper()}'])}")) in wires
    parts = {part["id"] for part in circuit["parts"]}
    assert {end.split(":")[0] for wire in wires for end in wire} - {"$serialMonitor"} <= parts
