/* =====================================================================
 * game.js —— 主体：FPS 控制、开镜/射击、搜刮、撤离、仓库存档
 * ===================================================================== */

/* ---------------- 配置 ---------------- */
const RAID_TIME = 720;          // 行动时限（秒）
const EXTRACT_HOLD = 6;         // 撤离所需停留时间
const BAG_LIMIT = 24;           // 背包格数

/* ---------------- 武器库 ---------------- */
const WEAPONS = [
  {
    id: 'm1911', name: 'M1911', role: '手枪', cal: '.45 ACP', price: 2600,
    magSize: 7, reserve: 56, fireRate: 0.19, auto: false,
    damageBody: 34, damageHead: 76,
    hipSpread: 0.02, adsSpread: 0.006, hipFov: 84, adsFov: 60, reloadTime: 1.55,
    model: { recv: 0.3, barrel: 0.2, handguard: false, stock: false, magH: 0.15, receiver: 0x3b4147, polymer: 0x3a3f36 }
  },
  {
    id: 'mp5', name: 'MP5', role: '冲锋枪', cal: '9×19', price: 7400,
    magSize: 30, reserve: 150, fireRate: 0.072, auto: true,
    damageBody: 20, damageHead: 46,
    hipSpread: 0.021, adsSpread: 0.0055, hipFov: 82, adsFov: 56, reloadTime: 1.7,
    model: { recv: 0.44, barrel: 0.24, handguard: true, stock: true, magH: 0.2, receiver: 0x3f4549, polymer: 0x424839 }
  },
  {
    id: 'm4a1', name: 'M4A1', role: '突击步枪', cal: '5.56×45', price: 12000,
    magSize: 30, reserve: 180, fireRate: 0.108, auto: true,
    damageBody: 26, damageHead: 62,
    hipSpread: 0.016, adsSpread: 0.0032, hipFov: 82, adsFov: 50, reloadTime: 1.9,
    model: { recv: 0.5, barrel: 0.34, handguard: true, stock: true, magH: 0.18, receiver: 0x484f55, polymer: 0x4c5447 }
  },
  {
    id: 'sr25', name: 'SR-25', role: '精确射手步枪', cal: '7.62×51', price: 21500,
    magSize: 10, reserve: 60, fireRate: 0.33, auto: false,
    damageBody: 58, damageHead: 128,
    hipSpread: 0.03, adsSpread: 0.0012, hipFov: 82, adsFov: 30, reloadTime: 2.3,
    model: { recv: 0.58, barrel: 0.52, handguard: true, stock: true, magH: 0.21, receiver: 0x5c5346, polymer: 0x5f5a42 }
  },
  {
    id: 'ak47', name: 'AK-47', role: '突击步枪', cal: '7.62×39', price: 15800,
    magSize: 30, reserve: 150, fireRate: 0.1, auto: true,
    damageBody: 33, damageHead: 78,
    hipSpread: 0.019, adsSpread: 0.0042, hipFov: 82, adsFov: 52, reloadTime: 2.1,
    recoilPitch: 0.028,
    model: { recv: 0.52, barrel: 0.38, handguard: true, stock: true, magH: 0.19, receiver: 0x3f4245, polymer: 0x7a5230 }
  },
  {
    id: 'm870', name: 'M870', role: '霰弹枪', cal: '12 号霰弹', price: 9200,
    magSize: 7, reserve: 49, fireRate: 0.78, auto: false, pellets: 8,
    damageBody: 13, damageHead: 21,
    hipSpread: 0.052, adsSpread: 0.032, hipFov: 84, adsFov: 64, reloadTime: 2.7,
    recoilPitch: 0.042,
    model: { recv: 0.5, barrel: 0.55, handguard: true, stock: true, magH: 0.07, receiver: 0x2f3336, polymer: 0x6b4a2c }
  },
  {
    id: 'awm', name: 'AWM', role: '狙击枪', cal: '.338 马格南', price: 26500,
    magSize: 5, reserve: 30, fireRate: 1.15, auto: false,
    damageBody: 118, damageHead: 250,
    hipSpread: 0.06, adsSpread: 0.0006, hipFov: 84, adsFov: 20, reloadTime: 2.8,
    recoilPitch: 0.055,
    model: { recv: 0.6, barrel: 0.62, handguard: true, stock: true, magH: 0.12, receiver: 0x2c3a2e, polymer: 0x30402f }
  },
  {
    id: 'm249', name: 'M249', role: '轻机枪', cal: '5.56×45', price: 28000,
    magSize: 100, reserve: 300, fireRate: 0.085, auto: true,
    damageBody: 24, damageHead: 55,
    hipSpread: 0.03, adsSpread: 0.006, hipFov: 82, adsFov: 54, reloadTime: 3.6,
    recoilPitch: 0.024,
    model: { recv: 0.62, barrel: 0.5, handguard: true, stock: true, magH: 0.28, receiver: 0x40464a, polymer: 0x35392f }
  }
];
const weaponById = (id) => WEAPONS.find((w) => w.id === id) || WEAPONS[2];
let wdef = WEAPONS[2];           // 当前使用的武器
let ammoCache = {};              // 本局内切枪保留各自弹药

const START_MONEY = 12000;       // 初始现金
const EXTRACT_COMMISSION = 0.5;  // 撤离成功：携带物资价值的 50% 结算为现金

const RARITY_COLOR = { common: '#9aa4ad', rare: '#4fa8ff', epic: '#b06cff', legend: '#ffb03a' };

const LOOT = {
  common: [
    { n: '罐头食品', v: 420, r: 'common' },
    { n: '铜线束', v: 780, r: 'common' },
    { n: '电子元件', v: 960, r: 'common' },
    { n: '破旧工具包', v: 1150, r: 'common' },
    { n: '工业胶带', v: 610, r: 'common' }
  ],
  rare: [
    { n: '军用电池', v: 3200, r: 'rare' },
    { n: '加密硬盘', v: 5400, r: 'rare' },
    { n: '光学瞄具', v: 6100, r: 'rare' },
    { n: '医疗物资箱', v: 4300, r: 'rare' },
    { n: '便携电台', v: 3700, r: 'rare' }
  ],
  epic: [
    { n: '显卡', v: 9800, r: 'epic' },
    { n: '稀有合金', v: 11500, r: 'epic' },
    { n: '军用通讯器', v: 13200, r: 'epic' }
  ],
  legend: [
    { n: '金条', v: 28000, r: 'legend' },
    { n: '情报磁盘', v: 36000, r: 'legend' },
    { n: '实验室样本', v: 24000, r: 'legend' }
  ]
};

/* ---------------- 运行时状态 ---------------- */
let renderer, scene, camera, clock, world;
let gunGroup, muzzleFlash, muzzleLight, muzzleAnchor;
let player, weapon;
let carried = [];
let bots = [];
let state = 'base';
let paused = false;
let dead = false;
let raid = { timeLeft: RAID_TIME, kills: 0, extractProgress: 0, ended: false };
let keys = Object.create(null);
let mouse = { left: false, right: false };
let raycaster;
let effects = [];
let tracers = [];
let interactTarget = null;
let damageFlash = 0;
let hitmarkerTimer = 0;
let muzzleT = 0;
let elapsed = 0;
let menuT = 0;
let save = null;
let lastResult = null;
let recoil = { pitch: 0, yaw: 0, kick: 0 };
const UI = {};
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _eyeVec = new THREE.Vector3();

const HIP_POS = new THREE.Vector3(0.225, -0.175, -0.58);
const ADS_POS = new THREE.Vector3(0, -0.062, -0.56);

const el = (id) => document.getElementById(id);

/* bot.js 通过 Game 读取玩家状态 */
const Game = {
  player: null,
  elapsed: 0,
  raidAge: 0,
  playerDead: false,
  playerEyePos() {
    return _eyeVec.set(player.pos.x, player.pos.y + player.eye, player.pos.z);
  },
  /** 人机可选目标：联机时包含队友 */
  targetsFor() {
    const list = [];
    if (!dead) list.push({ id: 'self', pos: player.pos, eye: this.playerEyePos(), dead: false });
    if (Net.enabled && Net.connected) {
      for (const rec of Net.players.values()) {
        if (!rec.inRaid || rec.dead) continue;
        list.push({
          id: rec.id,
          pos: rec.pos,
          eye: new THREE.Vector3(rec.pos.x, rec.pos.y + 1.6, rec.pos.z),
          dead: false
        });
      }
    }
    return list;
  },
  botShoot(bot) { botShoot(bot); }
};

/* =====================================================================
 * 初始化
 * ===================================================================== */
function init() {
  cacheUI();

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  el('game').appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.03, 600);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  world = buildWorld(scene);
  world.smokeZones = [];
  initNet();

  player = {
    pos: world.playerSpawn.clone(),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: -0.03,
    roll: 0,
    hp: 100,
    maxHp: 100,
    lastHurt: -99,
    eye: 1.68,
    radius: 0.42,
    grounded: true,
    bob: 0
  };
  Game.player = player;

  weapon = {
    mag: wdef.magSize,
    reserve: wdef.reserve,
    cooldown: 0,
    reloading: false,
    reloadT: 0,
    ads: false,
    adsToggle: false,
    adsK: 0,
    triggerUsed: false
  };

  raycaster = new THREE.Raycaster();

  buildViewModel();
  save = defaultSave();
  bindEvents();
  bindAuth();
  resumeSession();

  clock = new THREE.Clock();
  animate();
}

function cacheUI() {
  [
    'hud', 'clock-value', 'extract-arrow', 'extract-dist', 'crosshair', 'hitmarker',
    'hp-number', 'hp-bar', 'carry-count', 'carry-value', 'kill-count',
    'c4-count', 'smoke-count',
    'ammo-mag', 'ammo-reserve', 'reload-line', 'interact', 'interact-label',
    'extract-panel', 'ep-bar', 'ep-tip', 'toasts', 'inv', 'inv-list', 'inv-total',
    'pause', 'damage-flash', 'ads-overlay', 'screen-base', 'screen-result',
    'result-card', 'stash-list', 'stash-total', 'brief-stats', 'brief-note',
    'stash-foot', 'btn-deploy', 'weapon-name', 'wallet', 'shop-list', 'shop-tip',
    'map', 'map-canvas',
    'screen-login', 'login-user', 'login-pass', 'login-msg', 'btn-login', 'btn-register',
    'user-name', 'btn-logout',
    'screen-admin', 'admin-list', 'admin-msg', 'admin-new-user', 'admin-new-pass',
    'admin-foot', 'btn-admin', 'btn-admin-close', 'btn-admin-create',
    'net-status', 'squad'
  ].forEach((id) => { UI[id] = document.getElementById(id); });
}

