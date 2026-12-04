/**
 * Composition root. Owns no business logic — wires independent modules to the DOM.
 */
import { anomalies } from './data/anomalies.js';
import { mapLinks } from './core/geo.js';
import { createCompareSlider } from './ui/compare.js';
import { createProbe } from './ui/probe.js';
import { createInspector } from './ui/inspector.js';
import { createImageProbe } from './ui/image-probe.js';
import { createPixelTemperature } from './core/pixel-temperature.js';
import { detectColdRegions } from './core/cold-region-detector.js';
import { createDetectStudio } from './ui/detect-studio.js?v=20261204m';
import { createReportRunner } from './ai/report.js?v=20261204m';

const $ = (id) => document.getElementById(id);
const silent = { play() {} };
let detectStudio = null;

/* ---- Scroll reveal ---- */
function initReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((el) => observer.observe(el));

  // Guarantee visibility if the observer never fires (e.g. file:// or reduced motion).
  setTimeout(() => items.forEach((el) => el.classList.add('in')), 1200);
}

/* ---- Pixel probe: real image pixels, palette-derived temperature ---- */
function initProbes() {
  const field = createPixelTemperature('public/images/thermal-original.webp');

  const hero = $('heroStage');
  if (hero) createImageProbe({
    stage: hero,
    crosshair: $('heroCrosshair'),
    bubble: $('heroReadout'),
    valueEl: $('heroReadout').querySelector('b'),
    field,
    sound: silent
  });

  const locate = $('locateStage');
  if (locate) createImageProbe({
    stage: locate,
    crosshair: $('locateCrosshair'),
    bubble: $('locateReadout'),
    valueEl: $('locateReadout').querySelector('b'),
    field,
    sound: silent
  });

  // Compare slider: drag only, no click-to-probe (avoids accidental temperature reads while dragging).
  const root = $('compare');
  if (root) {
    createCompareSlider({
      root,
      overlay: $('compareOverlay'),
      divider: $('compareDivider'),
      handle: $('compareHandle'),
      sound: silent
    });
  }
}

/* ---- Detect studio: upload → real pixel scan → YOLO-style boxes ---- */
function initDetect() {
  const studio = $('detectStudio');
  if (!studio) return;
  detectStudio = createDetectStudio({ root: studio, detector: detectColdRegions, sound: silent });
}

/* ---- Anomaly inspector ---- */
function initInspector() {
  createInspector({
    markers: Array.from(document.querySelectorAll('#locate .marker')),
    emptyState: $('locateEmpty'),
    detail: $('locateDetail'),
    mapButtons: $('mapButtons'),
    anomalies,
    mapLinks
  });
}

/* ---- AI report ---- */
function initReport() {
  const button = $('generateReport');
  if (!button) return;

  const question = $('aiQuestion');
  const fill = $('aiFillDetected');
  if (fill && question) fill.addEventListener('click', () => {
    if (!detectStudio || !detectStudio.hasFindings()) {
      question.placeholder = 'Upload and scan an image in The Detect section first.';
      question.focus();
      return;
    }
    question.value = detectStudio.getFindingsText();
    question.focus();
    question.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  createReportRunner({
    apiUrl: window.THERMO_API_URL || '/api/report',
    apiUrls: window.THERMO_API_URLS || [window.THERMO_API_URL || '/api/report'],
    button,
    elements: {
      steps: Array.from(document.querySelectorAll('.ai-step')),
      userBubble: $('userBubble'),
      userBubbleBody: $('userBubbleBody'),
      aiBubble: $('aiBubble'),
      thinking: $('thinking'),
      reportBody: $('reportBody'),
      typingCursor: $('typingCursor'),
      placeholder: $('chatPlaceholder'),
      status: $('reportStatus'),
      drawerStatus: $('reportStatus')
    },
    anomalies,
    getQuestion: () => question ? question.value.trim() : '',
    consoleApi: { setMode() {} },
    sound: silent
  });
}

/* ---- Mobile menu (scroll to demo) ---- */
function initNav() {
  const menu = $('navMenu');
  if (menu) menu.addEventListener('click', () => {
    document.getElementById('gap').scrollIntoView({ behavior: 'smooth' });
  });
}

initReveal();
initProbes();
initDetect();
initInspector();
initReport();
initNav();
