import json
import threading
import time

import pytest

from app.services.board_simulator import BoardSimulatorServer, SimulatedBoard, SimulatorSettings, format_packet
from app.services.serial_acquisition import SerialAcquisitionService


def test_format_matches_firmware_output():
    ok = format_packet(1234, {"front": 12.4, "rear": 13.0, "left": 12.8, "right": 12.1})
    assert ok == (
        '{"t":1234,"front":12.400,"rear":13.000,"left":12.800,"right":12.100,"status":"ok",'
        '"quality":{"front":"ok","rear":"ok","left":"ok","right":"ok"}}\r\n'
    )
    warning = format_packet(99, {"front": 9.5, "rear": None, "left": None, "right": 10.0})
    assert json.loads(warning) == {
        "t": 99,
        "front": 9.5,
        "rear": None,
        "left": None,
        "right": 10.0,
        "status": "sensor_warning",
        "quality": {"front": "ok", "rear": "out_of_range", "left": "out_of_range", "right": "ok"},
        "errors": {"rear": -1, "left": -1},
    }


def test_simulated_board_runs_at_the_firmware_rate():
    board = SimulatedBoard(SimulatorSettings(seed=3, dropout=0))
    timestamps = [json.loads(board.next_packet()[1])["t"] for _ in range(200)]
    rate = (len(timestamps) - 1) / ((timestamps[-1] - timestamps[0]) / 1000)
    assert 4.0 < rate < 5.2


def test_simulated_sway_has_the_requested_spread():
    board = SimulatedBoard(SimulatorSettings(sway_cm=0.6, dropout=0, seed=7))
    packets = [json.loads(board.next_packet()[1]) for _ in range(3000)]
    ap = [packet["front"] - packet["rear"] for packet in packets]
    mean_ap = sum(ap) / len(ap)
    spread = (sum((value - mean_ap) ** 2 for value in ap) / len(ap)) ** 0.5
    assert 0.35 < spread < 0.75


@pytest.fixture()
def simulator():
    server = BoardSimulatorServer("127.0.0.1", 0, SimulatorSettings(seed=11, dropout=0.02))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"socket://127.0.0.1:{server.server_address[1]}"
    server.shutdown()
    server.server_close()


def test_backend_reads_the_simulator_like_the_usb_board(simulator):
    service = SerialAcquisitionService()
    service.connect(simulator)
    try:
        deadline = time.monotonic() + 5
        while service.status()["packets_read"] < 6 and time.monotonic() < deadline:
            time.sleep(0.05)
        status = service.status()
        assert status["connected"] is True
        assert status["invalid_lines"] == 0
        assert status["packets_read"] >= 6

        packets = service.packets_since(0)["packets"]
        assert [packet["sequence"] for packet in packets] == list(range(1, len(packets) + 1))
        assert all(later["timestamp_ms"] > earlier["timestamp_ms"] for earlier, later in zip(packets, packets[1:]))
    finally:
        service.disconnect()
    assert service.status()["connected"] is False
