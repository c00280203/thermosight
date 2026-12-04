/**
 * Optional micro-feedback sound. Silent until explicitly enabled by the user.
 */

export function createInterfaceSound(button) {
  let context = null;
  let enabled = false;

  button.addEventListener('click', () => {
    enabled = !enabled;
    button.classList.toggle('on', enabled);
    if (enabled) play(880);
  });

  function play(frequency = 640) {
    if (!enabled) return;
    try {
      context = context || new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.035, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.11);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.12);
    } catch (error) {
      // Audio is decorative; ignore unsupported or blocked contexts.
    }
  }

  return { play, get enabled() { return enabled; } };
}
