/* =====================================================================
 * util.js —— 通用工具：数学、程序化贴图、音效、碰撞
 * ===================================================================== */

const PI2 = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** 与帧率无关的阻尼插值 */
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

function pickWeighted(entries) {
  let total = 0;
  for (const e of entries) total += e.w;
  let r = Math.random() * total;
  for (const e of entries) {
    r -= e.w;
    if (r <= 0) return e.v;
  }
  return entries[entries.length - 1].v;
}

function angleDelta(from, to) {
  let d = (to - from) % PI2;
  if (d > Math.PI) d -= PI2;
  if (d < -Math.PI) d += PI2;
  return d;
}
function dampAngle(from, to, lambda, dt) {
  return from + angleDelta(from, to) * (1 - Math.exp(-lambda * dt));
}

const fmtMoney = (n) => '¥' + Math.round(n).toLocaleString('en-US');
const fmtTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' + r : r);
};

/** 纯色材质需手动转到线性空间（r149 默认不做色彩管理，直接给 hex 会偏白） */
const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();

/* ============================ 程序化贴图 ============================ */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h === undefined ? w : h;
  return c;
}

function finishTexture(canvas, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
}

function concreteTexture() {
  const s = 256;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  g.fillStyle = '#7c7f79';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 16000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5
      ? 'rgba(255,255,255,' + (0.02 + v * 0.05) + ')'
      : 'rgba(0,0,0,' + (0.03 + v * 0.07) + ')';
    g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = rand(6, 30);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(48,50,45,0.22)');
    grd.addColorStop(1, 'rgba(48,50,45,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, PI2);
    g.fill();
  }
  g.strokeStyle = 'rgba(38,38,34,0.45)';
  for (let i = 0; i < 7; i++) {
    g.lineWidth = 0.5 + Math.random();
    g.beginPath();
    let x = Math.random() * s, y = Math.random() * s;
    g.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += rand(-26, 26);
      y += rand(-26, 26);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return finishTexture(c, 40, 40);
}

function metalTexture(base, rustAmount = 1) {
  const s = 256;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.30)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = grd;
    g.fillRect(x, 0, 16, s);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 12; y < s; y += 48) {
    for (let x = 8; x < s; x += 32) g.fillRect(x, y, 3, 3);
  }
  if (rustAmount > 0) {
    for (let i = 0; i < 30 * rustAmount; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = rand(4, 24);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(104,62,34,0.45)');
      grd.addColorStop(1, 'rgba(104,62,34,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, PI2);
      g.fill();
    }
  }
  return finishTexture(c, 1, 1);
}

function woodTexture() {
  const s = 256;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  g.fillStyle = '#8a6a44';
  g.fillRect(0, 0, s, s);
  const planks = 5;
  const ph = s / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    g.fillStyle = 'rgba(' + randInt(90, 130) + ',' + randInt(70, 95) + ',' + randInt(42, 62) + ',0.55)';
    g.fillRect(0, y, s, ph - 2);
    g.strokeStyle = 'rgba(40,28,16,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, y + ph - 1);
    g.lineTo(s, y + ph - 1);
    g.stroke();
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = 'rgba(50,34,18,' + rand(0.05, 0.16) + ')';
      g.lineWidth = rand(0.4, 1.4);
      const yy = y + Math.random() * ph;
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(s * 0.3, yy + rand(-4, 4), s * 0.7, yy + rand(-4, 4), s, yy + rand(-3, 3));
      g.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(30,26,20,0.6)';
    g.beginPath();
    g.arc(rand(6, s - 6), rand(6, s - 6), 2.5, 0, PI2);
    g.fill();
  }
  return finishTexture(c, 1, 1);
}

function wallTexture(base) {
  const s = 256;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 12000; i++) {
    g.fillStyle = 'rgba(0,0,0,' + rand(0.02, 0.08) + ')';
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  // 板缝
  g.strokeStyle = 'rgba(0,0,0,0.28)';
  g.lineWidth = 2;
  for (let y = 64; y < s; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(s, y);
    g.stroke();
  }
  for (let x = 0; x < s; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, s);
    g.stroke();
  }
  // 水渍/锈迹
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = rand(8, 40);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(60,55,45,0.22)');
    grd.addColorStop(1, 'rgba(60,55,45,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, PI2);
    g.fill();
  }
  return finishTexture(c, 1, 1);
}

