// O(S) DPR-aware history chart renderer (with hover inspection & dual overlays) + neural topology graph.
import { averageHistory, historySeries } from "./history.js";

export const AVAILABLE_CHART_METRICS = Object.freeze([
  { key: "population", label: "Living population", color: "#76e3c5" },
  { key: "activeFusions", label: "Active fusions", color: "#00d9ff" },
  { key: "fusionEvents", label: "Cumulative fusion events", color: "#9c8cff" },
  { key: "injured", label: "Injured organisms", color: "#e99a73" },
  { key: "kills", label: "Cumulative kills", color: "#ff6f7b" },
  { key: "biomass", label: "Plant energy biomass", color: "#b4d78c" },
  { key: "plantCount", label: "Plant count", color: "#6ee07f" },
  { key: "meanEnergy", label: "Mean organism energy", color: "#f3d26b" },
  { key: "meanHealth", label: "Mean health", color: "#5de09c" },
  { key: "meanColdStress", label: "Mean cold stress", color: "#7eb8ff" },
  { key: "meanPlantGrowth", label: "Mean plant growth trait", color: "#9fcb83" },
  { key: "meanAttack", label: "Mean attack trait", color: "#e8c26f" },
  { key: "meanDefense", label: "Mean defense trait", color: "#6fb7e8" },
  { key: "meanSpeed", label: "Mean speed trait", color: "#9ef0d2" },
  { key: "species", label: "Active species", color: "#d59eff" },
  { key: "sporeCount", label: "Drifting spores", color: "#c9edb0" },
  { key: "energyTotal", label: "Total energy spent", color: "#ffb285" }
]);

const METRIC_META = new Map(AVAILABLE_CHART_METRICS.map(m => [m.key, m]));

function ensureCanvasDpr(canvas, logicalH = 90) {
  const dpr = Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, 2);
  const cssW = Math.max(180, Math.floor(canvas.clientWidth || canvas.width || 240));
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(logicalH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w: cssW, h: logicalH };
}

