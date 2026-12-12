// 임시 사운드: WebAudio 합성(파일 없음). 전자음(사각·톱니파 + 8비트 크러셔) 효과음 + 배경음악 3곡.
// 정식 음원 도착 시 같은 키 이름으로 교체. Unity: AudioMixer(BGM/SFX 버스) + AudioClip 테이블
let ac = null, master = null;
const bus = { bgm: null, sfx: null, ui: null };
const LS = "goo.audio";
const conf = { vol: { bgm: 0.5, sfx: 0.8 }, mute: { bgm: false, sfx: false } };
try { const c = JSON.parse(localStorage.getItem(LS) || "{}"); Object.assign(conf.vol, c.vol); Object.assign(conf.mute, c.mute); } catch {}
let track = 0;                    // 배경음악: 장면별 3곡 로테이션(로비/전투, 설정에서 고르지 않음)
const LOOPS = 2;                  // 한 곡당 4마디×2회 반복 후 다음 곡
const save = () => { try { localStorage.setItem(LS, JSON.stringify(conf)); } catch {} };
const now = () => ac.currentTime;
const apply = () => {
  if (bus.bgm) bus.bgm.gain.setTargetAtTime(conf.mute.bgm ? 0 : conf.vol.bgm * 0.32, now(), 0.02);
  if (bus.sfx) bus.sfx.gain.setTargetAtTime(conf.mute.sfx ? 0 : conf.vol.sfx * 0.55, now(), 0.02);
  if (bus.ui) bus.ui.gain.setTargetAtTime(conf.mute.sfx ? 0 : conf.vol.sfx * 0.5, now(), 0.02);   // UI는 효과음 음량을 따름
  save();
};

export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.connect(comp);
    bus.bgm = ac.createGain(); bus.bgm.connect(master);
    // 효과음 버스: 8비트 느낌 크러셔(진폭 계단화)
    const crush = ac.createWaveShaper(), n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.round(x * 12) / 12; }
    crush.curve = curve; bus.sfx = ac.createGain(); bus.sfx.connect(crush).connect(master);
    // UI 버스: 크러셔 없이 부드럽게(고음 깎는 로우패스) → 귀 찢어지는 소리 대신 말랑한 '뽀잉'
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400; lp.Q.value = 0.7;
    bus.ui = ac.createGain(); bus.ui.connect(lp).connect(master);
    apply(); startBgm();
  }
  if (ac.state === "suspended") ac.resume();
}
export const getVol = k => conf.vol[k], isMuted = k => conf.mute[k];
export const setVol = (k, v) => { conf.vol[k] = Math.max(0, Math.min(1, v)); if (v > 0) conf.mute[k] = false; ac ? apply() : save(); };
export const setMuted = (k, m) => { conf.mute[k] = m; ac ? apply() : save(); };

// ── 합성 도구 ──
function tone({ type = "square", f0, f1 = f0, t = 0.1, v = 0.3, at = 0, a = 0.003, curve = "exp", vib = 0, dest }) {
  const o = ac.createOscillator(), g = ac.createGain(), s = now() + at;
  o.type = type; o.frequency.setValueAtTime(f0, s);
  if (curve === "exp") o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t);
  else if (curve === "lin") o.frequency.linearRampToValueAtTime(f1, s + t);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.08; l.connect(lg).connect(o.frequency); l.start(s); l.stop(s + t + 0.02); }
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.001, s + t);
  o.connect(g).connect(dest || bus.sfx); o.start(s); o.stop(s + t + 0.02);
}
// 빠른 아르페지오(칩튠 특유의 '삐리릭')
const arp = (notes, step, opt) => notes.forEach((f, i) => tone({ type: "square", f0: f, t: step * 1.4, v: 0.13, at: i * step, curve: "none", ...opt }));
let nbuf = null;
const nb = () => { if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nbuf; };
function noise({ t = 0.1, v = 0.3, at = 0, f0 = 2000, f1 = f0, q = 1, type = "bandpass", dest }) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), s = now() + at;
  n.buffer = nb(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), s + t);
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.001, s + t);
  n.connect(f).connect(g).connect(dest || bus.sfx); n.start(s, Math.random() * 0.5); n.stop(s + t + 0.02);
}
const r = (a, b) => a + Math.random() * (b - a);
let lastStep = 0, lastSoft = 0;

