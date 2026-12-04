/**
 * Temperature-field interpolation.
 * The grid is a simulated palette-derived field; callers decide how to label it.
 */

export function createTemperatureField(grid) {
  if (!grid || !Array.isArray(grid.data)) {
    throw new Error('createTemperatureField: invalid grid');
  }

  function at(x, y) {
    const gx = clamp(x, 0, 1) * (grid.w - 1);
    const gy = clamp(y, 0, 1) * (grid.h - 1);
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = Math.min(grid.w - 1, x0 + 1);
    const y1 = Math.min(grid.h - 1, y0 + 1);
    const tx = gx - x0;
    const ty = gy - y0;

    const top = lerp(grid.data[y0][x0], grid.data[y0][x1], tx);
    const bottom = lerp(grid.data[y1][x0], grid.data[y1][x1], tx);
    return lerp(top, bottom, ty);
  }

  return Object.freeze({ at, width: grid.w, height: grid.h });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}