/* =====================================================================
 * 手上武器模型
 * ===================================================================== */
function buildViewModel(def) {
  const m = (def || wdef).model;
  gunGroup = new THREE.Group();

  const body = new THREE.MeshStandardMaterial({ color: col(m.receiver), roughness: 0.66, metalness: 0.3 });
  const rail = new THREE.MeshStandardMaterial({ color: col(0x353a3e), roughness: 0.8, metalness: 0.18 });
  const polymer = new THREE.MeshStandardMaterial({ color: col(m.polymer), roughness: 0.86, metalness: 0.08 });
  const glove = new THREE.MeshStandardMaterial({ color: col(0x54503f), roughness: 0.95, metalness: 0 });

  // 专门照亮手中武器的小灯
  const gunFill = new THREE.PointLight(0xffe9cc, 0.65, 3.5, 2);
  gunFill.position.set(0.4, 0.3, 0.1);
  gunGroup.add(gunFill);

  const add = (w, h, d, mat, x, y, z, rx) => {
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m2.position.set(x, y, z);
    if (rx) m2.rotation.x = rx;
    gunGroup.add(m2);
    return m2;
  };

  add(0.085, 0.105, m.recv, body, 0, 0, -0.02);                 // 机匣
  add(0.05, 0.028, m.recv * 0.62, rail, 0, 0.066, -0.06);       // 顶部导轨
  if (m.handguard) {
    add(0.078, 0.082, 0.3, body, 0, 0.004, -0.39);              // 护木
    add(0.084, 0.012, 0.28, rail, 0, 0.052, -0.39);             // 护木导轨
  }
  add(0.055, m.magH, 0.09, rail, 0, -0.045 - m.magH / 2, -0.03, 0.15); // 弹匣
  add(0.05, 0.135, 0.07, polymer, 0, -0.105, 0.105, -0.22);     // 握把
  if (m.stock) {
    add(0.06, 0.085, 0.17, polymer, 0, -0.004, 0.29);           // 枪托
    add(0.048, 0.04, 0.09, polymer, 0, 0.036, 0.27);            // 托腮
  }

  const barrelStart = m.handguard ? 0.53 : (m.recv / 2 + 0.02);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, m.barrel, 10), rail);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.008, -(barrelStart + m.barrel / 2));
  gunGroup.add(barrel);

  const muzzleZ = -(barrelStart + m.barrel + 0.02);
  add(0.032, 0.032, 0.07, rail, 0, 0.008, muzzleZ);             // 消焰器

  // 红点瞄具（开放式框架，保证开镜时视野不被枪体遮住）
  add(0.046, 0.024, 0.11, rail, 0, 0.058, -0.075);        // 底座
  add(0.009, 0.062, 0.078, rail, -0.026, 0.1, -0.075);     // 左立柱
  add(0.009, 0.062, 0.078, rail, 0.026, 0.1, -0.075);      // 右立柱
  add(0.062, 0.009, 0.078, rail, 0, 0.128, -0.075);        // 顶梁

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.05, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.1, depthWrite: false })
  );
  glass.position.set(0, 0.1, -0.112);
  gunGroup.add(glass);

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.004, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2a1c })
  );
  dot.position.set(0, 0.1, -0.1);
  gunGroup.add(dot);

  const dotGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: world.tex.marker,
    color: 0xff3a22,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  dotGlow.scale.set(0.022, 0.022, 1);
  dotGlow.position.set(0, 0.1, -0.1);
  gunGroup.add(dotGlow);

  // 双手（只保留手套，避免近剪裁遮挡）
  add(0.082, 0.098, 0.11, glove, 0.004, -0.118, 0.11, -0.2);   // 持握手
  if (m.handguard) {
    add(0.086, 0.082, 0.12, glove, -0.004, -0.055, -0.34);     // 前手握
    add(0.08, 0.07, 0.1, glove, -0.004, -0.1, -0.27, 0.6);     // 前手手腕
  }

  muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.01, muzzleZ - 0.035);
  gunGroup.add(muzzleAnchor);

  muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: world.tex.marker,
    color: 0xffc46b,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  muzzleFlash.scale.set(0.6, 0.6, 1);
  muzzleFlash.position.copy(muzzleAnchor.position);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  muzzleLight = new THREE.PointLight(0xffb066, 0, 9, 2);
  muzzleLight.position.copy(muzzleAnchor.position);
  gunGroup.add(muzzleLight);

  gunGroup.scale.setScalar(0.62);
  gunGroup.position.copy(HIP_POS);
  gunGroup.visible = state === 'raid';
  camera.add(gunGroup);
}

/** 切换手上的武器模型（会重建枪械网格） */
function applyWeapon(def) {
  wdef = def;
  if (gunGroup) {
    camera.remove(gunGroup);
    gunGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    gunGroup = null;
  }
  buildViewModel(def);
  setText(UI['weapon-name'], def.name + ' · ' + def.cal);
}

/* =====================================================================
 * 事件
 * ===================================================================== */
function bindEvents() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  window.addEventListener('blur', () => {
    keys = Object.create(null);
    mouse.left = false;
    mouse.right = false;
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (e.code === 'Space') e.preventDefault();
    if (state !== 'raid' || paused || e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'KeyE') tryInteract();
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyQ') weapon.adsToggle = !weapon.adsToggle;
    if (e.code === 'KeyM') toggleMap();
    if (!e.repeat && e.code === 'KeyG') throwC4();
    if (!e.repeat && e.code === 'KeyF') detonateC4();
    if (!e.repeat && e.code === 'KeyV') throwSmoke();
    if (e.code === 'Tab') toggleInventory();
    if (e.code.indexOf('Digit') === 0) {
      const i = +e.code.slice(5) - 1;
      if (i >= 0 && i < WEAPONS.length) switchWeapon(WEAPONS[i].id);
    }
  });

  document.addEventListener('keyup', (e) => { keys[e.code] = false; });

  document.addEventListener('mousemove', (e) => {
    if (state !== 'raid' || paused || dead) return;
    if (!document.pointerLockElement) return;
    const sens = 0.0021 * (weapon.ads ? 0.55 : 1);
    player.yaw -= e.movementX * sens;
    player.pitch -= e.movementY * sens;
    player.pitch = clamp(player.pitch, -1.45, 1.45);
  });

  document.addEventListener('mousedown', (e) => {
    if (state !== 'raid' || paused) return;
    if (e.button === 0) {
      if (!document.pointerLockElement) {
        lockPointer();
        return;
      }
      mouse.left = true;
      if (!dead && weapon.cooldown <= 0 && !weapon.reloading) {
        fire();
        weapon.triggerUsed = !wdef.auto;
      }
    } else if (e.button === 2) {
      mouse.right = true;
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      mouse.left = false;
      weapon.triggerUsed = false;
    }
    if (e.button === 2) mouse.right = false;
  });

  document.addEventListener('pointerlockchange', () => {
    if (state !== 'raid' || raid.ended) return;
    paused = !document.pointerLockElement;
    UI.pause.classList.toggle('hidden', !paused);
    if (paused) {
      keys = Object.create(null);
      mouse.left = false;
      mouse.right = false;
    }
  });

  document.addEventListener('pointerlockerror', () => {
    if (location.search.indexOf('nolock') >= 0) return;
    if (state === 'raid' && !raid.ended) {
      paused = true;
      UI.pause.classList.remove('hidden');
    }
  });

  UI['btn-deploy'].addEventListener('click', startRaid);
  UI.pause.addEventListener('click', lockPointer);
  renderer.domElement.addEventListener('click', () => {
    if (state === 'raid' && paused) lockPointer();
  });
}

function lockPointer() {
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (err) { /* 忽略 */ }
}

/* =====================================================================
 * 房间 / 存档
 * ===================================================================== */
const SAVE_KEY = 'greyzone_stash_v1';

function defaultSave() {
  return {
    items: [], raids: 0, extracted: 0, deaths: 0, bestHaul: 0, lostValue: 0,
    money: START_MONEY, owned: ['m4a1'], weapon: 'm4a1'
  };
}

function normalizeSave(d) {
  const s = defaultSave();
  if (!d || !Array.isArray(d.items)) return s;
  s.items = d.items.filter((i) => i && typeof i.n === 'string' && typeof i.v === 'number');
  s.raids = d.raids | 0;
  s.extracted = d.extracted | 0;
  s.deaths = d.deaths | 0;
  s.bestHaul = d.bestHaul | 0;
  s.lostValue = d.lostValue | 0;
  s.money = typeof d.money === 'number' ? Math.max(0, d.money | 0) : START_MONEY;
  s.owned = Array.isArray(d.owned) && d.owned.length
    ? d.owned.filter((id) => weaponById(id).id === id)
    : ['m4a1'];
  if (s.owned.indexOf('m4a1') < 0) s.owned.push('m4a1');
  s.weapon = s.owned.indexOf(d.weapon) >= 0 ? d.weapon : s.owned[0];
  return s;
}

// 兼容旧版单存档（无账号时代）
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return normalizeSave(JSON.parse(raw));
  } catch (e) { /* 忽略 */ }
  return defaultSave();
}

function persist() {
  try {
    if (currentUser) {
      const users = loadUsers();
      if (users[currentUser]) {
        users[currentUser].save = save;
        storeUsers(users);
      }
      return;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (e) { /* 忽略 */ }
}

/* =====================================================================
 * 用户系统（本地账号，数据存 localStorage）
 * ===================================================================== */
const USERS_KEY = 'greyzone_users_v1';
const SESSION_KEY = 'greyzone_session_v1';
let currentUser = null;

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const d = raw ? JSON.parse(raw) : null;
    return d && typeof d === 'object' ? d : {};
  } catch (e) {
    return {};
  }
}

function storeUsers(users) {
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch (e) { /* 忽略 */ }
}

// 演示用的轻量口令散列（非加密安全，只避免明文存密码）
function hashPass(pass, salt) {
  let h = 2166136261;
  const s = salt + '|' + pass + '|' + pass.length;
  for (let r = 0; r < 3000; r++) {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i) + r;
      h = Math.imul(h, 16777619);
      h ^= h >>> 15;
    }
    h = (h + Math.imul(r, 2654435761)) >>> 0;
  }
  return (h >>> 0).toString(36);
}

const randomSalt = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function tryRegister(name, pass) {
  if (name.length < 2 || name.length > 12) return '呼号需要 2–12 个字符';
  if (!/^[\w\u4e00-\u9fa5-]+$/.test(name)) return '呼号只能包含文字、数字、下划线';
  if (pass.length < 4) return '密码至少 4 位';
  const users = loadUsers();
  if (users[name]) return '该呼号已被占用';
  const salt = randomSalt();
  const rec = { u: name, salt, pass: hashPass(pass, salt), created: Date.now(), save: defaultSave() };
  // 第一个账号自动继承旧版单存档进度
  if (!Object.keys(users).length && localStorage.getItem(SAVE_KEY)) {
    rec.save = loadSave();
  }
  users[name] = rec;
  storeUsers(users);
  return '';
}

