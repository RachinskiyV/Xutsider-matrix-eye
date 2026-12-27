const canvas = document.getElementById("eyeCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;
const soundToggle = document.getElementById("soundToggle");
const authModal = document.getElementById("authModal");
const slotInputsEl = document.getElementById("slotInputs");
const readyBtn = document.getElementById("readyBtn");

const CFG = {
  step: 6,
  spin: 0.09,
  bg: "#020202",
  slots: 8,
  target: "xutsider",
  introWord: "Xutsider"
};

const st = {
  w: innerWidth,
  h: innerHeight,
  mx: innerWidth / 2,
  my: innerHeight / 2,
  lookX: 0,
  lookY: 0,
  focusing: false,
  focus: 0,
  blinking: false,
  blink: 0,
  angle: 0,

  panic: 0,
  panicVis: 0,
  holdingSpace: false,
  taps: [],
  panicTimer: 0,
  pLookX: 0,
  pLookY: 0,
  shakeX: 0,
  shakeY: 0,

  nightmareStart: 0,
  nightmareSec: 16,
  screamSec: 1.1,
  blackoutSec: 3.0,
  fadeSec: 1.6,
  screamed: false,
  strobe: 1,

  authOpen: false,
  matched: 0,
  typed: 0,
  typeBoost: 0,
  handleOk: false,
  hoverReady: false,
  hoverHandle: false,
  clickBoost: 0,

  m4CloseTimer: null,
  m4Pending: false,
  m4PendingUntil: 0,
  m4Active: false,
  m4Start: 0,
  m4MainSec: 30,
  m4IntroSec: 14.5,
  m4Fade: 1,
  m4Pulse: 0,
  m4Crimson: 0,
  m4Intro: false,
  m4TextAlpha: 0,
  m4GhostEye: 0,
  m4IntroT: 0,
  m4Screamed: false,
  hbAcc: 0,
  breathAcc: 0,
  bloodAcc: 0,
  sobAcc: 0,
  crackFlash: 0,
  lastCrack: -1,
  lastFrameNow: 0
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash2 = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return v - Math.floor(v);
};

function resize() {
  st.w = Math.max(1, innerWidth);
  st.h = Math.max(1, innerHeight);
  if (!canvas) return;
  canvas.width = st.w;
  canvas.height = st.h;
}

function mountLegend() {
  if (document.getElementById("controlsLegend")) return;
  const el = document.createElement("div");
  el.id = "controlsLegend";
  el.innerHTML = `
    <div><b>Cursor</b> — look</div>
    <div><b>LMB</b> — focus</div>
    <div><b>RMB</b> — blink</div>
    <div><b>Space (1x)</b> — light tremor</div>
    <div><b>Hold Space</b> — panic</div>
    <div><b>Spam Space</b> — nightmare (no blood)</div>
    <div><b>X &rarr; Xutsider &rarr; Ready</b> — Mode 4 (30s + weeping eye)</div>
  `;
  el.style.cssText =
    "position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:15;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;max-width:calc(100vw - 290px);padding:6px 12px;border-radius:8px;background:rgba(6,6,8,0.28);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,0.06);color:rgba(225,228,235,0.52);font:11px/1.3 system-ui,-apple-system,sans-serif;pointer-events:none;user-select:none";
  document.body.appendChild(el);
}

const sfx = {
  ctx: null,
  master: null,
  d1: null,
  d2: null,
  d3: null,
  dFilter: null,
  dGain: null,
  p1: null,
  p2: null,
  pSub: null,
  pFilter: null,
  pGain: null,
  shriek: null,
  shriekGain: null,
  nGain: null,
  noise: null,
  on: true,
  lastLvl: -1,
  lastTyped: -1,

  makeNoise() {
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    return buf;
  },

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.noise = this.makeNoise();

    this.master = this.ctx.createGain();
    this.master.gain.value = this.on ? 0.5 : 0;
    this.master.connect(this.ctx.destination);

    this.dFilter = this.ctx.createBiquadFilter();
    this.dFilter.type = "lowpass";
    this.dFilter.frequency.value = 480;
    this.dFilter.Q.value = 0.9;

    this.dGain = this.ctx.createGain();
    this.dGain.gain.value = 0.45;

    this.d1 = this.ctx.createOscillator();
    this.d1.type = "sine";
    this.d1.frequency.value = 65.41;

    this.d2 = this.ctx.createOscillator();
    this.d2.type = "triangle";
    this.d2.frequency.value = 98;

    this.d3 = this.ctx.createOscillator();
    this.d3.type = "sine";
    this.d3.frequency.value = 196;

    this.d1.connect(this.dFilter);
    this.d2.connect(this.dFilter);
    this.d3.connect(this.dFilter);
    this.dFilter.connect(this.dGain);
    this.dGain.connect(this.master);
    this.d1.start();
    this.d2.start();
    this.d3.start();

    this.pFilter = this.ctx.createBiquadFilter();
    this.pFilter.type = "lowpass";
    this.pFilter.frequency.value = 420;
    this.pFilter.Q.value = 1.6;

    this.pGain = this.ctx.createGain();
    this.pGain.gain.value = 0;

    this.p1 = this.ctx.createOscillator();
    this.p1.type = "sine";
    this.p1.frequency.value = 110;

    this.p2 = this.ctx.createOscillator();
    this.p2.type = "triangle";
    this.p2.frequency.value = 155.56;

    this.pSub = this.ctx.createOscillator();
    this.pSub.type = "sine";
    this.pSub.frequency.value = 55;

    this.p1.connect(this.pFilter);
    this.p2.connect(this.pFilter);
    this.pFilter.connect(this.pGain);
    this.pSub.connect(this.pGain);
    this.pGain.connect(this.master);
    this.p1.start();
    this.p2.start();
    this.pSub.start();

    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = "bandpass";
    sFilter.frequency.value = 2200;
    sFilter.Q.value = 8.5;

    this.shriekGain = this.ctx.createGain();
    this.shriekGain.gain.value = 0;

    this.shriek = this.ctx.createOscillator();
    this.shriek.type = "sine";
    this.shriek.frequency.value = 1620;

    this.shriek.connect(sFilter);
    sFilter.connect(this.shriekGain);
    this.shriekGain.connect(this.master);
    this.shriek.start();

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noise;
    nSrc.loop = true;

    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = "highpass";
    nFilter.frequency.value = 1850;

    this.nGain = this.ctx.createGain();
    this.nGain.gain.value = 0;

    nSrc.connect(nFilter);
    nFilter.connect(this.nGain);
    this.nGain.connect(this.master);
    nSrc.start();
  },

  toggle() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") this.ctx.resume();
    this.on = !this.on;
    this.master.gain.setTargetAtTime(this.on ? 0.5 : 0, this.ctx.currentTime, 0.06);
    if (soundToggle) soundToggle.textContent = this.on ? "Sound: ON" : "Sound: OFF";
  },

  clearAuthTension(fade = 0.08) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pGain.gain.setTargetAtTime(0, t, fade);
    this.shriekGain.gain.setTargetAtTime(0, t, fade);
    this.lastLvl = -1;
    this.lastTyped = -1;
  },

  mute(fade = 0.04) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.dGain.gain.setTargetAtTime(0, t, fade);
    this.pGain.gain.setTargetAtTime(0, t, fade);
    this.shriekGain.gain.setTargetAtTime(0, t, fade);
    this.nGain.gain.setTargetAtTime(0, t, fade);
  },

  setLevel(lvl) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.lastLvl = lvl;

    if (lvl === 0) {
      this.dGain.gain.setTargetAtTime(0.45, t, 0.35);
      this.dFilter.frequency.setTargetAtTime(480, t, 0.35);
      this.pFilter.type = "lowpass";
      this.pFilter.frequency.setTargetAtTime(420, t, 0.25);
      this.pFilter.Q.setTargetAtTime(1.6, t, 0.25);
      this.pGain.gain.setTargetAtTime(0, t, 0.25);
      this.shriekGain.gain.setTargetAtTime(0, t, 0.2);
      this.nGain.gain.setTargetAtTime(0, t, 0.25);
    } else if (lvl === 1) {
      this.dGain.gain.setTargetAtTime(0.38, t, 0.15);
      this.dFilter.frequency.setTargetAtTime(620, t, 0.15);
      this.pFilter.type = "lowpass";
      this.pFilter.frequency.setTargetAtTime(460, t, 0.15);
      this.pFilter.Q.setTargetAtTime(1.6, t, 0.15);
      this.pGain.gain.setTargetAtTime(0.14, t, 0.15);
      this.shriekGain.gain.setTargetAtTime(0, t, 0.15);
      this.nGain.gain.setTargetAtTime(0.02, t, 0.2);
    } else if (lvl === 2) {
      this.dGain.gain.setTargetAtTime(0.16, t, 0.08);
      this.dFilter.frequency.setTargetAtTime(220, t, 0.08);
      this.pFilter.type = "bandpass";
      this.pFilter.frequency.setTargetAtTime(920, t, 0.08);
      this.pFilter.Q.value = 3.2;
      this.pGain.gain.setTargetAtTime(0.48, t, 0.06);
      this.shriekGain.gain.setTargetAtTime(0.18, t, 0.08);
      this.nGain.gain.setTargetAtTime(0.15, t, 0.06);
    } else {
      this.dGain.gain.setTargetAtTime(0.05, t, 0.08);
      this.pGain.gain.setTargetAtTime(0.28, t, 0.08);
      this.shriekGain.gain.setTargetAtTime(0.22, t, 0.06);
      this.nGain.gain.setTargetAtTime(0.16, t, 0.06);
    }
  },

  tone(type, f0, f1, dur, amp, q = 4, filterType = "bandpass", filterFreq = 1200) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);

    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t);
    flt.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  },

  noiseBurst(dur, amp, type, freq, q = 2, offset = 0, delay = 0) {
    if (!this.on || !this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;

    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(t, offset, dur + 0.03);
  },

  letter(matched, ok) {
    const r = clamp(matched / CFG.slots, 0.12, 1);
    const base = (ok ? 160 : 110) + r * 560;
    this.tone(ok ? "sawtooth" : "square", base, ok ? base * 1.5 : base * 0.72, 0.19, (ok ? 0.18 : 0.11) + r * 0.26, 4.5, "bandpass", 650 + r * 1900);
  },

  hoverScare(isHandle) {
    const f = isHandle ? 340 : 520;
    const d = isHandle ? 0.36 : 0.48;
    this.tone("sawtooth", f, 140, d, isHandle ? 0.24 : 0.36, 3.8, "bandpass", isHandle ? 1400 : 2100);
    this.tone("square", f * 1.47, 190, d * 0.9, isHandle ? 0.16 : 0.24, 3.8, "bandpass", isHandle ? 1600 : 2300);
  },

  crack(stage) {
    const d = 0.55 + stage * 0.12;
    this.tone("sine", 125, 24, 0.38, 0.85, 1, "lowpass", 400);
    this.tone("sawtooth", 1450 + stage * 380, 420, d, 0.75, 2.4, "bandpass", 2600);
    this.noiseBurst(d * 0.85, 0.68, "highpass", 1200, 1, Math.random() * 1.1);
  },

  bloodTick(intensity) {
    this.noiseBurst(0.34, 0.42 * intensity, "bandpass", 260 + Math.random() * 180, 3.6, Math.random() * 1.4);
    this.noiseBurst(0.11, 0.36 * intensity, "bandpass", 1300, 9.5, Math.random() * 1.5, 0);
    this.noiseBurst(0.11, 0.36 * intensity, "bandpass", 1600, 9.5, Math.random() * 1.5, 0.14);
  },

  blink() {
    this.noiseBurst(0.15, 0.24, "lowpass", 520, 1, Math.random() * 1.2);
  },

  heartbeat(intensity) {
    this.tone("sine", 62, 26, 0.15, 0.7 * intensity, 1, "lowpass", 220);
    this.tone("sine", 50, 24, 0.15, 0.5 * intensity, 1, "lowpass", 200);
  },

  breath(intensity) {
    this.noiseBurst(0.66, 0.32 * intensity, "bandpass", 980, 2.6, Math.random() * 1.1);
  },

  scream(dur = 1.6) {
    this.tone("sawtooth", 760, 280, dur, 0.9, 2.1, "bandpass", 2100);
    this.tone("square", 1120, 360, dur, 0.7, 2.1, "bandpass", 2400);
    this.noiseBurst(dur, 0.82, "highpass", 850, 1, 0);
  },

  sob(intensity) {
    this.tone("sine", 420 + Math.random() * 60, 240, 0.55, 0.14 * intensity, 4.2, "bandpass", 680);
  },

  tick(tSec, lvl, elapsed, scream, black, act, authTension) {
    if (!this.on || !this.ctx) return;

    if (st.m4Intro) {
      const now = this.ctx.currentTime;
      this.dGain.gain.setTargetAtTime(0, now, 0.15);
      this.pGain.gain.setTargetAtTime(0, now, 0.15);
      this.shriekGain.gain.setTargetAtTime(0, now, 0.15);
      this.nGain.gain.setTargetAtTime(st.m4TextAlpha * 0.08, now, 0.12);
      this.lastLvl = -1;
      return;
    }

    if (scream || black || act === 5 || st.m4Pending) {
      this.lastLvl = -1;
      return;
    }

    if (lvl !== this.lastLvl) this.setLevel(lvl);

    const now = this.ctx.currentTime;
    if (lvl === 0 && authTension > 0) {
      const hb = (st.hoverReady ? 0.25 : 0) + (st.hoverHandle ? 0.18 : 0);
      this.dGain.gain.setTargetAtTime(0.18, now, 0.08);
      this.nGain.gain.setTargetAtTime(0.02, now, 0.08);
      this.pGain.gain.setTargetAtTime(clamp(authTension * 0.56 + hb, 0, 0.88), now, 0.04);
      this.shriekGain.gain.setTargetAtTime(clamp(authTension * 0.32 + hb * 0.6, 0, 0.58), now, 0.04);
      this.shriek.frequency.setTargetAtTime(1450 + authTension * 1350 + Math.sin(tSec * 36) * 340, now, 0.03);
      return;
    }
    if (lvl === 0) return;

    if (lvl === 1) {
      this.p1.frequency.setTargetAtTime(92 + Math.sin(tSec * 5) * 6, now, 0.08);
      this.p2.frequency.setTargetAtTime(123 + Math.sin(tSec * 3.4) * 5, now, 0.08);
      this.pSub.frequency.setTargetAtTime(46, now, 0.12);
    } else if (lvl === 2) {
      const sw = Math.sin(tSec * 14) * 34 + (Math.random() - 0.5) * 44;
      this.p1.frequency.setTargetAtTime(Math.max(55, 118 + sw), now, 0.03);
      this.p2.frequency.setTargetAtTime(Math.max(85, 174 - sw * 1.35), now, 0.03);
      this.pSub.frequency.setTargetAtTime(38 + Math.sin(tSec * 7) * 9, now, 0.05);
      this.shriek.frequency.setTargetAtTime(1320 + Math.sin(tSec * 21) * 380, now, 0.03);
      this.nGain.gain.setTargetAtTime(Math.random() > 0.7 ? 0.24 : 0.1, now, 0.03);
    } else if (lvl === 3) {
      const r = clamp(elapsed / 12, 0, 1);
      const base = 118 + r * 95;
      this.pFilter.frequency.setTargetAtTime(620 + r * 1500, now, 0.08);
      this.p1.frequency.setTargetAtTime(base + Math.sin(tSec * 9) * 18, now, 0.05);
      this.p2.frequency.setTargetAtTime(base * (1.41 + r * 0.18), now, 0.05);
      this.pSub.frequency.setTargetAtTime(46 + r * 28, now, 0.12);
      this.pGain.gain.setTargetAtTime(0.24 + r * 0.36, now, 0.08);
      this.shriek.frequency.setTargetAtTime(Math.max(700, 1480 + r * 1450 + Math.sin(tSec * (18 + r * 34)) * (260 + r * 520)), now, 0.03);
      this.shriekGain.gain.setTargetAtTime(0.16 + r * 0.34, now, 0.06);
      this.nGain.gain.setTargetAtTime((0.08 + r * 0.24) * (Math.random() > 0.65 ? 1.4 : 0.65), now, 0.04);
    } else if (lvl === 4) {
      const r = clamp(elapsed / 24, 0.1, 1);
      this.dGain.gain.setTargetAtTime(0.02, now, 0.1);
      this.pGain.gain.setTargetAtTime(0.22 + r * 0.56, now, 0.08);
      this.shriek.frequency.setTargetAtTime(1100 + act * 420 + Math.sin(tSec * 39) * 340, now, 0.03);
      this.shriekGain.gain.setTargetAtTime(act >= 3 ? 0.04 : 0.06 + r * 0.2, now, 0.06);
      this.nGain.gain.setTargetAtTime((act >= 3 ? 0.32 : 0.04) + r * 0.28, now, 0.04);
    }
  }
};

