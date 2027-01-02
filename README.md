<div align="center">

<img src="frontend/src/assets/balancerehab-logo.png" width="88" alt="">

# BalanceRehab

Measure a patient's balance, then train it with games.<br>
It works with a webcam and a board with four sensors.

**[Open it in your browser](https://balance-rehab.oumayma.workers.dev)**

<p>
<img src="https://img.shields.io/badge/Python-43AA8B?logo=python&amp;logoColor=white" alt="Python">
<img src="https://img.shields.io/badge/JavaScript-43AA8B?logo=javascript&amp;logoColor=white" alt="JavaScript">
<img src="https://img.shields.io/badge/React-43AA8B?logo=react&amp;logoColor=white" alt="React">
<img src="https://img.shields.io/badge/FastAPI-43AA8B?logo=fastapi&amp;logoColor=white" alt="FastAPI">
<img src="https://img.shields.io/badge/MediaPipe-43AA8B?logo=mediapipe&amp;logoColor=white" alt="MediaPipe">
<img src="https://img.shields.io/badge/SQLite-43AA8B?logo=sqlite&amp;logoColor=white" alt="SQLite">
<img src="https://img.shields.io/badge/ESP32-43AA8B?logo=espressif&amp;logoColor=white" alt="ESP32">
<img src="https://img.shields.io/badge/Arduino-43AA8B?logo=arduino&amp;logoColor=white" alt="Arduino">
<img src="https://img.shields.io/badge/MQTT-43AA8B?logo=mqtt&amp;logoColor=white" alt="MQTT">
<img src="https://img.shields.io/badge/Cloudflare-43AA8B?logo=cloudflare&amp;logoColor=white" alt="Cloudflare">
</p>

</div>

<a href="https://balance-rehab.oumayma.workers.dev"><img src="docs/images/demo.webp" width="100%" alt="One visit in the app: the dashboard, a balance trial drawn live, its review, a balloon game, the sway at each of eight visits and the PDF report open in the app"></a>

After a stroke, a vestibular disorder or an ankle injury, balance is often scored by eye. Machines that
measure it cost thousands of euros. BalanceRehab gives numbers to compare from one visit to the next,
with a webcam and a wooden board.

> [!IMPORTANT]
> This is a research prototype and it is not approved as a medical device. The patients shown here are
> fictional.

## Following the body with a webcam

<img src="docs/images/tracking.webp" width="100%" alt="A person leans, reaches, squats and stands on one leg on the board. MediaPipe marks the body and both hands, the same points turn in 3D, and the app reads the lean, the reach, the squat depth and the lifted foot">

Google's MediaPipe finds 33 points on the body and 21 on each hand, inside the browser. There is nothing to
wear, and the video never leaves the computer. The app turns the points into a posture score and into the
moves of the games. The person in the picture is AI-generated, but the points and numbers are what
MediaPipe really found.

## Progress from visit to visit

<img src="docs/images/visits.webp" width="100%" alt="Eight visits of one patient. The path shrinks from 312 to 32 square centimetres and the score rises from 54 to 83 out of 100">

This is one fictional patient, tested eight times in eight weeks. The dark line is the path of the board
during 30 seconds, and the coloured shape should hold 95% of it. From the first visit to the last, it goes
from 312 to 32 cm², and the score from 54 to 83 out of 100.

## Nine games that follow the body

<img src="docs/images/games.webp" width="100%" alt="The nine games being played with Silver the cat: a pancake tower to balance, an iceberg to tip, foam walls to fit through, a crocodile to avoid, a cake to ice, a robot vacuum to steer, a drum band, balloons and a river">

The character copies every move of the patient. The app suggests games from the last test, and a harder
level after two good runs.

| | Left | Middle | Right |
|:--|:--|:--|:--|
| Top | Pancake tower (stillness) | Penguin lunch (weight shift) | Foam walls (squat) |
| Middle | Hungry crocodile (one leg) | Crumb hunt (maze) | Ice the cake (path) |
| Bottom | Drum band (reach) | Balloon fair (reaction) | River gates (obstacles) |

Silver the cat is the host: he greets the patient, cheers for every success and encourages when one takes
a while. The Pancake Party plays several games in a row, in an order chosen first.

## The PDF report

<a href="site/assets/sample-report.pdf"><img src="docs/images/report.webp" width="100%" alt="The first page of the PDF report with its score, next to its graphs: the score at each visit, the path of the sway, its density, its direction and its distance"></a>

Each test becomes a PDF of up to five pages: the score, the progress since the first visit, the four tests
side by side, and the sway in detail. It opens inside the app and can be saved.
[See a full example](site/assets/sample-report.pdf), or [take the full tour](docs/tour.md) of the app.

## The board

<img src="docs/images/board-photos.webp" width="100%" alt="Four photos of the real board: from above, from below with its four sensors and ESP32, on the wooden ring, and on its dome">

This is the board we built. From left to right:

| Side | What it does |
|:--|:--|
| Top | The patient stands here, with eyes open or closed |
| Underneath | Four sensors measure the distance to the floor, and an ESP32 sends it by USB or Wi-Fi |
| On the ring | A wooden ring keeps the board steady for the first tests |
| On its dome | Without the ring, the board moves freely for the harder tests |

The [3D model](hardware/cad), the [firmware and wiring](hardware/esp32_balance_board) and a
[simulated circuit](hardware/wokwi) are all here.

## Measuring the tilt

<img src="docs/images/board-live.webp" width="100%" alt="The balance board rocking. Each of its four sensors has its own colour, with its distance to the floor in centimetres and the path of the tilt">

When the board leans, one side gets closer to the floor and the other moves away. The sensors measure it
about 4.5 times a second, and the app turns the four distances into a path. The movement here comes from
the board simulator.

## How it works

```mermaid
flowchart LR
    A[Balance board<br>ESP32, 4 sensors] -->|USB or Wi-Fi| C[FastAPI<br>tilt and sway]
    B[Webcam<br>MediaPipe Holistic] --> D[React<br>trials, games, reports]
    C --> D
    C --> E[(SQLite<br>patients and visits)]
```

Every formula is written down with its source: [methods and formulas](docs/methods.md).

| Part | Made with |
|:--|:--|
| Languages | JavaScript, Python, C++, HTML, CSS |
| App | React, Vite, Tailwind CSS, Recharts, jsPDF, PDF.js |
| Body tracking | MediaPipe Holistic, in the browser |
| Server | FastAPI, SQLAlchemy, SQLite, scikit-learn |
| Board | ESP32, four HC-SR04 ultrasonic sensors, USB or Wi-Fi (MQTT), Wokwi, CadQuery |
| Website | HTML and Three.js, hosted on Cloudflare |
| Tests | pytest, Vitest, ESLint, GitHub Actions |

## Is it correct?

| Tested | How |
|:--|:--|
| Server | 81 automatic tests |
| App | 216 automatic tests |
| Board firmware | Compiled for the ESP32, and run on a computer through a real MQTT broker |

The board measures its own tilt. A force platform measures the centre of pressure, and we have not compared
the two yet. The scores are estimates that have not been clinically validated.

## Run it yourself

You need Python 3.11 or newer and Node.js 20.19 or newer. No board or camera is needed.

```bash
git clone https://github.com/nasslahsen/balance-rehab.git
cd balance-rehab
python run.py --board-simulator --reset-data
```

The app opens at <http://127.0.0.1:5173> with 11 fictional patients. `--reset-data` restores them, and
`python run.py` alone keeps your own data.

<details>
<summary>Simulations and tests</summary>

- To simulate the board, `--board-simulator` starts a fake ESP32 that sends the firmware's exact
  serial output. Connect it from Settings > Balance board > USB > Scan ports, then record in board
  mode. `--board-sway-cm 1.5` makes it sway like a patient late in rehabilitation.
- To simulate the Wi-Fi board, run the [Wokwi circuit](hardware/wokwi), then connect it from Settings >
  Balance board > Wi-Fi.
- To simulate the camera, open `http://127.0.0.1:5173/?pose=engaged` and a scripted body stands in
  for the webcam during the exercises.
- The [online demo](https://balance-rehab.oumayma.workers.dev/app/) is the same front end built
  with `VITE_BROWSER_DEMO=1` and no backend: new patients, trials and exercises are kept in the page
  until it is reloaded.
- Without the backend (`cd frontend && npm ci && npm run dev`), the app shows a
  read-only snapshot of the same demo clinic.

Tests, after a first `python run.py`:

```bash
backend/.venv/bin/python -m pytest
cd frontend && npm run check
```

Without `g++` and `mosquitto`, the Wi-Fi tests are skipped.

</details>

## Project structure

| Folder | Content |
|:--|:--|
| `frontend/` | The app and the games |
| `backend/` | The server, the calculations and the demo patients |
| `hardware/` | The board: firmware, wiring, 3D model and Wokwi simulation |
| `site/` | The website |
| `docs/` | Tour, methods and pictures |

## Credits

Made by **Oumayma Nasslahsen**, **Nassima Elalaoui** and **Kawtar Ait Aziz**, biomedical engineering
students at the École Supérieure Mohammed VI d’Ingénieurs en Sciences de la Santé, Rabat. Supervised
by **Pr. Hachem El Yousfi Alaoui** and **Pr. Hassna Khalfi**.

The code is under the [MIT License](LICENSE).