export function renderHistoryChart(canvas, history, primaryKey, {
  secondaryKey = "",
  hoverRatio = null,
  height = 96
} = {}) {
  if (!canvas || !history) return null;
  const { g, w, h } = ensureCanvasDpr(canvas, height);
  g.clearRect(0, 0, w, h);

  const data = historySeries(history, primaryKey);
  const meta = METRIC_META.get(primaryKey) || { label: primaryKey.toUpperCase(), color: "#76e3c5" };

  if (!data.length) {
    g.fillStyle = "#82a0a8";
    g.font = "10px ui-monospace, monospace";
    g.fillText(`${meta.label.toUpperCase()} · waiting for samples…`, 6, 16);
    return null;
  }

  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = data[i].value;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const span = maxV - minV || Math.max(1, Math.abs(maxV)) || 1;
  const padTop = 18;
  const padBottom = 10;
  const padRight = 6;
  const padLeft = 4;
  const plotW = Math.max(10, w - padLeft - padRight);
  const plotH = Math.max(10, h - padTop - padBottom);

  // Subtle horizontal reference grid & zero line
  g.strokeStyle = "rgba(75, 125, 136, 0.22)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(padLeft, padTop);
  g.lineTo(w - padRight, padTop);
  g.moveTo(padLeft, padTop + plotH);
  g.lineTo(w - padRight, padTop + plotH);
  g.stroke();

  if (minV < 0 && maxV > 0) {
    const zy = padTop + plotH - ((0 - minV) / span) * plotH;
    g.strokeStyle = "rgba(180, 220, 225, 0.25)";
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(padLeft, zy);
    g.lineTo(w - padRight, zy);
    g.stroke();
    g.setLineDash([]);
  }

  // Day/night or sample markers if day changes across samples
  const samples = history.samples || [];
  let prevDay = samples[0]?.day;
  g.strokeStyle = "rgba(255, 220, 145, 0.14)";
  for (let i = 1; i < samples.length; i++) {
    if (samples[i]?.day !== prevDay) {
      prevDay = samples[i]?.day;
      const dx = padLeft + (i / Math.max(1, data.length - 1)) * plotW;
      g.beginPath();
      g.moveTo(dx, padTop);
      g.lineTo(dx, padTop + plotH);
      g.stroke();
    }
  }

  // Secondary normalized overlay series
  let secData = null;
  let secMeta = null;
  if (secondaryKey && secondaryKey !== primaryKey) {
    secData = historySeries(history, secondaryKey);
    secMeta = METRIC_META.get(secondaryKey) || { label: secondaryKey, color: "#ffd078" };
    let sMin = Infinity;
    let sMax = -Infinity;
    for (let i = 0; i < secData.length; i++) {
      const v = secData[i].value;
      if (v < sMin) sMin = v;
      if (v > sMax) sMax = v;
    }
    const sSpan = sMax - sMin || Math.max(1, Math.abs(sMax)) || 1;
    g.strokeStyle = secMeta.color;
    g.globalAlpha = 0.65;
    g.lineWidth = 1.25;
    g.beginPath();
    for (let i = 0; i < secData.length; i++) {
      const x = padLeft + (i / Math.max(1, secData.length - 1)) * plotW;
      const y = padTop + plotH - ((secData[i].value - sMin) / sSpan) * plotH;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.globalAlpha = 1;
  }

  // Primary series stroke + subtle area fill
  g.strokeStyle = meta.color;
  g.lineWidth = 1.8;
  g.beginPath();
  for (let i = 0; i < data.length; i++) {
    const x = padLeft + (i / Math.max(1, data.length - 1)) * plotW;
    const y = padTop + plotH - ((data[i].value - minV) / span) * plotH;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();

  const avg12 = averageHistory(history, primaryKey, 12).mean;
  g.fillStyle = "#b7d0d6";
  g.font = "9px ui-monospace, monospace";
  g.textAlign = "left";
  g.fillText(`${primaryKey.toUpperCase()} · AVG ${avg12.toFixed(2)}`, 5, 11);

  g.fillStyle = "#7b9aa3";
  g.textAlign = "right";
  g.fillText(`${minV.toFixed(1)}–${maxV.toFixed(1)}`, w - 5, 11);

  if (hoverRatio != null && Number.isFinite(hoverRatio)) {
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(hoverRatio * (data.length - 1))));
    const pt = data[idx];
    const hx = padLeft + (idx / Math.max(1, data.length - 1)) * plotW;
    const hy = padTop + plotH - ((pt.value - minV) / span) * plotH;
    g.strokeStyle = "rgba(255, 255, 255, 0.42)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(hx, padTop);
    g.lineTo(hx, padTop + plotH);
    g.stroke();

    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(hx, hy, 3, 0, Math.PI * 2);
    g.fill();

    const secPt = secData?.[idx];
    const tip = secPt != null
      ? `t${Math.floor(pt.tick)}: ${pt.value.toFixed(2)} | ${secPt.value.toFixed(2)}`
      : `t${Math.floor(pt.tick)}: ${pt.value.toFixed(2)}`;
    g.font = "bold 9px ui-monospace, monospace";
    const tipW = Math.min(w - 10, g.measureText(tip).width + 8);
    const tx = Math.max(4, Math.min(w - tipW - 4, hx - tipW / 2));
    g.fillStyle = "rgba(4, 15, 23, 0.9)";
    g.fillRect(tx, h - 16, tipW, 13);
    g.fillStyle = "#e8fff8";
    g.textAlign = "left";
    g.fillText(tip, tx + 4, h - 6);
    return { tick: pt.tick, value: pt.value, secondaryValue: secPt?.value ?? null };
  }
  return null;
}

export const INPUT_CHANNEL_LABELS = Object.freeze([
  "R1 conf", "R1 vis", "R1 dist", "R1 bear", "R1 vx", "R1 vy", "R1 size", "R1 plant",
  "R2 conf", "R2 vis", "R2 dist", "R2 bear", "R2 vx", "R2 vy", "R2 size", "R2 plant",
  "R3 conf", "R3 vis", "R3 dist", "R3 bear", "R3 vx", "R3 vy", "R3 size", "R3 plant",
  "R4 conf", "R4 vis", "R4 dist", "R4 bear", "R4 vx", "R4 vy", "R4 size", "R4 plant",
  "Energy", "Health", "Injury", "Speed"
]);

export const OUTPUT_CHANNEL_LABELS = Object.freeze([
  "Turn Bias", "Thrust", "Feed/Aggro", "Flee/Evasion", "Modulate"
]);

