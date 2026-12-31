let ctx = null;
let noiseBuf = null;
let burstBuf = null;
let loadingBurst = false;
let muted = false;

function ensure() {
  if (muted || typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!noiseBuf && ctx) {
    const len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  if (!burstBuf && !loadingBurst && ctx) {
    loadingBurst = true;
    fetch("/burst.mp3")
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && ctx ? ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) burstBuf = buf;
      })
      .catch(() => {});
  }
  return ctx;
}

function withAudio(fn) {
  const c = ensure();
  if (!c) return;
  if (c.state === "running") fn(c);
  else
    c.resume()
      .then(() => {
        if (!muted && c.state === "running") fn(c);
      })
      .catch(() => {});
}

export function unlockAudio() {
  ensure();
}

export function setMuted(v) {
  muted = !!v;
}

export function isMuted() {
  return muted;
}

export function playFireworkLaunch(delay = 0) {
  withAudio((c) => {
    const t = c.currentTime + delay;

    // Rising whistle
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(300 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(980 + Math.random() * 320, t + 0.42);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.065, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.46);

    // Air whoosh
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.4);
    filter.Q.value = 1.8;
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.001, t);
    nGain.gain.linearRampToValueAtTime(0.055, t + 0.1);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(filter).connect(nGain).connect(c.destination);
    src.start(t);
    src.stop(t + 0.44);
  });
}

export function playFireworkBurst(delay = 0, scale = 1) {
  withAudio((c) => {
    const t = c.currentTime + delay;

    if (burstBuf) {
      const bSrc = c.createBufferSource();
      bSrc.buffer = burstBuf;
      bSrc.playbackRate.value = 0.88 + Math.random() * 0.24;
      const bGain = c.createGain();
      bGain.gain.setValueAtTime(0.45 * scale, t);
      if (c.createStereoPanner) {
        const pan = c.createStereoPanner();
        pan.pan.value = (Math.random() - 0.5) * 0.7;
        bSrc.connect(bGain).connect(pan).connect(c.destination);
      } else {
        bSrc.connect(bGain).connect(c.destination);
      }
      bSrc.start(t);
      return;
    }

    // Fallback synthesized boom + crackle if burst.mp3 is still decoding
    const osc = c.createOscillator();
    const bGain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(115 * scale, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.45);
    bGain.gain.setValueAtTime(0.28 * scale, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(bGain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.52);

    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.75);
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.22 * scale, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    src.connect(filter).connect(nGain).connect(c.destination);
    src.start(t);
    src.stop(t + 0.82);

    const pops = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < pops; i++) {
      const pt = t + 0.14 + Math.random() * 0.55;
      const pSrc = c.createBufferSource();
      pSrc.buffer = noiseBuf;
      const pFilter = c.createBiquadFilter();
      pFilter.type = "highpass";
      pFilter.frequency.value = 1800 + Math.random() * 2200;
      const pGain = c.createGain();
      pGain.gain.setValueAtTime(0.06 * scale, pt);
      pGain.gain.exponentialRampToValueAtTime(0.001, pt + 0.06);
      pSrc.connect(pFilter).connect(pGain).connect(c.destination);
      pSrc.start(pt);
      pSrc.stop(pt + 0.07);
    }
  });
}

export function playFireworksShow(count = 6) {
  for (let i = 0; i < count; i++) {
    const base = i * 0.58 + Math.random() * 0.15;
    playFireworkLaunch(base);
    playFireworkBurst(base + 0.38, 0.8 + Math.random() * 0.32);
  }
}

export function playChime(freq = 587.33, delay = 0, vol = 0.07, dur = 0.38) {
  withAudio((c) => {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  });
}

export function playClick() {
  playChime(520, 0, 0.025, 0.08);
}

export function playApprove() {
  playChime(523.25, 0, 0.07, 0.32);
  playChime(659.25, 0.09, 0.07, 0.32);
  playChime(783.99, 0.18, 0.075, 0.42);
}

export function playRequest() {
  playChime(587.33, 0, 0.06, 0.25);
  playChime(783.99, 0.12, 0.06, 0.35);
}

export function playEmote() {
  playChime(698.46, 0, 0.065, 0.24);
  playChime(880, 0.08, 0.065, 0.32);
}

export function playTravel() {
  playChime(440, 0, 0.05, 0.25);
  playChime(554.37, 0.1, 0.055, 0.32);
}

export function playPhoto() {
  withAudio((c) => {
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1900;
    f.Q.value = 2.5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + 0.06);
  });
}

export function playBalloon() {
  withAudio((c) => {
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(220, t);
    f.frequency.linearRampToValueAtTime(750, t + 0.25);
    f.frequency.exponentialRampToValueAtTime(180, t + 0.9);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + 0.98);
  });
}

export function playAction(n) {
  if (n === 3) {
    // High five clap
    withAudio((c) => {
      const t = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1500;
      f.Q.value = 1.2;
      const g = c.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
      src.stop(t + 0.16);
    });
  } else if (n === 4) {
    // Kiss pop + sparkle
    playChime(880, 0, 0.055, 0.18);
    playChime(1174.66, 0.08, 0.05, 0.28);
  } else {
    // Hug / Hold hands / Godi warm chord
    playChime(440, 0, 0.045, 0.36);
    playChime(554.37, 0.06, 0.045, 0.36);
    playChime(659.25, 0.12, 0.045, 0.42);
  }
}

export function playStep() {
  withAudio((c) => {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(130 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.055);
    g.gain.setValueAtTime(0.032, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  });
}
