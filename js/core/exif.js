/**
 * Minimal EXIF reader for browser-uploaded JPEGs.
 * Parses the APP1/TIFF segment for camera settings, capture time and GPS.
 * No dependencies, no network. Returns null when no EXIF is present.
 */

const TAG = {
  Make: 0x010f,
  Model: 0x0110,
  Software: 0x0131,
  DateTimeOriginal: 0x9003,
  ISO: 0x8827,
  FNumber: 0x829d,
  ExposureTime: 0x829a,
  FocalLength: 0x920a,
  LensModel: 0xa434,
  ExifIFD: 0x8769,
  GPSIFD: 0x8825
};

const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

export function readExif(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null; // not JPEG

  const tiff = findTiff(view);
  if (!tiff) return null;

  const { base, ifd0Offset, little } = tiff;
  const u16 = (o) => view.getUint16(o, little);
  const u32 = (o) => view.getUint32(o, little);

  const result = {};
  const ifd0 = base + ifd0Offset;
  const ifd0Count = u16(ifd0);
  let exifPtr = null;
  let gpsPtr = null;

  for (let i = 0; i < ifd0Count; i++) {
    const entry = ifd0 + 2 + i * 12;
    const tag = u16(entry);
    const value = readValue(view, entry, little, base);
    if (tag === TAG.Make) result.make = String(value).trim();
    if (tag === TAG.Model) result.model = String(value).trim();
    if (tag === TAG.Software) result.software = String(value).trim();
    if (tag === TAG.ExifIFD) exifPtr = base + u32(entry + 8);
    if (tag === TAG.GPSIFD) gpsPtr = base + u32(entry + 8);
  }

  if (exifPtr) {
    const count = u16(exifPtr);
    for (let i = 0; i < count; i++) {
      const entry = exifPtr + 2 + i * 12;
      const tag = u16(entry);
      const value = readValue(view, entry, little, base);
      if (tag === TAG.DateTimeOriginal) result.dateTime = String(value).trim();
      if (tag === TAG.ISO) result.iso = Number(Array.isArray(value) ? value[0] : value);
      if (tag === TAG.FNumber) result.fNumber = rational(value);
      if (tag === TAG.ExposureTime) result.exposure = rational(value);
      if (tag === TAG.FocalLength) result.focalLength = rational(value);
      if (tag === TAG.LensModel) result.lens = String(value).trim();
    }
  }

  if (gpsPtr) {
    const count = u16(gpsPtr);
    const gps = {};
    for (let i = 0; i < count; i++) {
      const entry = gpsPtr + 2 + i * 12;
      const tag = u16(entry);
      const raw = readValue(view, entry, little, base);
      if (tag === 1) gps.latRef = String(raw).trim();
      if (tag === 2) gps.lat = dms(raw);
      if (tag === 3) gps.lngRef = String(raw).trim();
      if (tag === 4) gps.lng = dms(raw);
      if (tag === 6) gps.altitude = rational(raw);
    }
    if (Number.isFinite(gps.lat) && Number.isFinite(gps.lng)) {
      let lat = gps.lat;
      let lng = gps.lng;
      if (gps.latRef === 'S') lat = -lat;
      if (gps.lngRef === 'W') lng = -lng;
      result.gps = { lat, lng, altitude: gps.altitude || null };
    }
  }

  return Object.keys(result).length ? result : null;
}

function findTiff(view) {
  let pos = 2;
  while (pos + 4 <= view.byteLength) {
    if (view.getUint8(pos) !== 0xff) break;
    const marker = view.getUint8(pos + 1);
    if (marker === 0xda) break; // start of scan
    const len = view.getUint16(pos + 2);
    if (marker === 0xe1 && pos + 10 <= view.byteLength) {
      const id = String.fromCharCode(
        view.getUint8(pos + 4), view.getUint8(pos + 5),
        view.getUint8(pos + 6), view.getUint8(pos + 7)
      );
      if (id === 'Exif') {
        const base = pos + 10; // skip "Exif\0\0" (6 bytes) after the 4-byte marker+length
        const little = view.getUint16(base) === 0x4949;
        const magic = view.getUint16(base + 2, little);
        if (magic === 42) return { base, ifd0Offset: view.getUint32(base + 4, little), little };
      }
    }
    pos += 2 + len;
  }
  return null;
}

function readValue(view, entry, little, base) {
  const type = view.getUint16(entry + 2, little);
  const count = view.getUint32(entry + 4, little);
  const size = TYPE_SIZE[type] || 1;
  const total = size * count;
  const dataOffset = total <= 4 ? entry + 8 : base + view.getUint32(entry + 8, little);

  if (type === 2) {
    let s = '';
    for (let i = 0; i < count; i++) s += String.fromCharCode(view.getUint8(dataOffset + i));
    return s.replace(/\0+$/, '');
  }
  if (type === 3) {
    const arr = [];
    for (let i = 0; i < count; i++) arr.push(view.getUint16(dataOffset + i * 2, little));
    return count === 1 ? arr[0] : arr;
  }
  if (type === 4) {
    const arr = [];
    for (let i = 0; i < count; i++) arr.push(view.getUint32(dataOffset + i * 4, little));
    return count === 1 ? arr[0] : arr;
  }
  if (type === 5) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const num = view.getUint32(dataOffset + i * 8, little);
      const den = view.getUint32(dataOffset + i * 8 + 4, little);
      arr.push(den ? num / den : 0);
    }
    return count === 1 ? arr[0] : arr;
  }
  if (type === 1 || type === 7) {
    const arr = [];
    for (let i = 0; i < count; i++) arr.push(view.getUint8(dataOffset + i));
    return count === 1 ? arr[0] : arr;
  }
  if (type === 9 || type === 10) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const num = type === 9 ? view.getInt32(dataOffset + i * 4, little) : view.getBigInt64(dataOffset + i * 8, little);
      const den = type === 9 ? view.getInt32(dataOffset + i * 4 + 4, little) : view.getBigInt64(dataOffset + i * 8 + 8, little);
      arr.push(den ? Number(num) / Number(den) : 0);
    }
    return count === 1 ? arr[0] : arr;
  }
  return view.getUint8(dataOffset);
}

function rational(value) {
  return Array.isArray(value) ? value[0] : value;
}

function dms(value) {
  if (!Array.isArray(value) || value.length < 3) return NaN;
  return value[0] + value[1] / 60 + value[2] / 3600;
}

export function formatExposure(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '—';
  if (seconds >= 1) return `${seconds.toFixed(1)}s`;
  return `1/${Math.round(1 / seconds)}s`;
}
