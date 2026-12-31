let ctx = null;
let noiseBuf = null;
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
  return ctx;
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
  const c = ensure();
  if (!c || c.state !== "running") return;
  const t = c.currentTime + delay;

  // Rising whistle
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(280 + Math.random() * 120, t);
  osc.frequency.exponentialRampToValueAtTime(920 + Math.random() * 280, t + 0.42);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.06, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.46);

  // Air whoosh
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(600, t);
  filter.frequency.exponentialRampToValueAtTime(2400, t + 0.4);
  filter.Q.value = 1.8;
  const nGain = c.createGain();
  nGain.gain.setValueAtTime(0.001, t);
  nGain.gain.linearRampToValueAtTime(0.05, t + 0.1);
  nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
  src.connect(filter).connect(nGain).connect(c.destination);
  src.start(t);
  src.stop(t + 0.44);
}

export function playFireworkBurst(delay = 0, scale = 1) {
  const c = ensure();
  if (!c || c.state !== "running") return;
  const t = c.currentTime + delay;

  // Deep sky boom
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

  // Burst roar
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

  // Sparkle crackles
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
}

export function playFireworksShow(count = 5) {
  for (let i = 0; i < count; i++) {
    const base = i * 0.55 + Math.random() * 0.15;
    playFireworkLaunch(base);
    playFireworkBurst(base + 0.4, 0.85 + Math.random() * 0.3);
  }
}

export function playChime(freq = 587.33, delay = 0) {
  const c = ensure();
  if (!c || c.state !== "running") return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.4);
}

export function playApprove() {
  playChime(523.25, 0);
  playChime(659.25, 0.09);
  playChime(783.99, 0.18);
}

export function playEmote() {
  playChime(698.46, 0);
  playChime(880, 0.08);
}

export function playTravel() {
  playChime(440, 0);
  playChime(554.37, 0.1);
}
