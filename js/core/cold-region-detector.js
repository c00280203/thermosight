/**
 * Cold-region detector — runs entirely in the browser on the uploaded image.
 *
 * What it actually does (no fake boxes, no hard-coded coordinates):
 *   1. Downsample the image into cells and invert the thermal palette to an
 *      estimated temperature for every cell (ironbow: dark/cold → yellow/hot).
 *   2. Compute the frame's baseline (median temperature) and flag cells that
 *      are colder than baseline by a configurable delta.
 *   3. Flood-fill connected flagged cells into regions, discard tiny specks.
 *   4. For each surviving region: bounding box, mean temp, delta, area share,
 *      elongation, and a rule-based label (seepage / piping / moisture / noise).
 *
 * IMPORTANT: classification is a transparent heuristic on palette-derived
 * temperatures, not a trained YOLO model and not raw radiometric data. The UI
 * must say so. The bounding boxes are real detections from the uploaded pixels.
 */

/** Classification catalogue — the single source of truth for labels and colors. */
export const LABELS = {
  seepage:  { label: 'Suspected seepage', color: '#ff6a4d', hint: 'Persistent cool area' },
  piping:   { label: 'Crack / piping',    color: '#ff3b30', hint: 'Elongated cool seam' },
  moisture: { label: 'Possible moisture', color: '#ffb020', hint: 'Mild cool patch' },
  noise:    { label: 'Environmental',     color: '#8c8794', hint: 'Scattered variation' }
};

/** Resolve a region to its label definition, defaulting safely. */
export function labelOf(region) {
  return LABELS[region.kind] || LABELS.noise;
}

const TEMP_MIN = 14.0;
const TEMP_MAX = 38.0;

/**
 * @param {Uint8ClampedArray} rgba  pixel data from canvas.getImageData()
 * @param {number} width  image width in px
 * @param {number} height image height in px
 * @param {object} opts   { cell, delta, minArea }
 * @returns {Array} regions sorted by severity (largest cold area first)
 */
export function detectColdRegions(rgba, width, height, opts = {}) {
  const cell = Math.max(4, Math.min(24, opts.cell || 10));
  const delta = opts.delta || 0.9;          // °C below baseline to count as cold
  const minArea = opts.minArea || 4;        // minimum connected cells

  const cols = Math.max(1, Math.ceil(width / cell));
  const rows = Math.max(1, Math.ceil(height / cell));
  const temps = new Float32Array(cols * rows);

  // 1. palette inversion per cell (average the cell's pixels for stability)
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let sum = 0, n = 0;
      const x0 = cx * cell, y0 = cy * cell;
      const x1 = Math.min(width, x0 + cell), y1 = Math.min(height, y0 + cell);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          sum += paletteToHeat(rgba[i], rgba[i + 1], rgba[i + 2]);
          n++;
        }
      }
      temps[cy * cols + cx] = TEMP_MIN + (sum / Math.max(1, n)) * (TEMP_MAX - TEMP_MIN);
    }
  }

  // 2. baseline = median, robust to large hot areas
  const sorted = Array.from(temps).sort((a, b) => a - b);
  const baseline = sorted[Math.floor(sorted.length / 2)] || ((TEMP_MIN + TEMP_MAX) / 2);

  // 3. flood fill connected cold cells (8-neighbour)
  const cold = new Uint8Array(temps.length);
  for (let i = 0; i < temps.length; i++) cold[i] = temps[i] <= baseline - delta ? 1 : 0;

  const visited = new Uint8Array(temps.length);
  const regions = [];
  for (let i = 0; i < cold.length; i++) {
    if (!cold[i] || visited[i]) continue;
    const stack = [i];
    visited[i] = 1;
    const cells = [];
    while (stack.length) {
      const cur = stack.pop();
      cells.push(cur);
      const cx = cur % cols, cy = Math.floor(cur / cols);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const ni = ny * cols + nx;
          if (cold[ni] && !visited[ni]) { visited[ni] = 1; stack.push(ni); }
        }
      }
    }
    if (cells.length < minArea) continue;
    regions.push(buildRegion(cells, temps, cols, rows, cell, width, height, baseline));
  }

  regions.sort((a, b) => (b.area - a.area) || (a.meanTemp - b.meanTemp));
  return regions.slice(0, 8).map((r, i) => ({ ...r, id: `D${String(i + 1).padStart(2, '0')}` }));
}

function buildRegion(cells, temps, cols, rows, cell, width, height, baseline) {
  let minX = cols, maxX = 0, minY = rows, maxY = 0, sum = 0;
  for (const idx of cells) {
    const cx = idx % cols, cy = Math.floor(idx / cols);
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
    sum += temps[idx];
  }
  const meanTemp = sum / cells.length;
  const boxW = (maxX - minX + 1) * cell;
  const boxH = (maxY - minY + 1) * cell;
  const areaShare = cells.length / (cols * rows);
  const elongation = Math.max(boxW, boxH) / Math.max(1, Math.min(boxW, boxH));
  const deltaTemp = baseline - meanTemp;
  const touchesEdge = minX <= 1 || minY <= 1 || maxX >= cols - 2 || maxY >= rows - 2;

  // Rule-based classifier. Thresholds are explicit and documented, not learned.
  let kind;
  if (deltaTemp < 0.7 || areaShare < 0.006) kind = 'noise';
  else if (elongation >= 2.2 && deltaTemp >= 1.4) kind = 'piping';
  else if (deltaTemp >= 1.6 && areaShare >= 0.02) kind = 'seepage';
  else if (touchesEdge && deltaTemp < 1.4) kind = 'noise';
  else kind = 'moisture';

  const confidence = clamp(
    Math.round(55 + (deltaTemp - 0.5) * 12 + Math.min(areaShare, 0.12) * 180 + (kind !== 'noise' ? 8 : -10)),
    32, 96
  );

  return {
    x: minX * cell,
    y: minY * cell,
    w: Math.min(width, boxW),
    h: Math.min(height, boxH),
    cx: (minX + maxX + 1) * cell / 2 / width,
    cy: (minY + maxY + 1) * cell / 2 / height,
    meanTemp,
    deltaTemp,
    areaShare,
    elongation,
    kind,
    confidence,
    baseline
  };
}

function paletteToHeat(r, g, b) {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const warm = (r - b) / 255;
  return Math.min(1, Math.max(0, 0.62 * lum + 0.38 * Math.max(0, warm)));
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