function tryLogin(name, pass) {
  const users = loadUsers();
  const rec = users[name];
  if (!rec) return '账号不存在，可直接注册';
  if (rec.pass !== hashPass(pass, rec.salt)) return '密码错误';
  return '';
}

function authMsg(text, ok) {
  UI['login-msg'].textContent = text || '';
  UI['login-msg'].classList.toggle('ok', !!ok);
}

function enterAccount(name, tip) {
  const users = loadUsers();
  const rec = users[name];
  if (!rec) return showLogin();
  currentUser = name;
  save = normalizeSave(rec.save);
  try { localStorage.setItem(SESSION_KEY, name); } catch (e) { /* 忽略 */ }
  UI['login-msg'].textContent = '';
  UI['login-pass'].value = '';
  UI['screen-login'].classList.add('hidden');
  const admin = isAdmin();
  UI['btn-admin'].classList.toggle('hidden', !admin);
  setText(UI['user-name'], admin ? name + ' · 管理员' : name);
  if (Net.enabled) {
    Net.name = name;
    if (Net.connected) Net.send({ t: 'join', name });
  }
  renderBase();
  showBase();
  if (tip) toastBase(tip);
}

function showLogin() {
  state = 'login';
  paused = false;
  currentUser = null;
  closeMap();
  gunGroup.visible = false;
  UI.hud.classList.add('hidden');
  UI['screen-base'].classList.add('hidden');
  UI['screen-result'].classList.add('hidden');
  UI['screen-admin'].classList.add('hidden');
  UI.pause.classList.add('hidden');
  UI['screen-login'].classList.remove('hidden');
  authMsg('');
  UI['login-pass'].value = '';
  UI['login-user'].focus();
}

function doLogout() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* 忽略 */ }
  save = defaultSave();
  showLogin();
}

function bindAuth() {
  UI['btn-login'].onclick = () => {
    const name = UI['login-user'].value.trim();
    const pass = UI['login-pass'].value;
    const err = tryLogin(name, pass);
    if (err) return authMsg(err);
    enterAccount(name);
  };
  UI['btn-register'].onclick = () => {
    const name = UI['login-user'].value.trim();
    const pass = UI['login-pass'].value;
    const err = tryRegister(name, pass);
    if (err) return authMsg(err);
    enterAccount(name, '账号已创建 · 欢迎，' + name);
  };
  UI['btn-logout'].onclick = doLogout;
  UI['btn-admin'].onclick = showAdmin;
  UI['btn-admin-close'].onclick = hideAdmin;
  UI['btn-admin-create'].onclick = adminCreate;
  const submit = (e) => {
    if (e.key !== 'Enter') return;
    UI['btn-login'].click();
  };
  UI['login-user'].addEventListener('keydown', submit);
  UI['login-pass'].addEventListener('keydown', submit);
}

function resumeSession() {
  ensureAdmin();
  let name = null;
  try { name = localStorage.getItem(SESSION_KEY); } catch (e) { /* 忽略 */ }
  const users = loadUsers();
  if (name && users[name]) enterAccount(name);
  else showLogin();
}

/* =====================================================================
 * 账号管理（管理员）
 * ===================================================================== */
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'dy160925';

function ensureAdmin() {
  const users = loadUsers();
  const rec = users[ADMIN_USER];
  if (!rec || rec.role !== 'admin') {
    const salt = rec ? rec.salt : randomSalt();
    users[ADMIN_USER] = {
      u: ADMIN_USER,
      salt,
      pass: hashPass(ADMIN_PASS, salt),
      role: 'admin',
      created: rec ? rec.created : Date.now(),
      save: rec && rec.save ? normalizeSave(rec.save) : defaultSave()
    };
    storeUsers(users);
  }
}

function isAdmin() {
  const rec = loadUsers()[currentUser];
  return !!rec && rec.role === 'admin';
}

function accountStats(rec) {
  const s = rec.save || defaultSave();
  const worth = (s.items || []).reduce((a, i) => a + i.v, 0);
  return {
    money: s.money | 0,
    items: (s.items || []).length,
    worth,
    raids: s.raids | 0,
    extracted: s.extracted | 0,
    deaths: s.deaths | 0,
    weapons: (s.owned || []).length
  };
}

const fmtDate = (t) => {
  const d = new Date(t || Date.now());
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

let adminMsgTimer = 0;

function adminMsg(text, ok) {
  const el = UI['admin-msg'];
  el.textContent = text || '';
  el.classList.toggle('ok', !!ok);
  clearTimeout(adminMsgTimer);
  if (text) adminMsgTimer = setTimeout(() => { el.textContent = ''; }, 3200);
}

function renderAdmin() {
  const users = loadUsers();
  const names = Object.keys(users).sort((a, b) => {
    const ra = users[a].role === 'admin' ? 0 : 1;
    const rb = users[b].role === 'admin' ? 0 : 1;
    return ra - rb || (users[a].created || 0) - (users[b].created || 0);
  });

  UI['admin-list'].innerHTML = names.map((name) => {
    const rec = users[name];
    const st = accountStats(rec);
    const self = name === currentUser;
    return `
      <div class="acc-row ${self ? 'self' : ''}">
        <div class="acc-main">
          <div class="acc-name mono">${name}${rec.role === 'admin' ? '<span class="tag">管理员</span>' : ''}${self ? '<span class="tag me">当前</span>' : ''}</div>
          <div class="acc-sub">注册于 ${fmtDate(rec.created)}</div>
        </div>
        <div class="acc-stats">
          <span>现金 <b>${fmtMoney(st.money)}</b></span>
          <span>仓库 <b>${st.items}</b> 件 / ${fmtMoney(st.worth)}</span>
          <span>出击 <b>${st.raids}</b> · 撤离 <b>${st.extracted}</b> · 阵亡 <b>${st.deaths}</b></span>
          <span>武器 <b>${st.weapons}</b> 把</span>
        </div>
        <div class="acc-ops">
          <button class="btn small" data-act="pass" data-u="${name}">改密码</button>
          <button class="btn small" data-act="money" data-u="${name}">改现金</button>
          <button class="btn small" data-act="stash" data-u="${name}">清空仓库</button>
          <button class="btn small" data-act="reset" data-u="${name}">重置数据</button>
          <button class="btn small danger" data-act="del" data-u="${name}" ${rec.role === 'admin' ? 'disabled' : ''}>删除</button>
        </div>
      </div>`;
  }).join('');

  UI['admin-list'].querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = () => adminAction(b.dataset.act, b.dataset.u);
  });

  const total = names.length;
  const money = names.reduce((a, n) => a + accountStats(users[n]).money, 0);
  UI['admin-foot'].textContent = `共 ${total} 个账号 · 现金总额 ${fmtMoney(money)} · 数据保存在本机浏览器 localStorage`;
}

function adminAction(act, name) {
  const users = loadUsers();
  const rec = users[name];
  if (!rec) return;

  if (act === 'pass') {
    const p = window.prompt('为「' + name + '」设置新密码（至少 4 位）', '');
    if (p === null) return;
    if (p.length < 4) return adminMsg('密码至少 4 位');
    rec.salt = randomSalt();
    rec.pass = hashPass(p, rec.salt);
    storeUsers(users);
    return adminMsg('已重置「' + name + '」的密码', true);
  }

  if (act === 'money') {
    const v = window.prompt('设置「' + name + '」的现金', String(accountStats(rec).money));
    if (v === null) return;
    const n = Math.max(0, Math.min(99999999, parseInt(v, 10) || 0));
    rec.save = normalizeSave(rec.save);
    rec.save.money = n;
    storeUsers(users);
    if (name === currentUser) save.money = n;
    renderAdmin();
    if (name === currentUser) renderBase();
    return adminMsg('「' + name + '」现金已设为 ' + fmtMoney(n), true);
  }

  if (act === 'stash') {
    if (!window.confirm('清空「' + name + '」仓库里的全部物资？')) return;
    rec.save = normalizeSave(rec.save);
    rec.save.items = [];
    storeUsers(users);
    if (name === currentUser) { save.items = []; renderBase(); }
    renderAdmin();
    return adminMsg('已清空「' + name + '」的仓库', true);
  }

  if (act === 'reset') {
    if (!window.confirm('把「' + name + '」的战绩、仓库、现金、武器全部重置为初始状态？')) return;
    rec.save = defaultSave();
    storeUsers(users);
    if (name === currentUser) { save = rec.save; renderBase(); }
    renderAdmin();
    return adminMsg('已重置「' + name + '」的全部数据', true);
  }

  if (act === 'del') {
    if (rec.role === 'admin') return adminMsg('管理员账号不可删除');
    if (!window.confirm('删除账号「' + name + '」？该操作不可恢复')) return;
    delete users[name];
    storeUsers(users);
    renderAdmin();
    return adminMsg('已删除账号「' + name + '」', true);
  }
}

function adminCreate() {
  const name = UI['admin-new-user'].value.trim();
  const pass = UI['admin-new-pass'].value;
  const err = tryRegister(name, pass);
  if (err) return adminMsg(err);
  UI['admin-new-user'].value = '';
  UI['admin-new-pass'].value = '';
  renderAdmin();
  adminMsg('已创建账号「' + name + '」', true);
}

function showAdmin() {
  if (!isAdmin()) return;
  UI['screen-base'].classList.add('hidden');
  UI['screen-admin'].classList.remove('hidden');
  renderAdmin();
  UI['admin-new-user'].focus();
}

function hideAdmin() {
  UI['screen-admin'].classList.add('hidden');
  UI['screen-base'].classList.remove('hidden');
  renderBase();
}

/* =====================================================================
 * 大厅
 * ===================================================================== */
