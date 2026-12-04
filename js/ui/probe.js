/**
 * Click-to-probe: crosshair + rolling temperature readout.
 * Temperature source is injected; this module never reads raw data itself.
 */
export function createProbe({ stage, ring, pill, field, sound }) {
  let lastValue = 20;

  stage.addEventListener('click', (event) => {
    if (event.target.closest('.compare-handle')) return;

    const rect = stage.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const value = field.at(x, y);

    ring.style.left = `${x * 100}%`;
    ring.style.top = `${y * 100}%`;
    pill.style.left = `${x * 100}%`;
    pill.style.top = `${y * 100}%`;

    stage.classList.add('probing');
    rollNumber(lastValue, value, pill);
    lastValue = value;
    sound.play(520);
  });

  function rollNumber(from, to, element) {
    const start = performance.now();
    const duration = 420;
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      element.textContent = `${(from + (to - from) * eased).toFixed(1)} °C`;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
}
