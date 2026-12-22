// 임시 사운드: WebAudio 합성(파일 없음). 전자음(사각·톱니파 + 8비트 크러셔) 효과음 + 배경음악 4곡(로비·전투 2·보스).
// 정식 음원 도착 시 같은 키 이름으로 교체. Unity: AudioMixer(BGM/SFX 버스) + AudioClip 테이블
let ac = null, master = null;
const bus = { bgm: null, sfx: null, ui: null };
const LS = "goo10.audio";
const conf = { vol: { bgm: 0.5, sfx: 0.8 }, mute: { bgm: false, sfx: false } };
try { const c = JSON.parse(localStorage.getItem(LS) || "{}"); Object.assign(conf.vol, c.vol); Object.assign(conf.mute, c.mute); } catch {}
const save = () => { try { localStorage.setItem(LS, JSON.stringify(conf)); } catch {} };
const now = () => ac.currentTime;
const apply = () => {
  if (bus.bgm) bus.bgm.gain.setTargetAtTime(conf.mute.bgm ? 0 : conf.vol.bgm * 0.32, now(), 0.02);
  if (bus.sfx) bus.sfx.gain.setTargetAtTime(conf.mute.sfx ? 0 : conf.vol.sfx * 0.55, now(), 0.02);
  if (bus.ui) bus.ui.gain.setTargetAtTime(conf.mute.sfx ? 0 : conf.vol.sfx * 0.5, now(), 0.02);   // UI는 효과음 음량을 따름
  save();
};

// iOS: 벨소리 무음 스위치가 켜져 있으면 WebAudio가 '벨소리' 채널이라 소리가 안 남 → 오디오 세션을 '미디어(재생)'로 넘김.
// ① Safari 16.4+: navigator.audioSession.type = "playback" ② 구형: 무음 <audio>를 반복 재생하면 미디어 세션으로 바뀜
let mediaEl = null;
function silentWav() {                                               // 0.5초 무음 8kHz 8bit WAV(데이터 URI, 파일 없음)
  const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true); b.fill(128, 44);
  let s = ""; b.forEach(x => (s += String.fromCharCode(x))); return "data:audio/wav;base64," + btoa(s);
}
function mediaSession() {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  if (!mediaEl) { mediaEl = new Audio(silentWav()); mediaEl.loop = true; mediaEl.setAttribute("playsinline", ""); mediaEl.preload = "auto"; }
  if (mediaEl.paused) mediaEl.play().catch(() => {});
}
// 앱을 내리거나 다른 앱으로 가면 소리 완전히 멈춤(백그라운드에서 타이머가 느려져 음악이 끊기며 재생되던 문제) → 돌아오면 다시 재생
function bgOff() { try { if (navigator.audioSession) navigator.audioSession.type = "auto"; } catch {} if (mediaEl && !mediaEl.paused) mediaEl.pause(); if (ac && ac.state === "running") ac.suspend(); }
function bgOn() { if (!ac) return; mediaSession(); if (ac.state !== "running") ac.resume().then(() => { bgmNext = Math.max(bgmNext, now() + 0.05); }).catch(() => {}); }
document.addEventListener("visibilitychange", () => (document.hidden ? bgOff() : bgOn()));
addEventListener("pagehide", bgOff); addEventListener("blur", () => { if (document.hidden) bgOff(); }); addEventListener("focus", () => { if (!document.hidden) bgOn(); });
export function unlock() {
  try {
  mediaSession();
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.connect(comp);
    bus.bgm = ac.createGain(); { const bLp = ac.createBiquadFilter(); bLp.type = "lowpass"; bLp.frequency.value = 5200; bLp.Q.value = 0.5; bus.bgm.connect(bLp).connect(master); }   // 톱니·사각 리드 고역 완화
    // 효과음 버스: 8비트 느낌 크러셔(진폭 계단화)
    const crush = ac.createWaveShaper(), n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.round(x * 20) / 20; }   // 계단 20단(12단보다 덜 지글거림)
    // 크러셔 뒤 로우패스 4.2kHz: 8비트 느낌은 남기고 귀를 찌르는 고역(사각파 배음·노이즈)만 깎음
    const sLp = ac.createBiquadFilter(); sLp.type = "lowpass"; sLp.frequency.value = 4200; sLp.Q.value = 0.5;
    crush.curve = curve; bus.sfx = ac.createGain(); bus.sfx.connect(crush).connect(sLp).connect(master);
    // UI 버스: 크러셔 없이 부드럽게(고음 깎는 로우패스) → 귀 찢어지는 소리 대신 말랑한 '뽀잉'
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400; lp.Q.value = 0.7;
    bus.ui = ac.createGain(); bus.ui.connect(lp).connect(master);
    apply(); startBgm();
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  } catch {
    try { ac?.close().catch(() => {}); } catch {}
    ac = master = null; bus.bgm = bus.sfx = bus.ui = null;
  }
}
export const getVol = k => conf.vol[k];
export const isMuted = k => conf.mute[k];
export const setVol = (k, v) => { conf.vol[k] = Math.max(0, Math.min(1, v)); if (v > 0) conf.mute[k] = false; ac ? apply() : save(); };
export const setMuted = (k, m) => { conf.mute[k] = m; ac ? apply() : save(); };

