let ctx = null;
let sfxGain = null;
let musicGain = null;
let noiseBuf = null;
let rawBurst = null;
let burstBuf = null;
let loadingBurst = false;
let sfxMuted = false;
let musicEnabled = true;
let musicPaused = false;
let musicTimer = null;
let musicStep = 0;
let nextNoteTime = 0;
let activeShowTimers = [];

// Romantic 4-bar progression: Cmaj7 -> Am9 -> Fmaj7 -> G6
const PROGRESSION = [
  {
    pad: [130.81, 196.0, 246.94, 329.63],
    arp: [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 659.25],
  },
  {
    pad: [110.0, 164.81, 246.94, 261.63],
    arp: [220.0, 261.63, 329.63, 493.88, 523.25, 493.88, 329.63, 587.33],
  },
  {
    pad: [87.31, 130.81, 220.0, 329.63],
    arp: [174.61, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 659.25],
  },
  {
    pad: [98.0, 146.83, 220.0, 246.94],
    arp: [196.0, 246.94, 293.66, 392.0, 493.88, 440.0, 392.0, 587.33],
  },
];

function prefetchBurst() {
  if (rawBurst || loadingBurst || typeof window === "undefined") return;
  loadingBurst = true;
  fetch("/burst.mp3")
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((ab) => {
      if (ab) rawBurst = ab;
      if (ab && ctx && !burstBuf) {
        ctx
          .decodeAudioData(ab.slice(0))
          .then((buf) => {
            if (buf) burstBuf = buf;
          })
          .catch(() => {});
      }
    })
    .catch(() => {});
}

function ensure() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxMuted ? 0 : 1;
    sfxGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = musicEnabled && !musicPaused ? 1 : 0;
    musicGain.connect(ctx.destination);
  }
  if (!noiseBuf && ctx) {
    const len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  prefetchBurst();
  if (rawBurst && !burstBuf && ctx) {
    const copy = rawBurst.slice(0);
    rawBurst = null;
    ctx
      .decodeAudioData(copy)
      .then((buf) => {
        if (buf) burstBuf = buf;
      })
      .catch(() => {});
  }
  return ctx;
}

function withAudio(fn) {
  if (sfxMuted) return;
  const c = ensure();
  if (!c) return;
  if (c.state === "running") fn(c);
  else
    c.resume()
      .then(() => {
        if (!sfxMuted && c.state === "running") fn(c);
      })
      .catch(() => {});
}

function updateMusicGain() {
  if (!ctx || !musicGain) return;
  const active = musicEnabled && !musicPaused && !document.hidden;
  const t = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setTargetAtTime(active ? 1 : 0, t, 0.35);
  if (active && ctx.state === "running" && !musicTimer) startMusicLoop();
}

function playPianoNote(c, freq, time, dur, vol, panVal = 0) {
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1150, time);
  filter.frequency.exponentialRampToValueAtTime(420, time + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.035);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  const osc1 = c.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(freq, time);

  const osc2 = c.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 2, time);
  const g2 = c.createGain();
  g2.gain.value = 0.14;

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);

  if (c.createStereoPanner) {
    const pan = c.createStereoPanner();
    pan.pan.value = panVal;
    filter.connect(g).connect(pan).connect(musicGain);
  } else {
    filter.connect(g).connect(musicGain);
  }

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + dur + 0.05);
  osc2.stop(time + dur + 0.05);
}

function playPadChord(c, freqs, time, dur) {
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 460;

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.015, time + 1.0);
  g.gain.setValueAtTime(0.015, time + dur - 1.1);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  filter.connect(g).connect(musicGain);

  for (const f of freqs) {
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }
}

function scheduleMusic() {
  if (!ctx || ctx.state !== "running" || !musicEnabled || musicPaused || document.hidden) {
    stopMusicLoop();
    return;
  }
  const stepDur = 0.48;
  while (nextNoteTime < ctx.currentTime + 0.65) {
    const barIdx = Math.floor(musicStep / 8) % PROGRESSION.length;
    const stepInBar = musicStep % 8;
    const bar = PROGRESSION[barIdx];

    if (stepInBar === 0) playPadChord(ctx, bar.pad, nextNoteTime, stepDur * 8.2);

    // Leave a soft breath on step 6 occasionally, play tender melody on step 7
    if (stepInBar !== 6 || barIdx % 2 === 1) {
      const freq = bar.arp[stepInBar];
      const vol = stepInBar === 0 || stepInBar === 7 ? 0.042 : 0.03;
      const pan = ((stepInBar % 4) - 1.5) * 0.16;
      playPianoNote(ctx, freq, nextNoteTime, stepInBar === 7 ? 2.4 : 1.75, vol, pan);
    }

    nextNoteTime += stepDur;
    musicStep++;
  }
}

function startMusicLoop() {
  if (musicTimer || !ctx || ctx.state !== "running") return;
  nextNoteTime = Math.max(ctx.currentTime + 0.08, nextNoteTime);
  scheduleMusic();
  musicTimer = setInterval(scheduleMusic, 220);
}

