import { BoardAssessmentSource } from "./BoardAssessmentSource.js";
import { CombinedAssessmentSource } from "./CombinedAssessmentSource.js";
import { DemoAssessmentSource } from "./DemoAssessmentSource.js";
import { WebcamAssessmentSource } from "./WebcamAssessmentSource.js";

const SOURCES = {
  webcam: WebcamAssessmentSource,
  demo: DemoAssessmentSource,
  board: BoardAssessmentSource,
  combined: CombinedAssessmentSource,
};

/**
 * Every source exposes start(), getStream(), beginRecording(), getFrame(seconds),
 * getResults(seconds) and stop(); webcam-based sources also take previewPose(metrics) and
 * recordPose(metrics, seconds) from the MediaPipe loop.
 */
export function createAssessmentSource(config) {
  const Source = SOURCES[config.acquisitionMode];
  return new Source(config);
}