function renderBase() {
  const grouped = new Map();
  for (const it of save.items) {
    const g = grouped.get(it.n);
    if (g) { g.c++; } else { grouped.set(it.n, { n: it.n, v: it.v, r: it.r, c: 1 }); }
  }
  const arr = Array.from(grouped.values()).sort((a, b) => b.v - a.v);
  const total = save.items.reduce((s, i) => s + i.v, 0);

  UI['stash-total'].textContent = fmtMoney(total);
  UI['stash-list'].innerHTML = arr.length
    ? arr.map((g) => `
        <div class="stash-item" style="border-left-color:${RARITY_COLOR[g.r] || '#7a8790'}">
          <span class="nm">${g.n}</span>
          <span class="ct">×${g.c}</span>
          <span class="vl">${fmtMoney(g.v)}</span>
        </div>`).join('')
    : '<div class="stash-empty">仓库空空如也，去灰区捞点货回来</div>';

  UI['stash-foot'].textContent = save.items.length
    ? `共 ${save.items.length} 件物资 · 撤离成功才会入账`
    : '提示：只有成功撤离，携带物资才会存入仓库。';

  UI.wallet.textContent = fmtMoney(save.money);
  renderShop();

  const rate = save.raids ? Math.round((save.extracted / save.raids) * 100) : 0;
  UI['brief-stats'].innerHTML = `
    <div class="stat"><div class="v">${save.raids}</div><div class="l">出击次数</div></div>
    <div class="stat"><div class="v">${save.extracted}</div><div class="l">成功撤离</div></div>
    <div class="stat"><div class="v">${save.deaths}</div><div class="l">阵亡次数</div></div>
    <div class="stat"><div class="v">${rate}%</div><div class="l">撤离成功率</div></div>
    <div class="stat"><div class="v">${fmtMoney(save.bestHaul)}</div><div class="l">最高单次收益</div></div>
    <div class="stat"><div class="v">${fmtMoney(save.lostValue)}</div><div class="l">累计损失</div></div>`;

  const note = UI['brief-note'];
  if (lastResult) {
    note.className = 'brief-note ' + (lastResult.success ? 'good' : 'bad');
    note.textContent = lastResult.success
      ? `上次行动：成功撤离，仓库入账 ${fmtMoney(lastResult.value)}`
      : `上次行动：阵亡，损失 ${fmtMoney(lastResult.value)} 物资`;
  } else {
    note.className = 'brief-note';
    note.textContent = '首次行动建议先摸清撤离点方向（HUD 顶部有指向箭头）。';
  }
}

/* ---------------- 军械库（买枪 / 装备） ---------------- */
function renderShop() {
  UI['shop-list'].innerHTML = WEAPONS.map((w) => {
    const owned = save.owned.indexOf(w.id) >= 0;
    const equipped = save.weapon === w.id;
    const canBuy = save.money >= w.price;
    const btn = equipped
      ? '<button class="btn small ghost" disabled>使用中</button>'
      : owned
        ? `<button class="btn small" data-equip="${w.id}">装备</button>`
        : `<button class="btn small buy ${canBuy ? '' : 'off'}" data-buy="${w.id}" ${canBuy ? '' : 'disabled'}>${fmtMoney(w.price)}</button>`;
    return `
      <div class="gun-card ${equipped ? 'on' : ''} ${owned ? 'owned' : ''}">
        <div class="gun-top">
          <span class="nm">${w.name}</span>
          <span class="role">${w.role}</span>
        </div>
        <div class="gun-spec">
          <span>伤害 <b>${w.damageBody}</b> / 爆头 ${w.damageHead}${w.pellets ? ' · ' + w.pellets + ' 弹丸' : ''}</span>
          <span>弹匣 ${w.magSize} · 备弹 ${w.reserve}</span>
          <span>${w.auto ? '全自动' : '半自动'} · ${Math.round(60 / w.fireRate)} 发/分</span>
        </div>
        <div class="gun-buy">
          <span class="cal">${w.cal}</span>
          ${owned ? '<span class="own">已拥有</span>' : ''}
          ${btn}
        </div>
      </div>`;
  }).join('');

  UI['shop-list'].querySelectorAll('[data-buy]').forEach((b) => {
    b.onclick = () => buyWeapon(b.dataset.buy);
  });
  UI['shop-list'].querySelectorAll('[data-equip]').forEach((b) => {
    b.onclick = () => equipWeapon(b.dataset.equip);
  });
}

function buyWeapon(id) {
  const w = weaponById(id);
  if (save.owned.indexOf(w.id) >= 0) return;
  if (save.money < w.price) {
    toastBase('现金不足，需要 ' + fmtMoney(w.price));
    return;
  }
  save.money -= w.price;
  save.owned.push(w.id);
  save.weapon = w.id;
  persist();
  renderBase();
  toastBase('已购买 <b>' + w.name + '</b> · 已装备');
}

function equipWeapon(id) {
  if (save.owned.indexOf(id) < 0) return;
  save.weapon = id;
  persist();
  renderBase();
}

function toastBase(msg) {
  const note = UI['shop-tip'];
  note.innerHTML = msg;
  clearTimeout(toastBase._t);
  toastBase._t = setTimeout(() => {
    note.innerHTML = '撤离成功按携带物资的 ' + Math.round(EXTRACT_COMMISSION * 100) + '% 结算现金';
  }, 2600);
}

function showBase() {
  state = 'base';
  paused = false;
  dead = false;
  Game.playerDead = false;
  closeMap();
  gunGroup.visible = false;
  UI.hud.classList.add('hidden');
  UI['screen-result'].classList.add('hidden');
  UI['screen-login'].classList.add('hidden');
  UI['screen-admin'].classList.add('hidden');
  UI['screen-base'].classList.remove('hidden');
  UI.pause.classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderBase();
}

/* =====================================================================
 * 道具：C4 炸药 / 烟雾弹
 * ===================================================================== */
let c4Count = 2;
let smokeCount = 2;
const charges = [];   // 已投出的 C4
const smokes = [];    // 烟幕
const blasts = [];    // 爆炸特效

const camDir = () => new THREE.Vector3().copy(camera.getWorldDirection(new THREE.Vector3()));

function throwC4() {
  if (state !== 'raid' || dead) return;
  if (c4Count <= 0) { SFX.empty(); toast('C4 已用完', '#ff5f56'); return; }
  c4Count--;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.13, 0.2),
    new THREE.MeshStandardMaterial({ color: col(0xb9b2a4), roughness: 0.72, metalness: 0.12 })
  );
  mesh.castShadow = true;
  const d = camDir();
  mesh.position.copy(camera.position).addScaledVector(d, 0.7);
  scene.add(mesh);
  charges.push({ mesh, vel: new THREE.Vector3(d.x * 11, d.y * 11 + 3.4, d.z * 11), landed: false });
  toast('C4 已投出 · 按 <b>F</b> 引爆', '#ffb347');
  SFX.beep();
}

function detonateC4() {
  if (state !== 'raid' || dead) return;
  const ready = charges.filter((c) => c.landed);
  if (!ready.length) { SFX.empty(); toast('没有已落地的 C4', '#ff5f56'); return; }
  for (const c of ready) {
    const p = c.mesh.position.clone();
    scene.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh.material.dispose();
    const i = charges.indexOf(c);
    if (i >= 0) charges.splice(i, 1);
    explode(p);
  }
}

function explode(pos) {
  SFX.boom();
  const R = 9;
  for (const b of bots) {
    if (b.dead) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d > R) continue;
    const killed = b.takeDamage(145 * Math.pow(1 - d / R, 1.15));
    if (killed) {
      raid.kills++;
      toast('击杀 <b>' + b.name + '</b>', '#ffb347');
      dropLoot(b);
    }
  }
  const pd = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
  if (pd < 7.5) damagePlayer(45 * Math.pow(1 - pd / 7.5, 1.2));

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  mesh.position.copy(pos);
  scene.add(mesh);
  const light = new THREE.PointLight(0xffb066, 8, 28, 2);
  light.position.set(pos.x, pos.y + 1.6, pos.z);
  scene.add(light);
  blasts.push({ mesh, light, t: 0 });
  for (let i = 0; i < 22; i++) {
    spawnSpark(new THREE.Vector3(pos.x + rand(-1, 1), Math.max(0.2, pos.y) + rand(0, 1.8), pos.z + rand(-1, 1)), 0xffc06a, 0.3);
  }
}

function throwSmoke() {
  if (state !== 'raid' || dead) return;
  if (smokeCount <= 0) { SFX.empty(); toast('烟雾弹已用完', '#ff5f56'); return; }
  smokeCount--;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: col(0x5c6668), roughness: 0.8, metalness: 0.2 })
  );
  const d = camDir();
  mesh.position.copy(camera.position).addScaledVector(d, 0.7);
  scene.add(mesh);
  charges.push({ mesh, vel: new THREE.Vector3(d.x * 12, d.y * 12 + 3.2, d.z * 12), landed: false, smoke: true });
  toast('烟雾弹投出', '#bfe4ef');
  SFX.beep();
}

function spawnSmoke(x, z) {
  const group = new THREE.Group();
  const sprites = [];
  const mat0 = new THREE.SpriteMaterial({
    map: world.tex.marker,
    color: 0xe4ebee,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Sprite(mat0.clone());
    s.position.set(rand(-1.9, 1.9), rand(0.5, 2.6), rand(-1.9, 1.9));
    s.scale.setScalar(rand(2.4, 4));
    group.add(s);
    sprites.push(s);
  }
  group.position.set(x, 0, z);
  scene.add(group);
  const now = performance.now() / 1000;
  smokes.push({ group, sprites, x, z, r: 4.4, born: now, until: now + 15 });
  world.smokeZones.push({ x, z, r: 4.4, until: now + 15 });
  SFX.smokePop();
}

function clearGadgets() {
  for (const c of charges) {
    scene.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh.material.dispose();
  }
  charges.length = 0;
  for (const s of smokes) {
    scene.remove(s.group);
    s.sprites.forEach((sp) => { sp.material.dispose(); });
  }
  smokes.length = 0;
  if (world.smokeZones) world.smokeZones.length = 0;
  for (const b of blasts) {
    scene.remove(b.mesh);
    b.mesh.geometry.dispose();
    b.mesh.material.dispose();
    if (b.light) scene.remove(b.light);
  }
  blasts.length = 0;
}

function updateGadgets(dt) {
  const now = performance.now() / 1000;

  for (const c of charges) {
    if (c.landed) continue;
    c.vel.y -= 22 * dt;
    const nx = c.mesh.position.x + c.vel.x * dt;
    const ny = c.mesh.position.y + c.vel.y * dt;
    const nz = c.mesh.position.z + c.vel.z * dt;
    const hitWall = world.colliders.some((b) => ny > b.minY && ny < b.maxY &&
      nx > b.minX - 0.08 && nx < b.maxX + 0.08 && nz > b.minZ - 0.08 && nz < b.maxZ + 0.08);
    if (hitWall) {
      c.landed = true;
      c.mesh.position.y = Math.max(0.1, c.mesh.position.y);
    } else {
      c.mesh.position.set(nx, ny, nz);
      c.mesh.rotation.x += dt * 9;
      c.mesh.rotation.z += dt * 6;
    }
    if (c.mesh.position.y <= 0.1) {
      c.mesh.position.y = 0.1;
      c.landed = true;
    }
    if (c.landed && c.smoke) {
      spawnSmoke(c.mesh.position.x, c.mesh.position.z);
      scene.remove(c.mesh);
      c.mesh.geometry.dispose();
      c.mesh.material.dispose();
      c.dead = true;
    }
  }
  for (let i = charges.length - 1; i >= 0; i--) {
    if (charges[i].dead) charges.splice(i, 1);
  }

  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i];
    const t = now - s.born;
    let op = 0.6;
    if (t < 1.3) op = 0.6 * (t / 1.3);
    else if (now > s.until - 2.6) op = 0.6 * Math.max(0, (s.until - now) / 2.6);
    for (const sp of s.sprites) {
      sp.material.opacity = op;
      sp.position.y += dt * 0.22;
    }
    s.group.scale.setScalar(Math.min(1, 0.45 + t * 1.3));
    if (now >= s.until) {
      scene.remove(s.group);
      s.sprites.forEach((sp) => sp.material.dispose());
      smokes.splice(i, 1);
    }
  }
  if (world.smokeZones) {
    world.smokeZones = world.smokeZones.filter((z) => z.until > now);
  }

  for (let i = blasts.length - 1; i >= 0; i--) {
    const b = blasts[i];
    b.t += dt;
    const k = b.t / 0.55;
    b.mesh.scale.setScalar(0.6 + k * 8);
    b.mesh.material.opacity = Math.max(0, 0.85 * (1 - k));
    b.light.intensity = Math.max(0, 8 * (1 - k));
    if (k >= 1) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      scene.remove(b.light);
      blasts.splice(i, 1);
    }
  }
}

