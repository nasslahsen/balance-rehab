import { buildResults, compositeScore } from "../metrics.js";
import { BoardStream } from "./boardStream.js";
import { WebcamAssessmentSource } from "./WebcamAssessmentSource.js";

export class CombinedAssessmentSource {
  constructor() {
    this.webcam = new WebcamAssessmentSource();
    this.board = new BoardStream();
  }

  async start() {
    await this.board.open();
    try {
      await this.webcam.start();
    } catch (error) {
      this.board.close();
      throw error;
    }
  }

  getStream() {
    return this.webcam.getStream();
  }

  beginRecording() {
    this.webcam.beginRecording();
    this.board.beginRecording();
  }

  previewPose(metrics) {
    this.webcam.previewPose(metrics);
  }

  recordPose(metrics, seconds) {
    this.webcam.recordPose(metrics, seconds);
  }

  getFrame() {
    const webcam = this.webcam.getFrame();
    const board = this.board.frame();
    return {
      ...board,
      balance: compositeScore(board.boardStability, webcam.posture),
      posture: webcam.posture,
      trunkInclination: webcam.trunkInclination,
      unit: "cm",
    };
  }

  getResults() {
    return buildResults({ acquisitionMode: "combined", sensorSamples: this.board.samples, postureSamples: this.webcam.samples });
  }

  stop() {
    this.board.close();
    this.webcam.stop();
  }
}
