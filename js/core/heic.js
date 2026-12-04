/**
 * HEIC decoding for browsers that cannot render HEIF natively (Chrome, Edge, Firefox).
 * Both decoder libraries are loaded on demand from /vendor, so a JPG upload costs nothing.
 * The original file never leaves the browser.
 */
const loaded = new Map();

function loadScript(path) {
  if (loaded.has(path)) return loaded.get(path);
  const promise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = new URL(path, import.meta.url).href;
    el.onload = resolve;
    el.onerror = () => reject(new Error(`Failed to load image decoder: ${path}`));
    document.head.appendChild(el);
  });
  loaded.set(path, promise);
  return promise;
}

export function isHeic(file) {
  return /\.hei[cf]$/i.test(file.name) || /heic|heif/i.test(file.type || '');
}

/**
 * Decode a HEIC file to a JPEG blob and read its GPS tags before conversion
 * (heic2any drops EXIF). Returns { blob, gps }.
 */
export async function decodeHeic(file) {
  await loadScript('../../vendor/exifr.min.js');
  let gps = null;
  try {
    const tags = await window.exifr.gps(file);
    if (tags) gps = { lat: tags.latitude, lng: tags.longitude };
  } catch { /* some HEIC files have no GPS */ }

  await loadScript('../../vendor/heic2any.min.js');
  const out = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return { blob: Array.isArray(out) ? out[0] : out, gps };
}