/* =====================================================================
 * 联机
 * ===================================================================== */
function initNet() {
  if (!Net.enabled) { updateNetUI(); return; }

  // 房主：别人打中人机的伤害在这里结算
  Net.onDmg = (m) => {
    if (!Net.host) return;
    const b = bots.find((x) => x.netId === m.bot);
    if (!b || b.dead) return;
    const killed = b.takeDamage(Math.max(1, Math.min(400, Number(m.dmg) || 0)));
    if (killed) {
      raid.kills++;
      SFX.kill();
      toast('队友击杀 <b>' + b.name + '</b>', '#ffb347');
      dropLoot(b);
    }
  };
  // 非房主：收到房主掉落的人机箱
  Net.onCrate = (m) => {
    world.spawnCrate(m.x, m.z, m.tier || 1);
  };
  // 被远程房间里的人机打中
  Net.onBotHit = (m) => {
    if (state !== 'raid' || dead) return;
    damagePlayer(Math.max(1, Math.min(40, Number(m.dmg) || 5)));
  };
  Net.onProxyBot = (b) => { bots.push(b); };
  Net.onProxyRemove = (b) => {
    const i = bots.indexOf(b);
    if (i >= 0) bots.splice(i, 1);
  };
  Net.onStatus = () => {
    updateNetUI();
    renderSquad();
  };

  Net.init(scene, world);
  updateNetUI();
}

function updateNetUI() {
  const box = UI['net-status'];
  if (!box) return;
  if (!Net.enabled) {
    box.textContent = '单机模式';
    box.className = 'net-status off';
  } else if (!Net.connected || !Net.joined) {
    box.textContent = '联机：连接中…';
    box.className = 'net-status off';
  } else {
    box.textContent = '联机 ' + (Net.players.size + 1) + ' 人 · ' + (Net.host ? '房主' : '队员');
    box.className = 'net-status on';
  }
}

let squadT = 0;
function renderSquad() {
  const box = UI['squad'];
  if (!box) return;
  if (!Net.enabled) { box.classList.add('hidden'); return; }
  const rows = [];
  for (const rec of Net.players.values()) {
    if (!rec.inRaid) continue;
    const nm = String(rec.name).replace(/[<>&]/g, '');
    rows.push('<div class="row"><i class="dot"></i><span class="nm">' + nm + '</span>' +
      '<span class="mono">' + (rec.dead ? '阵亡' : Math.max(0, rec.hp | 0) + ' HP') + '</span></div>');
  }
  box.classList.toggle('hidden', rows.length === 0);
  box.innerHTML = rows.join('');
}

/* =====================================================================
 * 开始 / 结束行动
 * ===================================================================== */
/** 击杀掉落：在人机尸体旁生成一个物资箱 */
function dropLoot(bot) {
  const tier = Math.random() < 0.3 ? 2 : 1;
  const ang = Math.random() * PI2;
  let x = bot.pos.x + Math.cos(ang) * 1.15;
  let z = bot.pos.z + Math.sin(ang) * 1.15;
  const blocked = world.colliders.some((c) => c.maxY > 1 &&
    x > c.minX - 0.55 && x < c.maxX + 0.55 && z > c.minZ - 0.5 && z < c.maxZ + 0.5);
  if (blocked) { x = bot.pos.x; z = bot.pos.z; }
  const crate = world.spawnCrate(x, z, tier);
  if (Net.enabled && Net.connected) {
    Net.send({ t: 'crate', x: +crate.pos.x.toFixed(2), z: +crate.pos.z.toFixed(2), tier });
  }
  toast((tier === 2 ? '军用物资箱' : '物资箱') + ' <span class="val">已掉落</span>', '#7de3c0');
}

function startRaid() {
  SFX.init();
  SFX.resume();

  state = 'raid';
  paused = false;
  dead = false;
  Game.playerDead = false;

  raid = { timeLeft: RAID_TIME, kills: 0, extractProgress: 0, ended: false, age: 0 };
  Game.raidAge = 0;
  carried = [];
  interactTarget = null;
  damageFlash = 0;

  player.pos.copy(world.playerSpawn);
  player.pos.y = 0;
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = -0.03;
  player.roll = 0;
  player.hp = player.maxHp;
  player.lastHurt = elapsed;
  player.grounded = true;
  player.bob = 0;

  // 装配本局武器
  ammoCache = {};
  applyWeapon(weaponById(save.weapon));

  weapon.mag = wdef.magSize;
  weapon.reserve = wdef.reserve;
  weapon.cooldown = 0.2;
  weapon.reloading = false;
  weapon.reloadT = 0;
  weapon.ads = false;
  weapon.adsToggle = false;
  weapon.adsK = 0;
  weapon.triggerUsed = false;
  recoil.pitch = recoil.yaw = recoil.kick = 0;
  mouse.left = mouse.right = false;
  keys = Object.create(null);

  // 清掉上一局击杀掉落的箱子，再重置
  world.clearDropped();
  clearGadgets();
  c4Count = 2;
  smokeCount = 2;
  for (const c of world.crates) {
    c.opened = false;
    c.lidTarget = 0;
    c.lid.rotation.x = 0;
    c.marker.visible = true;
  }

  resetBots();
  clearFx();
  if (Net.enabled) Net.setRaid(true);
  renderSquad();

  gunGroup.visible = true;
  camera.fov = wdef.hipFov;
  camera.updateProjectionMatrix();

  UI['screen-base'].classList.add('hidden');
  UI['screen-result'].classList.add('hidden');
  UI.hud.classList.remove('hidden');
  UI.pause.classList.add('hidden');
  UI.inv.classList.add('hidden');
  UI.interact.classList.add('hidden');
  UI['extract-panel'].classList.add('hidden');
  UI['reload-line'].classList.add('hidden');
  UI['ep-bar'].style.width = '0%';
  UI.hitmarker.classList.remove('on');

  renderInv();
  updateHud();

  lockPointer();
  setTimeout(() => {
    if (location.search.indexOf('nolock') >= 0) return;
    if (state === 'raid' && !raid.ended && !document.pointerLockElement) {
      paused = true;
      UI.pause.classList.remove('hidden');
    }
  }, 260);
}

function resetBots() {
  for (const b of bots) b.removeFromScene();
  bots = [];
  // 联机非房主：人机由房主模拟，这边只收快照渲染代理
  if (Net.enabled && Net.connected && Net.joined && !Net.host) {
    Net.clearProxies();
    return;
  }
  for (const sp of world.botSpawns) {
    const b = new Bot(world, [sp[0] + rand(-1.2, 1.2), sp[1] + rand(-1.2, 1.2)]);
    b.addTo(scene);
    b.netId = bots.length;
    bots.push(b);
  }
}

function endRaid(success, reason) {
  if (raid.ended) return;
  raid.ended = true;
  state = 'result';
  if (Net.enabled) Net.setRaid(false);
  closeMap();
  paused = false;
  mouse.left = mouse.right = false;
  weapon.ads = false;
  weapon.adsToggle = false;
  if (document.pointerLockElement) document.exitPointerLock();
  UI.pause.classList.add('hidden');
  UI.hud.classList.add('hidden');
  UI.inv.classList.add('hidden');
  gunGroup.visible = false;

  const value = carriedValue();
  let commission = 0;
  let lostWeapon = null;
  let issuedWeapon = null;
  if (success) {
    for (const it of carried) save.items.push({ n: it.n, v: it.v, r: it.r });
    save.extracted++;
    save.bestHaul = Math.max(save.bestHaul, value);
    commission = Math.round(value * EXTRACT_COMMISSION);
    save.money += commission;
    SFX.success();
  } else {
    save.deaths++;
    save.lostValue += value;
    // 阵亡：本局使用的武器丢掉；一把都不剩时军械库补发制式手枪
    lostWeapon = wdef.id;
    const wi = save.owned.indexOf(lostWeapon);
    if (wi >= 0) save.owned.splice(wi, 1);
    if (!save.owned.length) {
      save.owned.push('m1911');
      issuedWeapon = 'm1911';
    }
    save.weapon = save.owned[0];
    SFX.fail();
  }
  save.raids++;
  persist();

  lastResult = {
    success,
    reason,
    value,
    commission,
    lostWeapon,
    issuedWeapon,
    items: carried.slice(),
    kills: raid.kills,
    duration: RAID_TIME - raid.timeLeft
  };
  showResult(lastResult);
}

