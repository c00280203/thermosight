/**
 * Coordinate conversions and deep-link generation for Chinese map providers.
 * WGS84 -> GCJ-02 (Amap, Tencent) -> BD-09 (Baidu). Apple Maps uses WGS84.
 */

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

export function wgs84ToGcj02(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat];
  let dLat = transformLat(lng - 105, lat - 35);
  let dLng = transformLng(lng - 105, lat - 35);
  const radLat = lat / 180 * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const root = Math.sqrt(magic);
  dLat = (dLat * 180) / ((A * (1 - EE)) / (magic * root) * PI);
  dLng = (dLng * 180) / (A / root * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}

export function gcj02ToBd09(lng, lat) {
  const z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * PI * 3000 / 180);
  const theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * PI * 3000 / 180);
  return [z * Math.cos(theta) + 0.0065, z * Math.sin(theta) + 0.006];
}

export function mapLinks(lng, lat, name) {
  const gcj = wgs84ToGcj02(lng, lat);
  const bd = gcj02ToBd09(gcj[0], gcj[1]);
  const label = encodeURIComponent(name);
  return [
    { label: 'Amap', url: `https://uri.amap.com/marker?position=${gcj[0].toFixed(6)},${gcj[1].toFixed(6)}&name=${label}` },
    { label: 'Baidu', url: `https://api.map.baidu.com/marker?location=${bd[1].toFixed(6)},${bd[0].toFixed(6)}&title=${label}&output=html&coord_type=bd09ll` },
    { label: 'Tencent', url: `https://apis.map.qq.com/uri/v1/marker?marker=coord:${gcj[1].toFixed(6)},${gcj[0].toFixed(6)};title=${label}&referer=thermosight` },
    { label: 'Apple', url: `https://maps.apple.com/?ll=${lat.toFixed(6)},${lng.toFixed(6)}&q=${label}` }
  ];
}

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x, y) {
  let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  r += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
  r += (20 * Math.sin(y * PI) + 40 * Math.sin(y / 3 * PI)) * 2 / 3;
  r += (160 * Math.sin(y / 12 * PI) + 320 * Math.sin(y * PI / 30)) * 2 / 3;
  return r;
}

function transformLng(x, y) {
  let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  r += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
  r += (20 * Math.sin(x * PI) + 40 * Math.sin(x / 3 * PI)) * 2 / 3;
  r += (150 * Math.sin(x / 12 * PI) + 300 * Math.sin(x / 30 * PI)) * 2 / 3;
  return r;
}