function stopMusicLoop() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state === "suspended") {
    c.resume()
      .then(() => {
        updateMusicGain();
      })
      .catch(() => {});
  } else {
    updateMusicGain();
  }
}

export function setMuted(v) {
  sfxMuted = !!v;
  if (ctx && sfxGain) {
    sfxGain.gain.setTargetAtTime(sfxMuted ? 0 : 1, ctx.currentTime, 0.03);
  }
}

export function isMuted() {
  return sfxMuted;
}

export function setMusicEnabled(v) {
  musicEnabled = !!v;
  const c = ensure();
  if (c && c.state === "suspended" && musicEnabled) {
    c.resume().then(updateMusicGain).catch(() => {});
  } else {
    updateMusicGain();
  }
}

export function isMusicEnabled() {
  return musicEnabled;
}

export function setMusicPaused(v) {
  musicPaused = !!v;
  updateMusicGain();
}

export function playFireworkLaunch(delay = 0) {
  withAudio((c) => {
    const t = c.currentTime + delay;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(980 + Math.random() * 320, t + 0.42);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(gain).connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.46);

    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.4);
    filter.Q.value = 1.8;
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.001, t);
    nGain.gain.linearRampToValueAtTime(0.06, t + 0.1);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(filter).connect(nGain).connect(sfxGain);
    src.start(t);
    src.stop(t + 0.44);
  });
}

export function playFireworkBurst(delay = 0, scale = 1) {
  withAudio((c) => {
    const t = c.currentTime + delay;
    const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 0.7;
      pan.connect(sfxGain);
    }
    const dest = pan || sfxGain;

    if (burstBuf) {
      const bSrc = c.createBufferSource();
      bSrc.buffer = burstBuf;
      bSrc.playbackRate.value = 0.88 + Math.random() * 0.24;
      const bGain = c.createGain();
      bGain.gain.setValueAtTime(0.55 * scale, t);
      bSrc.connect(bGain).connect(dest);
      bSrc.start(t);
    }

    // Deep sky boom layer
    const osc = c.createOscillator();
    const bGain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(105 * scale, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + 0.46);
    bGain.gain.setValueAtTime((burstBuf ? 0.18 : 0.3) * scale, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(bGain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.52);

    if (!burstBuf) {
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2600, t);
      filter.frequency.exponentialRampToValueAtTime(260, t + 0.75);
      const nGain = c.createGain();
      nGain.gain.setValueAtTime(0.24 * scale, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      src.connect(filter).connect(nGain).connect(dest);
      src.start(t);
      src.stop(t + 0.82);
    }

    // Crisp high sparkle crackles
    const pops = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < pops; i++) {
      const pt = t + 0.14 + Math.random() * 0.55;
      const pSrc = c.createBufferSource();
      pSrc.buffer = noiseBuf;
      const pFilter = c.createBiquadFilter();
      pFilter.type = "highpass";
      pFilter.frequency.value = 1800 + Math.random() * 2200;
      const pGain = c.createGain();
      pGain.gain.setValueAtTime(0.055 * scale, pt);
      pGain.gain.exponentialRampToValueAtTime(0.001, pt + 0.06);
      pSrc.connect(pFilter).connect(pGain).connect(dest);
      pSrc.start(pt);
      pSrc.stop(pt + 0.07);
    }
  });
}

export function playFireworksShow(count = 7) {
  for (const id of activeShowTimers) clearTimeout(id);
  activeShowTimers = [];
  for (let i = 0; i < count; i++) {
    const waitMs = Math.round(i * 620 + Math.random() * 160);
    const id = setTimeout(() => {
      playFireworkLaunch(0);
      playFireworkBurst(0.38, 0.82 + Math.random() * 0.3);
    }, waitMs);
    activeShowTimers.push(id);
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
    osc.connect(gain).connect(sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  });
}

export function playClick() {
  playChime(540, 0, 0.028, 0.07);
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

export function playSeat() {
  playChime(392.0, 0, 0.045, 0.18);
  playChime(493.88, 0.07, 0.045, 0.22);
}

export function playSwing() {
  withAudio((c) => {
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(340, t);
    f.frequency.linearRampToValueAtTime(680, t + 0.22);
    f.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(f).connect(g).connect(sfxGain);
    src.start(t);
    src.stop(t + 0.38);
  });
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
    src.connect(f).connect(g).connect(sfxGain);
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
    src.connect(f).connect(g).connect(sfxGain);
    src.start(t);
    src.stop(t + 0.98);
  });
}

export function playAction(n) {
  if (n === 3) {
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
      src.connect(f).connect(g).connect(sfxGain);
      src.start(t);
      src.stop(t + 0.16);
    });
  } else if (n === 4) {
    playChime(880, 0, 0.055, 0.18);
    playChime(1174.66, 0.08, 0.05, 0.28);
  } else {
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
    osc.connect(g).connect(sfxGain);
    osc.start(t);
    osc.stop(t + 0.065);
  });
}
