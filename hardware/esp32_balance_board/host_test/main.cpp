// Runs the board firmware on a computer: board_host <milliseconds>
#include "Arduino.h"

#include "../BalanceRehabBoard.ino"

int main(int argc, char** argv) {
  const uint32_t duration = argc > 1 ? atoi(argv[1]) : 3000;
  setup();
  while (millis() < duration) {
    loop();
    delay(1);
  }
  fflush(stdout);
  _Exit(0);  // the network task is still running, as on the board
}
