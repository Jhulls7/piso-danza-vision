export class LatencyOffset {
  private milliseconds: number;

  public constructor(milliseconds = 0) {
    this.milliseconds = milliseconds;
  }

  public get(): number {
    return this.milliseconds;
  }

  public set(milliseconds: number): void {
    this.milliseconds = Math.max(-400, Math.min(400, milliseconds));
  }

  public adjust(timestampMs: number): number {
    return timestampMs + this.milliseconds;
  }
}