export function renderNeuralGraph(canvas, genome, inputs = [], outputs = []) {
  if (!canvas || !genome) return;
  const { g, w, h } = ensureCanvasDpr(canvas, 172);
  g.clearRect(0, 0, w, h);

  const nodes = genome.nodes || [];
  const conns = genome.connections || [];
  const inNodes = nodes.filter(n => n.kind === "input");
  const hidNodes = nodes.filter(n => n.kind === "hidden");
  const outNodes = nodes.filter(n => n.kind === "output");

  // Group 36 inputs into 8 clean visual bundles (4 ray clusters + 4 internal channels) if >12 inputs, so graph stays crisp.
  const bundleInputs = inNodes.length > 12;
  const inputSlots = bundleInputs ? 8 : Math.max(1, inNodes.length);
  const inputLabels = bundleInputs
    ? ["Ray1", "Ray2", "Ray3", "Ray4", "Eng", "Hlth", "Inj", "Spd"]
    : inNodes.map((n, i) => INPUT_CHANNEL_LABELS[i] || `I${n.id}`);

  const posById = new Map();
  const colX = hidNodes.length ? [42, w * 0.5, w - 72] : [42, w * 0.5, w - 72];
  const slotY = (idx, total) => 16 + ((idx + 0.5) / Math.max(1, total)) * (h - 24);

  inNodes.forEach((n, idx) => {
    const slot = bundleInputs ? (idx < 32 ? Math.floor(idx / 8) : 4 + (idx - 32)) : idx;
    posById.set(n.id, { x: colX[0], y: slotY(slot, inputSlots), slot });
  });
  hidNodes.forEach((n, idx) => {
    posById.set(n.id, { x: colX[1] + ((idx % 3) - 1) * 16, y: slotY(idx, hidNodes.length) });
  });
  outNodes.forEach((n, idx) => {
    posById.set(n.id, { x: colX[2], y: slotY(idx, outNodes.length) });
  });

  // Draw disabled connections dimly first, then active connections capped sensibly for clarity
  for (const c of conns) {
    const s = posById.get(c.source);
    const d = posById.get(c.destination);
    if (!s || !d) continue;
    if (c.enabled === false) {
      g.strokeStyle = "rgba(120, 140, 145, 0.14)";
      g.lineWidth = 0.6;
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(d.x, d.y);
      g.stroke();
      g.setLineDash([]);
    }
  }

  const active = conns.filter(c => c.enabled !== false);
  // Keep strongest edges emphasized if dense
  const maxDraw = 220;
  const drawList = active.length > maxDraw
    ? [...active].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)).slice(0, maxDraw)
    : active;

  for (const c of drawList) {
    const s = posById.get(c.source);
    const d = posById.get(c.destination);
    if (!s || !d) continue;
    const mag = Math.min(1, Math.abs(c.weight || 0) / 1.4);
    g.strokeStyle = c.weight >= 0
      ? `rgba(0, 245, 196, ${0.14 + mag * 0.58})`
      : `rgba(255, 118, 108, ${0.14 + mag * 0.58})`;
    g.lineWidth = 0.5 + mag * 1.5;
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.lineTo(d.x, d.y);
    g.stroke();
  }

  // Draw input anchors + labels
  g.font = "9px ui-monospace, monospace";
  g.textBaseline = "middle";
  for (let i = 0; i < inputSlots; i++) {
    const y = slotY(i, inputSlots);
    const act = bundleInputs
      ? (i < 4 ? Math.abs(inputs[i * 8] || 0) : Math.abs(inputs[32 + (i - 4)] || 0))
      : Math.abs(inputs[i] || 0);
    g.fillStyle = act > 0.25 ? "#00f5c4" : "#2b525c";
    g.beginPath();
    g.arc(colX[0], y, 4.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#8bf0ce";
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = "#9ab9c1";
    g.textAlign = "right";
    g.fillText(inputLabels[i], colX[0] - 7, y);
  }

  // Hidden nodes
  for (const n of hidNodes) {
    const p = posById.get(n.id);
    g.fillStyle = "#19434d";
    g.beginPath();
    g.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#00d9ff";
    g.lineWidth = 1.1;
    g.stroke();
  }

  // Output nodes + labels + live activations
  outNodes.forEach((n, idx) => {
    const p = posById.get(n.id);
    const val = Number(outputs[idx] ?? 0);
    g.fillStyle = `rgba(0, 245, 196, ${0.18 + Math.min(1, Math.max(0, val)) * 0.82})`;
    g.beginPath();
    g.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#e8fff8";
    g.lineWidth = 1;
    g.stroke();

    const lbl = OUTPUT_CHANNEL_LABELS[idx] || `Out ${idx}`;
    g.fillStyle = "#cfe7e5";
    g.textAlign = "left";
    g.fillText(`${lbl} ${val.toFixed(2)}`, p.x + 8, p.y);
  });

  g.fillStyle = "#7a9ba4";
  g.textAlign = "left";
  g.fillText(`IN(${inNodes.length})`, 4, 9);
  g.textAlign = "center";
  g.fillText(`HID(${hidNodes.length})`, colX[1], 9);
  g.textAlign = "right";
  g.fillText(`OUT(${outNodes.length})`, w - 4, 9);
}
