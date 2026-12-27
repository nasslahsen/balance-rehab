/** Why an acquisition source could not start; `code` selects the localized message. */
export class SourceError extends Error {
  constructor(code) {
    super(code);
    this.name = "SourceError";
    this.code = code;
  }
}