function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const s = 128;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)'));
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function textSprite(text, sub) {
  const w = 512, h = 128;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 46px "Microsoft YaHei", sans-serif';
  g.fillStyle = 'rgba(150,255,205,0.95)';
  g.shadowColor = 'rgba(60,255,160,0.8)';
  g.shadowBlur = 18;
  g.fillText(text, w / 2, h / 2 - 10);
  if (sub) {
    g.shadowBlur = 0;
    g.font = '22px Consolas, monospace';
    g.fillStyle = 'rgba(160,230,200,0.65)';
    g.fillText(sub, w / 2, h / 2 + 30);
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function helipadTexture() {
  const s = 512;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  g.clearRect(0, 0, s, s);
  g.strokeStyle = 'rgba(120, 255, 190, 0.75)';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.46, 0, PI2);
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.36, 0, PI2);
  g.stroke();
  // H
  g.fillStyle = 'rgba(120, 255, 190, 0.8)';
  g.fillRect(s * 0.4, s * 0.33, s * 0.05, s * 0.34);
  g.fillRect(s * 0.55, s * 0.33, s * 0.05, s * 0.34);
  g.fillRect(s * 0.4, s * 0.47, s * 0.2, s * 0.06);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

/* ============================ 简易音效 ============================ */

const SFX = {
  ctx: null,
  master: null,
  noiseBuf: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);

    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  /** 噪声爆发 */
  noise(dur, freq, gain, type = 'lowpass', q = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  },

  tone(freq, dur, gain, type = 'sine', slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  shot() {
    if (!this.ctx) return;
    this.noise(0.14, 2400, 0.5, 'lowpass');
    this.noise(0.05, 8000, 0.18, 'highpass');
    this.tone(120, 0.16, 0.35, 'square', 45);
  },

  botShot(dist) {
    if (!this.ctx) return;
    const v = clamp(1 - dist / 70, 0.05, 1) * 0.22;
    this.noise(0.12, 1600, v, 'lowpass');
    this.tone(95, 0.12, v * 0.6, 'square', 40);
  },

  empty() { this.tone(900, 0.05, 0.06, 'square'); },

  reload() {
    this.noise(0.05, 3000, 0.16, 'bandpass');
    setTimeout(() => this.noise(0.06, 1800, 0.14, 'bandpass'), 620);
  },

  hit() {
    this.tone(1500, 0.045, 0.16, 'square', 2000);
  },

  headshot() {
    this.tone(1900, 0.06, 0.2, 'square', 2600);
    this.tone(2600, 0.09, 0.1, 'sine');
  },

  kill() {
    this.tone(520, 0.09, 0.14, 'triangle', 780);
    this.tone(780, 0.14, 0.1, 'sine', 1040);
  },

  hurt() {
    this.noise(0.2, 400, 0.4, 'lowpass');
    this.tone(70, 0.24, 0.25, 'sawtooth', 40);
  },

  pickup() {
    this.tone(660, 0.07, 0.1, 'sine');
    setTimeout(() => this.tone(990, 0.1, 0.09, 'sine'), 70);
  },

  denied() {
    this.tone(180, 0.12, 0.12, 'square');
  },

  beep() {
    this.tone(880, 0.06, 0.08, 'sine');
  },

  /** C4 爆炸 */
  boom() {
    if (!this.ctx) return;
    this.noise(1.15, 380, 0.95, 'lowpass');
    this.noise(0.45, 1500, 0.4, 'lowpass');
    this.tone(72, 0.9, 0.55, 'sine', 24);
  },

  /** 烟雾弹落地喷烟 */
  smokePop() {
    if (!this.ctx) return;
    this.noise(0.55, 2200, 0.2, 'bandpass');
    this.tone(300, 0.35, 0.07, 'triangle', 150);
  },

  success() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.4, 0.12, 'triangle'), i * 130);
    });
  },

  fail() {
    [400, 300, 200].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.5, 0.14, 'sawtooth'), i * 190);
    });
  },

  death() {
    this.noise(0.7, 300, 0.5, 'lowpass');
    this.tone(90, 0.9, 0.3, 'sawtooth', 35);
  }
};

/* ============================ 碰撞 ============================ */

/**
 * 轴对齐碰撞移动。先 X 后 Z 分轴解算。
 * colliders: [{minX,maxX,minY,maxY,minZ,maxZ}]
 */
function moveEntity(pos, dx, dz, radius, feetY, bodyH, colliders, bounds) {
  const canStep = 0.55;
  const blocking = (c) => c.maxY > feetY + canStep && c.minY < feetY + bodyH;

  if (dx !== 0) {
    pos.x += dx;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!blocking(c)) continue;
      if (pos.x + radius > c.minX && pos.x - radius < c.maxX &&
          pos.z + radius > c.minZ && pos.z - radius < c.maxZ) {
        pos.x = dx > 0 ? Math.min(pos.x, c.minX - radius) : Math.max(pos.x, c.maxX + radius);
      }
    }
  }
  if (dz !== 0) {
    pos.z += dz;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!blocking(c)) continue;
      if (pos.x + radius > c.minX && pos.x - radius < c.maxX &&
          pos.z + radius > c.minZ && pos.z - radius < c.maxZ) {
        pos.z = dz > 0 ? Math.min(pos.z, c.minZ - radius) : Math.max(pos.z, c.maxZ + radius);
      }
    }
  }
  if (bounds) {
    pos.x = clamp(pos.x, -bounds, bounds);
    pos.z = clamp(pos.z, -bounds, bounds);
  }
}

/** 脚下可站立高度（箱子/屋顶） */
function supportHeight(pos, radius, feetY, colliders) {
  let top = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (pos.x + radius > c.minX && pos.x - radius < c.maxX &&
        pos.z + radius > c.minZ && pos.z - radius < c.maxZ) {
      if (c.maxY <= feetY + 0.6 && c.maxY > top) top = c.maxY;
    }
  }
  return top;
}
