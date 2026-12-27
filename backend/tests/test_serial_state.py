import pytest

from app.services.serial_acquisition import SerialAcquisitionService


def test_disconnect_clears_previous_error():
    service = SerialAcquisitionService()
    service._state.status = "error"
    service._state.error = "Could not open COM99: boom"

    status = service.disconnect()

    assert status["connected"] is False
    assert status["status"] == "disconnected"
    assert status["error"] is None


def test_status_reports_disconnected_by_default():
    service = SerialAcquisitionService()
    status = service.status()
    assert status["connected"] is False
    assert status["error"] is None


FIRMWARE_OK = '{"t":1200,"front":10.000,"rear":10.000,"left":10.000,"right":10.000,"status":"ok","quality":{"front":"ok","rear":"ok","left":"ok","right":"ok"}}'
FIRMWARE_WARNING = (
    '{"t":1410,"front":10.000,"rear":null,"left":10.000,"right":10.000,"status":"sensor_warning",'
    '"quality":{"front":"ok","rear":"out_of_range","left":"ok","right":"ok"},"errors":{"rear":-1}}'
)


def test_firmware_packet_gives_baseline_relative_sway():
    service = SerialAcquisitionService()
    service.handle_line(FIRMWARE_OK)
    service.zero_baseline()
    service.handle_line(FIRMWARE_OK.replace('"t":1200,"front":10.000', '"t":1410,"front":11.000'))

    packet = service.status()["latest_packet"]
    assert packet["timestamp_ms"] == 1410
    assert packet["anterior_posterior_sway"] == -1.0  # the front rose: the board leans back
    assert packet["medial_lateral_sway"] == 0.0
    assert packet["stability_score"] == 90.0


def test_invalid_sensor_is_kept_without_sway_and_never_read_as_minus_one():
    service = SerialAcquisitionService()
    service.handle_line(FIRMWARE_OK)
    service.zero_baseline()
    service.handle_line(FIRMWARE_WARNING)

    packet = service.status()["latest_packet"]
    assert packet["raw"]["rear"] is None
    assert packet["quality"]["rear"] == "out_of_range"
    assert packet["anterior_posterior_sway"] is None
    assert packet["stability_score"] is None

    service.handle_line(FIRMWARE_OK.replace('"t":1200', '"t":1620'))
    assert service.status()["latest_packet"]["anterior_posterior_sway"] == 0.0


def test_packets_since_returns_each_packet_once_and_counts_garbage():
    service = SerialAcquisitionService()
    service.handle_line("ets Jun  8 2016 00:22:57")
    for timestamp in (100, 310, 520):
        service.handle_line(FIRMWARE_OK.replace('"t":1200', f'"t":{timestamp}'))

    first = service.packets_since(0)
    assert [packet["timestamp_ms"] for packet in first["packets"]] == [100, 310, 520]
    assert service.packets_since(first["last_sequence"])["packets"] == []
    assert service.status()["invalid_lines"] == 1


def test_zero_requires_all_sensors_valid():
    service = SerialAcquisitionService()
    service.handle_line(FIRMWARE_WARNING)
    with pytest.raises(RuntimeError):
        service.zero_baseline()
