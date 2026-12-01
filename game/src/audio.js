// GLOWCAP HOLLOW — sound, synthesized with WebAudio only. No audio
// files: a pickup blip, a hit thud, a craft chime, a hound growl and
// a low night drone. The context starts on the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let droneNodes = null;

  function ensure() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = ((seed / 0x40000000) - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start();
  }

  function startDrone() {
    if (!ctx || droneNodes) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    osc2.type = 'triangle';
    osc2.frequency.value = 82.5;
    g.gain.value = 0.035;
    osc.connect(g);
    osc2.connect(g);
    g.connect(master);
    osc.start();
    osc2.start();
    droneNodes = { osc, osc2, g };
  }

  return {
    resume() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      startDrone();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    pickup() { tone(880, 0.09, 'sine', 0.12, 1320); },
    hit() { noise(0.12, 0.2, 900); tone(140, 0.1, 'square', 0.06, 70); },
    craft() { tone(523, 0.12, 'triangle', 0.1); setTimeout(() => tone(784, 0.16, 'triangle', 0.1), 70); },
    growl() { tone(85, 0.4, 'sawtooth', 0.08, 60); noise(0.35, 0.05, 300); },
    swing() { noise(0.08, 0.08, 2400); },
    dawn() { tone(392, 0.3, 'sine', 0.08); setTimeout(() => tone(587, 0.4, 'sine', 0.08), 140); },
  };
}