if (soundToggle) soundToggle.textContent = "Sound: ON";

function wakeAudio() {
  if (!sfx.ctx) {
    sfx.init();
    if (!sfx.ctx) return;
    if (soundToggle) soundToggle.textContent = sfx.on ? "Sound: ON" : "Sound: OFF";
    if (sfx.on) sfx.setLevel(st.panic);
  } else if (sfx.ctx.state === "suspended" && sfx.on) {
    sfx.ctx.resume();
  }
}

function resetModeState(keepAuth = false) {
  if (st.m4CloseTimer) {
    clearTimeout(st.m4CloseTimer);
    st.m4CloseTimer = null;
  }

  st.focusing = false;
  st.blinking = false;
  st.holdingSpace = false;
  st.taps = [];
  st.panicTimer = 0;
  st.pLookX = 0;
  st.pLookY = 0;
  st.shakeX = 0;
  st.shakeY = 0;
  st.screamed = false;
  st.strobe = 1;

  st.m4Pending = false;
  st.m4PendingUntil = 0;
  st.m4Active = false;
  st.m4Start = 0;
  st.m4Fade = 1;
  st.m4Pulse = 0;
  st.m4Crimson = 0;
  st.m4Intro = false;
  st.m4TextAlpha = 0;
  st.m4GhostEye = 0;
  st.m4IntroT = 0;
  st.m4Screamed = false;
  st.hbAcc = 0;
  st.breathAcc = 0;
  st.bloodAcc = 0;
  st.sobAcc = 0;
  st.crackFlash = 0;
  st.lastCrack = -1;

  st.typeBoost = 0;
  st.clickBoost = 0;
  st.hoverReady = false;
  st.hoverHandle = false;

  if (!keepAuth) {
    st.authOpen = false;
    st.matched = 0;
    st.typed = 0;
    st.handleOk = false;
    if (authModal) {
      authModal.classList.add("hidden");
      authModal.classList.remove("crack", "complete", "denied");
    }
  }

  sfx.lastLvl = -1;
  sfx.lastTyped = -1;
  if (sfx.on && sfx.ctx) {
    sfx.clearAuthTension(0.06);
    sfx.setLevel(0);
  }
}