function showResult(res) {
  const itemsHtml = res.items.length
    ? res.items.map((it) => `
        <div class="inv-row" style="border-left-color:${RARITY_COLOR[it.r] || '#666'}">
          <span class="n">${it.n}</span><span class="v">${fmtMoney(it.v)}</span>
        </div>`).join('')
    : '<div class="tiny" style="grid-column:1/-1">没有携带任何物资</div>';

  UI['result-card'].innerHTML = `
    <div class="res-tag ${res.success ? 'ok' : 'bad'}">${res.success ? 'EXTRACTED · 撤离成功' : 'K.I.A · 行动失败'}</div>
    <h2>${res.success ? '带着战利品撤离' : '你留在了灰区'}</h2>
    <div class="res-reason">${res.reason}${res.success ? '' : ' · 本次携带的物资已全部丢失'}</div>
    <div class="res-stats">
      <div class="stat"><div class="v">${res.kills}</div><div class="l">击杀</div></div>
      <div class="stat"><div class="v">${fmtTime(res.duration)}</div><div class="l">行动时长</div></div>
      <div class="stat"><div class="v">${res.items.length}</div><div class="l">携带件数</div></div>
      <div class="stat"><div class="v">${fmtMoney(res.value)}</div><div class="l">物资估值</div></div>
    </div>
    <div class="res-list-title">${res.success ? '已存入仓库' : '丢失的物资'}</div>
    <div class="res-items">${itemsHtml}</div>
    <div class="res-haul">
      <span class="lab">${res.success ? '仓库入账' : '损失金额'}</span>
      <span class="val ${res.success ? '' : 'lost'}">${fmtMoney(res.value)}</span>
    </div>
    <div class="res-money">
      ${res.success
        ? `撤离佣金 <b class="plus">+${fmtMoney(res.commission || 0)}</b> · 现金余额 ${fmtMoney(save.money)}`
        : `现金余额 ${fmtMoney(save.money)} · 回去军械库补充装备`}
    </div>
    ${res.success ? '' : `<div class="res-weapon">损失武器 <b>${weaponById(res.lostWeapon).name}</b>${res.issuedWeapon ? ` · 军械库补发 <b>${weaponById(res.issuedWeapon).name}</b>` : ''}</div>`}
    <div class="res-actions">
      <button class="btn ghost" id="btn-again">再次出击</button>
      <button class="btn" id="btn-back">返回仓库</button>
    </div>`;

  el('btn-back').onclick = showBase;
  el('btn-again').onclick = startRaid;
  UI['screen-result'].classList.remove('hidden');
}

/* =====================================================================
 * 主循环
 * ===================================================================== */
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (state === 'raid') {
    if (!paused) updateRaid(dt);
    if (mapOpen) drawMap();
  } else {
    updateMenuCamera(dt);
  }
  if (Net.enabled) Net.update(dt);
  squadT -= dt;
  if (squadT <= 0) { squadT = 0.4; renderSquad(); }
  updateSun();
  renderer.render(scene, camera);
}

/** 阴影相机跟随玩家，大图也能保持近处阴影清晰 */
function updateSun() {
  const sun = world.anim.sun;
  if (!sun) return;
  const inRaid = state === 'raid';
  const px = inRaid ? player.pos.x : 0;
  const pz = inRaid ? player.pos.z : 0;
  sun.position.set(px + 58, 92, pz + 44);
  sun.target.position.set(px, 0, pz);
}

function updateMenuCamera(dt) {
  menuT += dt;
  const r = 122;
  camera.position.set(
    Math.cos(menuT * 0.045) * r,
    102 + Math.sin(menuT * 0.11) * 9,
    Math.sin(menuT * 0.045) * r
  );
  camera.lookAt(0, 0, 0);
  if (Math.abs(camera.fov - 58) > 0.01) {
    camera.fov = 58;
    camera.updateProjectionMatrix();
  }
  gunGroup.visible = false;
}

function updateRaid(dt) {
  Game.elapsed = elapsed;
  raid.age += dt;
  Game.raidAge = raid.age;

  if (!dead) {
    updatePlayer(dt);
    updateWeapon(dt);
    updateLootPrompt();
    updateExtraction(dt);

    // 脱战回血：7 秒内未受伤则缓慢恢复
    if (player.hp < player.maxHp && elapsed - player.lastHurt > 7) {
      player.hp = Math.min(player.maxHp, player.hp + 5 * dt);
    }

    raid.timeLeft -= dt;
    if (raid.timeLeft <= 0) {
      endRaid(false, '行动超时 · 未能按时撤离');
      return;
    }
  }

  for (const b of bots) b.update(dt, Game);
  updateGadgets(dt);
  updateFx(dt);
  updateCamera(dt);
  updateHud();
}

/* ---------------- 玩家移动 ---------------- */
function updatePlayer(dt) {
  const sprint = !!(keys['ShiftLeft'] || keys['ShiftRight']) && !weapon.ads && !weapon.reloading;
  const speed = weapon.ads ? 3.2 : (sprint ? 8.4 : 5.5);

  let ix = 0, iz = 0;
  if (keys['KeyW']) iz += 1;
  if (keys['KeyS']) iz -= 1;
  if (keys['KeyD']) ix += 1;
  if (keys['KeyA']) ix -= 1;
  const l = Math.hypot(ix, iz);
  if (l > 0) { ix /= l; iz /= l; }

  const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  const tx = (-s * iz + c * ix) * speed;
  const tz = (-c * iz - s * ix) * speed;

  const accel = player.grounded ? 16 : 4.5;
  player.vel.x = damp(player.vel.x, tx, accel, dt);
  player.vel.z = damp(player.vel.z, tz, accel, dt);

  moveEntity(player.pos, player.vel.x * dt, player.vel.z * dt,
    player.radius, player.pos.y, 1.75, world.colliders, world.bounds);

  if (keys['Space'] && player.grounded) {
    player.vel.y = 7.4;
    player.grounded = false;
  }
  player.vel.y -= 24 * dt;
  player.pos.y += player.vel.y * dt;

  const support = supportHeight(player.pos, player.radius, player.pos.y + 0.02, world.colliders);
  if (player.pos.y <= support) {
    player.pos.y = support;
    if (player.vel.y < 0) player.vel.y = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  // 侧倾
  const targetRoll = -ix * (weapon.ads ? 0.006 : 0.013);
  player.roll = damp(player.roll, targetRoll, 8, dt);
}

/* ---------------- 相机 ---------------- */
function updateCamera(dt) {
  const spd = Math.hypot(player.vel.x, player.vel.z);
  let bobX = 0, bobY = 0;
  if (player.grounded && spd > 0.5) {
    player.bob += dt * spd * 1.75;
    const amp = Math.min(spd, 8.4) / 8.4 * (1 - weapon.adsK * 0.72);
    bobY = Math.sin(player.bob * 2) * 0.03 * amp;
    bobX = Math.cos(player.bob) * 0.019 * amp;
  }
  const s = Math.sin(player.yaw), c = Math.cos(player.yaw);

  let px = player.pos.x + c * bobX;
  let pz = player.pos.z - s * bobX;
  let py = player.pos.y + player.eye + bobY;
  let roll = player.roll;

  if (dead) {
    px = player.pos.x;
    pz = player.pos.z;
    py = damp(camera.position.y, player.pos.y + 0.32, 2.4, dt);
    roll = damp(camera.rotation.z, 0.6, 2.2, dt);
  }

  camera.position.set(px, py, pz);
  camera.rotation.set(player.pitch + recoil.pitch, player.yaw + recoil.yaw, roll);
  gunGroup.visible = !dead;
}

/* ---------------- 武器 ---------------- */
function updateWeapon(dt) {
  if (weapon.cooldown > 0) weapon.cooldown -= dt;

  if (weapon.reloading) {
    weapon.reloadT -= dt;
    if (weapon.reloadT <= 0) {
      const need = wdef.magSize - weapon.mag;
      const take = Math.min(need, weapon.reserve);
      weapon.mag += take;
      weapon.reserve -= take;
      weapon.reloading = false;
      UI['reload-line'].classList.add('hidden');
    }
  } else if (mouse.left && weapon.cooldown <= 0 && (wdef.auto || !weapon.triggerUsed)) {
    fire();
    if (!wdef.auto) weapon.triggerUsed = true;
  }

  const wantAds = (mouse.right || weapon.adsToggle) && !weapon.reloading;
  weapon.ads = wantAds;
  weapon.adsK = damp(weapon.adsK, wantAds ? 1 : 0, 15, dt);

  const targetFov = lerp(wdef.hipFov, wdef.adsFov, weapon.adsK);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  const k = weapon.adsK;
  gunGroup.position.set(
    lerp(HIP_POS.x, ADS_POS.x, k),
    lerp(HIP_POS.y, ADS_POS.y, k) - (weapon.reloading ? 0.14 : 0) + recoil.kick * 0.012,
    lerp(HIP_POS.z, ADS_POS.z, k) + recoil.kick * 0.055
  );
  gunGroup.rotation.x = damp(gunGroup.rotation.x, (weapon.reloading ? -0.55 : 0) + recoil.kick * 0.15, 14, dt);
  gunGroup.rotation.y = damp(gunGroup.rotation.y, (1 - k) * 0.1, 14, dt);
  gunGroup.rotation.z = damp(gunGroup.rotation.z, (1 - k) * -0.03, 14, dt);

  recoil.kick = damp(recoil.kick, 0, 13, dt);
  recoil.pitch = damp(recoil.pitch, 0, 7, dt);
  recoil.yaw = damp(recoil.yaw, 0, 7, dt);

  if (muzzleT > 0) {
    muzzleT -= dt;
    if (muzzleT <= 0) {
      muzzleFlash.visible = false;
      muzzleLight.intensity = 0;
    }
  }

  UI.crosshair.classList.toggle('ads', k > 0.55);
  UI['ads-overlay'].classList.toggle('on', k > 0.62);
}

function fire() {
  if (dead || paused || state !== 'raid') return;
  if (weapon.reloading) return;

  if (weapon.mag <= 0) {
    SFX.empty();
    weapon.cooldown = 0.3;
    startReload();
    return;
  }

  weapon.mag--;
  weapon.cooldown = wdef.fireRate;
  SFX.shot();

  const adsK = weapon.ads ? 0.45 : 1;
  recoil.pitch += (wdef.recoilPitch || 0.020) * adsK;
  recoil.yaw += rand(-0.007, 0.007) * adsK;
  recoil.kick = 1;

  muzzleFlash.visible = true;
  muzzleFlash.material.rotation = rand(0, PI2);
  muzzleLight.intensity = 4;
  muzzleT = 0.045;

  camera.updateMatrixWorld(true);
  const origin = camera.getWorldPosition(_v1).clone();
  const dir = camera.getWorldDirection(new THREE.Vector3());

  let spread = weapon.ads ? wdef.adsSpread : wdef.hipSpread;
  const mv = Math.hypot(player.vel.x, player.vel.z);
  spread *= 1 + mv * 0.11;
  if (!player.grounded) spread *= 1.6;

  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir).normalize();

  const targets = [];
  for (const b of bots) {
    if (!b.dead) for (const m of b.hitMeshes) targets.push(m);
  }
  const solids = targets.concat(world.solids);
  const pellets = wdef.pellets || 1;
  const muzzlePos = muzzleAnchor.getWorldPosition(new THREE.Vector3());
  let lastEnd = null;

  for (let p = 0; p < pellets; p++) {
    const d = dir.clone();
    d.addScaledVector(right, rand(-spread, spread));
    d.addScaledVector(up, rand(-spread, spread));
    d.normalize();

    raycaster.set(origin, d);
    raycaster.far = 220;
    const hits = raycaster.intersectObjects(solids, false);
    const shotEnd = origin.clone().addScaledVector(d, 140);

    for (const h of hits) {
      if (h.distance < 0.15) continue;
      const bot = h.object.userData.bot;
      shotEnd.copy(h.point);
      if (bot) {
        if (bot.dead) continue;
        const head = !!h.object.userData.head;
        const dmg = (head ? wdef.damageHead : wdef.damageBody) * rand(0.92, 1.08);
        // 联机非房主：伤害交给房主结算（本地只做即时反馈）
        if (Net.enabled && Net.connected && !Net.host && bot.proxy) {
          bot.hp -= dmg;
          if (bot.hp <= 0) { bot.dead = true; bot.deadT = 0; }
          Net.send({ t: 'dmg', bot: bot.netId, dmg: Math.round(dmg), head });
          spawnSpark(h.point, 0xff2f28, 0.3);
          hitmarkerShow();
          if (head) SFX.headshot(); else SFX.hit();
          break;
        }
        const killed = bot.takeDamage(dmg);
        spawnSpark(h.point, 0xff2f28, 0.3);
        hitmarkerShow();
        if (head) SFX.headshot(); else SFX.hit();
        if (killed) {
          raid.kills++;
          SFX.kill();
          toast('击杀 <b>' + bot.name + '</b>', '#ffb347');
          dropLoot(bot);
        }
        break;
      } else {
        spawnSpark(h.point, 0xffd58a, 0.22);
        break;
      }
    }
    spawnTracer(muzzlePos, shotEnd, 0xffe3a8, 0.07);
    lastEnd = shotEnd;
  }

  // 把枪线同步给队友（只做视觉）
  if (lastEnd && Net.enabled && Net.connected) {
    Net.send({
      t: 'shot',
      o: [+muzzlePos.x.toFixed(2), +muzzlePos.y.toFixed(2), +muzzlePos.z.toFixed(2)],
      e: [+lastEnd.x.toFixed(2), +lastEnd.y.toFixed(2), +lastEnd.z.toFixed(2)]
    });
  }

  // 枪声惊动附近人机
  for (const b of bots) {
    if (!b.dead && b.pos.distanceTo(player.pos) < 48) b.alert(player.pos);
  }
}

