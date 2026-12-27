import { buildResults } from "../metrics.js";
import { BoardStream } from "./boardStream.js";

export class BoardAssessmentSource {
  constructor() {
    this.board = new BoardStream();
  }

  start() {
    return this.board.open();
  }

  getStream() {
    return null;
  }

  beginRecording() {
    this.board.beginRecording();
  }

  getFrame() {
    const board = this.board.frame();
    return { ...board, balance: board.boardStability, posture: null, trunkInclination: null, unit: "cm" };
  }

  getResults() {
    return buildResults({ acquisitionMode: "board", sensorSamples: this.board.samples });
  }

  stop() {
    this.board.close();
  }
}
