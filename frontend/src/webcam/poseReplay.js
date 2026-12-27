import { BODY_SCALE, HAND_SCALE } from "../pages/rehabilitation/engine/control.js";
import { IDLE_CUE, createFollower } from "../pages/rehabilitation/engine/follower.js";
import { webcamVideoConstraints } from "./webcamConfig.js";

/**
 * Pose replay: a scripted body in place of the webcam and MediaPipe, for machines without a camera
 * (demos, automated browser tests). The scripted landmarks go through the same posture metrics,
 * exercise engine and scoring as live tracking; only the camera image and the landmark detection
 * are replaced. Open the app with:
 * - ?pose=replay: a fixed 24 s routine (sway, weight shifts, arm raises, a squat, a lifted foot);
 * - ?pose=engaged: a patient who does what the running exercise asks (see setReplayCue);
 * - ?pose=idle: a patient who stands still and ignores the exercise.
 */

const LANDMARK_COUNT = 33;
const VISIBILITY = 0.95;
const FRAME_SIZE = { width: 640, height: 480 };
const MODES = new Set(["replay", "engaged", "idle"]);

// Standing posture of the scripted body, in normalised image coordinates.
const BASE = { shoulderY: 0.33, hipY: 0.56, kneeY: 0.73, ankleY: 0.9, footY: 0.93 };
const FOOT_LIFT = 0.05;

let replayCue = IDLE_CUE;

/** The exercise publishes what it asks for; the engaged replay follows it. */
export function setReplayCue(cue) {
  replayCue = cue ?? IDLE_CUE;
}

export function poseReplayMode() {
  try {
    const mode = new URLSearchParams(window.location.search).get("pose");
    return MODES.has(mode) ? mode : null;
  } catch {
    return null;
  }
}

export function poseReplayEnabled() {
  return poseReplayMode() != null;
}

/** The camera stream, or a plain canvas stream when replay is on. */
export async function requestCameraStream() {
  if (poseReplayEnabled()) return replayCameraStream();
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("mediaDevices unavailable"), { name: "NotFoundError" });
  return navigator.mediaDevices.getUserMedia({ video: webcamVideoConstraints, audio: false });
}

function replayCameraStream() {
  const canvas = document.createElement("canvas");
  canvas.width = FRAME_SIZE.width;
  canvas.height = FRAME_SIZE.height;
  const context = canvas.getContext("2d");
  const paint = () => {
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#3a4250");
    gradient.addColorStop(1, "#1a2230");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  };
  paint();
  const stream = canvas.captureStream(15);
  const timer = window.setInterval(paint, 1000 / 15);
  const [track] = stream.getVideoTracks();
  const stopTrack = track.stop.bind(track);
  track.stop = () => {
    window.clearInterval(timer);
    stopTrack();
  };
  return stream;
}

/**
 * Landmarks (MediaPipe pose indices, normalized image coordinates) of a person standing in front
 * of the camera at `timeMs`. A slow sway runs throughout; on a 24 s cycle the script also shifts
 * weight left and right, raises each arm, squats and lifts one foot, so every exercise sees movement.
 */
export function replayLandmarks(timeMs) {
  const t = timeMs / 1000;
  const phase = (t % 24) / 24;
  const sway = 0.006 * Math.sin(2 * Math.PI * 0.15 * t) + 0.004 * Math.sin(2 * Math.PI * 0.27 * t + 1);
  const shift = phase < 0.33 ? 0.07 * Math.sin((2 * Math.PI * phase) / 0.33) : 0;
  const squat = phase >= 0.5 && phase < 0.67 ? 0.06 * Math.sin((Math.PI * (phase - 0.5)) / 0.17) : 0;
  const footLift = phase >= 0.75 && phase < 0.92 ? 0.05 : 0;
  const leftReach = phase >= 0.33 && phase < 0.42 ? Math.sin((Math.PI * (phase - 0.33)) / 0.09) : 0;
  const rightReach = phase >= 0.42 && phase < 0.5 ? Math.sin((Math.PI * (phase - 0.42)) / 0.08) : 0;

  const hipX = 0.5 + 0.5 * (sway + shift);
  const shoulderX = 0.5 + sway + shift;
  const hipY = 0.56 + squat;
  const shoulderY = 0.33 + squat * 0.8;
  const kneeY = 0.73 + squat * 0.4;

  // MediaPipe's "left" is the person's left, which appears on the right of an unmirrored image.
  const points = new Array(LANDMARK_COUNT);
  const set = (index, x, y) => {
    points[index] = { x, y, z: 0, visibility: VISIBILITY };
  };
  set(0, shoulderX, shoulderY - 0.13);
  for (let index = 1; index <= 10; index += 1) set(index, shoulderX + (index % 2 ? 0.015 : -0.015), shoulderY - 0.14 + (index > 8 ? 0.03 : 0));
  set(11, shoulderX + 0.08, shoulderY);
  set(12, shoulderX - 0.08, shoulderY);
  set(13, shoulderX + 0.11, shoulderY + 0.12 - leftReach * 0.2);
  set(14, shoulderX - 0.11, shoulderY + 0.12 - rightReach * 0.2);
  set(15, shoulderX + 0.12 + leftReach * 0.06, shoulderY + 0.23 - leftReach * 0.42);
  set(16, shoulderX - 0.12 - rightReach * 0.06, shoulderY + 0.23 - rightReach * 0.42);
  for (const [index, wrist] of [[17, 15], [19, 15], [21, 15], [18, 16], [20, 16], [22, 16]]) set(index, points[wrist].x, points[wrist].y + 0.02);
  set(23, hipX + 0.06, hipY);
  set(24, hipX - 0.06, hipY);
  set(25, hipX + 0.06, kneeY - footLift * 0.6);
  set(26, hipX - 0.06, kneeY);
  set(27, 0.56, 0.9 - footLift);
  set(28, 0.44, 0.9);
  set(29, 0.555, 0.92 - footLift);
  set(30, 0.445, 0.92);
  set(31, 0.575, 0.93 - footLift);
  set(32, 0.425, 0.93);
  return points;
}

