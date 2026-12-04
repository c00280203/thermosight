/**
 * Click-to-probe for a thermal image: crosshair + readout bubble.
 * The temperature source is injected, so real radiometric data can replace
 * the palette-derived demo field without touching this module.
 */
export function createImageProbe({ stage, crosshair, bubble, valueEl, field, sound }) {
  let last = null;

  stage.addEventListener('click', (event) => {
    if (event.target.closest('button, a')) return;
    const rect = stage.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const value = field.at(x, y);

    crosshair.style.left = `${x * 100}%`;
    crosshair.style.top = `${y * 100}%`;
    bubble.style.left = `${x * 100}%`;
    bubble.style.top = `${y * 100}%`;
    stage.classList.add('probing');

    if (last === null) {
      valueEl.textContent = `${value.toFixed(1)}°C`;
    } else {
      roll(last, value, valueEl);
    }
    last = value;
    if (sound) sound.play(520);

    // Ripple feedback, matching the CV interaction.
    const ripple = document.createElement('i');
    ripple.className = 'ripple';
    ripple.style.left = `${x * 100}%`;
    ripple.style.top = `${y * 100}%`;
    stage.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  });

  function roll(from, to, el) {
    const start = performance.now();
    const duration = 380;
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${(from + (to - from) * eased).toFixed(1)}°C`;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
}