function startReload() {
  if (dead || weapon.reloading) return;
  if (weapon.mag >= wdef.magSize || weapon.reserve <= 0) return;
  weapon.reloading = true;
  weapon.reloadT = wdef.reloadTime;
  UI['reload-line'].classList.remove('hidden');
  SFX.reload();
}

/** 局内换枪：保留每把枪各自的弹匣与备弹 */
function switchWeapon(id) {
  if (state !== 'raid' || dead) return;
  if (save.owned.indexOf(id) < 0) {
    toast('未拥有该武器 · 回大厅军械库购买', '#ff5f56');
    return;
  }
  if (wdef.id === id) return;
  ammoCache[wdef.id] = { mag: weapon.mag, reserve: weapon.reserve };
  const def = weaponById(id);
  const st = ammoCache[def.id] || { mag: def.magSize, reserve: def.reserve };
  weapon.mag = st.mag;
  weapon.reserve = st.reserve;
  weapon.reloading = false;
  weapon.reloadT = 0;
  weapon.cooldown = 0.35;
  weapon.triggerUsed = false;
  UI['reload-line'].classList.add('hidden');
  applyWeapon(def);
  toast('切换 · <b>' + def.name + '</b><span class="val">' + def.cal + '</span>', '#ffb03a');
}

/* ---------------- 人机开火 ---------------- */
function botShoot(bot) {
  if (dead || state !== 'raid') return;
  const origin = bot.muzzleWorld(new THREE.Vector3());
  const target = bot.target || { id: 'self', pos: player.pos, eye: Game.playerEyePos() };
  const tEye = target.eye || new THREE.Vector3(target.pos.x, target.pos.y + 1.6, target.pos.z);
  const dist = Math.hypot(target.pos.x - bot.pos.x, target.pos.z - bot.pos.z);

  let chance = clamp(0.40 - dist * 0.0085, 0.04, 0.34);
  if (target.id === 'self') {
    const mv = Math.hypot(player.vel.x, player.vel.z);
    if (mv > 4) chance *= 0.7;
    if (!player.grounded) chance *= 0.8;
  }

  const hit = Math.random() < chance;
  const end = tEye.clone();
  if (!hit) {
    end.x += rand(-1.8, 1.8);
    end.y += rand(-1.2, 1.5);
    end.z += rand(-1.8, 1.8);
  }

  spawnTracer(origin, end, 0xff8a4a, 0.07);
  SFX.botShot(dist);

  if (hit) {
    if (target.id === 'self') {
      damagePlayer(rand(5, 9));
    } else if (Net.enabled && Net.connected) {
      Net.send({ t: 'botHit', to: target.id, dmg: Math.round(rand(5, 9)) });
    }
  }
}

function damagePlayer(dmg) {
  if (dead) return;
  player.hp = Math.max(0, player.hp - dmg);
  player.lastHurt = elapsed;
  damageFlash = Math.min(1, damageFlash + 0.75);
  SFX.hurt();
  if (player.hp <= 0) die();
}

function die() {
  if (dead) return;
  dead = true;
  Game.playerDead = true;
  mouse.left = false;
  mouse.right = false;
  weapon.ads = false;
  weapon.adsToggle = false;
  SFX.death();
  gunGroup.visible = false;
  UI.crosshair.classList.remove('ads');
  UI['ads-overlay'].classList.remove('on');
  UI['reload-line'].classList.add('hidden');
  setTimeout(() => {
    if (state === 'raid' && !raid.ended) endRaid(false, '你在灰区阵亡');
  }, 1600);
}

/* ---------------- 物资 ---------------- */
function carriedValue() {
  let v = 0;
  for (const it of carried) v += it.v;
  return v;
}

function rollLoot(tier) {
  const table = tier === 2
    ? [{ v: 'common', w: 24 }, { v: 'rare', w: 46 }, { v: 'epic', w: 24 }, { v: 'legend', w: 6 }]
    : [{ v: 'common', w: 62 }, { v: 'rare', w: 30 }, { v: 'epic', w: 7 }, { v: 'legend', w: 1 }];
  const rar = pickWeighted(table);
  return pick(LOOT[rar]);
}

function lootCrate(crate) {
  if (!crate || crate.opened) return;
  crate.opened = true;
  crate.lidTarget = -2.05;
  crate.marker.visible = false;
  interactTarget = null;
  UI.interact.classList.add('hidden');
  SFX.pickup();

  const count = randInt(1, 2);
  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    if (roll < 0.16) {
      const add = Math.max(12, Math.round(wdef.magSize * 1.5));
      weapon.reserve += add;
      toast(wdef.cal + ' 弹药 <span class="val">+' + add + '</span>', '#59d7ff');
    } else if (roll < 0.28 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 35);
      toast('急救包 <span class="val">+35 HP</span>', '#5fe39a');
    } else {
      const item = rollLoot(crate.tier);
      if (carried.length >= BAG_LIMIT) {
        toast('背包已满，丢弃 ' + item.n, '#ff5f56');
        continue;
      }
      carried.push({ n: item.n, v: item.v, r: item.r });
      toast('获得 <b>' + item.n + '</b><span class="val">' + fmtMoney(item.v) + '</span>', RARITY_COLOR[item.r]);
    }
  }
  renderInv();
}

function updateLootPrompt() {
  let near = null, best = 2.9;
  for (const c of world.crates) {
    if (c.opened) continue;
    if (Math.abs(c.pos.y - player.pos.y) > 1.8) continue;
    const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
    if (d < best) { best = d; near = c; }
  }
  interactTarget = near;
  if (near) {
    UI.interact.classList.remove('hidden');
    setText(UI['interact-label'], near.label);
  } else {
    UI.interact.classList.add('hidden');
  }
}

function tryInteract() {
  if (interactTarget) lootCrate(interactTarget);
}

function renderInv() {
  const total = carriedValue();
  UI['inv-total'].textContent = fmtMoney(total);
  UI['inv-list'].innerHTML = carried.length
    ? carried.map((it) => `
        <div class="inv-row" style="border-left-color:${RARITY_COLOR[it.r] || '#666'}">
          <span class="n">${it.n}</span><span class="v">${fmtMoney(it.v)}</span>
        </div>`).join('')
    : '<div class="tiny">背包是空的，去搜刮物资箱</div>';
}

function toggleInventory() {
  UI.inv.classList.toggle('hidden');
  if (!UI.inv.classList.contains('hidden')) renderInv();
}

/* ---------------- 战术地图（M） ---------------- */
let mapOpen = false;

function toggleMap() {
  if (state !== 'raid' || raid.ended) return;
  mapOpen = !mapOpen;
  UI.map.classList.toggle('hidden', !mapOpen);
  if (mapOpen) {
    UI.inv.classList.add('hidden');
    drawMap();
    SFX.beep();
  }
}

function closeMap() {
  mapOpen = false;
  UI.map.classList.add('hidden');
}

function drawMap() {
  const cv = UI['map-canvas'];
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const S = cv.width;
  const B = world.bounds + 3;
  const pad = 10;
  const k = (S - pad * 2) / (B * 2);
  const px = (x) => pad + (x + B) * k;
  const pz = (z) => pad + (z + B) * k;

  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#0b1216';
  ctx.fillRect(0, 0, S, S);

  // 网格
  ctx.strokeStyle = 'rgba(120, 155, 175, 0.09)';
  ctx.lineWidth = 1;
  for (let g = -120; g <= 120; g += 30) {
    ctx.beginPath();
    ctx.moveTo(px(g), pad); ctx.lineTo(px(g), S - pad); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pad, pz(g)); ctx.lineTo(S - pad, pz(g)); ctx.stroke();
  }

  // 主干道
  ctx.fillStyle = 'rgba(150, 172, 188, 0.12)';
  ctx.fillRect(px(-9), pad, 18 * k, S - pad * 2);
  ctx.fillRect(pad, pz(-9), S - pad * 2, 18 * k);

  // 围墙
  ctx.strokeStyle = 'rgba(180, 200, 215, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px(-141), pz(-141), 282 * k, 282 * k);

  // 建筑
  ctx.font = '10px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const r of world.mapRects) {
    const w = (r.x2 - r.x1) * k, h = (r.z2 - r.z1) * k;
    ctx.fillStyle = 'rgba(86, 104, 116, 0.85)';
    ctx.fillRect(px(r.x1), pz(r.z1), w, h);
    ctx.strokeStyle = 'rgba(190, 210, 225, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px(r.x1), pz(r.z1), w, h);
    if (r.id && w > 26 && h > 20) {
      ctx.fillStyle = 'rgba(232, 240, 246, 0.72)';
      ctx.fillText(r.id, px((r.x1 + r.x2) / 2), pz((r.z1 + r.z2) / 2));
    }
  }

  // 未搜刮物资
  ctx.fillStyle = 'rgba(125, 227, 192, 0.9)';
  for (const c of world.crates) {
    if (c.opened) continue;
    ctx.beginPath();
    ctx.arc(px(c.pos.x), pz(c.pos.z), 2.2, 0, PI2);
    ctx.fill();
  }

  // 撤离点
  const ex = world.extraction;
  ctx.beginPath();
  ctx.arc(px(ex.pos.x), pz(ex.pos.z), Math.max(7, ex.radius * k), 0, PI2);
  ctx.fillStyle = 'rgba(95, 227, 154, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(95, 227, 154, 0.95)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(150, 255, 200, 0.95)';
  ctx.font = '11px "Consolas", monospace';
  ctx.fillText('撤离点', px(ex.pos.x), pz(ex.pos.z) - ex.radius * k - 8);

  // 玩家（朝向）
  const mx = px(player.pos.x), my = pz(player.pos.z);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-player.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffb347';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 视野扇形
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.arc(mx, my, 42, -player.yaw - Math.PI / 2 - 0.5, -player.yaw - Math.PI / 2 + 0.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 179, 71, 0.12)';
  ctx.fill();

  // 边框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1, 1, S - 2, S - 2);
}

