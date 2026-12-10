import { hash2 } from "../core/rng.js";
const smooth = t => t * t * (3 - 2 * t);
function noise(x, y, scale, seed) {
  const gx = x / scale, gy = y / scale, ix = Math.floor(gx), iy = Math.floor(gy), fx = smooth(gx - ix), fy = smooth(gy - iy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
export function generateWorld({ seed = 1, width = 100, height = 100 } = {}) {
  const elevation = new Float32Array(width * height), moisture = new Float32Array(width * height), temperature = new Float32Array(width * height), biome = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, edge = Math.min(x / width, y / height, (width - 1 - x) / width, (height - 1 - y) / height);
    const broad = noise(x, y, Math.max(width, height) * .48, seed), detail = noise(x, y, 13, seed ^ 0x9e3779b9), ridge = noise(x, y, 31, seed ^ 0x85ebca6b);
    const coast = (edge - .12) * 2.8;
    const h = broad * .58 + detail * .2 + ridge * .12 + coast - .43;
    elevation[i] = h;
    moisture[i] = Math.max(0, Math.min(1, noise(x, y, 27, seed ^ 0xc2b2ae35) * .72 + (1 - Math.abs(h)) * .2));
    temperature[i] = Math.max(0, Math.min(1, 1 - Math.abs(y / height - .5) * 1.45 - Math.max(0, h) * .4));
    biome[i] = h < -.035 ? 0 : h < .015 ? 1 : temperature[i] > .68 && moisture[i] > .58 ? 4 : moisture[i] < .25 ? 3 : h > .42 ? 5 : 2;
  }
  return { seed: seed >>> 0, width, height, elevation, moisture, temperature, biome };
}