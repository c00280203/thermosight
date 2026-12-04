/**
 * Before/after slider. Owns only its own DOM nodes and split state.
 */
export function createCompareSlider({ root, overlay, divider, handle, sound }) {
  let split = 50;
  let dragging = false;

  function setSplit(percent) {
    split = Math.max(0, Math.min(100, percent));
    overlay.style.clipPath = `inset(0 0 0 ${split}%)`;
    divider.style.left = `${split}%`;
    handle.style.left = `${split}%`;
    handle.setAttribute('aria-valuenow', String(Math.round(split)));
  }

  handle.addEventListener('pointerdown', (event) => {
    dragging = true;
    handle.classList.add('grabbing');
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
    sound.play(330);
  });

  window.addEventListener('pointermove', (event) => {
    if (dragging) setSplit(normalisedX(root, event) * 100);
  });

  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    handle.classList.remove('grabbing');
  });

  root.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.compare-handle')) return;
    setSplit(normalisedX(root, event) * 100);
  });

  handle.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { setSplit(split - 4); event.preventDefault(); }
    if (event.key === 'ArrowRight') { setSplit(split + 4); event.preventDefault(); }
  });

  setSplit(split);
  return { setSplit };

  function normalisedX(element, event) {
    const rect = element.getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  }
}
