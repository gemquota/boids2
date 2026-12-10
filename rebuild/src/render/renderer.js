const COLORS = ["#102f49", "#b99b65", "#397b66", "#b18a4e", "#286b57", "#87959a"];
export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false }); if (!ctx) throw new Error("2D canvas unavailable");
  function resize() { const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function draw(state, camera, showGrid = false) {
    const w = innerWidth, h = innerHeight, world = state.world, cell = Math.min(w / world.width, h / world.height) * camera.zoom;
    ctx.fillStyle = "#061016"; ctx.fillRect(0, 0, w, h);
    const ox = w / 2 - (world.width * cell) / 2 - camera.x * camera.zoom, oy = h / 2 - (world.height * cell) / 2 - camera.y * camera.zoom;
    for (let y = 0; y < world.height; y++) for (let x = 0; x < world.width; x++) {
      const i = y * world.width + x, e = world.elevation[i], m = world.moisture[i];
      ctx.fillStyle = COLORS[world.biome[i]];
      if (e > .015 && e < .13) ctx.fillStyle = "#c5ad79";
      ctx.globalAlpha = .72 + m * .28; ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell + .25), Math.ceil(cell + .25)); ctx.globalAlpha = 1;
      if (showGrid && cell > 3) { ctx.strokeStyle = "#d7eee01a"; ctx.strokeRect(ox + x * cell, oy + y * cell, cell, cell); }
    }
    ctx.fillStyle = "#d9e8e4"; ctx.font = "10px ui-monospace,monospace"; ctx.fillText("SEED " + state.seed + "  /  " + world.width + " × " + world.height, 16, h - 20);
  }
  resize(); addEventListener("resize", resize);
  return { draw, resize };
}