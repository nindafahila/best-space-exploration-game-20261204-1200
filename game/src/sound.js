// Synthesised sound: no audio files, everything is WebAudio oscillators and
// filtered noise started on the first user gesture.

export function createSound() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    setThrust(on) {
      if (!ensure()) return;
      if (on && !muted && !thrustNodes) {
        const src = ctx.createBufferSource();
        const len = ctx.sampleRate * 1;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const gain = ctx.createGain();
        gain.gain.value = 0.0;
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start();
        thrustNodes = { src, gain };
      } else if (!on && thrustNodes) {
        const nodes = thrustNodes;
        thrustNodes = null;
        nodes.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
        nodes.src.stop(ctx.currentTime + 0.2);
      }
      if (thrustNodes) thrustNodes.gain.gain.value = muted ? 0 : 0.12;
    },
    ping() { tone(880, 0.5, 'sine', 0.18, 440); },
    chime() {
      tone(523, 0.18, 'sine', 0.2);
      setTimeout(() => tone(659, 0.18, 'sine', 0.2), 110);
      setTimeout(() => tone(784, 0.35, 'sine', 0.22), 220);
    },
    dock() { tone(180, 0.25, 'triangle', 0.25, 90); tone(120, 0.3, 'sine', 0.2, 70); },
    hit() { tone(140, 0.3, 'square', 0.22, 60); },
    alarm() { tone(660, 0.16, 'square', 0.14); setTimeout(() => tone(520, 0.16, 'square', 0.14), 180); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.22), i * 140));
    },
  };
}
