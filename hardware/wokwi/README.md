# Balance board on Wokwi

[Wokwi](https://wokwi.com) simulates the board in the browser: an ESP32, four HC-SR04 sensors on the
[real wiring](../esp32_balance_board/README.md#sensor-wiring), and a joystick that stands in for the
person tilting the plate. It runs the same firmware as the real board, on Wokwi's virtual Wi-Fi.

## Set it up once

1. Create a new **ESP32 (Arduino)** project on wokwi.com.
2. Paste [`BalanceRehabBoard.ino`](../esp32_balance_board/BalanceRehabBoard.ino) into `sketch.ino` and
   [`diagram.json`](diagram.json) into `diagram.json`.
3. With the arrow next to the tabs, choose *Upload file(s)* and add [`board_config.h`](board_config.h),
   [`board_network.h`](../esp32_balance_board/board_network.h) and [`libraries.txt`](libraries.txt).
4. In `board_config.h`, change `BOARD_ID` to one of your own, then save.

![The circuit running in Wokwi](../../docs/screenshots/10-wokwi-circuit.png)

## Run it

1. Start the simulation. The ESP32's blue LED lights up once the MQTT broker is connected, and the
   serial monitor shows one JSON line per packet.
2. Start the app with `python run.py`, open Settings → Balance board → **Wi-Fi**, enter the same
   board ID and connect.
3. Click **Zero baseline**, then move the joystick: the dot leans to the same side. Click a sensor to
   set its distance by hand.

The joystick exists only in the simulation: `TILT_JOYSTICK_*` in `board_config.h` adds its tilt to
the sensor readings, up to 2.5 cm on each side. A real board does not define it. Wokwi's public
network is monitored and the default broker is public: never send patient data through it.
