# Methods

This document describes how BalanceRehab turns raw signals into the indicators shown in the
application, which parts are heuristic, and what would be needed to validate them. Every formula
below points to the code that implements it.

## 1. Context

BalanceRehab started as a biomedical-engineering project (PFA) whose original plan relied on force
plates. Without access to one, the project explores a low-cost alternative for functional balance
follow-up in rehabilitation: an instrumented consumer balance board plus webcam-based posture
tracking. It is an educational research prototype, not a medical device, and its indicators are
estimates.

## 2. Test protocol

| Test | Board configuration | Visual conditions |
|---|---|---|
| Static | Removable support ring **installed**: the ring limits board tilt | eyes open / eyes closed |
| Dynamic | Support ring **removed**: the board can oscillate freely | eyes open / eyes closed |

A session lasts 30 s by default. The clinician confirms supervision and safety before recording.

## 3. Acquisition

### 3.1 Balance board (ESP32 + ultrasonic sensors)

- **Hardware:** four HC-SR04-type ultrasonic sensors fixed under the front, rear, left and right
  edges of a commercial balance board, pointing at the floor. An ESP32 reads them. Wiring and
  protocol are described in [`hardware/esp32_balance_board`](../hardware/esp32_balance_board/README.md).
- **Geometry:** the dimensioned drawing sheet below (front, side and top views, a section through
  the board and a detail of the foam cap over the wooden ring) is generated from the parametric
  CadQuery model in [`hardware/cad`](../hardware/cad/balance_board.py).

  ![Drawing sheet of the balance board](board-drawings.png)
- **Firmware** (`BalanceRehabBoard.ino`):
  - The four sensors are triggered one after another, 50 ms apart, to avoid acoustic cross-talk.
  - Echo timeout is 30 ms and readings outside 2–250 cm are flagged invalid.
  - Each channel is smoothed with an exponential moving average (α = 0.28).
  - One JSON line per cycle is sent over USB serial at 115200 baud. Because of the sequential
    reads, the effective rate is about **4–5 packets per second**.
  - With Wi-Fi settings, the same packets are also published over MQTT from a separate task. The
    board's timestamp, not the arrival time, is used in every calculation. If the board restarts
    during a session, the server keeps its clock moving forward.
- **Server** (`backend/app/services/serial_acquisition.py`):
  - A calibration of 1–10 s with the patient still defines a per-sensor baseline distance.
  - Each packet is converted to baseline-relative displacements and smoothed again (EMA, weight
    0.28 on the new value).
  - The two sway signals are computed as:

    ```
    AP = Δrear − Δfront        (cm, positive towards the front)
    ML = Δleft − Δright        (cm, positive towards the right)
    ```

  These are differences of edge heights, i.e. a **proxy for board tilt**. They are not a
  centre-of-pressure (CoP) measurement: the board's tilt depends on the patient's CoP, but also on
  its own mechanics.

  A packet with any sensor out of range keeps its raw readings but has no AP/ML value; it counts
  against sensor quality and never enters the sway signal. Packets are numbered and kept in a
  buffer that the web app reads by sequence number, so a recording contains every packet the board
  sent during the test, once.

- **Simulator** (`backend/app/services/board_simulator.py`): for demonstrations and tests, it
  serves the firmware's exact serial output over TCP. The backend opens it as a pyserial
  `socket://` URL, through the same code as the USB board. Board tilt on each axis follows an
  Ornstein–Uhlenbeck process (mean-reverting random walk, time constant 1.2 s), a common
  stochastic model of quiet standing (Collins & De Luca, 1993). Sensor noise (σ = 0.08 cm), sensor
  timeouts, the firmware EMA and the read timing are reproduced. It exercises the acquisition
  chain; it is not a model of any patient.

### 3.2 Webcam posture (MediaPipe)

The browser runs the MediaPipe Holistic landmarker (`frontend/src/webcam/`). From each frame's pose
landmarks, `poseMetrics.js` computes:

| Indicator | Definition | Unit |
|---|---|---|
| Trunk inclination | angle between the shoulder-midpoint → hip-midpoint segment and the vertical | ° |
| Shoulder asymmetry | vertical distance between the two shoulders | % of image height |
| Hip asymmetry | vertical distance between the two hips | % of image height |
| Body-centre deviation | horizontal offset of the shoulder/hip centre from the image centre | % of image width |

These are 2-D image measurements. They depend on camera placement and distance, and are not
calibrated to body dimensions.

## 4. Indicators

### 4.1 Board indicators (`backend/app/services/board_metrics.py`)

Distances are measured from the trial's mean position (Prieto et al., 1996): the valid AP and ML
values are first centred on their means. The live baseline is zeroed from a single packet when a
recording starts, so without this step the board's tilt at that instant would add a constant offset
to every distance and to the score. Path length, velocity and ellipse area do not depend on it.

For N samples with centred values APᵢ, MLᵢ and resultant sway rᵢ = √(APᵢ² + MLᵢ²):

| Indicator | Formula |
|---|---|
| Mean AP / ML sway | mean(\|AP\|), mean(\|ML\|) |
| Max AP / ML sway | max(\|AP\|), max(\|ML\|) |
| Mean / max / RMS resultant | mean(r), max(r), √mean(r²) |
| Path length | Σ ‖(APᵢ, MLᵢ) − (APᵢ₋₁, MLᵢ₋₁)‖ |
| Mean sway velocity | path length / recording duration (see [4.4](#44-standard-posturography-measures)) |
| 95 % ellipse area | π · k · √det(S), prediction ellipse (see [4.4](#44-standard-posturography-measures)) |
| Per-sample stability | clamp(100 − 10 · rᵢ, 0, 100), with r in cm |
| Board stability score | mean of per-sample stability |
| Instability events | excursions below a stability of 65; an event ends only when stability recovers above 70 (hysteresis) |
| Sensor quality | percentage of packets with all four sensors valid (packets with an invalid sensor are kept, without AP/ML) |

The penalty of 10 points per centimetre is a heuristic scale: 1 cm of mean excursion gives 90 and
3.5 cm gives 65. It was chosen so that plausible board tilts span the score range. It has not been
fitted to clinical data.

### 4.2 Posture score (`frontend/src/webcam/poseMetrics.js`, mirrored in `backend/app/services/posture_metrics.py`)

```
frame score   = clamp(100 − 2.1·trunk − 1.4·shoulder − 1.2·hip − 0.8·centre, 35, 99)
posture score = mean(frame scores)
```

### 4.3 Composite score and status (`backend/app/services/clinical_status.py`)

```
total balance score = 0.6 · board score + 0.4 · posture score   (webcam + board)
                    = posture score                              (webcam only)
                    = board score                                (board only)
```

Each saved session receives a status by comparing its score with the mean of the patient's last
three sessions under the **same protocol** (test type and visual condition):

| Status | Rule |
|---|---|
| Improving | at least 5 points above that mean |
| Declining | at least 5 points below that mean |
| Follow-up | otherwise, score below 65 |
| Stable | otherwise |

The weights, the 5-point trend threshold and the 65 follow-up threshold are design choices of this
prototype.

A patient's headline figures (latest score and status, trend since the first assessment, best and
worst scores, clinic averages and the score distribution) come from the **reference test**, static
with eyes open, when the patient has one. Eyes-closed and dynamic trials score lower by design, so
mixing them in would make every visit look like a dip. Sessions recorded in the Demo acquisition
mode (simulated signals) never enter a patient's figures or the clinic statistics, and their status
is computed only against other simulated sessions. Simulated rehabilitation runs are listed, labelled,
but likewise left out of every average and chart. Code: `reference_sessions` and `headline_session` in
`clinical_status.py`, mirrored by `referenceSessions` in `frontend/src/pages/patients/patientModel.js`.

### 4.4 Standard posturography measures

Three measures used across the posturography literature are computed from the board's AP/ML
signal. On this board they describe **board tilt, in cm**, not a centre-of-pressure displacement,
so their values cannot be compared with force-plate norms (see [7](#7-limitations)). They are meant
for comparisons within a patient, on this board.

**Mean sway velocity** (Prieto et al., 1996). The total length of the AP/ML path divided by the
duration of the recording:

```
v̄ = (1 / T) · Σᵢ √((APᵢ − APᵢ₋₁)² + (MLᵢ − MLᵢ₋₁)²)        (cm/s)
```

T is the time between the first and last valid samples, taken from the ESP32 timestamps.
Code: `compute_sway_velocity` in `board_metrics.py`, `swayVelocity` in `frontend/src/assessment/metrics.js`.
At 4–5 Hz and after two smoothing stages, the path between samples is shortened, so v̄ is
underestimated relative to a force plate ([7.1](#71-sampling-rate-and-frequency-content)).

**95 % ellipse area** (Prieto et al., 1996; Schubert & Kirchner, 2014). The area of the ellipse
expected to contain 95 % of the AP/ML points. It is usually called the "95 % confidence ellipse",
but Schubert and Kirchner showed that the term has been used for different formulas, which makes
published areas hard to compare. A true confidence ellipse describes the uncertainty of the *mean*
and shrinks as the recording gets longer, so they recommend the **prediction ellipse**, which is
what is computed here. With S the sample covariance matrix of (AP, ML) (n − 1 denominator) and n
valid samples:

```
A₉₅ = π · k · √det(S) = π · k · √(s²_AP · s²_ML − s²_AP,ML)        (cm²)

k   = 2(n − 1)(n + 1) / (n(n − 2)) · F₀.₉₅(2, n − 2)
```

F₀.₉₅(2, m) has a closed form, m/2 · (0.05^(−2/m) − 1), so no statistics library is needed. As n
grows, k tends to χ²₀.₉₅,₂ = 5.991, the factor of the large-sample formula π · 5.991 · √det(S). For
a 30 s test at about 4.5 Hz (n ≈ 135), k ≈ 6.2, i.e. 3–4 % above the large-sample value. The
semi-axes are √(k · λ₁) and √(k · λ₂), where λ₁ and λ₂ are the eigenvalues of S. The ellipse is
drawn on the sway trajectory, in the application and in the PDF report. At least 3 valid samples
are required. Code: `compute_ellipse_area_95` and `prediction_ellipse_factor` in `board_metrics.py`,
`predictionEllipse` in `frontend/src/analysis/predictionEllipse.js`. The tests in
`backend/tests/test_board_metrics.py` check k against F tables and the χ² limit, and the area
against a closed-form case.

**Romberg quotient** (Kapteyn et al., 1983; Scoppa et al., 2013). The ratio of a measure with the
eyes closed to the same measure with the eyes open:

```
RQ = measure(eyes closed) / measure(eyes open)
```

It is computed on the ellipse area and on the mean velocity. A quotient above 1 means that sway
increases when vision is removed, i.e. the patient relies on vision to stand still. The two trials
must be recorded in the same visit, with the same test type (static or dynamic). The application
pairs a session with the nearest session of the same patient and test type, with the opposite
visual condition, recorded within 24 hours; simulated recordings are only paired with each other.
The quotient is not stored, because it depends on two sessions. It is shown in the assessment
report and the PDF, with the date of the paired trial. Code: `frontend/src/assessment/romberg.js`.
Every visit of the demo clinic records an eyes-closed trial right after the eyes-open trial, so the
quotient can be followed across visits (section 5).

**Visit summary** (page 2 of the PDF report). When a visit has at least two board trials, the report
places them side by side, as clinical posturography platforms do: support ring installed or removed,
eyes open or closed. For each condition it takes the trial nearest to the reported one, within 24
hours. All traces share one scale. The "change" columns are plain ratios of the ellipse area and of
the mean velocity between two conditions. They are **not** the somatosensory, visual and vestibular
percentages of a sensory organization test: those also need trials with misleading visual
surroundings (optokinetic or sway-referenced), and reference values that do not exist for this board.
Code: `frontend/src/assessment/visitTrials.js` and `frontend/src/report/visitPage.js`.

**Why no frequency-domain measures.** Mean and median power frequency, band powers and the dominant
frequency are not computed. The two EMA stages remove most of the signal above about 0.2 Hz, and
motion faster than the Nyquist frequency (2–2.5 Hz) is aliased into the band that remains. Packet
timing is irregular, and a 30 s test gives about 135 samples. A spectrum computed from this signal
would mostly describe the filters, not the patient. Section [7.1](#71-sampling-rate-and-frequency-content)
gives the numbers and the hardware changes that would make these measures meaningful.

### 4.5 Rehabilitation exercises (`frontend/src/pages/rehabilitation/engine/`)

The nine exercises read the webcam pose through one measure. The body centre is the hip and
shoulder midpoint, relative to the patient's own position at the start of the run and scaled so a
normal lean reaches the field edge. The hands are the index fingertips, mirrored like the video.
The squat depth is the drop of the hips as a share of the standing hip-to-ankle height (a front-facing
camera barely sees the knee bend; the knee angle is only a fallback for a side view).

Every exercise is scored with the same rule:

    score = Success × (0.6 + 0.4 × Quality / 100)

Success (0-100 %) is the share of the task completed: targets held, gates or turns passed at the
right time, targets touched, balloons popped with the right hand, squats that reached the depth
line and stood back up, walls the whole avatar passed, or time held in the required posture. Zero
success gives zero. Quality is the mean of the exercise's quality indicators, each with one
meaning everywhere:

| Indicator | 100 | 0 | Used by |
|---|---|---|---|
| Accuracy | on the moving target | no closer than a body standing still at its start | weight shift, path, maze |
| Stability (RMS drift of the body centre) | no drift | 0.25 of the field | stillness, reach, balloons, squat (sideways only), single leg |
| Smoothness (speed coefficient of variation, while moving, at least 3 s) | constant speed | CV of 1 | path, maze, squat |
| Reaction (task shown to first contact) | 0.4 s or less | the task's time limit | weight shift, reach, balloons, obstacles |

Targets, gates and gaps are placed farther from the start position than their own size plus a
margin for natural sway, so a patient who does not engage scores near 0. Units that go by while the
patient is out of view are not counted either way. The difficulty levels change what is asked
(distances, hold times, time limits, target sizes, tempo, gap width, stance); they are listed in
`levels.js` and stated to the patient before the run. The suggested level follows the patient's last
measured runs of the exercise: up after two runs in a row at 78 or more at the current level, down
after a run below 45.

These are heuristic training indicators, said so in the review, not clinical measurements. They are
tested with a scripted patient (`follower.js`) that reacts after 0.35 s, moves at a limited speed and
sways more with a narrow stance, on one foot, squatting or leaning: engaged runs score 75 or more at
the introductory level, the advanced level costs it points, and a patient who stands still scores 5
or less.

## 5. Demo clinic (`backend/app/services/demo_data.py`)

The demo database is a clinic of 11 fictional patients, each with a written profile (pathology,
clinical goal, notes) and a course over a 1 to 12 week programme: improving, stable or declining,
plus one patient admitted the previous week. The README lists them. Visits are spread evenly over
the programme, one or two a week, and the last one falls within the three days before the data is
generated.

Each visit records:
- a static eyes-open trial, whose score follows the patient's trajectory plus day-to-day noise;
- an eyes-closed trial 3 to 6 minutes later. Its 95 % ellipse area is the eyes-open area times the
  patient's Romberg quotient for that point of the programme, with a log-normal spread of 12 %. The
  profiles set the quotients from the clinical picture: high and rising with proprioceptive loss
  (diabetic neuropathy), high then falling with vestibular compensation, close to 1 in cerebellar
  ataxia;
- from the point a patient is ready, a dynamic trial (support ring removed) whose ellipse area is
  1.8 times the eyes-open area.

Sessions are not written as summary numbers. For each trial the generator produces **raw signals**:
- board AP/ML at the firmware's packet timing (one packet every 205-245 ms, about 4.5 Hz), as two
  noise-driven damped oscillators near the patient's sway frequency (0.1-0.18 Hz, damping 0.6),
  passed through the two EMA stages of the real chain (section 3.1). Each axis is scaled to the
  patient's signature (medial-lateral after stroke, anterior-posterior in Parkinson's disease) and
  the pair to the target mean resultant sway. About 1 % of packets have an out-of-range sensor and
  carry no sway, as on the board;
- webcam posture indicators at 5 Hz, as slowly drifting values around per-trial means.

Every stored indicator is then computed from those samples with the functions that process live
recordings (sections 4.1-4.3), so the plots and numbers in the application always describe the same
signals.

Rehabilitation sessions follow each patient's programme of two or three exercises suited to the
pathology, one to three times a week. An exercise starts at the introductory level, moves up after
two runs scoring 78 or more at its level and back down after a run below 45. Run scores follow the
patient's balance at that date, the difficulty, a small learning effect and noise. Each run is then
split into a Quality that tracks the patient's ability and the Success it implies (rounded to whole
targets for the target exercises), and the stored score is recomputed from them with the formula of
section 4.5, so every stored run is one the app can produce.

The random seed is fixed, so the clinic is reproducible; only the dates follow the day it is
generated. It is loaded on first start, or on demand with `python -m app.services.demo_data --reset`.
The offline snapshot of the web app is recorded from the same generator
(`backend/scripts/export_offline_snapshot.py`). All demo records are flagged `is_demo` and labelled
as such in the interface.

## 6. Machine-learning pipeline (`backend/app/services/fall_risk_model.py`)

- **Model:** Random Forest (200 trees, balanced class weights).
- **Features:** the 14 raw indicators of section 4 (AP/ML/resultant sway statistics, path length,
  velocity, events, trunk inclination, asymmetries, body-centre deviation).
- **Data:** only sessions with a complete feature vector are used, which excludes webcam-only
  sessions (no board data).
- **Label:** `elevated_risk = total balance score < 65`.

This label is heuristic, not a clinical outcome such as a recorded fall. Because the score is itself
computed from the same indicators, a classifier can only rediscover the rule. Its held-out accuracy
would therefore measure the pipeline's plumbing, not anything clinically meaningful, and it is
deliberately not reported. What the component demonstrates is:
- a working pipeline (feature extraction, training, persistence, inference);
- which indicators it relies on (feature importances).

It can be retrained on clinician-confirmed outcomes without code changes.

## 7. Limitations

- **Tilt proxy, not CoP.** Ultrasonic edge distances measure board tilt, not where the pressure is
  applied. Board mechanics, floor reflections and sensor noise all enter the signal.
- **Low sampling rate and heavy smoothing.** The board delivers about 4–5 samples per second, and the
  signal is smoothed twice. See [7.1](#71-sampling-rate-and-frequency-content) for what this rules out.
- **Uncalibrated webcam measures.** They are 2-D, sensitive to camera position, clothing and lighting.
- **Uncalibrated thresholds.** Every score formula, weight and threshold is heuristic. There is no
  normative data.
- **Forward and backward lean from a front camera.** The exercises read it from the height of the
  body centre above the standing foot, which a front-facing camera sees poorly; sideways movement is
  measured far more reliably.
- **No frequency-domain measures.** Spectral measures are deliberately left out; see
  [4.4](#44-standard-posturography-measures) and [7.1](#71-sampling-rate-and-frequency-content).
- **No norms for the standard measures.** The ellipse area, mean velocity and Romberg quotient follow
  the published definitions, but they are computed on board tilt. They support comparisons within
  a patient, not against force-plate reference values.

### 7.1 Sampling rate and frequency content

**Where the rate comes from.** The firmware reads the four sensors one after another and waits
50 ms after each read, to keep one sensor's echo from reaching the next. Each cycle therefore takes
at least 200 ms plus the echo times. A sensor that returns no echo adds up to 30 ms (its timeout).
The resulting rate is about **4–5 Hz** and varies slightly from cycle to cycle. The
`SAMPLE_INTERVAL_MS = 100` constant is only a lower bound and never limits the rate in practice.
Posturography platforms typically sample at 25–100 Hz.

**What limits frequency content.** At 4–5 Hz the Nyquist frequency is 2–2.5 Hz, but the two
smoothing stages cut much lower. Each is an exponential moving average (α = 0.28) applied once per
packet: one in the firmware and one on the server. Their combined response at 4.5 Hz is:

| Frequency | Remaining amplitude (one filter) | Remaining amplitude (both filters) |
|---|---|---|
| −3 dB point | 0.24 Hz | 0.15 Hz |
| 0.5 Hz | 43 % | 19 % |
| 1 Hz | 25 % | 6 % |

The stored AP/ML signal therefore describes sway slower than about 0.2 Hz. Faster corrections are
largely removed before any indicator is computed.

**Consequences for frequency-domain measures.** These are the spectral measures used in
posturography: mean and median power frequency, band powers, and dominant frequency. None of them
can be computed meaningfully from the current signal:

- **Bias.** The spectrum above about 0.2 Hz is shaped by the filters, not by the patient. Mean and
  median power frequency would be pulled toward the filter cut-off and would change little between
  patients or conditions.
- **Missing bands.** Bands usually linked to faster postural corrections, roughly above 0.5–1 Hz, are
  attenuated below the noise floor. Anything above 2–2.5 Hz is not observable at all. That includes
  the 4–6 Hz range of parkinsonian tremor.
- **Aliasing.** Each ultrasonic reading is an instantaneous sample, with no analog anti-aliasing
  filter. Motion faster than the Nyquist frequency folds into the low-frequency band before the
  digital smoothing is applied, and cannot be separated from real slow sway afterwards.
- **Irregular timing.** The interval between packets varies. A spectral estimate would first need
  resampling onto a uniform time grid, using the ESP32 timestamps.
- **Short records.** A 30 s test at 4.5 Hz gives about 135 samples. Averaged spectral estimates
  (e.g. Welch) would have few segments and a high variance.

**Consequences for time-domain measures.** Path length and mean velocity are also affected, because
the path is measured between few, smoothed points. Both are underestimated relative to a force
plate. They remain usable for comparing sessions recorded with this same board, but not against
published norms.

**What would lift the limitation:**
1. Shorten or interleave the sensor reads. At the board's height above the floor, an echo returns in
   well under a millisecond, so the 50 ms gap is very conservative. The target is at least 20 Hz.
2. Keep a single, deliberately chosen low-pass stage (for example a 5 Hz cut-off, as common in
   posturography), or store raw readings and filter them offline.
3. Timestamp each read. Then check the achieved rate and bandwidth with the bench test in section 8.

## 8. Validation plan

1. **Bench test.** Tilt the board to known angles, measured with an inclinometer. Estimate:
   - the linearity and resolution of the AP/ML proxy;
   - the noise floor with the board at rest;
   - the achieved sampling rate and the frequency response, by tilting the board periodically at
     known frequencies (see 7.1).
2. **Concurrent validity.** Record healthy volunteers simultaneously on the board and on a force
   plate, across the four protocol conditions. Compare sway amplitude and velocity with intraclass
   correlation (ICC) and Bland–Altman analysis.
3. **Test–retest reliability.** Repeat sessions on separate days and compute the ICC and the minimal
   detectable change.
4. **Clinical labels.** Replace the heuristic label of section 6 with clinician-assessed outcomes
   (e.g. Berg Balance Scale bands or recorded falls) before interpreting any model output.

## References

- Collins JJ, De Luca CJ. Open-loop and closed-loop control of posture: a random-walk analysis of
  center-of-pressure trajectories. *Exp Brain Res.* 1993;95(2):308–318. PMID 8224055.
- Kapteyn TS, Bles W, Njiokiktjien CJ, Kodde L, Massen CH, Mol JM. Standardization in platform
  stabilometry being a part of posturography. *Agressologie.* 1983;24(7):321–326. PMID 6638321.
- Prieto TE, Myklebust JB, Hoffmann RG, Lovett EG, Myklebust BM. Measures of postural steadiness:
  differences between healthy young and elderly adults. *IEEE Trans Biomed Eng.* 1996;43(9):956–966.
  PMID 9214811.
- Schubert P, Kirchner M. Ellipse area calculations and their applicability in posturography.
  *Gait Posture.* 2014;39(1):518–522. PMID 24091249.
- Scoppa F, Capra R, Gallamini M, Shiffer R. Clinical stabilometry standardization: basic
  definitions – acquisition interval – sampling frequency. *Gait Posture.* 2013;37(2):290–292.
  PMID 22889928.
