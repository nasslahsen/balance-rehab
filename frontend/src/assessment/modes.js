export const ACQUISITION_MODES = ["webcam", "demo", "board", "combined"];

export const DEFAULT_ACQUISITION_MODE = "webcam";

export function usesWebcam(mode) {
  return mode === "webcam" || mode === "combined";
}

export function usesBoard(mode) {
  return mode === "board" || mode === "combined";
}

export function isSimulated(mode) {
  return mode === "demo";
}
