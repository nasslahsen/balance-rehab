# A tour of BalanceRehab

Balance is central to rehabilitation after a stroke, a vestibular disorder or an ankle injury, yet
most clinics score it by eye with tests like the Romberg. Posturography gives numbers, but a force
platform costs thousands of euros and rarely leaves the lab. BalanceRehab asks how far a laptop
webcam and a consumer balance board fitted with four ultrasonic sensors can go toward repeatable,
visit-to-visit balance measures.

## A clinic view of who needs attention

The dashboard ranks patients whose latest score fell or sits under the follow-up threshold, next to
the clinic's status mix and its average score over twelve weeks.

<p align="center"><img src="screenshots/01-dashboard.png" width="90%" alt="Clinic dashboard with the needs-attention list, status donut and clinic average score"></p>

## One visit, in order

Assess, train, report: the patient record opens on today's visit and says what comes next. After a
saved trial the app offers the next condition to record, then the exercises suggested from the
result, then the report.

## Guided trials with a live sway trace

Static or dynamic, eyes open or closed, recorded from the board, the webcam or both. Here both run
together: MediaPipe tracks the body on the webcam while the board's anterior-posterior and
medial-lateral tilt is traced live in the sidebar.

<p align="center"><img src="screenshots/03-assessment-live.png" width="90%" alt="Live webcam and board trial: pose skeleton on a patient standing on the balance board, live balance, posture and board scores, and the sway trace"></p>
<p align="center"><sub>The camera feed in this capture is a generated photo, tracked live by the app; the board signal comes from the board simulator.</sub></p>

## A review that answers "better or worse?"

Each trial ends with a composite score, the 95 % prediction ellipse, the Romberg quotient when both
visual conditions were recorded the same day, and the change since the last trial of the same
protocol. Under the indicators, three graphs show where the sway spends its time, in which direction the
patient leans and how far from the centre they stay.

<p align="center"><img src="screenshots/04-assessment-review.png" width="90%" alt="Assessment review with score ring, sway ellipse, Romberg quotient and comparison with the last trial"></p>

## A report to read in the app

Every trial has its PDF report. It opens over the app, page by page, and one button saves it. When a
visit has several board trials, a summary page shows them together: stable and unstable board, eyes
open and closed.

<p align="center"><img src="screenshots/12-report-in-app.png" width="90%" alt="The PDF report open in the app, on its page about the progress over eight visits"></p>

<p align="center"><img src="screenshots/11-visit-report.png" width="55%" alt="Visit summary page of the PDF report: sway in four conditions, stability, ellipse area and velocity"></p>

## Progress across visits

| | |
|:-:|:-:|
| <img src="screenshots/05-progress.png" alt="Progress analytics: score by protocol, Romberg quotient and board sway over visits"> | <img src="screenshots/06-exercise-selection.png" alt="Exercise library with recommendations and a suggested difficulty level"> |
| **Score, sway shape at each visit, Romberg quotient and posture** | **Nine exercises with a suggested level** |

## Webcam-driven rehabilitation exercises

Nine exercises (stillness, weight shift, path following, reaching, squats and more) run on MediaPipe
pose tracking in the browser, at three difficulty levels. Two runs in a row at 78 or more suggest the
next level up.

Each exercise is a small 3D game: stand still and a tower of pancakes grows on your head, lean and an
iceberg tips the penguins towards their fish, squat and you fit through a foam wall. The player moves
like the patient, and Silver the cat greets, cheers and encourages from the corner. One button shows
the camera image with the tracked skeleton. Any exercise can also run as a simulation, with a scripted
patient.

In the Pancake Party, several games are played in a row against three rivals. The games and their order
are chosen first, every round ends with the results, and the last one with a podium. Each game is an
ordinary run, with the same measures, and can be saved to the patient's record.

<p align="center"><img src="screenshots/08-games.png" width="100%" alt="The nine games being played with Silver the cat: a pancake tower to balance, an iceberg to tip, foam walls to fit through, a crocodile to avoid, a cake to ice, a robot vacuum to steer, a drum band, balloons and a river"></p>
<p align="center"><sub>Played here by the scripted body the app uses for demos and tests.</sub></p>

<p align="center"><img src="screenshots/07-exercise-in-play.png" width="90%" alt="Controlled stillness exercise: MediaPipe skeleton tracked on a person standing on the balance board, body centre held inside the target circle"></p>
<p align="center"><sub>The camera view, captured in an earlier version of the interface. The camera feed is a generated photo of a person on the board, tracked live by the app.</sub></p>

## Design choices

- **Ultrasonic distance instead of load cells.** Four sensors under the plate measure its distance
  to the floor at the front, rear, left and right. Tilt comes from their differences, so the board
  needs no calibration weights and costs a fraction of a force plate.
- **Pose tracking runs client-side.** MediaPipe runs in the browser, so no video leaves the
  laptop and the backend only stores the derived indicators.
- **Time-domain indicators only.** At about 4.5 Hz the board is too slow for frequency analysis,
  so the app reports mean sway, sway velocity, the 95 % ellipse and the Romberg quotient. Each one
  is documented with its formula and reference in [methods.md](methods.md).
- **Comparisons only between like trials.** Changes are computed against the previous trial with
  the same test and visual condition, and simulated runs are kept out of every statistic.

## Hardware

A commercial balance board rests on a foam cap over a wooden ring. An ESP32 at the rim streams the
four readings over USB serial or Wi-Fi (MQTT), and the backend turns them into anterior-posterior and
medial-lateral tilt. The parametric CadQuery model is in [`hardware/cad`](../hardware/cad), the
firmware and wiring in [`hardware/esp32_balance_board`](../hardware/esp32_balance_board).

| Assembled | Exploded |
|:-:|:-:|
| <img src="images/board.png" alt="The balance board, assembled"> | <img src="images/board-exploded.png" alt="The balance board, exploded view with the sensors and the ESP32"> |

Parts: a consumer wooden balance board, 4 HC-SR04 ultrasonic sensors, an ESP32 dev board, a foam
cap and a wooden support ring for static trials.

### Connected board (IoT)

Over Wi-Fi, the board publishes its readings to an MQTT broker and the app subscribes to them, so
no cable links the board to the computer.

```mermaid
flowchart LR
  E["ESP32 board<br/>or its Wokwi simulation"] -->|"Wi-Fi, MQTT publish<br/>balancerehab/&lt;board-id&gt;/packets"| M(["MQTT broker"])
  M -->|subscribe| A["FastAPI backend"] --> R["React app<br/>live tilt, trials"]
```

The [Wokwi circuit](../hardware/wokwi) simulates it in the browser: the ESP32, its four ultrasonic
sensors and a joystick that tilts the plate. The packets carry distances only, no patient data.

| Wokwi circuit | Settings, board over Wi-Fi |
|:-:|:-:|
| <img src="screenshots/10-wokwi-circuit.png" alt="Wokwi circuit: ESP32 with four HC-SR04 sensors at the front, rear, left and right, and a joystick for the tilt"> | <img src="screenshots/09-board-wifi.png" alt="Balance board over Wi-Fi: connected, the four distances and the tilt dot leaning front left"> |
| **The firmware running, broker connected (blue LED)** | **Live distances and tilt**, here through a local broker |
