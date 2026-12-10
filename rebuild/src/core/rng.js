export function createRng(seed = 1) {
  let state = seed >>> 0;
  return {
    nextUint() { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; },
    next() { return this.nextUint() / 4294967296; },
    range(min, max) { return min + (max - min) * this.next(); },
    int(min, maxExclusive) { return min + Math.floor(this.next() * (maxExclusive - min)); }
  };
}
export function hash2(x, y, seed) { let h = Math.imul(x | 0, 0x1f1f1f1f) ^ Math.imul(y | 0, 0x5f356495) ^ (seed >>> 0); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }