/* ============================================================
   AUDIO — 100% procedural Web Audio synth: SFX + music loop
   ============================================================ */
let AC = null, master, sfxBus, musBus, noiseBuf, muted = false;
let musicOn = false, mTimer = null, step = 0, nextT = 0;

function ac() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
    sfxBus = AC.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    musBus = AC.createGain(); musBus.gain.value = 0.5; musBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}

function tone(o) {
  if (muted) return;
  const a = ac(), t0 = a.currentTime + (o.delay || 0), dur = o.dur || 0.1;
  const osc = a.createOscillator(); osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(Math.max(1, o.f), t0);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.att || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(o.bus || sfxBus);
  osc.start(t0); osc.stop(t0 + dur + 0.03);
}
function noise(o) {
  if (muted) return;
  const a = ac(), t0 = a.currentTime + (o.delay || 0), dur = o.dur || 0.1;
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = a.createBiquadFilter(); f.type = o.ftype || 'bandpass';
  f.frequency.setValueAtTime(o.f0 || 1000, t0);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
  f.Q.value = o.q || 0.8;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.att || 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
  src.start(t0); src.stop(t0 + dur + 0.03);
}

const SFX = {
  click()    { tone({ f: 760, f2: 980, type: 'square', dur: 0.05, vol: 0.12 }); },
  swap()     { tone({ f: 380, f2: 760, type: 'triangle', dur: 0.09, vol: 0.16 }); tone({ f: 1140, delay: 0.05, dur: 0.07, vol: 0.1 }); },
  swing()    { noise({ f0: 700, f1: 2400, dur: 0.13, vol: 0.16, q: 1.4 }); tone({ f: 340, f2: 90, type: 'sawtooth', dur: 0.11, vol: 0.08 }); },
  hit()      { tone({ f: 230, f2: 80, type: 'square', dur: 0.07, vol: 0.13 }); noise({ f0: 900, f1: 300, dur: 0.05, vol: 0.1 }); },
  crit()     { SFX.hit(); tone({ f: 620, f2: 1500, type: 'square', dur: 0.1, vol: 0.11, delay: 0.02 }); },
  clink()    { tone({ f: 1500, f2: 1100, type: 'square', dur: 0.06, vol: 0.09 }); tone({ f: 2300, dur: 0.05, vol: 0.05, delay: 0.012 }); },
  ding()     { tone({ f: 1568, dur: 0.55, vol: 0.22 }); tone({ f: 2093, dur: 0.45, vol: 0.14, delay: 0.015 }); tone({ f: 3136, dur: 0.3, vol: 0.07, delay: 0.03 }); },
  dash()     { noise({ f0: 400, f1: 3200, dur: 0.26, vol: 0.2, q: 1.2 }); tone({ f: 210, f2: 980, type: 'sawtooth', dur: 0.24, vol: 0.1 }); },
  shatter()  { noise({ f0: 2600, f1: 5200, dur: 0.2, vol: 0.16, q: 2 }); tone({ f: 1900, f2: 2600, type: 'triangle', dur: 0.12, vol: 0.06 }); },
  waffle()   { tone({ f: 540, f2: 300, type: 'triangle', dur: 0.06, vol: 0.07 }); },
  splat()    { noise({ ftype: 'lowpass', f0: 800, f1: 200, dur: 0.13, vol: 0.16 }); tone({ f: 170, f2: 55, dur: 0.1, vol: 0.12 }); },
  bomb()     { noise({ ftype: 'lowpass', f0: 900, f1: 90, dur: 0.55, vol: 0.42 }); tone({ f: 95, f2: 28, dur: 0.5, vol: 0.34 }); },
  boom()     { noise({ ftype: 'lowpass', f0: 700, f1: 120, dur: 0.35, vol: 0.3 }); tone({ f: 120, f2: 40, dur: 0.3, vol: 0.22 }); },
  tea()      { tone({ f: 640, f2: 1500, type: 'sine', dur: 0.16, vol: 0.12 }); noise({ f0: 2200, dur: 0.1, vol: 0.05 }); },
  tile()     { tone({ f: 1250, f2: 850, type: 'square', dur: 0.045, vol: 0.09 }); tone({ f: 1750, f2: 1300, type: 'square', dur: 0.04, vol: 0.05, delay: 0.018 }); },
  tilehit()  { tone({ f: 900, f2: 500, type: 'square', dur: 0.06, vol: 0.11 }); },
  pong()     { tone({ f: 1500, f2: 700, type: 'square', dur: 0.07, vol: 0.16 }); tone({ f: 150, f2: 42, dur: 0.4, vol: 0.34 }); noise({ ftype: 'lowpass', f0: 1200, f1: 150, dur: 0.35, vol: 0.3 }); },
  vortex()   { tone({ f: 90, f2: 420, type: 'sawtooth', dur: 0.9, vol: 0.1 }); noise({ f0: 500, f1: 1600, dur: 1.1, vol: 0.13, q: 0.7 }); },
  cage()     { tone({ f: 523, f2: 262, type: 'triangle', dur: 0.4, vol: 0.18 }); tone({ f: 784, f2: 392, dur: 0.35, vol: 0.1, delay: 0.04 }); },
  beam()     { tone({ f: 110, f2: 65, type: 'sawtooth', dur: 0.3, vol: 0.16 }); noise({ f0: 1800, f1: 500, dur: 0.26, vol: 0.1 }); },
  zap()      { tone({ f: 1900, f2: 240, type: 'square', dur: 0.18, vol: 0.12 }); },
  hurt()     { tone({ f: 300, f2: 85, type: 'square', dur: 0.18, vol: 0.2 }); noise({ ftype: 'lowpass', f0: 900, dur: 0.12, vol: 0.12 }); },
  die()      { tone({ f: 420, f2: 60, type: 'square', dur: 0.16, vol: 0.12 }); noise({ f0: 1400, f1: 400, dur: 0.1, vol: 0.08 }); },
  coin()     { tone({ f: 988, dur: 0.055, vol: 0.09 }); tone({ f: 1319, dur: 0.1, vol: 0.09, delay: 0.055 }); },
  bun()      { tone({ f: 523, dur: 0.09, vol: 0.14 }); tone({ f: 659, dur: 0.09, vol: 0.14, delay: 0.08 }); tone({ f: 784, dur: 0.14, vol: 0.14, delay: 0.16 }); },
  magnet()   { tone({ f: 300, f2: 1500, type: 'sawtooth', dur: 0.45, vol: 0.1 }); },
  levelup()  { [523, 659, 784, 1047].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.24, vol: 0.17, delay: i * 0.09 })); tone({ f: 2093, dur: 0.4, vol: 0.07, delay: 0.3 }); },
  cardpick() { tone({ f: 660, f2: 1100, type: 'triangle', dur: 0.14, vol: 0.16 }); },
  bossroar() { tone({ f: 85, f2: 38, type: 'sawtooth', dur: 1.0, vol: 0.34 }); noise({ ftype: 'lowpass', f0: 500, f1: 120, dur: 0.9, vol: 0.24 }); },
  charge()   { tone({ f: 60, f2: 260, type: 'sawtooth', dur: 0.7, vol: 0.12 }); },
  siumai()   { tone({ f: 260, f2: 540, type: 'triangle', dur: 0.1, vol: 0.1 }); },
  jiangshi() { tone({ f: 330, f2: 262, type: 'square', dur: 0.22, vol: 0.1 }); },
  wall()     { tone({ f: 880, f2: 440, type: 'triangle', dur: 0.25, vol: 0.13 }); noise({ f0: 3000, dur: 0.12, vol: 0.07 }); },
  chest()    { tone({ f: 392, dur: 0.1, vol: 0.15 }); tone({ f: 523, dur: 0.1, vol: 0.15, delay: 0.09 }); tone({ f: 659, dur: 0.1, vol: 0.15, delay: 0.18 }); tone({ f: 784, f2: 1568, dur: 0.4, vol: 0.17, delay: 0.27 }); },
  /* ★ Red-pocket New Weapon Acquired — gong thump into a rising gold
     fanfare with a shimmer tail. The market announces its new champion. */
  weaponget() {
    tone({ f: 92, f2: 40, dur: 0.32, vol: 0.24 });                       // temple-gong thump
    tone({ f: 392, dur: 0.12, vol: 0.15 });                              // fanfare rise
    tone({ f: 523, dur: 0.12, vol: 0.15, delay: 0.1 });
    tone({ f: 659, dur: 0.12, vol: 0.15, delay: 0.2 });
    tone({ f: 784, dur: 0.16, vol: 0.17, delay: 0.3 });
    tone({ f: 1047, f2: 1568, dur: 0.55, vol: 0.18, delay: 0.42 });     // peak + lift
    noise({ f0: 4200, f1: 8600, dur: 0.55, vol: 0.05, q: 2.2, delay: 0.42 }); // gold shimmer
    tone({ f: 2093, dur: 0.4, vol: 0.06, delay: 0.55 });
  },
  /* ★ Prismatic +1 Refresh pickup — crisp crystal chime triad. */
  refresh() {
    tone({ f: 880, f2: 1760, type: 'triangle', dur: 0.12, vol: 0.14 });
    tone({ f: 1318, dur: 0.1, vol: 0.1, delay: 0.07 });
    tone({ f: 1760, dur: 0.18, vol: 0.12, delay: 0.14 });
    noise({ f0: 5200, f1: 7600, dur: 0.16, vol: 0.04, q: 2.6, delay: 0.1 });
  },
  /* ★ Draft "Refresh All" — card-shuffle swoosh into a confirm ping. */
  reroll() {
    noise({ f0: 1100, f1: 3400, dur: 0.16, vol: 0.15, q: 1.3 });
    tone({ f: 520, f2: 1040, type: 'triangle', dur: 0.14, vol: 0.12 });
    tone({ f: 1560, dur: 0.09, vol: 0.09, delay: 0.11 });
  },
  parryup()  { tone({ f: 440, f2: 880, type: 'triangle', dur: 0.14, vol: 0.12 }); },
  victory()  { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.35, vol: 0.16, delay: i * 0.12 })); },
  /* --- new-weapon bank: rubber / metal / steel / glass / feather --- */
  slap()     { noise({ f0: 520, f1: 170, dur: 0.09, vol: 0.2, q: 1.6 }); tone({ f: 230, f2: 85, type: 'triangle', dur: 0.08, vol: 0.12 }); },
  clang()    { tone({ f: 1250, f2: 940, type: 'square', dur: 0.1, vol: 0.13 }); tone({ f: 1870, f2: 1400, type: 'square', dur: 0.08, vol: 0.07, delay: 0.012 }); noise({ f0: 3200, f1: 1600, dur: 0.07, vol: 0.09, q: 2.4 }); },
  slice()    { noise({ f0: 2100, f1: 420, dur: 0.09, vol: 0.17, q: 1.8 }); tone({ f: 720, f2: 210, type: 'sawtooth', dur: 0.08, vol: 0.08 }); },
  crash()    { noise({ f0: 3100, f1: 750, dur: 0.26, vol: 0.22, q: 2.2 }); tone({ f: 1500, f2: 320, type: 'square', dur: 0.14, vol: 0.09 }); noise({ f0: 5200, dur: 0.1, vol: 0.08, delay: 0.05, q: 3 }); },
  whoosh()   { noise({ f0: 320, f1: 1500, dur: 0.18, vol: 0.16, q: 1.2 }); },
  stomp()    { tone({ f: 125, f2: 34, dur: 0.4, vol: 0.32 }); noise({ ftype: 'lowpass', f0: 800, f1: 130, dur: 0.3, vol: 0.26 }); },
  sit()      { tone({ f: 300, f2: 175, type: 'triangle', dur: 0.16, vol: 0.14 }); A_clink(); },
  whirl()    { noise({ f0: 620, f1: 2500, dur: 0.5, vol: 0.14, q: 1.1 }); tone({ f: 260, f2: 620, type: 'sawtooth', dur: 0.5, vol: 0.07 }); },
  guill()    { tone({ f: 95, f2: 28, dur: 0.38, vol: 0.3 }); noise({ ftype: 'lowpass', f0: 1400, f1: 200, dur: 0.28, vol: 0.24 }); tone({ f: 1400, f2: 900, type: 'square', dur: 0.09, vol: 0.1 }); },
  nova()     { SFX.crash(); tone({ f: 100, f2: 32, dur: 0.3, vol: 0.24 }); },
  frenzy()   { noise({ ftype: 'highpass', f0: 3800, dur: 0.5, vol: 0.1 }); tone({ f: 420, f2: 980, type: 'triangle', dur: 0.35, vol: 0.1 }); },
  tornado()  { noise({ f0: 210, f1: 950, dur: 0.8, vol: 0.16, q: 0.9 }); tone({ f: 70, f2: 130, type: 'sawtooth', dur: 0.8, vol: 0.08 }); },
  gale()     { noise({ f0: 400, f1: 1900, dur: 0.32, vol: 0.2, q: 1.1 }); tone({ f: 500, f2: 240, type: 'triangle', dur: 0.25, vol: 0.08 }); },
  homingv()  { tone({ f: 880, f2: 1320, type: 'triangle', dur: 0.1, vol: 0.1 }); tone({ f: 1100, f2: 1560, type: 'triangle', dur: 0.1, vol: 0.08, delay: 0.07 }); },
  cork()     { tone({ f: 520, f2: 150, type: 'square', dur: 0.07, vol: 0.1 }); noise({ f0: 2400, dur: 0.06, vol: 0.08, q: 2 }); },
  execute()  { tone({ f: 1568, f2: 784, type: 'triangle', dur: 0.2, vol: 0.15 }); tone({ f: 2093, dur: 0.16, vol: 0.08, delay: 0.06 }); },
  /* --- primary-attack identity bank: one signature per remade weapon --- */
  /* Neon cleaver — electric neon-tube swipe: filtered noise sweep + sawtooth
     zap glide + a short high-voltage tick at the leading edge. */
  neoncleaver() {
    noise({ f0: 2600, f1: 420, dur: 0.14, vol: 0.17, q: 1.6 });
    tone({ f: 860, f2: 170, type: 'sawtooth', dur: 0.13, vol: 0.09 });
    tone({ f: 2600, f2: 3500, type: 'square', dur: 0.06, vol: 0.045, delay: 0.02 });
  },
  /* Folding stool lift — light metal-and-wood raise before the slam. */
  stoollift() { noise({ f0: 480, f1: 980, dur: 0.12, vol: 0.08, q: 1.2 }); tone({ f: 240, f2: 330, type: 'triangle', dur: 0.1, vol: 0.05 }); },
  /* Folding stool slam — heavy stall stool hitting tarmac: deep body thud +
     low dust noise + the folding legs snapping open (metallic tick pair). */
  stoolslam() {
    tone({ f: 118, f2: 30, dur: 0.36, vol: 0.32 });
    noise({ ftype: 'lowpass', f0: 620, f1: 110, dur: 0.32, vol: 0.26 });
    tone({ f: 1480, f2: 940, type: 'square', dur: 0.07, vol: 0.1, delay: 0.008 });
    noise({ f0: 3100, f1: 1500, dur: 0.09, vol: 0.08, q: 2.4, delay: 0.004 });
  },
  /* Old ox cleaver — butcher whirl: air-screw whoosh rising through the
     spin + a blade hum + a forged-steel ring off the spine as it commits. */
  oxspin() {
    noise({ f0: 420, f1: 1900, dur: 0.36, vol: 0.15, q: 0.9 });
    noise({ ftype: 'lowpass', f0: 1500, f1: 240, dur: 0.32, vol: 0.2, q: 1.2, delay: 0.03 });
    tone({ f: 210, f2: 520, type: 'sawtooth', dur: 0.32, vol: 0.05 });
    tone({ f: 2350, f2: 1450, type: 'square', dur: 0.08, vol: 0.06, delay: 0.1 });
  },
  /* Feather duster — soft whip crack:airy noise snap + a low feather-body
     push + a high rustle flutter trailing the lash. */
  feathersnap() {
    noise({ f0: 850, f1: 2900, dur: 0.12, vol: 0.15, q: 1.3 });
    tone({ f: 310, f2: 140, type: 'triangle', dur: 0.11, vol: 0.06 });
    noise({ f0: 3200, f1: 5400, dur: 0.1, vol: 0.06, q: 2, delay: 0.035 });
  },
  /* ============================================================
     NEW-FOE & NEW-BOSS BANK — one signature per new threat:
     metallic knife, EV whine, boar paw, spit, shirt-whip cloth
     snap, breakdance spin, sonic heart-wave, spotlight, kung-fu
     punches / flying kick / prop toss.
     ============================================================ */
  /* 古惑仔 knife — butterfly-knife flick glint into a wet metallic arc. */
  knifeslash() {
    noise({ f0: 2400, f1: 5600, dur: 0.1, vol: 0.16, q: 2.2 });
    tone({ f: 2600, f2: 1150, type: 'square', dur: 0.09, vol: 0.07 });
    tone({ f: 720, f2: 190, type: 'sawtooth', dur: 0.1, vol: 0.06 });
  },
  /* Teslun rev-up — electric motor whine ramp with inverter shimmer. */
  evrev() {
    tone({ f: 170, f2: 760, type: 'sawtooth', dur: 0.8, vol: 0.09 });
    tone({ f: 340, f2: 1520, type: 'sine', dur: 0.8, vol: 0.05 });
    noise({ f0: 3000, f1: 6400, dur: 0.72, vol: 0.04, q: 3 });
  },
  /* Wild boar paw — front hoof scraping tarmac + a deep grunt. */
  boarpaw() {
    noise({ f0: 520, f1: 170, dur: 0.16, vol: 0.18, q: 1.2 });
    tone({ f: 132, f2: 58, type: 'square', dur: 0.15, vol: 0.11 });
    tone({ f: 66, f2: 40, dur: 0.2, vol: 0.08, delay: 0.05 });
  },
  /* 白卡佬 spit — wet blort launch. */
  spit() {
    tone({ f: 520, f2: 170, type: 'triangle', dur: 0.09, vol: 0.11 });
    noise({ f0: 1500, f1: 480, dur: 0.07, vol: 0.08 });
  },
  /* Shirt whip — heavy cloth snap, lower and flabbier than the duster. */
  shirtwhip() {
    noise({ f0: 680, f1: 2100, dur: 0.14, vol: 0.15, q: 1.3 });
    tone({ f: 290, f2: 140, type: 'triangle', dur: 0.11, vol: 0.06 });
  },
  /* Uncle Ho breakdance spin — vinyl-scratch whoosh loop. */
  breakspin() {
    noise({ f0: 260, f1: 950, dur: 0.6, vol: 0.13, q: 0.9 });
    tone({ f: 140, f2: 330, type: 'sawtooth', dur: 0.55, vol: 0.06 });
    noise({ f0: 2600, f1: 900, dur: 0.4, vol: 0.05, q: 1.4, delay: 0.16 });
  },
  /* Nana sonic heart-wave — twin sine sweep with a heartbeat thump. */
  sonich() {
    tone({ f: 920, f2: 175, type: 'sine', dur: 0.5, vol: 0.17 });
    tone({ f: 1380, f2: 262, type: 'sine', dur: 0.44, vol: 0.1, delay: 0.045 });
    tone({ f: 90, f2: 45, dur: 0.22, vol: 0.2, delay: 0.02 });
  },
  /* Nana spotlight — charge tick into a beam ignition. */
  spotl() {
    tone({ f: 660, f2: 1320, type: 'triangle', dur: 0.22, vol: 0.09 });
    noise({ f0: 2400, f1: 4400, dur: 0.2, vol: 0.05 });
    tone({ f: 110, f2: 66, type: 'sawtooth', dur: 0.3, vol: 0.12, delay: 0.18 });
  },
  /* Jackie punch — sharp wing-chun snap. */
  kfpunch() {
    noise({ f0: 950, f1: 2700, dur: 0.07, vol: 0.13, q: 1.5 });
    tone({ f: 245, f2: 92, type: 'square', dur: 0.06, vol: 0.08 });
  },
  /* Jackie flying kick — leap whoosh with a body-weight saw glide. */
  kfkick() {
    noise({ f0: 380, f1: 1900, dur: 0.3, vol: 0.16, q: 1.1 });
    tone({ f: 200, f2: 540, type: 'sawtooth', dur: 0.26, vol: 0.07 });
  },
  /* Jackie prop toss — wooden stool clatter launch. */
  propthrow() {
    tone({ f: 820, f2: 390, type: 'square', dur: 0.07, vol: 0.09 });
    noise({ f0: 1800, f1: 680, dur: 0.09, vol: 0.08 });
  },
};
function A_clink() { tone({ f: 1500, f2: 1100, type: 'square', dur: 0.06, vol: 0.09 }); }