/* ---------------- 撤离 ---------------- */
function updateExtraction(dt) {
  const p = world.extraction.pos;
  const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
  const inside = d < world.extraction.radius;

  if (inside) {
    const prev = raid.extractProgress;
    raid.extractProgress += dt;
    UI['extract-panel'].classList.remove('hidden');
    const pct = clamp(raid.extractProgress / EXTRACT_HOLD, 0, 1);
    UI['ep-bar'].style.width = (pct * 100).toFixed(1) + '%';
    UI['ep-tip'].textContent = Math.floor(pct * 100) + '%';
    if (Math.floor(raid.extractProgress * 2) !== Math.floor(prev * 2)) SFX.beep();
    if (raid.extractProgress >= EXTRACT_HOLD) {
      endRaid(true, '成功撤离灰区');
    }
  } else {
    raid.extractProgress = Math.max(0, raid.extractProgress - dt * 1.6);
    UI['extract-panel'].classList.add('hidden');
  }
}

/* ---------------- 特效 ---------------- */
function spawnTracer(from, to, color, life) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const mat = new THREE.LineBasicMaterial({
    color, transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  const L = life || 0.07;
  tracers.push({ line, life: L, max: L });
}

function spawnSpark(pos, color, size) {
  const mat = new THREE.SpriteMaterial({
    map: world.tex.marker, color, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const s = new THREE.Sprite(mat);
  s.position.copy(pos);
  s.scale.setScalar(size);
  scene.add(s);
  effects.push({ obj: s, life: 0.18, max: 0.18, size });
}

function updateFx(dt) {
  // 弹道
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.line.material.opacity = clamp(t.life / t.max, 0, 1) * 0.85;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      tracers.splice(i, 1);
    }
  }
  // 火花
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    const k = clamp(e.life / e.max, 0, 1);
    e.obj.material.opacity = k;
    e.obj.scale.setScalar(e.size * (1.8 - k * 0.8));
    if (e.life <= 0) {
      scene.remove(e.obj);
      e.obj.material.dispose();
      effects.splice(i, 1);
    }
  }
  // 命中标记
  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) UI.hitmarker.classList.remove('on');
  }
  // 受伤闪红
  if (damageFlash > 0) {
    damageFlash = Math.max(0, damageFlash - dt * 1.5);
    UI['damage-flash'].style.opacity = damageFlash.toFixed(2);
  }
  // 箱子动画 / 标记浮动
  for (const c of world.crates) {
    if (c.lidTarget !== undefined && Math.abs(c.lid.rotation.x - c.lidTarget) > 0.005) {
      c.lid.rotation.x = damp(c.lid.rotation.x, c.lidTarget, 7, dt);
    }
    if (!c.opened) {
      const s = 0.5 + Math.sin(elapsed * 2.4 + c.pos.x) * 0.07;
      c.marker.scale.set(s, s, 1);
      c.marker.position.y = 1.72 + Math.sin(elapsed * 1.8 + c.pos.z) * 0.09;
    }
  }
  // 撤离点呼吸
  const ex = world.anim.extraction;
  if (ex) {
    ex.ring.material.opacity = 0.42 + Math.sin(elapsed * 2) * 0.16;
    ex.beam.material.opacity = 0.06 + Math.sin(elapsed * 1.3) * 0.022;
    ex.label.position.y = 6.6 + Math.sin(elapsed * 1.1) * 0.18;
    ex.pl.intensity = 1.1 + Math.sin(elapsed * 3) * 0.4;
    for (let i = 0; i < ex.lights.length; i++) {
      const k = 0.6 + Math.sin(elapsed * 4 + i) * 0.4;
      ex.lights[i].scale.setScalar(0.85 + k * 0.3);
    }
  }
}

function clearFx() {
  for (const t of tracers) {
    scene.remove(t.line);
    t.line.geometry.dispose();
    t.line.material.dispose();
  }
  tracers = [];
  for (const e of effects) {
    scene.remove(e.obj);
    e.obj.material.dispose();
  }
  effects = [];
  hitmarkerTimer = 0;
  UI.hitmarker.classList.remove('on');
  damageFlash = 0;
  UI['damage-flash'].style.opacity = '0';
}

function hitmarkerShow() {
  UI.hitmarker.classList.add('on');
  hitmarkerTimer = 0.09;
}

function toast(html, color) {
  const d = document.createElement('div');
  d.className = 'toast';
  if (color) d.style.borderLeftColor = color;
  d.innerHTML = html;
  UI.toasts.appendChild(d);
  while (UI.toasts.children.length > 5) UI.toasts.firstChild.remove();
  setTimeout(() => d.classList.add('fade'), 2100);
  setTimeout(() => d.remove(), 2700);
}

/* ---------------- HUD ---------------- */
function setText(node, v) {
  if (node && node._t !== v) {
    node._t = v;
    node.textContent = v;
  }
}

function updateHud() {
  setText(UI['hp-number'], String(Math.ceil(player.hp)));
  const hpW = clamp(player.hp, 0, 100) + '%';
  if (UI['hp-bar']._w !== hpW) {
    UI['hp-bar']._w = hpW;
    UI['hp-bar'].style.width = hpW;
    UI['hp-bar'].classList.toggle('low', player.hp < 35);
  }

  setText(UI['carry-count'], carried.length + ' 件');
  setText(UI['carry-value'], fmtMoney(carriedValue()));
  setText(UI['kill-count'], String(raid.kills));
  setText(UI['c4-count'], String(c4Count));
  setText(UI['smoke-count'], String(smokeCount));

  setText(UI['ammo-mag'], String(weapon.mag));
  setText(UI['ammo-reserve'], String(weapon.reserve));
  UI['ammo-mag'].classList.toggle('empty', weapon.mag === 0);

  setText(UI['clock-value'], fmtTime(raid.timeLeft));
  UI['clock-value'].classList.toggle('warn', raid.timeLeft < 60);

  // 撤离方向
  const p = world.extraction.pos;
  const dx = p.x - player.pos.x;
  const dz = p.z - player.pos.z;
  const dist = Math.hypot(dx, dz);
  const heading = Math.atan2(dx, dz);
  const camHeading = Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw));
  let rel = heading - camHeading;
  while (rel > Math.PI) rel -= PI2;
  while (rel < -Math.PI) rel += PI2;
  UI['extract-arrow'].style.transform = 'rotate(' + (-rel * 180 / Math.PI).toFixed(1) + 'deg)';
  setText(UI['extract-dist'], dist < world.extraction.radius ? '可撤离' : Math.round(dist) + ' m');

  // 准心散布
  const mv = Math.hypot(player.vel.x, player.vel.z);
  const spread = 5 + mv * 1.4 + recoil.kick * 11 + (player.grounded ? 0 : 5);
  UI.crosshair.style.setProperty('--spread', spread.toFixed(1) + 'px');
}

/* ---------------- 启动 ---------------- */
window.addEventListener('load', init);

/* 便于调试 */
window.__GZ = {
  get state() { return state; },
  get dead() { return dead; },
  get player() { return player; },
  get carried() { return carried; },
  get bots() { return bots; },
  get raid() { return raid; },
  get save() { return save; },
  get weaponDef() { return wdef; },
  get ammo() { return { mag: weapon.mag, reserve: weapon.reserve }; },
  world: () => world,
  startRaid,
  showBase,
  endRaid,
  fire,
  buyWeapon,
  equipWeapon,
  switchWeapon,
  toggleMap,
  get mapOpen() { return mapOpen; },
  throwC4,
  detonateC4,
  throwSmoke,
  get net() {
    return {
      enabled: Net.enabled,
      connected: Net.connected,
      joined: Net.joined,
      host: Net.host,
      id: Net.id,
      players: Net.players.size,
      proxies: Net.proxies.size,
      remoteInRaid: [...Net.players.values()].filter((p) => p.inRaid).length
    };
  },
  get gadget() { return { c4: c4Count, smoke: smokeCount, charges: charges.length, smokes: smokes.length, zones: (world.smokeZones || []).length }; },
  get user() { return currentUser; },
  register(name, pass) {
    const err = tryRegister(name, pass);
    if (err) return err;
    enterAccount(name);
    return 'ok';
  },
  login(name, pass) {
    const err = tryLogin(name, pass);
    if (err) return err;
    enterAccount(name);
    return 'ok';
  },
  logout: doLogout,
  get isAdmin() { return isAdmin(); },
  accounts() {
    const users = loadUsers();
    return Object.keys(users).map((n) => ({ name: n, role: users[n].role || 'user', ...accountStats(users[n]) }));
  },
  setMoney(name, v) {
    const users = loadUsers();
    const rec = users[name];
    if (!rec) return 'no-user';
    rec.save = normalizeSave(rec.save);
    rec.save.money = Math.max(0, Math.min(99999999, v | 0));
    storeUsers(users);
    if (name === currentUser) save.money = rec.save.money;
    if (typeof renderAdmin === 'function' && !UI['screen-admin'].classList.contains('hidden')) renderAdmin();
    return rec.save.money;
  },
  teleport(x, z) { player.pos.set(x, 0, z); player.vel.set(0, 0, 0); },
  lootNearest() { updateLootPrompt(); tryInteract(); },
  hurt(n) { damagePlayer(n); }
};