// 말랑 '뽀잉': 사인파가 아래로 눌렸다가 위로 튀어오르며 살짝 떨림(부드러운 어택·긴 꼬리, UI 버스)
function boing(f = 330, { up = 1.9, t = 0.16, v = 0.22, at = 0, wob = 9 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), s0 = now() + at;
  o.type = "sine"; o.frequency.setValueAtTime(f * 0.75, s0); o.frequency.exponentialRampToValueAtTime(f * up, s0 + t * 0.35); o.frequency.exponentialRampToValueAtTime(f * 1.2, s0 + t);
  l.frequency.value = wob; lg.gain.value = f * 0.05; l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0, s0); g.gain.linearRampToValueAtTime(v, s0 + 0.012); g.gain.exponentialRampToValueAtTime(0.001, s0 + t);
  o.connect(g).connect(bus.ui); o.start(s0); l.start(s0); o.stop(s0 + t + 0.02); l.stop(s0 + t + 0.02);
}
// ── 효과음 ──
const SFX = {
  // UI (전부 부드러운 뽀잉 계열)
  click: () => boing(300),
  hover: () => boing(520, { up: 1.3, t: 0.07, v: 0.06, wob: 0 }),
  tab: () => boing(380, { up: 1.6, t: 0.12 }),
  open: () => { boing(260, { up: 2.2, t: 0.2 }); boing(390, { up: 1.8, t: 0.16, v: 0.12, at: 0.06 }); },
  close: () => boing(420, { up: 0.7, t: 0.14, v: 0.16 }),
  boing: () => { boing(200, { up: 2.6, t: 0.32, v: 0.26, wob: 14 }); boing(300, { up: 2.2, t: 0.26, v: 0.1, at: 0.08 }); },
  pick: () => boing(360, { up: 1.8, t: 0.1, v: 0.16 }),
  drop: () => { boing(240, { up: 1.5, t: 0.18 }); boing(480, { up: 1.3, t: 0.1, v: 0.08, at: 0.05 }); },
  locked: () => { boing(160, { up: 1.1, t: 0.1, v: 0.18, wob: 0 }); boing(140, { up: 1.05, t: 0.12, v: 0.18, at: 0.1, wob: 0 }); },
  equip: () => { boing(330, { up: 1.8, t: 0.14 }); boing(495, { up: 1.8, t: 0.14, v: 0.14, at: 0.07 }); },
  near: () => boing(600, { up: 1.4, t: 0.08, v: 0.08, wob: 0 }),
  warp: () => { boing(140, { up: 4, t: 0.5, v: 0.22, wob: 6 }); noise({ t: 0.5, v: 0.12, f0: 300, f1: 3000, q: 0.6, dest: bus.ui }); },
  skin: () => { boing(300, { up: 2, t: 0.16 }); boing(450, { up: 2, t: 0.16, v: 0.14, at: 0.08 }); boing(600, { up: 2, t: 0.2, v: 0.1, at: 0.16 }); },
  // 컨트롤 체감 연출
  perfect: () => { noise({ t: 0.25, v: 0.2, f0: 6000, f1: 800, q: 1.2 }); arp([1568, 2093, 2637], 0.04, { type: "triangle", at: 0.04 }); },
  multi: n => arp([523, 659, 784, 1046, 1318].slice(0, Math.min(5, n + 1)), 0.045, { type: "square" }),
  comboMark: () => arp([523, 784, 1046, 1568, 2093], 0.05, { type: "square" }),
  upgrade: () => arp([523, 659, 784, 1046, 1318, 1568], 0.035),
  // 전투
  dash: () => { noise({ t: 0.14, v: 0.28, f0: 5000, f1: 700, q: 1.4 }); tone({ type: "sawtooth", f0: r(180, 220), f1: 900, t: 0.09, v: 0.12 }); },
  dashEnd: () => tone({ type: "square", f0: 200, f1: 70, t: 0.06, v: 0.12 }),
  wave: () => { tone({ type: "sawtooth", f0: 160, f1: 40, t: 0.22, v: 0.22 }); noise({ t: 0.18, v: 0.22, f0: 1200, f1: 120 }); },
  hit: () => { tone({ type: "square", f0: 330, f1: 60, t: 0.08, v: 0.22 }); noise({ t: 0.04, v: 0.3, f0: 4000, f1: 800, q: 0.8 }); },
  hitSoft: () => { const t = now(); if (t - lastSoft < 0.035) return; lastSoft = t; tone({ type: "square", f0: r(500, 600), f1: 200, t: 0.035, v: 0.07 }); },
  counter: () => arp([1046, 1568, 2093], 0.03, { at: 0.05 }),
  kill: () => { tone({ type: "square", f0: 660, f1: 1320, t: 0.05, v: 0.1 }); noise({ t: 0.05, v: 0.12, f0: 6000, f1: 1500 }); },
  killBig: () => { tone({ type: "sawtooth", f0: 200, f1: 30, t: 0.35, v: 0.28 }); noise({ t: 0.3, v: 0.25, f0: 2000, f1: 80 }); arp([392, 523, 659], 0.05, { at: 0.1 }); },
  shoot: () => tone({ type: "square", f0: r(900, 1000), f1: 300, t: 0.05, v: 0.1 }),
  boom: () => noise({ t: 0.1, v: 0.18, f0: 2500, f1: 300 }),
  bomb: () => tone({ type: "triangle", f0: 400, f1: 1000, t: 0.14, v: 0.08 }),
  bombLand: () => { noise({ t: 0.16, v: 0.26, f0: 1500, f1: 150 }); tone({ type: "square", f0: 160, f1: 50, t: 0.14, v: 0.2 }); },
  devour: () => { tone({ type: "square", f0: 800, f1: 120, t: 0.1, v: 0.2 }); tone({ type: "square", f0: 200, f1: 600, t: 0.07, v: 0.14, at: 0.09 }); },
  miniSpawn: () => arp([784, 1175], 0.04),
  miniDie: () => tone({ type: "square", f0: 900, f1: 150, t: 0.08, v: 0.1 }),
  slam: () => { tone({ type: "sawtooth", f0: 110, f1: 30, t: 0.3, v: 0.3 }); noise({ t: 0.2, v: 0.25, f0: 700, f1: 80 }); },
  stone: () => arp([1568, 2093], 0.025),
  heal: () => arp([659, 784, 988, 1318], 0.05, { type: "triangle" }),
  block: () => tone({ type: "square", f0: 1800, f1: 1200, t: 0.08, v: 0.1 }),
  hurt: () => { tone({ type: "sawtooth", f0: 300, f1: 60, t: 0.25, v: 0.25, vib: 40 }); noise({ t: 0.12, v: 0.3, f0: 1200, f1: 200 }); },
  dead: () => { arp([523, 494, 466, 440, 415, 392], 0.09, { type: "sawtooth" }); noise({ t: 0.7, v: 0.15, f0: 1500, f1: 80, at: 0.3 }); },
  split: () => { arp([392, 523, 659, 784, 1046], 0.025); noise({ t: 0.12, v: 0.15, f0: 3000, f1: 600 }); },
  reform: () => { tone({ type: "square", f0: 1046, f1: 262, t: 0.14, v: 0.14 }); tone({ type: "triangle", f0: 200, f1: 400, t: 0.1, v: 0.12, at: 0.12 }); },
  globThrow: () => { tone({ type: "triangle", f0: 180, f1: 520, t: 0.2, v: 0.16 }); noise({ t: 0.1, v: 0.1, f0: 800, f1: 2500 }); },
  globLand: big => { tone({ type: "square", f0: big ? 120 : 180, f1: 35, t: big ? 0.45 : 0.28, v: 0.3 }); noise({ t: big ? 0.4 : 0.25, v: 0.3, f0: 1800, f1: 90 }); tone({ type: "sine", f0: 300, f1: 900, t: 0.12, v: 0.12, at: 0.06 }); },
  globDrop: () => tone({ type: "square", f0: r(700, 900), f1: 300, t: 0.04, v: 0.06 }),
  atkUp: () => arp([880, 1175], 0.03, { type: "triangle" }),
  dev: () => arp([262, 330, 392, 523, 659, 784, 1046], 0.025),
  slotOpen: () => arp([523, 659, 784, 1046, 784, 1046, 1318], 0.05),
  elite: () => { tone({ type: "sawtooth", f0: 110, t: 0.25, v: 0.14, curve: "none", vib: 7 }); tone({ type: "sawtooth", f0: 104, t: 0.3, v: 0.14, at: 0.27, curve: "none", vib: 7 }); },
  miss: () => tone({ type: "square", f0: 180, t: 0.04, v: 0.06, curve: "none" }),
  step: () => { const t = now(); if (t - lastStep < 0.09) return; lastStep = t; tone({ type: "square", f0: r(90, 110), f1: r(160, 200), t: 0.03, v: 0.03 }); },
};
export function play(id, arg) { if (!ac || conf.mute.sfx || !SFX[id]) return; try { SFX[id](arg); } catch {} }

