export interface TelemetrySnapshot {
  fps: number;
  inferenceLatencyMs: number;
  confidence: number;
  framesProcessed: number;
  framesDropped: number;
  source: string;
}

export class Telemetry {
  private lastFrameAt = 0;
  private fps = 0;
  private framesProcessed = 0;
  private framesDropped = 0;
  private inferenceLatencyMs = 0;
  private confidence = 0;
  private source = 'idle';

  public frame(timestamp: number): void {
    if (this.lastFrameAt > 0) {
      const delta = timestamp - this.lastFrameAt;
      if (delta > 0) this.fps = 1000 / delta;
    }
    this.lastFrameAt = timestamp;
    this.framesProcessed += 1;
  }

  public dropped(): void {
    this.framesDropped += 1;
  }

  public updateInference(latencyMs: number): void {
    this.inferenceLatencyMs = latencyMs;
  }

  public updateConfidence(confidence: number): void {
    this.confidence = confidence;
  }

  public updateSource(source: string): void {
    this.source = source;
  }

  public snapshot(): TelemetrySnapshot {
    return {
      fps: this.fps,
      inferenceLatencyMs: this.inferenceLatencyMs,
      confidence: this.confidence,
      framesProcessed: this.framesProcessed,
      framesDropped: this.framesDropped,
      source: this.source,
    };
  }
}