function checkSlots(fire = true) {
  if (!slotInputsEl) return;
  let matched = 0;
  let typed = 0;
  let okAll = true;

  for (let i = 0; i < CFG.slots; i++) {
    const inp = slotInputsEl.children[i];
    if (!inp) {
      okAll = false;
      continue;
    }
    const raw = inp.value || "";
    if (raw) typed++;
    const ch = raw.toLowerCase();
    const ok = ch === CFG.target[i];
    inp.classList.toggle("matched", ok && ch !== "");
    if (ok && ch !== "") matched++;
    if (!ok) okAll = false;
  }

  st.matched = matched;
  st.typed = typed;
  st.handleOk = okAll;
  if (authModal) authModal.classList.toggle("complete", okAll);
  if (readyBtn) readyBtn.classList.toggle("locked", !okAll);

  if (fire && typed !== sfx.lastTyped) {
    wakeAudio();
    st.typeBoost = 1;
    const rx = Math.min(st.w * 0.34, 360);
    const ry = rx * 0.43;
    st.pLookX = (Math.random() > 0.5 ? 1 : -1) * rx * (0.18 + Math.random() * 0.22);
    st.pLookY = (Math.random() - 0.5) * ry * 0.25;
    st.shakeX = (Math.random() - 0.5) * 34;
    st.shakeY = (Math.random() - 0.5) * 24;
    sfx.letter(Math.max(1, matched), matched >= typed);
  }
  sfx.lastTyped = typed;
}

function buildSlots() {
  if (!slotInputsEl) return;
  slotInputsEl.innerHTML = "";
  for (let i = 0; i < CFG.slots; i++) {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.maxLength = 1;
    inp.className = "slot-char";
    inp.autocomplete = "off";
    inp.spellcheck = false;
    inp.dataset.index = String(i);
    inp.style.setProperty("--tx", `${((Math.random() - 0.5) * 120).toFixed(0)}px`);
    inp.style.setProperty("--ty", `${(25 + Math.random() * 90).toFixed(0)}px`);
    inp.style.setProperty("--tr", `${((Math.random() - 0.5) * 110).toFixed(0)}deg`);

    inp.addEventListener("mouseenter", () => {
      st.hoverHandle = true;
      wakeAudio();
      sfx.hoverScare(true);
    });
    inp.addEventListener("mouseleave", () => {
      st.hoverHandle = false;
    });
    inp.addEventListener("input", (e) => {
      if (e.target.value.length > 1) e.target.value = e.target.value.slice(-1);
      wakeAudio();
      checkSlots(true);
      if (e.target.value && i < CFG.slots - 1) slotInputsEl.children[i + 1]?.focus();
    });
    inp.addEventListener("keydown", (e) => {
      wakeAudio();
      if (e.key === "Backspace" && !e.target.value && i > 0) slotInputsEl.children[i - 1]?.focus();
      if (e.key === "Enter") {
        e.preventDefault();
        startMode4();
      }
    });
    slotInputsEl.appendChild(inp);
  }
}