// ── 배경음악: 로비 3곡 · 전투 3곡 (16스텝 × 4마디 루프, 스케줄러) ──
// mel: 기본 = 코드 근음 기준 반음 / melMode "ct" = 코드 구성음 번호(0·1·2 = 근·3·5음, 3 이상은 한 옥타브 위) → 어느 코드에서도 안 어긋남
const mtof = m => 440 * 2 ** ((m - 69) / 12);
export const TRACKS = {
  lobby: [
    { name: "말랑 들판", bpm: 104, chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], lead: "triangle",
      mel: [0, 2, 4, 2, 7, 4, 2, 0, 4, 2, 0, -1, 0, 2, 4, 7], bassEvery: 4, hat: [2, 6, 10, 14], arp: false },
    { name: "끈적 탐험", bpm: 122, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], lead: "square",
      mel: [0, null, 2, 4, null, 4, 2, null, 0, null, -3, null, 0, 2, null, null], bassEvery: 2, hat: [2, 6, 10, 14], arp: true },
    { name: "물컹 추격", bpm: 148, chords: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 54]], lead: "sawtooth",
      mel: [7, null, 7, 5, null, 4, null, 2, 4, null, 5, 4, 2, null, 0, null], bassEvery: 1, hat: [0, 2, 4, 6, 8, 10, 12, 14], arp: true },
  ],
  // 전투: 빠르고 스네어가 들어간 칩튠. 멜로디는 매 마디 연주(melAll), 32스텝 프레이즈
  battle: [
    { name: "끈적 돌격", bpm: 138, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], lead: "square", melMode: "ct", melAll: true,
      mel: [3, null, 3, 4, null, 5, 4, null, 3, null, 2, null, 1, 2, 3, null, 5, null, 4, null, 3, null, 4, 5, 6, null, 5, 4, 3, null, null, null],
      bassEvery: 2, oct: true, hat: [2, 6, 10, 14], snare: [4, 12], kick: [0, 8, 10], arp: true },
    { name: "젤리 난타", bpm: 156, chords: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]], lead: "sawtooth", melMode: "ct", melAll: true,
      mel: [5, 4, 3, null, 3, 4, 5, null, 6, null, 5, 4, 3, null, 2, null, 3, 3, 4, null, 5, null, 3, null, 4, 5, 6, 7, 6, null, null, null],
      bassEvery: 1, oct: true, hat: [0, 2, 4, 6, 8, 10, 12, 14], snare: [4, 12, 15], kick: [0, 6, 8], arp: false },
    { name: "슬라임 폭주", bpm: 172, chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], lead: "square", melMode: "ct", melAll: true,
      mel: [3, 5, 4, 5, 3, 5, 4, 5, 6, null, 5, null, 4, null, 3, null, 2, 4, 3, 4, 2, 4, 3, 4, 5, null, 6, null, 7, null, null, null],
      bassEvery: 1, oct: true, hat: [2, 6, 10, 14], snare: [4, 12], kick: [0, 3, 8, 11], arp: true },
  ],
};
let mode = "lobby", pending = null, bgmStep = 0, bgmNext = 0;
export const getTrack = () => track, getMode = () => mode;
// 장면 전환 시 호출: 다음 16분음표부터 해당 묶음의 첫 곡으로 교체 (Unity: AudioSource 크로스페이드로 대체)
export function setBgm(m) { if (!TRACKS[m] || (m === mode && pending == null)) return; pending = m; if (!ac) { mode = m; pending = null; track = 0; bgmStep = 0; } }
function note(type, f, t0, dur, v) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(bus.bgm); o.start(t0); o.stop(t0 + dur + 0.02);
}
function hat(t0, v) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = nb(); f.type = "highpass"; f.frequency.value = 7000; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.035);
  n.connect(f).connect(g).connect(bus.bgm); n.start(t0, Math.random() * 0.5); n.stop(t0 + 0.05);
}
function snare(t0, v) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = nb(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.7; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
  n.connect(f).connect(g).connect(bus.bgm); n.start(t0, Math.random() * 0.5); n.stop(t0 + 0.13);
  note("triangle", 190, t0, 0.06, v * 0.8);
}
function kick(t0) {
  const n = ac.createOscillator(), g = ac.createGain(); n.type = "sine"; n.frequency.setValueAtTime(150, t0); n.frequency.exponentialRampToValueAtTime(40, t0 + 0.1);
  g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12); n.connect(g).connect(bus.bgm); n.start(t0); n.stop(t0 + 0.14);
}
function startBgm() {
  bgmNext = now() + 0.1;
  setInterval(() => {
    if (!ac || ac.state !== "running") return;
    while (bgmNext < now() + 0.2) {
      if (pending) { mode = pending; pending = null; track = 0; bgmStep = 0; }
      const L = TRACKS[mode];
      if (bgmStep > 0 && bgmStep % (64 * LOOPS) === 0) { track = (track + 1) % L.length; bgmStep = 0; }
      const T = L[track % L.length], STEP = 60 / T.bpm / 4, i = bgmStep % 64, k = i % 16, ch = T.chords[i >> 4], t = bgmNext;
      if (k % T.bassEvery === 0) note("triangle", mtof(ch[0] - 24 + (T.oct ? (k / T.bassEvery) % 2 * 12 : (T.bassEvery === 1 && k % 2 ? 12 : 0))), t, STEP * Math.max(1.5, T.bassEvery * 0.9), 0.5);
      if (T.arp) note("square", mtof(ch[k % 3] + 12), t, STEP * 0.9, 0.05);
      const m = T.mel[(T.melAll ? i : k) % T.mel.length];
      if (m != null && (T.melAll || (i >> 4) % 2 === 1)) {
        const pitch = T.melMode === "ct" ? ch[m % 3] + 12 * Math.floor(m / 3) + 12 : ch[0] + 12 + m;
        note(T.lead, mtof(pitch), t, STEP * 1.8, T.lead === "sawtooth" ? 0.06 : 0.1);
      }
      if (T.hat.includes(k)) hat(t, 0.07);
      if (T.snare && T.snare.includes(k)) snare(t, 0.2);
      if ((T.kick || [0, 8]).includes(k)) kick(t);
      bgmNext += STEP; bgmStep++;
    }
  }, 40);
}
