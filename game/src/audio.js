// All sound is synthesised with WebAudio: a soft engine hum that follows the
// throttle, plus short chimes for rings, boosts, hits and the landing.
// Nothing is loaded from disk or network. The pilot can mute with M or the button.

export function createAudio() {
  let context = null;
  let engineOscillator = null;
  let engineGain = null;
  let enabled = true;

  function ensureContext() {
    if (!context) {
      const Factory = window.AudioContext || window.webkitAudioContext;
      if (!Factory) return null;
      context = new Factory();
      engineOscillator = context.createOscillator();
      engineGain = context.createGain();
      engineOscillator.type = 'sawtooth';
      engineOscillator.frequency.value = 55;
      engineGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOscillator.connect(filter).connect(engineGain).connect(context.destination);
      engineOscillator.start();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, seconds, type = 'sine', delay = 0, volume = 0.12) {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  return {
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      if (!enabled && engineGain) engineGain.gain.value = 0;
      if (enabled) tone(660, 0.1);
      return enabled;
    },
    /** Engine hum follows throttle and boost; call once per frame while flying. */
    engine(throttle, boosting, flying) {
      if (!enabled || !flying) {
        if (engineGain) engineGain.gain.value = 0;
        return;
      }
      const ctx = ensureContext();
      if (!ctx) return;
      engineOscillator.frequency.setTargetAtTime(48 + throttle * 70 + (boosting ? 34 : 0), ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(0.018 + throttle * 0.03, ctx.currentTime, 0.1);
    },
    ring(combo) { tone(760 + combo * 60, 0.18); },
    gold() { tone(1180, 0.22); tone(1560, 0.3, 'sine', 0.09); },
    miss() { tone(240, 0.22, 'triangle'); },
    hit() { tone(130, 0.38, 'sawtooth', 0, 0.16); },
    nearMiss() { tone(520, 0.1, 'triangle', 0, 0.06); },
    lowFuel() { tone(980, 0.12, 'square', 0, 0.05); tone(980, 0.12, 'square', 0.18, 0.05); },
    takeoff() { tone(520, 0.16); tone(780, 0.2, 'sine', 0.12); },
    landed() { tone(880, 0.4); tone(1174, 0.45, 'sine', 0.18); tone(1568, 0.6, 'sine', 0.38); },
    crashed() { tone(150, 0.55, 'sawtooth', 0, 0.16); },
  };
}
