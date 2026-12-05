// The errors the Gym Coach import throws. The message is the code alone: never the key, the URL or the response.
export type GymErrorCode = "unauthorized" | "rate_limited" | "offline" | "bad_payload" | `http_${number}`;

export class GymError extends Error {
  readonly code: GymErrorCode;
  constructor(code: GymErrorCode) {
    super(code);
    this.name = "GymError";
    this.code = code;
  }
}
