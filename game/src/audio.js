// Embervale — sound: every effect is synthesised with WebAudio, no audio files.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, low) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low || 900;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    chop() { noise(0.09, 0.16, 700); tone(140, 0.08, 'triangle', 0.1, 70); },
    clink() { tone(1180, 0.07, 'square', 0.05); tone(830, 0.1, 'square', 0.04, 620); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
    eat() { tone(320, 0.12, 'sine', 0.1, 240); tone(420, 0.1, 'sine', 0.08, 520); },
    craft() { tone(520, 0.1, 'triangle', 0.1); setTimeout(() => tone(780, 0.14, 'triangle', 0.1), 90); },
    build() { noise(0.18, 0.14, 500); tone(180, 0.16, 'triangle', 0.1, 120); },
    swish() { noise(0.12, 0.1, 1600); },
    hit() { noise(0.12, 0.18, 600); tone(90, 0.14, 'sawtooth', 0.12, 50); },
    bite() { tone(220, 0.16, 'sawtooth', 0.14, 90); noise(0.1, 0.12, 500); },
    howl() { tone(420, 0.9, 'sine', 0.05, 640); },
    gameOver() { tone(330, 0.4, 'triangle', 0.12, 220); setTimeout(() => tone(220, 0.6, 'triangle', 0.12, 130), 320); },
    dawn() { tone(523, 0.2, 'sine', 0.07); setTimeout(() => tone(659, 0.25, 'sine', 0.07), 160); },
  };
}
