/**
 * Pixel-temperature sampling from a rendered thermal image.
 *
 * IMPORTANT: a rendered WebP/JPEG does not contain a radiometric matrix.
 * This module reads the real RGB value at the clicked pixel and inverts the
 * thermal palette into an ESTIMATED temperature. It is honest in the UI:
 * the readout is labelled as palette-derived, not a decoded radiometric value.
 * To show true per-pixel degrees, swap this provider with a DJI R-JPEG/TIFF
 * decoder — the probe UI does not need to change.
 */

const TEMP_MIN = 14.0;
const TEMP_MAX = 38.0;

export function createPixelTemperature(imageSrc) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let data = null;
  let width = 0;
  let height = 0;

  const ready = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      width = img.naturalWidth;
      height = img.naturalHeight;
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0);
      data = ctx.getImageData(0, 0, width, height).data;
      resolve();
    };
    img.onerror = () => reject(new Error('pixel-temperature: image failed to load'));
    img.src = imageSrc;
  });

  /** Sample the real pixel at normalised coordinates (x, y in 0..1). */
  function at(x, y) {
    if (!data) return TEMP_MIN + (TEMP_MAX - TEMP_MIN) * 0.5;
    const px = Math.min(width - 1, Math.max(0, Math.round(x * (width - 1))));
    const py = Math.min(height - 1, Math.max(0, Math.round(y * (height - 1))));
    const i = (py * width + px) * 4;
    const heat = paletteToHeat(data[i], data[i + 1], data[i + 2]);
    return TEMP_MIN + heat * (TEMP_MAX - TEMP_MIN);
  }

  /**
   * Invert an ironbow-style palette: black/deep red = cold, orange/yellow = hot.
   * Luminance plus a channel term gives a stable monotonic heat estimate for
   * this palette; it is an approximation, not a calibration.
   */
  function paletteToHeat(r, g, b) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const warm = (r - b) / 255;
    const heat = 0.62 * lum + 0.38 * Math.max(0, warm);
    return Math.min(1, Math.max(0, heat));
  }

  return Object.freeze({ at, ready, source: 'palette-derived' });
}