// ── 합성 도구 ──
function tone({ type = "square", f0, f1 = f0, t = 0.1, v = 0.3, at = 0, a = 0.003, curve = "exp", vib = 0, dest }) {
  const o = ac.createOscillator(), g = ac.createGain(), s = now() + at;
  f0 *= pitchMul; f1 *= pitchMul;                                  // 재생마다 피치 변조(JuiceManager 설정)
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
  n.buffer = nb(); f.type = type; f.Q.value = q; f0 *= pitchMul; f1 *= pitchMul;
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
  // (1.13) 전투 새 효과음: 사인파 뽀잉만, 짧고 작게(귀에 안 아프게)
  shock113: () => { boing(150, { up: 0.7, t: 0.2, v: 0.12, wob: 0 }); boing(300, { up: 0.8, t: 0.12, v: 0.05, at: 0.03, wob: 0 }); },   // 충격파: 낮은 둥
  veil113: () => { boing(660, { up: 1.15, t: 0.16, v: 0.05, wob: 0 }); boing(990, { up: 1.1, t: 0.14, v: 0.035, at: 0.05, wob: 0 }); },  // 물의 장막: 맑은 띵
  aura113: () => boing(230, { up: 0.9, t: 0.09, v: 0.035, wob: 0 }),                                                                      // 불꽃 오라: 아주 작은 훅
  bloom113: () => { boing(520, { up: 1.5, t: 0.1, v: 0.07, wob: 0 }); boing(780, { up: 1.3, t: 0.08, v: 0.04, at: 0.04, wob: 0 }); },   // 개화 일격: 톡
  rush113: () => boing(170, { up: 0.55, t: 0.32, v: 0.1, wob: 5 }),                                                                         // 보스 돌진 예고: 낮게 내려가는 우웅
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
  perfect: () => { noise({ t: 0.25, v: 0.14, f0: 3200, f1: 600, q: 1.2 }); arp([1047, 1319, 1568], 0.04, { type: "triangle", at: 0.04 }); },
  multi: n => arp([523, 659, 784, 1046, 1318].slice(0, Math.min(5, n + 1)), 0.045, { type: "triangle", v: 0.16 }),
  comboMark: () => arp([523, 659, 784, 1046, 1319], 0.05, { type: "triangle", v: 0.16 }),
  upgrade: () => arp([523, 659, 784, 1046, 1318], 0.035, { type: "triangle", v: 0.16 }),
  // 전투
  dash: () => { noise({ t: 0.14, v: 0.2, f0: 3000, f1: 500, q: 1.2 }); tone({ type: "triangle", f0: r(180, 220), f1: 700, t: 0.09, v: 0.16 }); },
  dashEnd: () => tone({ type: "square", f0: 200, f1: 70, t: 0.06, v: 0.12 }),
  wave: () => { tone({ type: "sawtooth", f0: 160, f1: 40, t: 0.22, v: 0.22 }); noise({ t: 0.18, v: 0.22, f0: 1200, f1: 120 }); },
  hit: () => { tone({ type: "square", f0: 300, f1: 60, t: 0.08, v: 0.16 }); noise({ t: 0.04, v: 0.18, f0: 2400, f1: 600, q: 0.8 }); },
  hitSoft: () => { const t = now(); if (t - lastSoft < 0.035) return; lastSoft = t; tone({ type: "square", f0: r(500, 600), f1: 200, t: 0.035, v: 0.07 }); },
  counter: () => arp([784, 1046, 1568], 0.03, { type: "triangle", at: 0.05 }),
  kill: () => { tone({ type: "triangle", f0: 520, f1: 1040, t: 0.06, v: 0.14 }); noise({ t: 0.05, v: 0.08, f0: 2800, f1: 900 }); },
  killBig: () => { tone({ type: "sawtooth", f0: 200, f1: 30, t: 0.35, v: 0.2 }); noise({ t: 0.3, v: 0.25, f0: 2000, f1: 80 }); arp([392, 523, 659], 0.05, { at: 0.1 }); },
  capture110: () => {
    tone({type:"triangle",f0:330,f1:1140,t:.115,v:.14});
    tone({type:"sine",f0:820,f1:1230,t:.085,v:.08,at:.065});
  },
  impact110: () => {
    tone({type:"triangle",f0:285,f1:70,t:.105,v:.18});
    noise({t:.045,v:.07,f0:2700,f1:550});
  },
  powerShot: () => {
    tone({type:"triangle",f0:385,f1:84,t:.115,v:.21});
    tone({type:"square",f0:1120,f1:590,t:.045,v:.045});
  },
  shoot: () => tone({ type: "triangle", f0: r(650, 760), f1: 260, t: 0.06, v: 0.13 }),
  boom: () => noise({ t: 0.1, v: 0.14, f0: 1800, f1: 260 }),
  bomb: () => tone({ type: "triangle", f0: 400, f1: 1000, t: 0.14, v: 0.08 }),
  bombLand: () => { noise({ t: 0.16, v: 0.26, f0: 1500, f1: 150 }); tone({ type: "square", f0: 160, f1: 50, t: 0.14, v: 0.2 }); },
  devour: () => { tone({ type: "square", f0: 800, f1: 120, t: 0.1, v: 0.2 }); tone({ type: "square", f0: 200, f1: 600, t: 0.07, v: 0.14, at: 0.09 }); },
  miniSpawn: () => arp([784, 1175], 0.04, { type: "triangle" }),
  miniDie: () => tone({ type: "triangle", f0: 700, f1: 150, t: 0.08, v: 0.12 }),
  slam: () => { tone({ type: "sawtooth", f0: 110, f1: 30, t: 0.3, v: 0.3 }); noise({ t: 0.2, v: 0.25, f0: 700, f1: 80 }); },
  stone: () => arp([1047, 1568], 0.03, { type: "triangle", v: 0.12 }),
  mine: () => { tone({ type: "square", f0: 1400, f1: 700, t: 0.05, v: 0.12 }); tone({ type: "triangle", f0: 2200, f1: 1900, t: 0.12, v: 0.08, at: 0.01 }); noise({ t: 0.05, v: 0.16, f0: 3500, f1: 1200, q: 1.2 }); },   // 곡괭이 '깡'
  mineBreak: () => { noise({ t: 0.18, v: 0.22, f0: 1600, f1: 300, q: 0.7 }); arp([1568, 2093, 2637], 0.04, { type: "triangle", v: 0.1 }); },
  manaPick: () => arp([1319, 1760, 2349], 0.035, { type: "triangle", v: 0.13 }),
  // 필드 파밍: 유물 상자(돌 뚜껑 덜컹 → 열림 팡파르) · 점액 식물(톡 뽑기)
  chestTick: (k = 1) => { noise({ t: 0.04, v: 0.12, f0: 900 * k, f1: 400 * k, q: 1.4 }); tone({ type: "square", f0: 220 * k, f1: 180 * k, t: 0.05, v: 0.06 }); },
  chestCancel: () => tone({ type: "triangle", f0: 420, f1: 200, t: 0.14, v: 0.1 }),
  chestOpen: () => { noise({ t: 0.12, v: 0.16, f0: 1200, f1: 300, q: 0.8 }); arp([523, 784, 1046, 1568], 0.05, { type: "triangle", v: 0.15 }); },
  chestLegend: () => { noise({ t: 0.16, v: 0.18, f0: 1400, f1: 300, q: 0.8 }); arp([523, 659, 784, 1046, 1318, 1568, 2093], 0.045, { type: "square", v: 0.09 }); },
  plantPick: () => { tone({ type: "triangle", f0: 600, f1: 1400, t: 0.07, v: 0.12 }); noise({ t: 0.03, v: 0.06, f0: 3000, f1: 2000, q: 2 }); },
  plantRare: () => arp([988, 1319, 1760, 2637], 0.04, { type: "triangle", v: 0.13 }),
  buff: () => arp([392, 523, 659, 784], 0.04, { type: "square", v: 0.08 }),
  relic: () => arp([659, 831, 988, 1319, 1661, 1976], 0.06, { type: "triangle", v: 0.16 }),
  manaBounce: () => tone({ type: "triangle", f0: 2600, f1: 2400, t: 0.04, v: 0.05 }),
  heal: () => arp([659, 784, 988, 1318], 0.05, { type: "triangle" }),
  block: () => tone({ type: "triangle", f0: 1200, f1: 800, t: 0.08, v: 0.12 }),
  hurt: () => { tone({ type: "sawtooth", f0: 300, f1: 60, t: 0.25, v: 0.18, vib: 40 }); noise({ t: 0.12, v: 0.2, f0: 1200, f1: 200 }); },
  dead: () => { arp([523, 494, 466, 440, 415, 392], 0.09, { type: "sawtooth" }); noise({ t: 0.7, v: 0.15, f0: 1500, f1: 80, at: 0.3 }); },
  split: () => { arp([392, 523, 659, 784, 1046], 0.025, { type: "triangle", v: 0.15 }); noise({ t: 0.12, v: 0.1, f0: 2200, f1: 500 }); },
  reform: () => { tone({ type: "triangle", f0: 1046, f1: 262, t: 0.14, v: 0.14 }); tone({ type: "triangle", f0: 200, f1: 400, t: 0.1, v: 0.12, at: 0.12 }); },
  globThrow: () => { tone({ type: "triangle", f0: 180, f1: 480, t: 0.18, v: 0.14 }); noise({ t: 0.08, v: 0.06, f0: 700, f1: 1600 }); },
  globLand: big => { tone({ type: "triangle", f0: big ? 140 : 190, f1: 45, t: big ? 0.4 : 0.26, v: 0.26 }); noise({ t: big ? 0.3 : 0.2, v: 0.14, f0: 900, f1: 120, type: "lowpass", q: 0.7 }); boing(260, { up: 1.6, t: 0.14, v: 0.08, at: 0.05, wob: 0 }); },   // 철퍽(부드럽게)
  globDrop: () => tone({ type: "triangle", f0: r(520, 680), f1: 240, t: 0.05, v: 0.08 }),
  atkUp: () => arp([660, 880], 0.03, { type: "triangle" }),
  dev: () => arp([262, 330, 392, 523, 659, 784, 1046], 0.025, { type: "triangle" }),
  slotOpen: () => arp([523, 659, 784, 1046, 784, 1046, 1318], 0.05, { type: "triangle", v: 0.15 }),
  elite: () => { tone({ type: "sawtooth", f0: 110, t: 0.25, v: 0.14, curve: "none", vib: 7 }); tone({ type: "sawtooth", f0: 104, t: 0.3, v: 0.14, at: 0.27, curve: "none", vib: 7 }); },
  miss: () => tone({ type: "square", f0: 180, t: 0.04, v: 0.06, curve: "none" }),
  absorb: () => { boing(420, { up: 1.6, t: 0.12, v: 0.12, wob: 0 }); tone({ type: "triangle", f0: 300, f1: 700, t: 0.08, v: 0.08 }); },   // 웅덩이 흡수(쭙)
  gooOn: () => arp([392, 523, 659, 784], 0.045, { type: "triangle", v: 0.16 }),
  spit: () => { tone({ type: "triangle", f0: 160, f1: 520, t: 0.12, v: 0.2 }); noise({ t: 0.1, v: 0.1, f0: 900, f1: 2200 }); },
  eshoot: () => { tone({ type: "triangle", f0: 260, f1: 520, t: 0.1, v: 0.1 }); noise({ t: 0.06, v: 0.05, f0: 900, f1: 500 }); },   // 적 점액탄(낮고 짧게)
  warn: () => { tone({ type: "triangle", f0: 440, t: 0.07, v: 0.09, curve: "none" }); tone({ type: "triangle", f0: 440, t: 0.07, v: 0.09, at: 0.12, curve: "none" }); },   // 예고(삐삐)
  steal: () => { tone({ type: "triangle", f0: 600, f1: 200, t: 0.18, v: 0.12 }); noise({ t: 0.12, v: 0.06, f0: 1200, f1: 300 }); },
  bossWarn: () => { for (let i = 0; i < 3; i++) tone({ type: "square", f0: 220, f1: 200, t: 0.16, v: 0.12, at: i * 0.22 }); },   // 보스 경보(낮게 3번)
  bossLand: () => { tone({ type: "triangle", f0: 110, f1: 35, t: 0.5, v: 0.32 }); noise({ t: 0.4, v: 0.16, f0: 700, f1: 80, type: "lowpass", q: 0.7 }); },
  clear: () => arp([523, 659, 784, 1046, 784, 1046, 1318], 0.07, { type: "triangle", v: 0.16 }),
  step: () => { const t = now(); if (t - lastStep < 0.09) return; lastStep = t; tone({ type: "square", f0: r(90, 110), f1: r(160, 200), t: 0.03, v: 0.03 }); },
};
// 같은 소리가 한 프레임에 몰리면(연사·연쇄 처치) 겹쳐서 날카로워짐 → 소리별 최소 간격(초)
const GAP = { mine: 0.05, manaBounce: 0.05, manaPick: 0.08, eshoot: 0.08, warn: 0.25, steal: 0.15, globLand: 0.14, globDrop: 0.12, globThrow: 0.1, bombLand: 0.1, kill: 0.06, hitSoft: 0.06, spit: 0.08, shoot: 0.05, hit: 0.035, killBig: 0.08, boom: 0.04, stone: 0.06, miss: 0.1, miniDie: 0.05, block: 0.06, atkUp: 0.08, hover: 0.04, split: 0.1 };
const lastAt = {};
let pitchMul = 1;
const mix = { jitter: 0.08, merge: 0.05 };                          // JuiceManager가 설정(JUICE.sound)
export function configure({ jitter, merge }) { if (jitter != null) mix.jitter = jitter; if (merge != null) mix.merge = merge; }
const UI_IDS = { click: 1, hover: 1, tab: 1, open: 1, close: 1, boing: 1, pick: 1, drop: 1, locked: 1, equip: 1, near: 1, warp: 1, skin: 1 };
export function play(id, arg) {
  if (!ac || conf.mute.sfx || !SFX[id]) return;
  const t = now(), gap = Math.max(GAP[id] || 0, UI_IDS[id] ? 0 : mix.merge);    // 같은 소리 merge초 안 재생 → 1개로 합침
  if (gap && t - (lastAt[id] || -1) < gap) return; lastAt[id] = t;
  pitchMul = UI_IDS[id] ? 1 : 1 + (Math.random() * 2 - 1) * mix.jitter;
  try { SFX[id](arg); } catch {}
  pitchMul = 1;
}

