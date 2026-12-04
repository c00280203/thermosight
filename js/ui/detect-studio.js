/**
 * Detect studio — upload a thermal frame, run real pixel analysis, draw
 * YOLO-style labelled boxes, and let the user inspect / export each finding.
 * Owns its DOM subtree; detector is injected.
 */
import { labelOf } from '../core/cold-region-detector.js';
import { readExif } from '../core/exif.js';
import { mapLinks } from '../core/geo.js';
import { isHeic, decodeHeic } from '../core/heic.js';

const ONE_DECIMAL = (n) => n.toFixed(1);
const PERCENT = (n) => `${(n * 100).toFixed(1)}%`;
const DEFAULT_DELTA = 0.9;

export function createDetectStudio({ root, detector, sound }) {
  const fileInput = root.querySelector('#detectFile');
  const dropzone = root.querySelector('#detectDropzone');
  const stage = root.querySelector('#detectStage');
  const image = root.querySelector('#detectImage');
  const overlay = root.querySelector('#detectOverlay');
  const empty = root.querySelector('#detectEmpty');
  const results = root.querySelector('#detectResults');
  const countEl = root.querySelector('#detectCount');
  const statusEl = root.querySelector('#detectStatus');
  const metaPanel = root.querySelector('#detectMeta');
  const metaSource = root.querySelector('#detectMetaSource');
  const metaEmpty = root.querySelector('#detectMetaEmpty');
  const geoBox = root.querySelector('#detectGeo');
  const geoCoord = root.querySelector('#detectGeoCoord');
  const geoLinks = root.querySelector('#detectGeoLinks');

  let regions = [];
  let activeId = null;
  let lastRgba = null;
  let lastW = 0, lastH = 0;
  let serial = 0;

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadFile(file);
  });

  ['dragenter', 'dragover'].forEach((evt) => dropzone.addEventListener(evt, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropzone.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((evt) => dropzone.addEventListener(evt, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropzone.classList.remove('dragging');
  }));
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });
  dropzone.addEventListener('click', () => fileInput.click());

  async function loadFile(file) {
    const heic = isHeic(file);
    if (!heic && !file.type.startsWith('image/')) {
      setStatus('Please choose an image file.', true);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatus('Image too large — keep it under 20 MB.', true);
      return;
    }

    // HEIC needs a client-side decode before <img> can display it.
    // GPS is read from the original file because conversion strips EXIF.
    let source = file;
    let heicGps = null;
    if (heic) {
      setStatus('Decoding HEIC frame…');
      try {
        const decoded = await decodeHeic(file);
        source = decoded.blob;
        heicGps = decoded.gps;
      } catch (err) {
        setStatus(`Could not decode HEIC: ${err.message || 'unsupported file'}`, true);
        return;
      }
    } else {
      setStatus('Reading frame…');
    }

    const url = URL.createObjectURL(source);
    image.onload = () => {
      stage.classList.add('has-image');
      empty.hidden = true;
      const canvas = document.createElement('canvas');
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(image.naturalWidth, image.naturalHeight));
      lastW = Math.max(1, Math.round(image.naturalWidth * scale));
      lastH = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.width = lastW;
      canvas.height = lastH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, lastW, lastH);
      lastRgba = ctx.getImageData(0, 0, lastW, lastH).data;
      URL.revokeObjectURL(url);

      if (heic) {
        renderGeo(heicGps);
      } else if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) {
        file.arrayBuffer().then((buf) => renderGeo(readExif(buf)?.gps || null))
          .catch(() => renderGeo(null));
      } else {
        renderGeo(null);
      }

      runAnalysis();
    };
    image.onerror = () => { URL.revokeObjectURL(url); setStatus('Could not read that image.', true); };
    image.src = url;
  }

  function runAnalysis() {
    if (!lastRgba) return;
    setStatus('Detecting cold zones…');
    // yield a frame so the status paints before the CPU-bound scan
    requestAnimationFrame(() => {
      regions = detector(lastRgba, lastW, lastH, { delta: DEFAULT_DELTA });
      activeId = null;
      renderBoxes();
      renderResults();
      countEl.textContent = String(regions.length);
      setStatus(regions.length
        ? `${regions.length} region${regions.length > 1 ? 's' : ''} detected.`
        : 'No cold region found — try another frame.');
      if (sound) sound.play(720);
    });
  }

  function renderBoxes() {
    overlay.replaceChildren();
    regions.forEach((r, idx) => {
      const label = labelOf(r);
      const box = document.createElement('button');
      box.type = 'button';
      box.className = 'detect-box';
      box.dataset.id = r.id;
      box.style.left = `${(r.x / lastW) * 100}%`;
      box.style.top = `${(r.y / lastH) * 100}%`;
      box.style.width = `${(r.w / lastW) * 100}%`;
      box.style.height = `${(r.h / lastH) * 100}%`;
      box.style.setProperty('--box-color', label.color);
      box.style.animationDelay = `${idx * 70}ms`;
      box.setAttribute('aria-label', `${label.label} ${ONE_DECIMAL(r.meanTemp)} degrees`);
      box.innerHTML = `<span class="detect-box-tag"><b>${label.label}</b><i>${ONE_DECIMAL(r.meanTemp)}°C</i></span>`;
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        selectRegion(r.id);
        if (sound) sound.play(560);
      });
      overlay.appendChild(box);
    });
  }

  function renderResults() {
    results.replaceChildren();
    if (!regions.length) {
      const p = document.createElement('p');
      p.className = 'detect-no-result';
      p.textContent = 'No region met the current threshold. Try a smaller delta.';
      results.appendChild(p);
      return;
    }
    regions.forEach((r) => {
      const label = labelOf(r);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'detect-result';
      card.dataset.id = r.id;
      card.style.setProperty('--box-color', label.color);
      card.innerHTML = `
        <span class="detect-result-top"><b>${r.id}</b><em>${label.hint}</em></span>
        <span class="detect-result-label">${label.label}</span>
        <span class="detect-result-meta">
          <span>${ONE_DECIMAL(r.meanTemp)}°C · −${ONE_DECIMAL(r.deltaTemp)}°</span>
          <span>${PERCENT(r.areaShare)} · ${r.confidence}%</span>
        </span>`;
      card.addEventListener('click', () => selectRegion(r.id));
      results.appendChild(card);
    });
  }

  function selectRegion(id) {
    activeId = activeId === id ? null : id;
    overlay.querySelectorAll('.detect-box').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === activeId);
    });
    results.querySelectorAll('.detect-result').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === activeId);
    });
  }

  function renderGeo(gps) {
    if (!metaPanel) return;
    metaPanel.hidden = false;
    geoLinks.replaceChildren();

    if (gps && typeof gps.lat === 'number' && typeof gps.lng === 'number') {
      metaSource.textContent = 'GPS DECODED';
      geoBox.hidden = false;
      metaEmpty.hidden = true;
      const { lat, lng, altitude } = gps;
      const ns = lat >= 0 ? 'N' : 'S';
      const ew = lng >= 0 ? 'E' : 'W';
      geoCoord.textContent = `${Math.abs(lat).toFixed(6)}° ${ns}, ${Math.abs(lng).toFixed(6)}° ${ew}${altitude ? ` · ${altitude.toFixed(0)} m` : ''}`;
      mapLinks(lng, lat, 'Thermal frame').forEach((link) => {
        const a = document.createElement('a');
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `${link.label} ↗`;
        geoLinks.appendChild(a);
      });
    } else {
      metaSource.textContent = 'NO GPS';
      geoBox.hidden = true;
      metaEmpty.hidden = false;
    }
  }


  function setStatus(text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle('error', isError);
  }

  function getFindingsText() {
    if (!regions.length) return '';
    const lines = regions.map((r) => {
      const label = labelOf(r);
      return `${r.id} ${label.label}: mean ${ONE_DECIMAL(r.meanTemp)}°C, ${ONE_DECIMAL(r.deltaTemp)}°C below baseline (${ONE_DECIMAL(r.baseline)}°C), area ${PERCENT(r.areaShare)}, confidence ${r.confidence}%.`;
    });
    return `Uploaded-frame detection (${regions.length} regions, palette-derived):\n` + lines.join('\n');
  }

  return Object.freeze({
    getFindingsText,
    hasFindings: () => regions.length > 0
  });
}