/**
 * Landmarks of a body in the posture the exercise engine reads as `control` (body centre in
 * field units relative to the start position, hands in field units, squat depth as a share of
 * the leg height, a lifted foot, the stance). It inverts engine/control.js.
 */
export function landmarksForControl(control) {
  const body = control.body ?? { x: 0, y: 0 };
  const legHeight = BASE.ankleY - BASE.hipY;
  const dx = -body.x / BODY_SCALE.ml;
  // A forward or backward lean moves the shoulders (the body centre is the hip and shoulder
  // midpoint); a squat lowers hips and shoulders together.
  const drop = control.squatDepth * legHeight;
  const centreX = 0.5 + dx;
  const shoulderY = BASE.shoulderY - (2 * body.y) / BODY_SCALE.ap + drop;
  const hipY = BASE.hipY + drop;
  const lift = control.footLifted ? FOOT_LIFT : 0;
  const ankleSpread = control.feetTogether ? 0.03 : 0.06;
  const fromField = (point) => ({ x: 0.5 - point.x / HAND_SCALE, y: 0.5 - point.y / HAND_SCALE });

  const points = new Array(LANDMARK_COUNT);
  const set = (index, x, y) => {
    points[index] = { x, y, z: 0, visibility: VISIBILITY };
  };
  set(0, centreX, shoulderY - 0.13);
  for (let index = 1; index <= 10; index += 1) set(index, centreX + (index % 2 ? 0.015 : -0.015), shoulderY - 0.14 + (index > 8 ? 0.03 : 0));
  // MediaPipe's "left" is the person's left, which appears on the right of an unmirrored image.
  set(11, centreX + 0.08, shoulderY);
  set(12, centreX - 0.08, shoulderY);
  for (const [side, shoulder, elbow, wrist, fingers] of [["left", 11, 13, 15, [17, 19, 21]], ["right", 12, 14, 16, [18, 20, 22]]]) {
    const hand = fromField(control.hands[side]);
    set(wrist, hand.x, hand.y + 0.02);
    set(elbow, (points[shoulder].x + hand.x) / 2, (points[shoulder].y + hand.y) / 2);
    for (const finger of fingers) set(finger, hand.x, hand.y);
  }
  set(23, centreX + 0.06, hipY);
  set(24, centreX - 0.06, hipY);
  set(25, centreX + 0.06, (hipY + BASE.ankleY - lift) / 2);
  set(26, centreX - 0.06, (hipY + BASE.ankleY) / 2);
  set(27, 0.5 + ankleSpread, BASE.ankleY - lift);
  set(28, 0.5 - ankleSpread, BASE.ankleY);
  set(29, 0.5 + ankleSpread - 0.005, BASE.ankleY + 0.02 - lift);
  set(30, 0.5 - ankleSpread + 0.005, BASE.ankleY + 0.02);
  set(31, 0.5 + ankleSpread + 0.015, BASE.footY - lift);
  set(32, 0.5 - ankleSpread - 0.015, BASE.footY);
  return points;
}

/** Stands in for HolisticLandmarker.detectForVideo. */
export function createReplayLandmarker(mode = poseReplayMode()) {
  const follower = createFollower();
  const landmarksAt = (timestamp) => {
    if (mode === "replay") return replayLandmarks(timestamp);
    return landmarksForControl(follower.step(mode === "engaged" ? replayCue : IDLE_CUE, timestamp / 1000));
  };
  return {
    detectForVideo: (_video, timestamp) => ({ poseLandmarks: [landmarksAt(timestamp)] }),
    close: () => {},
  };
}
