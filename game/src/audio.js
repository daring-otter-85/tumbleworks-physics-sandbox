// Tumbleworks audio — WebAudio only, no sound files. Every effect is
// a few oscillators or a burst of filtered noise, so the game stays
// self-contained and silent until the player interacts (browsers only
// unlock audio after a gesture, which the title click provides).
export function createAudio() {
  const audio = {
    enabled: true,
    context: null,
    master: null,
    lastThud: 0,
  };

  function ensure() {
    if (audio.context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      audio.context = new Ctor();
      audio.master = audio.context.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ensure() || !audio.enabled) return;
    const ctx = audio.context;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, filterFreq, vol, when = 0) {
    if (!ensure() || !audio.enabled) return;
    const ctx = audio.context;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t0);
  }

  audio.unlock = function unlock() {
    if (ensure() && audio.context.state === 'suspended') {
      audio.context.resume().catch(() => {});
    }
  };

  // A thud's pitch follows the hit: light taps tick, hard slams boom.
  audio.thud = function thud(strength = 0.5) {
    const now = performance.now();
    if (now - audio.lastThud < 45) return;
    audio.lastThud = now;
    const s = Math.min(1, Math.max(0.05, strength));
    noise(0.09, 300 + s * 500, 0.25 + s * 0.45);
    tone(90 + s * 60, 0.12, 'sine', 0.2 + s * 0.3);
  };

  audio.pop = function pop() {
    tone(520, 0.08, 'triangle', 0.25);
    tone(780, 0.06, 'triangle', 0.15, 0.03);
  };

  audio.click = function click() {
    tone(880, 0.04, 'square', 0.08);
  };

  audio.boom = function boom() {
    noise(0.5, 220, 0.7);
    tone(55, 0.45, 'sine', 0.55);
    tone(38, 0.5, 'sine', 0.4, 0.05);
  };

  audio.fanfare = function fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.28, i * 0.11));
  };

  // Drain the world's sound queue once a frame. Thuds are throttled
  // inside thud() itself, so a collapsing tower stays audible without
  // turning into a machine gun.
  audio.drain = function drain(sounds) {
    if (!sounds || sounds.length === 0) return;
    for (const s of sounds) {
      if (s.name === 'thud') audio.thud(s.strength ?? 0.5);
      else if (s.name === 'pop') audio.pop();
      else if (s.name === 'click') audio.click();
      else if (s.name === 'boom') audio.boom();
      else if (s.name === 'fanfare') audio.fanfare();
    }
    sounds.length = 0;
  };

  return audio;
}