function openAuth() {
  resetModeState(true);
  st.panic = 0;
  st.nightmareStart = 0;
  wakeAudio();
  st.authOpen = true;
  st.matched = 0;
  st.typed = 0;
  st.typeBoost = 0.65;
  st.handleOk = false;
  st.clickBoost = 0;
  if (authModal) authModal.classList.remove("hidden", "crack", "complete", "denied");
  if (readyBtn) readyBtn.classList.add("locked");
  if (slotInputsEl) {
    for (const el of slotInputsEl.children) {
      el.disabled = false;
      el.readOnly = false;
      el.value = "";
      el.classList.remove("matched");
    }
    slotInputsEl.children[0]?.focus();
  }
}

function closeAuth() {
  resetModeState(false);
}

function startMode4() {
  if (st.m4Active || st.m4Pending) return;
  checkSlots(false);
  if (!st.handleOk) {
    if (authModal) {
      authModal.classList.remove("denied");
      void authModal.offsetWidth;
      authModal.classList.add("denied");
    }
    const bad = slotInputsEl
      ? Array.from(slotInputsEl.children).find((el, idx) => (el.value || "").toLowerCase() !== CFG.target[idx])
      : null;
    if (bad) bad.focus();
    return;
  }
  wakeAudio();
  if (st.m4CloseTimer) clearTimeout(st.m4CloseTimer);
  st.holdingSpace = false;
  st.taps = [];
  st.nightmareStart = 0;
  st.hoverReady = false;
  st.hoverHandle = false;
  st.clickBoost = 1;
  if (authModal) authModal.classList.add("crack");
  st.m4Pending = true;
  st.m4PendingUntil = performance.now() + 1850;
  sfx.mute(0.18);
  st.m4CloseTimer = setTimeout(() => {
    st.m4CloseTimer = null;
    st.authOpen = false;
    st.matched = 0;
    st.typed = 0;
    st.handleOk = false;
    if (authModal) {
      authModal.classList.add("hidden");
      authModal.classList.remove("crack", "complete", "denied");
    }
  }, 620);
}

if (readyBtn) {
  readyBtn.addEventListener("mouseenter", () => {
    st.hoverReady = true;
    wakeAudio();
    sfx.hoverScare(false);
  });
  readyBtn.addEventListener("mouseleave", () => {
    st.hoverReady = false;
  });
  readyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startMode4();
  });
}

if (soundToggle) {
  soundToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    sfx.toggle();
  });
}

addEventListener("resize", resize);
addEventListener("mousemove", (e) => {
  st.mx = e.clientX;
  st.my = e.clientY;
});
addEventListener("mousedown", (e) => {
  wakeAudio();
  if (e.button === 0) st.focusing = true;
  if (e.button === 2) {
    st.blinking = true;
    sfx.blink();
  }
});
addEventListener("mouseup", (e) => {
  if (e.button === 0) st.focusing = false;
});
addEventListener("contextmenu", (e) => e.preventDefault());

addEventListener("keydown", (e) => {
  const inSlot = document.activeElement && document.activeElement.classList.contains("slot-char");
  if (!inSlot && e.key.toLowerCase() === "x" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.repeat) {
    e.preventDefault();
    st.authOpen ? closeAuth() : openAuth();
    return;
  }
  if (e.key === "Escape" && st.authOpen) {
    e.preventDefault();
    closeAuth();
    return;
  }
  if (st.authOpen || st.m4Active || st.m4Pending || e.code !== "Space") return;

  e.preventDefault();
  wakeAudio();
  const now = performance.now();

  if (!e.repeat) {
    st.taps = st.taps.filter((t) => now - t < 1300);
    st.taps.push(now);
    if (st.taps.length >= 4) {
      st.panic = 3;
      st.nightmareStart = now;
      st.screamed = false;
    } else {
      st.panic = st.panic === 0 ? 1 : 0;
    }
  } else {
    st.holdingSpace = true;
    if (st.panic < 3) st.panic = 2;
  }
});

addEventListener("keyup", (e) => {
  if (e.code !== "Space") return;
  st.holdingSpace = false;
  if (st.authOpen || st.m4Active || st.m4Pending) return;
  if (st.panic === 2) st.panic = 1;
});

const stageOf = (s) => (s < 5 ? 1 : s < 10 ? 2 : 3);
const actOf = (s) => (s < 6 ? 1 : s < 12 ? 2 : s < 18 ? 3 : s < 25 ? 4 : 5);

const PIXEL_FONT = {
  X: ["1...1", ".1.1.", "..1..", ".1.1.", "1...1"],
  u: ["1...1", "1...1", "1...1", "1...1", ".111."],
  t: ["..1..", "11111", "..1..", "..1..", "..11."],
  s: [".1111", "1....", ".111.", "....1", "1111."],
  i: [".111.", "..1..", "..1..", "..1..", ".111."],
  d: ["....1", ".1111", "1...1", "1...1", ".1111"],
  e: [".111.", "1...1", "11111", "1....", ".111."],
  r: ["11.11", "1..1.", "1....", "1....", "111.."]
};