// ── 배경음악: 곡 단위 작곡(구간 intro·A·B·C + form 순서) ──
// mel = "음 길이(16분)" 나열, r = 쉼표. 코드 = 마디당 1개("Am", "F", "E7"). 두 번째 반복부터 화음(3도 아래)·카운터 아르페지오가 더해져 덜 단조로움.
// 구간 마지막 마디 = 드럼 필인. 리드 = 펄스파(25%·12.5%) + 늦은 비브라토 + 점8분 에코. Unity: 정식 음원 도착 시 AudioClip으로 교체(같은 키)
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const pitch = t => { const m = /^([a-g])(#|b)?(\d)$/.exec(t); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const chord = n => { const m = /^([A-G])(#|b)?(m)?(7)?$/.exec(n), r = 48 + NOTE[m[1].toLowerCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); const c = [r, r + (m[3] ? 3 : 4), r + 7]; if (m[4]) c.push(r + 10); return c; };
export const SONGS = {
  lobby: { name: "말랑 숲 오후", bpm: 96, swing: 0.12, lead: { wave: "p25", v: 0.11, vib: 5 }, bass: "half", drums: "soft", pad: true,
    sec: {
      A: { ch: "F Am Bb C F Dm Gm C", mel: "a4 4 c5 2 a4 2 g4 4 f4 4 | e4 4 a4 2 c5 2 e5 6 d5 2 | d5 4 c5 2 bb4 2 f4 8 | g4 2 a4 2 bb4 2 c5 2 e5 4 g5 4 | f5 4 e5 2 c5 2 a4 4 c5 4 | d5 6 f5 2 e5 4 d5 4 | bb4 4 d5 2 bb4 2 a4 4 g4 4 | e4 2 f4 2 g4 4 c5 8" },
      B: { ch: "Bb C Am Dm Bb C F F", mel: "d5 2 f5 2 d5 2 bb4 2 f5 8 | e5 2 g5 2 e5 2 c5 2 g5 8 | a5 4 g5 2 e5 2 c5 4 e5 4 | f5 6 e5 2 d5 8 | bb4 2 d5 2 f5 4 f5 2 g5 2 f5 4 | e5 4 c5 2 d5 2 e5 4 g5 4 | a5 6 g5 2 f5 4 c5 4 | f5 12 r 4" },
    }, form: ["A", "B"] },
  battle: { name: "끈적 돌격", bpm: 140, swing: 0, lead: { wave: "p25", v: 0.1, vib: 6 }, bass: "oct8", drums: "rock", arp: true,
    sec: {
      I: { ch: "Am F G E", mel: "r 16 | r 16 | r 16 | r 8 e5 2 g#5 2 b5 4" },
      A: { ch: "Am Am F G Am Am Dm E", mel: "a4 2 r 2 a4 2 c5 2 e5 4 d5 2 c5 2 | b4 2 c5 2 a4 4 e4 4 r 4 | f4 2 a4 2 c5 2 f5 2 e5 4 c5 4 | d5 2 r 2 d5 2 e5 2 d5 2 b4 2 g4 4 | a4 2 r 2 a4 2 c5 2 e5 4 a5 4 | g5 2 e5 2 c5 2 e5 2 a5 8 | f5 2 e5 2 d5 2 c5 2 d5 4 a4 4 | g#4 4 b4 4 e5 6 r 2" },
      B: { ch: "F G Em Am F G E E", mel: "c6 4 a5 2 c6 2 f5 4 a5 4 | b5 4 g5 2 b5 2 d5 4 g5 4 | e5 2 g5 2 b5 4 g5 2 e5 2 b4 4 | c5 2 e5 2 a5 8 g5 2 e5 2 | a5 2 g5 2 f5 2 e5 2 f5 4 c5 4 | d5 2 e5 2 f5 2 g5 2 b5 4 d6 4 | e6 6 d6 2 b5 4 g#5 4 | e5 2 f5 2 e5 2 d#5 2 e5 4 r 4" },
      C: { ch: "Dm Am Bb E", mel: "d5 8 f5 8 | e5 8 c5 8 | d5 8 f5 4 bb5 4 | b5 4 g#5 4 e5 4 b4 4" },
    }, form: ["I", "A", "B", "A", "B", "C"], loopFrom: 1 },
  battle2: { name: "산성 질주", bpm: 150, swing: 0, lead: { wave: "p12", v: 0.1, vib: 6 }, bass: "oct8", drums: "rock", arp: true,
    sec: {
      A: { ch: "Em C D B Em C Am B", mel: "e5 2 g5 2 b5 4 a5 2 g5 2 f#5 2 g5 2 | e5 4 c5 4 g4 4 c5 4 | d5 2 f#5 2 a5 4 g5 2 f#5 2 e5 2 f#5 2 | d#5 4 f#5 4 b5 8 | b5 2 a5 2 g5 2 f#5 2 e5 4 b4 4 | c5 2 e5 2 g5 4 e5 2 g5 2 c6 4 | a5 4 c6 2 b5 2 a5 4 e5 4 | f#5 2 d#5 2 b4 4 f#5 2 a5 2 b5 4" },
      B: { ch: "C D Bm Em C D B B", mel: "g5 4 e5 2 g5 2 c6 8 | a5 4 f#5 2 a5 2 d6 8 | b5 2 a5 2 f#5 2 d5 2 b4 4 d5 4 | e5 6 f#5 2 g5 4 b5 4 | c6 2 b5 2 g5 2 e5 2 g5 4 c6 4 | d6 2 c6 2 a5 2 f#5 2 a5 4 d6 4 | d#6 6 b5 2 f#5 4 a5 4 | b5 8 a5 2 g5 2 f#5 2 d#5 2" },
    }, form: ["A", "B", "A", "B"] },
  boss: { name: "왕의 점액", bpm: 164, swing: 0, lead: { wave: "p25", v: 0.11, vib: 7 }, bass: "drive", drums: "boss", arp: true,
    sec: {
      A: { ch: "Dm Dm Bb C Dm Dm Gm A", mel: "d5 2 d5 2 r 2 d5 2 f5 2 e5 2 d5 2 c5 2 | a4 4 c5 2 d5 2 r 4 a4 4 | bb4 2 d5 2 f5 4 bb5 4 a5 2 f5 2 | g5 2 e5 2 c5 4 e5 4 g5 4 | a5 2 a5 2 r 2 a5 2 c6 2 bb5 2 a5 2 g5 2 | f5 2 e5 2 d5 4 a4 4 d5 4 | g5 4 bb5 2 g5 2 d5 4 bb4 4 | a4 2 c#5 2 e5 2 g5 2 c#6 4 a5 4" },
      B: { ch: "Bb C Am Dm Bb C A A", mel: "f5 2 f5 2 d5 2 f5 2 bb5 4 a5 4 | g5 2 g5 2 e5 2 g5 2 c6 4 bb5 4 | a5 2 g5 2 e5 2 c5 2 e5 4 a5 4 | f5 6 e5 2 d5 8 | d6 4 bb5 4 f5 4 d5 4 | e6 4 c6 4 g5 4 e5 4 | c#6 4 e6 4 a5 4 c#6 4 | a5 8 r 4 a4 2 c#5 2" },
    }, form: ["A", "B"] },
  swamp: { name: "늪지 그루브", bpm: 124, swing: 0.08, lead: { wave: "p12", v: 0.1, vib: 5 }, bass: "oct8", drums: "rock", arp: true,   // (0.91) 4단계 끈적 늪 전용
    sec: {
      A: { ch: "Gm Gm Eb F Gm Gm Cm D", mel: "g4 4 bb4 2 d5 2 g5 4 f5 2 d5 2 | eb5 4 d5 2 bb4 2 g4 8 | bb4 2 c5 2 eb5 4 g5 4 eb5 4 | f5 4 a5 4 c6 4 a5 4 | g5 2 r 2 g5 2 a5 2 bb5 4 a5 2 g5 2 | f5 4 d5 4 bb4 4 d5 4 | c5 2 eb5 2 g5 4 c6 4 bb5 2 g5 2 | f#5 4 a5 4 d6 8" },
      B: { ch: "Eb F Dm Gm Eb F D D", mel: "bb5 4 g5 2 bb5 2 eb6 8 | c6 4 a5 2 c6 2 f6 8 | d6 2 c6 2 a5 2 f5 2 d5 4 f5 4 | g5 6 a5 2 bb5 4 d6 4 | eb6 2 d6 2 bb5 2 g5 2 eb5 4 g5 4 | f5 2 g5 2 a5 2 c6 2 f6 4 c6 4 | d6 4 a5 4 f#5 4 a5 4 | d6 8 r 8" },
    }, form: ["A", "B"] },
  cave: { name: "산성 동굴", bpm: 136, swing: 0, lead: { wave: "p25", v: 0.1, vib: 6 }, bass: "drive", drums: "rock", arp: true,   // (0.91) 5단계 산성 동굴 전용
    sec: {
      A: { ch: "Cm Ab Bb G Cm Ab Fm G", mel: "c5 2 eb5 2 g5 4 c6 2 bb5 2 g5 4 | ab5 4 eb5 4 c5 4 eb5 4 | bb4 2 d5 2 f5 4 bb5 4 f5 4 | g5 4 b5 4 d6 4 b5 4 | c6 2 r 2 c6 2 bb5 2 g5 4 eb5 4 | ab5 2 g5 2 f5 2 eb5 2 c5 8 | f5 4 ab5 4 c6 4 f6 4 | d6 4 b5 4 g5 8" },
      B: { ch: "Ab Bb Gm Cm Ab Bb G G", mel: "eb6 4 c6 2 eb6 2 ab5 8 | f6 4 d6 2 f6 2 bb5 8 | g5 2 bb5 2 d6 4 bb5 2 g5 2 d5 4 | eb5 2 g5 2 c6 8 g5 4 | ab5 2 c6 2 eb6 4 c6 2 ab5 2 eb5 4 | f5 2 bb5 2 d6 4 f6 4 d6 4 | b5 4 d6 4 g6 8 | g5 2 b5 2 d6 2 f6 2 g6 8" },
    }, form: ["A", "B"] },
};
// 곡을 16분음표 칸 배열로 펼침(한 번만): 칸마다 { ch, mel:[음, 길이] | null, bar, fill }
const compiled = {};
function compile(id) {
  if (compiled[id]) return compiled[id];
  const S = SONGS[id], steps = [];
  let loopAt = 0;
  S.form.forEach((nm, fi) => {
    if (fi === (S.loopFrom || 0)) loopAt = steps.length;
    const sec = S.sec[nm], chs = sec.ch.split(" ").map(chord), bars = sec.mel.split("|").map(b => b.trim().split(/\s+/));
    bars.forEach((tok, bi) => {
      const base = steps.length; for (let k = 0; k < 16; k++) steps.push({ ch: chs[bi], mel: null, k, fill: bi === bars.length - 1, sec: nm });
      for (let i = 0, at = 0; i < tok.length; i += 2) { const d = +tok[i + 1]; if (tok[i] !== "r") steps[base + at].mel = [pitch(tok[i]), d]; at += d; }
    });
  });
  return compiled[id] = { steps, loopAt };
}
// 펄스파(듀티 비율) PeriodicWave
const waves = {};
function wave(kind) {
  if (waves[kind]) return waves[kind];
  const d = kind === "p12" ? 0.125 : 0.25, n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let i = 1; i < n; i++) im[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * d);
  return waves[kind] = ac.createPeriodicWave(re, im);
}
let mode = "lobby", pending = null, bgmStep = 0, bgmNext = 0, pass = 0, echo = null;
// 장면 전환 시 호출: 다음 16분음표부터 해당 곡 처음으로 (Unity: AudioSource 크로스페이드로 대체)
export function setBgm(m) { if (!SONGS[m] || (m === mode && pending == null)) return; pending = m; if (!ac) { mode = m; pending = null; bgmStep = 0; pass = 0; } }
function voice(t0, f, dur, v, { wave: w = "triangle", vib = 0, out = bus.bgm, send = 0, glideFrom = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  if (w[0] === "p") o.setPeriodicWave(wave(w)); else o.type = w;
  if (glideFrom) { o.frequency.setValueAtTime(glideFrom, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.03); } else o.frequency.value = f;
  if (vib && dur > 0.22) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vib; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(f * 0.012, t0 + Math.min(0.35, dur * 0.6)); l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
  const rel = Math.min(0.06, dur * 0.3);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.005); g.gain.exponentialRampToValueAtTime(v * 0.6, t0 + 0.09);
  g.gain.setValueAtTime(v * 0.6, t0 + Math.max(0.1, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(out); if (send && echo) { const sg = ac.createGain(); sg.gain.value = send; g.connect(sg).connect(echo.in); }
  o.start(t0); o.stop(t0 + dur + 0.03);
}
function makeEcho() {
  const inp = ac.createGain(), d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 2600; fb.gain.value = 0.32;
  inp.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(bus.bgm);
  return { in: inp, d };
}
function hat(t0, v, open) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), len = open ? 0.12 : 0.035;
  n.buffer = nb(); f.type = "highpass"; f.frequency.value = 7000; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + len);
  n.connect(f).connect(g).connect(bus.bgm); n.start(t0, Math.random() * 0.5); n.stop(t0 + len + 0.02);
}
function snare(t0, v) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = nb(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.7; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
  n.connect(f).connect(g).connect(bus.bgm); n.start(t0, Math.random() * 0.5); n.stop(t0 + 0.13);
  voice(t0, 190, 0.06, v * 0.8, { glideFrom: 260 });
}
function kick(t0, v = 0.5) {
  const n = ac.createOscillator(), g = ac.createGain(); n.type = "sine"; n.frequency.setValueAtTime(150, t0); n.frequency.exponentialRampToValueAtTime(40, t0 + 0.1);
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12); n.connect(g).connect(bus.bgm); n.start(t0); n.stop(t0 + 0.14);
}
const DRUMS = {   // 마디 16칸: k 킥 · s 스네어 · h 하이햇 · o 오픈햇
  soft: { k: [0, 8], s: [], h: [4, 12], o: [], sB: [12] },
  rock: { k: [0, 8, 10], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], o: [14] },
  boss: { k: [0, 3, 6, 8, 11, 14], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], o: [6, 14] },
};
function startBgm() {
  bgmNext = now() + 0.1;
  setInterval(() => {
    if (!ac || ac.state !== "running") return;
    if (!echo) echo = makeEcho();
    if (bgmNext < now() - 0.25) bgmNext = now() + 0.05;               // 멈췄다 돌아오면 밀린 음 몰아치기 방지
    while (bgmNext < now() + 0.2) {
      if (pending) { mode = pending; pending = null; bgmStep = 0; pass = 0; }
      const S = SONGS[mode], C = compile(mode);
      if (bgmStep >= C.steps.length) { bgmStep = C.loopAt; pass++; }
      const st = C.steps[bgmStep], k = st.k, B = 60 / S.bpm / 4, t = bgmNext + (k % 2 ? B * S.swing : 0), ch = st.ch, Dm = DRUMS[S.drums];
      echo.d.delayTime.setValueAtTime(B * 3, t);
      const intro = st.sec === "I";
      // 리드(+ 두 번째 반복부터 3도 아래 화음)
      if (st.mel && !(intro && st.mel == null)) {
        const [m, d] = st.mel, oct = mode === "lobby" && pass % 2 ? 12 : 0;
        voice(t, mtof(m + oct), B * d * 0.95, S.lead.v, { wave: S.lead.wave, vib: S.lead.vib, send: 0.35 });
        if (pass % 2 === 1 && !intro) { const below = [...ch, ...ch.map(x => x + 12), ...ch.map(x => x + 24), ...ch.map(x => x + 36)].filter(x => x < m - 2).pop(); if (below) voice(t, mtof(below), B * d * 0.9, S.lead.v * 0.45, { wave: "p12" }); }
      }
      // 베이스
      const R = ch[0] - 12;
      if (S.bass === "half" && k % 8 === 0) voice(t, mtof(k ? R + 7 : R), B * 7, 0.34, { wave: "triangle" });
      if (S.bass === "oct8" && k % 2 === 0) voice(t, mtof(R + (k % 4 ? 12 : 0)), B * 1.8, 0.42, { wave: "triangle" });
      if (S.bass === "drive") voice(t, mtof(R + ([0, 0, 12, 0][k % 4]) + (k >= 12 ? 7 : 0)), B * 0.9, 0.42, { wave: "triangle" });
      // 아르페지오(전투) · 패드 분산화음(로비) · 반복 때 카운터 아르페지오
      if (S.arp && !intro && k % 2 === 0) voice(t, mtof(ch[(k >> 1) % ch.length] + 12), B * 1.6, pass % 2 ? 0.045 : 0.03, { wave: "p12" });
      if (intro && k % 2 === 0) voice(t, mtof(ch[(k >> 1) % ch.length] + 12), B * 1.6, 0.04 + bgmStep / C.steps.length * 0.02, { wave: "p12" });
      if (S.pad && k % 4 === 0) voice(t, mtof(ch[(k >> 2) % 3] + 12 + (pass % 2 && k === 12 ? 12 : 0)), B * 3.6, 0.045, { wave: "triangle", send: 0.2 });
      // 드럼 + 구간 끝 필인(마지막 4칸 스네어 연타)
      const fillNow = st.fill && k >= 12 && S.drums !== "soft";
      if (Dm.k.includes(k) && !fillNow) kick(t, S.drums === "soft" ? 0.3 : 0.5);
      if (fillNow) snare(t, 0.1 + (k - 12) * 0.04);
      else if (Dm.s.includes(k) || (Dm.sB && st.sec === "B" && Dm.sB.includes(k))) snare(t, S.drums === "soft" ? 0.08 : 0.2);
      if (Dm.h.includes(k)) hat(t, S.drums === "soft" ? 0.04 : 0.06, Dm.o.includes(k));
      if (st.fill && k === 15 && S.drums !== "soft") hat(t + B, 0.09, true);
      bgmNext += B; bgmStep++;
    }
  }, 40);
}
