export class FixedClock {
  constructor({ stepSeconds = 1 / 30, maxCatchUp = 5, onStep }) { this.stepSeconds = stepSeconds; this.maxCatchUp = maxCatchUp; this.onStep = onStep; this.accumulator = 0; this.tick = 0; this.speed = 1; this.paused = false; this.last = 0; }
  advance(nowMs) {
    if (!this.last) { this.last = nowMs; return 0; }
    const elapsed = Math.min((nowMs - this.last) / 1000, 0.25); this.last = nowMs;
    if (this.paused) return 0;
    this.accumulator += elapsed * this.speed; let count = 0;
    while (this.accumulator >= this.stepSeconds && count < this.maxCatchUp) { this.onStep(this.stepSeconds, this.tick); this.tick++; this.accumulator -= this.stepSeconds; count++; }
    if (count === this.maxCatchUp) this.accumulator = Math.min(this.accumulator, this.stepSeconds);
    return count;
  }
  singleStep() { this.onStep(this.stepSeconds, this.tick); this.tick++; }
  reset() { this.accumulator = 0; this.tick = 0; this.last = 0; }
}