function drawWeepingEye(cx0, cy0, alpha, tSec, introT) {
  if (!ctx) return;
  const rx = Math.min(st.w * 0.27, 290);
  const ry = rx * 0.43;
  const step = 5;
  const cx = cx0 + (Math.random() - 0.5) * 14 + Math.sin(tSec * 58) * 3.5;
  const cy = cy0 + (Math.random() - 0.5) * 10 + Math.cos(tSec * 49) * 2.5;
  const pOffY = ry * 0.34;
  const irisR = ry * 0.92;
  const tearProg = clamp((introT - 2.8) / 3.5, 0.2, 1);

  ctx.save();
  for (let y = cy - ry * 1.45; y <= cy + ry * 1.45; y += step) {
    const rowTear = Math.random() > 0.88 ? (Math.random() - 0.5) * 18 : 0;
    for (let x = cx - rx * 1.2; x <= cx + rx * 1.2; x += step) {
      const gx = x + rowTear;
      const nx = (gx - cx) / rx;
      const ny = (y - cy) / ry;
      const lid = Math.pow(Math.max(0, Math.cos(Math.min(Math.abs(nx), 1) * Math.PI * 0.5)), 1.25) - Math.abs(ny);
      const irisD = Math.hypot(gx - cx, y - (cy + pOffY * 0.45)) / irisR;
      let b = 0;

      if (Math.abs(nx) <= 1.06 && lid > 0) {
        const slit = Math.hypot((gx - cx) / (irisR * 0.14), (y - (cy + pOffY)) / (irisR * 0.62));
        const hi = Math.hypot((gx - (cx - irisR * 0.09)) / (irisR * 0.07), (y - (cy + pOffY - irisR * 0.12)) / (irisR * 0.07));
        if (slit < 1) b = hi < 0.7 ? 0.95 : 0.01;
        else if (irisD < 1) {
          const phi = Math.atan2(y - (cy + pOffY * 0.45), gx - cx);
          const rays = Math.max(0, Math.cos(phi * 22) * 0.35 + Math.sin(phi * 11) * 0.2);
          b = irisD > 0.92 ? 1 : clamp(0.12 + rays * (1 - irisD * 0.4), 0.06, 0.72);
        } else b = (0.14 + 0.26 * Math.max(0, 1 - Math.abs(nx) * 0.75)) * Math.min(1, lid * 2.2);
      } else {
        const skinD = Math.hypot(nx / 1.24, ny / 1.75);
        if (skinD >= 1.55) continue;
        const rim = Math.abs(nx) <= 1.06 && lid <= 0 && lid > -0.14 ? Math.pow(1 - Math.abs(lid) / 0.14, 2) * 0.96 : 0;
        const fade = Math.max(0, 1 - Math.pow(skinD / 1.55, 1.9));
        b = Math.max(0, rim + fade * 0.16 + (hash2(x, y) - 0.25) * 0.22 * fade);
      }
      if (b <= 0.06) continue;
      const tone = Math.round(clamp(b, 0, 1) * 238);
      ctx.fillStyle = `rgba(${tone},${tone},${tone},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.75, b * step * 0.43), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const [ox, len, spd, ph, w] of [
    [-0.24, 120, 54, 0.12, 2.6],
    [-0.08, 165, 68, 0.58, 3.1],
    [0.09, 185, 74, 0.29, 3.2],
    [0.25, 130, 58, 0.82, 2.6]
  ]) {
    const tx = cx + rx * ox;
    const startY = cy + Math.pow(Math.max(0, Math.cos(Math.abs(ox) * Math.PI * 0.5)), 1.25) * ry;
    const maxLen = len * tearProg;
    const tr = (tSec * spd + ph * maxLen) % (maxLen + 32);
    const g = ctx.createLinearGradient(tx, startY, tx, startY + tr);
    g.addColorStop(0, `rgba(215,222,232,${alpha * 0.78})`);
    g.addColorStop(0.65, `rgba(145,160,180,${alpha * 0.45})`);
    g.addColorStop(1, `rgba(95,110,130,${alpha * 0.05})`);
    ctx.fillStyle = g;
    ctx.fillRect(tx - w * 0.5, startY, w, Math.max(6, tr));
    ctx.fillStyle = `rgba(232,238,245,${alpha * 0.88})`;
    ctx.beginPath();
    ctx.ellipse(tx, startY + tr, w * 0.75, w * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPixelWord(text, cx, cy, alpha, tSec) {
  if (!ctx) return;
  const u = clamp(Math.round(st.w / 225), 3, 6);
  const gap = Math.max(2, Math.round(u * 1.15));
  const totalW = text.length * 5 * u + (text.length - 1) * gap;
  let x0 = cx - totalW * 0.5;
  const y0 = cy - 2.5 * u;

  ctx.save();
  for (let i = 0; i < text.length; i++) {
    const rows = PIXEL_FONT[text[i]] || PIXEL_FONT.i;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] !== "1") continue;
        const flick = hash2(i * 37 + c * 13 + r * 7, Math.floor(tSec * 18));
        const tone = flick > 0.88 ? 225 : 155;
        ctx.fillStyle = flick < 0.24 ? `rgba(6,6,8,${alpha * 0.9})` : `rgba(${tone},${tone},${tone + 6},${alpha * 0.88})`;
        ctx.fillRect(x0 + c * u, y0 + r * u, Math.max(1, u - 1.5), Math.max(1, u - 1.5));
      }
    }
    x0 += 5 * u + gap;
  }
  ctx.restore();
}

function update(tSec, now) {
  const dt = st.lastFrameNow ? clamp((now - st.lastFrameNow) / 1000, 0.004, 0.05) : 0.016;
  st.lastFrameNow = now;

  const cx = st.w / 2;
  const cy = st.h / 2;
  const rx = Math.min(st.w * 0.34, 360);
  const ry = rx * 0.43;

  let elapsed = 0, scream = false, black = false, calmFade = 1, act = 0, m4Elapsed = 0, blood = 0, crackStage = 0;

  st.clickBoost = Math.max(0, st.clickBoost - 0.035);
  st.typeBoost = Math.max(0, st.typeBoost - 0.045);
  st.crackFlash = Math.max(0, st.crackFlash - 0.08);
  st.m4Pulse = 0;
  st.m4Crimson = 0;
  st.m4Intro = false;
  st.m4TextAlpha = 0;
  st.m4GhostEye = 0;
  st.m4IntroT = 0;

  if (st.m4Pending) {
    if (now >= st.m4PendingUntil) {
      st.m4Pending = false;
      st.panic = 4;
      st.m4Active = true;
      st.m4Start = now;
      st.m4Fade = 1;
      st.m4Screamed = false;
      st.hbAcc = st.breathAcc = st.bloodAcc = st.sobAcc = 0;
      st.lastCrack = -1;
    } else black = true;
  } else if (st.m4Active) {
    m4Elapsed = (now - st.m4Start) / 1000;
    if (m4Elapsed < st.m4MainSec) {
      act = actOf(m4Elapsed);
      st.hbAcc += dt;
      if (act < 5 && st.hbAcc >= (act === 1 ? 0.78 : act === 2 ? 0.56 : 0.42)) {
        st.hbAcc = 0;
        sfx.heartbeat(0.45 + act * 0.12);
      }
      if (act >= 2 && act < 5) {
        st.breathAcc += dt;
        if (st.breathAcc >= 1.2) {
          st.breathAcc = 0;
          sfx.breath(act === 2 ? 0.55 : 0.85);
        }
      }
      if (act === 3) {
        blood = clamp((m4Elapsed - 12) / 5.5, 0.15, 0.85);
        st.bloodAcc += dt;
        if (st.bloodAcc >= 0.42) {
          st.bloodAcc = 0;
          sfx.bloodTick(0.75 + blood * 0.35);
        }
      } else if (act === 4) {
        const t4 = (m4Elapsed - 18) / 7;
        blood = clamp(0.85 + t4 * 0.15, 0.85, 1);
        crackStage = t4 < 0.22 ? 1 : t4 < 0.48 ? 2 : t4 < 0.75 ? 3 : 4;
        if (crackStage !== st.lastCrack) {
          st.lastCrack = crackStage;
          st.crackFlash = 1;
          sfx.crack(crackStage);
        }
        st.bloodAcc += dt;
        if (st.bloodAcc >= 0.28) {
          st.bloodAcc = 0;
          sfx.bloodTick(1.05);
        }
      } else if (act === 5) {
        const t5 = clamp((m4Elapsed - 25) / 5, 0, 1);
        const fl = 0.5 + 0.5 * Math.sin(tSec * 38);
        const dw = Math.pow(Math.abs(Math.sin(tSec * 16)), 1.6);
        crackStage = 4;
        blood = clamp(1 - t5 * 0.55, 0.45, 1);
        if (!st.m4Screamed) {
          st.m4Screamed = true;
          sfx.scream(1.55);
        }
        const tail = t5 < 0.75 ? 1 : 1 - (t5 - 0.75) / 0.25;
        st.m4Pulse = clamp((0.35 + fl * 0.45 + dw * 0.2) * tail, 0, 0.99);
        st.m4Crimson = clamp((0.35 + fl * 0.65) * (1 - t5 * 0.65), 0, 0.9);
        st.m4Fade = tail;
        if (t5 > 0.55) sfx.mute(0.25);
      }
    } else if (m4Elapsed < st.m4MainSec + st.m4IntroSec) {
      const iT = m4Elapsed - st.m4MainSec;
      st.m4Intro = true;
      st.m4IntroT = iT;
      black = true;
      if (iT >= 3 && iT < 6.5) {
        const p = Math.sin(((iT - 3) / 3.5) * Math.PI);
        const r = Math.random();
        st.m4GhostEye = clamp(p * 1.15 * (r < 0.24 ? 0 : r < 0.48 ? 0.32 : 1), 0, 0.98);
        st.sobAcc += dt;
        if (st.sobAcc >= 1.05 && st.m4GhostEye > 0.2) {
          st.sobAcc = 0;
          sfx.sob(0.75);
        }
      } else if (iT >= 6.5 && iT < 10.5) st.m4TextAlpha = clamp((iT - 6.5) / 1.1, 0, 1);
      else if (iT >= 10.5) st.m4TextAlpha = clamp(1 - (iT - 10.5) / 4, 0, 1);
    } else {
      resetModeState(false);
      st.panic = 0;
      st.lookX = st.lookY = 0;
      st.nightmareStart = now;
    }
  } else if (st.panic === 3) {
    elapsed = (now - st.nightmareStart) / 1000;
    const end = st.nightmareSec + st.screamSec + st.blackoutSec;
    if (elapsed >= st.nightmareSec && elapsed < st.nightmareSec + st.screamSec) {
      scream = true;
      if (!st.screamed) {
        st.screamed = true;
        sfx.scream(st.screamSec);
      }
    } else if (elapsed >= st.nightmareSec + st.screamSec && elapsed < end) {
      black = true;
      sfx.mute(0.02);
    } else if (elapsed >= end) {
      resetModeState(false);
      st.panic = 0;
      st.nightmareStart = now;
      elapsed = 0;
    }
  } else if (st.panic === 0 && st.nightmareStart > 0) {
    const d = (now - st.nightmareStart) / 1000;
    if (d < st.fadeSec) calmFade = clamp(d / st.fadeSec, 0.04, 1);
  }

  const authTension = st.authOpen
    ? clamp(0.22 + (st.typed / CFG.slots) * 0.72 + st.typeBoost * 0.45 + (st.hoverReady ? 0.42 : 0) + (st.hoverHandle ? 0.25 : 0) + st.clickBoost * 0.4, 0, 1)
    : st.clickBoost * 0.5;
  const stage = st.panic === 3 ? stageOf(elapsed) : 0;
  const m4Ramp = st.panic === 4 ? clamp(m4Elapsed / 24, 0.1, 1) : 0;

  const targetVis =
    st.panic === 0 ? authTension * 0.75 :
    st.panic === 1 ? 0.25 :
    st.panic === 2 ? 0.72 :
    st.panic === 4 ? [0, 0.12, 0.45, 0.75, 0.92, 1][act] :
    0.72 + stage * 0.1;

  st.panicVis += (targetVis - st.panicVis) * 0.14;
  st.focus += ((st.focusing ? 1 : 0) - st.focus) * 0.14;

  st.panicTimer -= dt;
  if (!black && st.panicTimer <= 0) {
    if (st.authOpen && (st.hoverReady || st.typeBoost > 0.15)) {
      st.panicTimer = 0.055;
      st.pLookX = (Math.random() > 0.5 ? 1 : -1) * rx * (0.22 + Math.random() * 0.18);
      st.pLookY = (Math.random() - 0.5) * ry * 0.22;
    } else if (st.panic === 2) {
      st.panicTimer = 0.11 + Math.random() * 0.07;
      st.pLookX = (Math.random() > 0.5 ? 1 : -1) * rx * (0.26 + Math.random() * 0.14);
      st.pLookY = (Math.random() - 0.5) * ry * 0.22;
    } else if (st.panic === 3) {
      const iv = stage === 1 ? 0.12 : stage === 2 ? 0.06 : 0.035;
      st.panicTimer = iv + Math.random() * iv;
      st.pLookX = (Math.random() - 0.5) * rx * 0.42;
      st.pLookY = (Math.random() - 0.5) * ry * 0.28;
    } else if (st.panic === 4) {
      const iv = act === 5 ? 0.024 : act === 1 ? 0.24 : act === 2 ? 0.12 : act === 3 ? 0.08 : 0.05;
      const sp = act === 1 ? 0.26 : act === 2 ? 0.36 : 0.42;
      st.panicTimer = iv + (act === 5 ? 0 : Math.random() * iv);
      st.pLookX = (Math.random() > 0.5 ? 1 : -1) * rx * sp * (0.4 + Math.random() * 0.6);
      st.pLookY = (Math.random() - 0.5) * ry * 0.22;
    }
  }

  const hasInputActivity = st.authOpen && (st.hoverReady || st.typeBoost > 0.12 || st.typed > 0);
  const rxNorm = (st.mx - cx) / (st.w * 0.42);
  const ryNorm = (st.my - cy) / (st.h * 0.42);
  const len = Math.hypot(rxNorm, ryNorm) || 1;
  const nx = len > 1 ? rxNorm / len : rxNorm;
  const ny = len > 1 ? ryNorm / len : ryNorm;
  const mix = st.panic === 0 ? (hasInputActivity ? 0.85 : 0) : st.panic === 1 ? 0 : st.panic === 4 ? (act === 5 ? 0.96 : 0.9) : 0.85;

  const jAmp = st.panic === 0 ? st.focus * 1.4 + authTension * 22 : st.panic === 1 ? 3.2 : st.panic === 2 ? 10 : st.panic === 4 ? [0, 2, 9, 16, 22, 36][act] : scream ? 26 : 9 + stage * 6;
  const spd = st.panic === 0 ? (hasInputActivity ? 0.62 : 0.11 + st.focus * 0.2) : st.panic === 1 ? 0.18 : act === 5 ? 0.9 : 0.35 + st.panicVis * 0.25;
  st.lookX += (nx * rx * 0.24 * (1 - mix) + st.pLookX * mix - st.lookX) * spd + (Math.random() - 0.5) * jAmp * 0.3;
  st.lookY += (ny * ry * 0.22 * (1 - mix) + st.pLookY * mix - st.lookY) * spd + (Math.random() - 0.5) * jAmp * 0.3;

  const sAmp = st.panic === 0 ? authTension * 30 : st.panic === 1 ? 2.4 : st.panic === 2 ? 9.5 : st.panic === 4 ? [0, 1.2, 7, 14, 20 + st.crackFlash * 16, 34][act] : scream ? 20 : 6 + stage * 4;
  st.shakeX = (Math.random() - 0.5) * sAmp;
  st.shakeY = (Math.random() - 0.5) * sAmp * 0.65;

  if (st.blinking) {
    st.blink += 0.16;
    if (st.blink >= 1) {
      st.blink = 1;
      st.blinking = false;
    }
  } else if (st.blink > 0) st.blink = Math.max(0, st.blink - 0.09);

  const spinMult = st.panic === 0 ? (st.focusing ? 0.35 : 1) + authTension * 3.8 : st.panic === 1 ? 1.4 : st.panic === 2 ? 4.2 : st.panic === 4 ? (act === 5 ? 18 : 1.2 + act * 1.9) : 3.5 + stage * 1.9;
  st.angle += CFG.spin * dt * spinMult;

  if (st.panic === 4 && act === 5) {
    const r = Math.random();
    st.strobe = (r < 0.28 ? 0.12 : r < 0.62 ? 1.45 : 0.45 + 0.55 * Math.abs(Math.sin(tSec * 42))) * st.m4Fade;
  } else if (st.panic === 4 && act === 2) st.strobe = Math.random() > 0.72 ? 1.22 : 0.45;
  else if (scream) st.strobe = Math.random() > 0.45 ? 1.35 : 0.3;
  else if (st.panic === 3) st.strobe = stage === 1 ? (Math.random() > 0.88 ? 1.2 : (0.55 + 0.45 * Math.sin(tSec * 14)) * 0.65) : Math.random() > 0.72 ? 1.25 : 0.35;
  else st.strobe += (1 - st.strobe) * 0.25;

  const pulse = st.panic === 4 ? 1 + Math.sin(tSec * (act === 1 ? 6 : act === 5 ? 28 : 15)) * (0.025 + m4Ramp * 0.08) : 1;
  sfx.tick(tSec, st.panic, elapsed, scream, black, act, authTension);
  return { stage, scream, black, calmFade, act, m4Elapsed, blood, crackStage, pulse, authTension };
}

function evalIris(gx, y, ix, iy, r, sw, sh, boost, tSec, stage, isM4, act) {
  const px = gx - ix, py = y - iy;
  const dist = Math.hypot(px, py) / r;
  if (Math.hypot(px / (r * sw), py / (r * sh)) < 1) {
    if (st.panic === 3 || (isM4 && act >= 3)) {
      const d = Math.sin(px * 0.18 + tSec * 22) * Math.cos(py * 0.18 - tSec * 19);
      return d > 0.25 ? 0.78 : 0;
    }
    return Math.hypot((px + r * 0.13) / (r * 0.12), (py + r * 0.14) / (r * 0.12)) < 0.65 ? 0.92 : 0.01;
  }
  if (dist < 1) {
    const phi = Math.atan2(py, px) + st.angle;
    const fib = Math.sin(phi * 17) * 0.5 + Math.sin(phi * 29 - dist * 4.5) * 0.35 + Math.cos(phi * 7 + dist * 2) * 0.25;
    const ring = Math.pow(Math.max(0, 1 - Math.abs(dist - 0.58) * 1.9), 1.6);
    let b = dist > 0.93 && dist < 0.99 ? 0.95 : dist > 0.88 ? 0.05 : 0.12 + Math.max(0, fib * 0.42 + ring * 0.45) * (1 - dist * 0.35);
    if ((st.panic === 3 || (isM4 && act >= 3)) && Math.sin(phi * 11 + dist * 18 - tSec * 16) < (stage === 1 ? -0.55 : -0.25)) b *= 0.15;
    return b * boost;
  }
  return null;
}

function bloodFlow(gx, y, cx, cy, rx, ry, open, ix, iy, r, elapsed, str) {
  if (str <= 0) return 0;
  const spread = clamp(0.12 + clamp((elapsed - 12) / 6, 0, 1) * 0.56, 0.12, 0.72);
  const nx = (gx - cx) / rx;
  const lidY = cy + Math.pow(Math.max(0, Math.cos(Math.min(Math.abs(nx), 1) * Math.PI * 0.5)), 1.25) * ry * open;
  let b = 0;

  if (Math.abs(gx - ix) < r * 0.45 && y >= iy && y <= lidY + 2) {
    const s = hash2(Math.floor(gx / CFG.step), 17);
    if (s > 0.52 && y - iy <= (elapsed * (68 + s * 40)) % (lidY - iy + 14)) b = Math.max(b, str * 0.7 * (1 - Math.abs(gx - ix) / (r * 0.45)));
  }
  const ax = Math.abs(nx);
  if (ax <= spread && y >= lidY - 6 && y <= lidY + 2) {
    const fr = 1 - Math.pow(ax / spread, 1.8);
    if (y >= lidY - (3 + fr * 6)) b = Math.max(b, str * (0.45 + 0.55 * fr));
  }
  if (y > lidY - 1 && ax <= spread * 0.92) {
    const idx = Math.floor((gx - (cx - rx * spread)) / 22);
    const s = hash2(idx, 73);
    if (s > 0.42) {
      const sx = cx - rx * spread + (idx + 0.5) * 22;
      const w = 2.4 + s * 3.2;
      const dx = Math.abs(gx - sx);
      if (dx < w) {
        const cw = 1 - Math.abs(sx - cx) / Math.max(1, rx * spread);
        const tr = (elapsed * (140 + s * 130) + s * 220) % ((45 + s * 155) * str * (0.35 + 0.65 * cw) + 40);
        const dy = y - lidY;
        if (dy <= tr) b = Math.max(b, clamp(str * (Math.abs(dy - tr) < 12 ? 1.25 : 0.85) * (0.35 + 0.65 * (1 - dy / (tr + 1))) * (1 - dx / w), 0, 1));
      }
    }
  }
  return clamp(b, 0, 1);
}

function cracks(gx, y, cx, cy, rx, ry, open, ix, iy, r, lid, stage) {
  if (stage <= 0 || lid <= 0.03 || Math.hypot(gx - ix, y - iy) / Math.max(1, r) <= 1.06) return { blood: 0, bright: 0 };
  const uy = cy - ry * open * 0.92;
  const origs = [
    [cx - rx * 0.93, cy - 2, rx * (0.28 + stage * 0.16), 1, [-0.34, 0.02, 0.34]],
    [cx + rx * 0.93, cy + 2, rx * (0.28 + stage * 0.16), 1, [Math.PI - 0.34, Math.PI + 0.04, Math.PI + 0.36]],
    [cx - rx * 0.32, uy + 4, ry * (0.55 + stage * 0.25), 2, [1.18, 1.57, 1.96]],
    [cx + rx * 0.34, uy + 6, ry * (0.5 + stage * 0.25), 3, [1.25, 1.65, 2.02]]
  ];
  let hit = 0;
  for (let o = 0; o < origs.length; o++) {
    const [ox, oy, maxR, minS, angs] = origs[o];
    if (stage < minS) continue;
    const d = Math.hypot(gx - ox, y - oy);
    if (d > maxR) continue;
    const a = Math.atan2(y - oy, gx - ox);
    for (let i = 0; i < angs.length; i++) {
      let diff = Math.abs(a - (angs[i] + (hash2(Math.floor(d / 20) + o * 41 + i * 17, 97) - 0.5) * 16 / Math.max(24, d)));
      if (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
      const pd = diff * d;
      if (pd < 3.2) hit = Math.max(hit, (1 - pd / 3.2) * (0.55 + 0.45 * (1 - d / maxR)));
    }
  }
  const v = clamp(hit * clamp(lid * 3.5, 0, 1), 0, 1);
  return { blood: v, bright: clamp(v * (0.35 + st.crackFlash * 0.85), 0, 1) };
}

function dotAt(x, y, cx, cy, rx, ry, open, gOff, mul, tSec, stage, act, elapsed, bloodStr, crackStage) {
  const gx = x + gOff;
  const nx = (gx - cx) / rx;
  const ny = (y - cy) / (ry * open);
  const lid = Math.pow(Math.max(0, Math.cos(Math.min(Math.abs(nx), 1) * Math.PI * 0.5)), 1.25) - Math.abs(ny);
  const r = ry * (0.9 + st.focus * 0.08 + st.panicVis * 0.05);
  const ix = cx + st.lookX, iy = cy + st.lookY;
  const isM4 = st.panic === 4;
  let blood = 0;

  if (Math.abs(nx) <= 1.06 && lid > 0) {
    const sw = clamp(0.14 - st.focus * 0.085 + st.panicVis * 0.2, 0.04, 0.36);
    const boost = 1 + st.focus * 0.45 + st.panicVis * 0.35;
    let v = evalIris(gx, y, ix, iy, r, sw, 0.56 + st.focus * 0.14 + st.panicVis * 0.2, boost, tSec, stage, isM4, act);
    if (st.panic === 3 || (isM4 && act >= 3)) {
      const sp = (stage === 1 ? 14 : 22) + Math.sin(tSec * 32) * 8;
      const a = evalIris(gx, y, ix - sp, iy - 5, r * 0.84, sw, 0.65, boost, tSec, stage, isM4, act);
      const b = evalIris(gx, y, ix + sp, iy + 5, r * 0.84, sw, 0.65, boost, tSec, stage, isM4, act);
      if (a !== null || b !== null) v = Math.max(v ?? 0, (a ?? 0) * 0.72, (b ?? 0) * 0.72);
      if (isM4 && bloodStr > 0) blood = Math.max(bloodFlow(gx, y, cx, cy, rx, ry, open, ix, iy, r, elapsed, bloodStr), bloodFlow(gx, y, cx, cy, rx, ry, open, ix - sp, iy - 5, r * 0.84, elapsed, bloodStr) * 0.65);
    }
    if (st.panic === 3 && stage === 3 && Math.hypot(gx - ix, y - iy) <= r * 1.85 && Math.sin(Math.atan2(y - iy, gx - ix) * 19 + tSec * 31) * Math.cos(Math.hypot(gx - ix, y - iy) * 0.09 - tSec * 18) > 0.78) v = Math.max(v ?? 0, 1.15);
    if (v === null) v = (0.16 + 0.34 * Math.max(0, 1 - Math.abs(nx) * 0.72)) * Math.min(1, lid * 2.3);
    if (isM4 && crackStage > 0) {
      const c = cracks(gx, y, cx, cy, rx, ry, open, ix, iy, r, lid, crackStage);
      blood = Math.max(blood, c.blood);
      v = Math.max(v, c.bright);
    }
    return { bright: clamp(v * mul, 0, 1), blood: clamp(blood * mul, 0, 1) };
  }

  const skinD = Math.hypot((gx - cx) / (rx * 1.28), (y - cy) / (ry * 1.85));
  if (skinD >= 1.85) return null;
  const lidCurve = Math.pow(Math.max(0, Math.cos(Math.min(Math.abs(nx), 1) * Math.PI * 0.5)), 1.25);
  const rim = Math.abs(nx) <= 1.08 && lid <= 0 && lid > -0.22 ? Math.pow(1 - Math.abs(lid) / 0.22, 2.2) * 0.82 : 0;
  const rawNy = (y - cy) / ry;
  const ef = 1 - Math.min(1, Math.abs(nx) / 1.15);
  const crease = (Math.exp(-Math.pow((rawNy + 1.08 * lidCurve + 0.22) / 0.14, 2)) * 0.42 + Math.exp(-Math.pow((rawNy - 1.05 * lidCurve - 0.18) / 0.16, 2)) * 0.34) * ef;
  const fade = skinD < 1.38 ? Math.max(0, 1 - Math.pow(skinD / 1.38, 1.85)) : 0;
  const base = Math.max(0, rim + crease + fade * 0.22 + (hash2(x, y) - 0.18) * 0.26 * fade);
  if (isM4 && bloodStr > 0) blood = bloodFlow(gx, y, cx, cy, rx, ry, open, ix, iy, r, elapsed, bloodStr);
  return { bright: clamp(base * mul, 0, 1), blood: clamp(blood * mul, 0, 1) };
}

function frame(now) {
  const tSec = now / 1000;
  const { stage, scream, black, calmFade, act, m4Elapsed, blood, crackStage, pulse, authTension } = update(tSec, now);

  if (!ctx) {
    requestAnimationFrame(frame);
    return;
  }

  ctx.fillStyle = CFG.bg;
  ctx.fillRect(0, 0, st.w, st.h);

  if (black) {
    if (st.m4Intro) {
      if (st.m4GhostEye > 0.02) drawWeepingEye(st.w * 0.5, st.h * 0.5, st.m4GhostEye, tSec, st.m4IntroT);
      if (st.m4TextAlpha > 0.01) drawPixelWord(CFG.introWord, st.w * 0.5, st.h * 0.5, st.m4TextAlpha, tSec);
    }
    requestAnimationFrame(frame);
    return;
  }

  const cx = st.w / 2 + st.shakeX;
  const cy = st.h / 2 + st.shakeY;
  const rx = Math.min(st.w * 0.34, 360) * pulse;
  const ry = rx * 0.43;
  const open = clamp((1 - st.blink * 0.97) * (1 - st.focus * 0.24) + st.panicVis * 0.14, 0.03, 1.22);
  const gBase = st.panic === 0 ? (Math.random() - 0.5) * authTension * 34 : st.panic === 1 ? (Math.random() - 0.5) * 2.5 : st.panic === 2 ? (Math.random() - 0.5) * 16 : st.panic === 4 ? (Math.random() - 0.5) * (act === 5 ? 48 * st.m4Fade : 8 + act * 10) : (Math.random() - 0.5) * (scream ? 52 : 16 + stage * 10);
  const mul = st.panic === 3 || st.panic === 4 ? st.strobe : st.panic === 0 ? calmFade : 1;

  for (let y = 0; y < st.h; y += CFG.step) {
    const tc = st.panic === 4 && act === 5 ? 0.62 : scream ? 0.65 : [0.96, 0.9, 0.84][stage - 1] ?? 0.9;
    const tear = (st.panic === 3 || st.panic === 4) && Math.random() > tc ? (Math.random() - 0.5) * (act === 5 ? 95 * st.m4Fade : scream ? 95 : 25 + stage * 16) : 0;
    const gOff = gBase + tear;

    for (let x = 0; x < st.w; x += CFG.step) {
      const p = dotAt(x, y, cx, cy, rx, ry, open, gOff, mul, tSec, stage, act, m4Elapsed, blood, crackStage);
      if (!p || (p.bright <= 0.04 && p.blood <= 0.08)) continue;
      ctx.fillStyle = p.blood > 0.12 ? `rgb(${Math.floor(115 + p.blood * 125)},${Math.floor(8 + p.blood * 16)},${Math.floor(12 + p.blood * 20)})` : `rgb(${Math.floor(p.bright * 238)},${Math.floor(p.bright * 238)},${Math.floor(p.bright * 238)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.7, Math.max(p.bright, p.blood) * (CFG.step * 0.44)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (st.panic === 4 && act === 5 && st.m4Pulse > 0.02) {
    const g = ctx.createRadialGradient(st.w * 0.5, st.h * 0.5, Math.min(st.w, st.h) * 0.14, st.w * 0.5, st.h * 0.5, Math.max(st.w, st.h) * 0.72);
    g.addColorStop(0, `rgba(28,0,2,${st.m4Crimson * 0.24})`);
    g.addColorStop(0.55, `rgba(12,0,2,${st.m4Pulse * 0.58})`);
    g.addColorStop(1, `rgba(0,0,0,${clamp(st.m4Pulse * 0.96, 0, 0.98)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, st.w, st.h);
  }

  requestAnimationFrame(frame);
}

mountLegend();
buildSlots();
resize();
requestAnimationFrame(frame);