/* ---- generative night-market music loop (140bpm eighths) ---- */
const BASS = [55, 0, 55, 0, 65.4, 0, 73.4, 0, 55, 0, 55, 0, 82.4, 0, 73.4, 65.4];
const PENT = [220, 261.6, 293.7, 329.6, 392, 440];
function scheduleStep(s, t) {
  const delay = t - AC.currentTime;
  const b = BASS[s % 16];
  if (b) tone({ f: b, f2: b * 0.99, type: 'triangle', dur: 0.24, vol: 0.16, delay, bus: musBus });
  if (s % 8 === 0) tone({ f: 130, f2: 42, dur: 0.14, vol: 0.2, delay, bus: musBus });
  if (s % 2 === 1) noise({ f0: 6000, dur: 0.03, vol: 0.028, delay, bus: musBus, q: 1 });
  if (s % 4 === 2 && Math.random() < 0.62) {
    const f = PENT[(Math.random() * PENT.length) | 0];
    tone({ f, type: 'square', dur: 0.14, vol: 0.045, delay, bus: musBus });
    tone({ f: f * 2, type: 'sine', dur: 0.2, vol: 0.03, delay: delay + 0.01, bus: musBus });
  }
}
function musicTick() {
  if (!musicOn) return;
  const a = ac(), spb = 60 / 140 / 2;
  while (nextT < a.currentTime + 0.3) { scheduleStep(step, nextT); step++; nextT += spb; }
}
function startMusic() { ac(); musicOn = true; step = 0; nextT = AC.currentTime + 0.1; mTimer = setInterval(musicTick, 90); }
function stopMusic() { musicOn = false; clearInterval(mTimer); mTimer = null; }

export default {
  unlock() { ac(); },
  sfx(name) { const f = SFX[name]; if (f) f(); },
  startMusic, stopMusic,
  toggleMute() { muted = !muted; if (muted) stopMusic(); else if (AC) startMusic(); return muted; },
  get muted() { return muted; },
};
