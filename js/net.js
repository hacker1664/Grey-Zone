/* =====================================================================
 * net.js —— 联机客户端（合作 PvE）
 *
 * 设计：
 *   - 每个客户端自己算自己的移动、射击、搜刮、撤离
 *   - 人机只由「房主」（第一个进服的人）模拟，其他人接收快照并渲染代理
 *   - 非房主打中人机时，把伤害发给房主结算；房主击杀后广播掉落箱
 *   - 房主的人机会把最近的玩家（含远程队友）当目标，命中远程队友时发伤害事件
 * ===================================================================== */

const NET_ENABLED = location.protocol === 'http:' || location.protocol === 'https:';

const Net = {
  enabled: NET_ENABLED,
  ws: null,
  id: null,
  hostId: null,
  host: false,
  connected: false,
  joined: false,
  name: '',
  inRaid: false,
  scene: null,
  world: null,
  players: new Map(),     // 远程玩家：id -> 记录
  proxies: new Map(),     // 人机代理：netId -> Bot
  onProxyBot: null,       // 新增人机代理时回调（推入 game.bots）
  onDmg: null,            // 房主收到伤害结算
  onBotHit: null,         // 自己被远程人机命中
  onCrate: null,          // 收到掉落箱
  onStatus: null,
  retryT: 0,
  stateT: 0,
  botsT: 0,

  /* ---------------- 连接 ---------------- */
  init(scene, world) {
    this.scene = scene;
    this.world = world;
    if (!this.enabled) return;
    try {
      this.sid = sessionStorage.getItem('gz_net_sid');
      if (!this.sid) {
        this.sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem('gz_net_sid', this.sid);
      }
    } catch (e) {
      this.sid = Math.random().toString(36).slice(2);
    }
    this.connect();
  },

  connect() {
    if (!this.enabled) return;
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    let ws;
    try { ws = new WebSocket(url); } catch (e) { return; }
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.send({ t: 'join', name: this.name || '指挥官', sid: this.sid });
      if (this.onStatus) this.onStatus();
    };
    ws.onclose = () => {
      this.connected = false;
      this.joined = false;
      this.host = false;
      this.clearPlayers();
      if (this.onStatus) this.onStatus();
    };
    ws.onerror = () => { /* onclose 会跟着触发 */ };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      this.handle(m);
    };
  },

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  },

  /* ---------------- 收到消息 ---------------- */
  handle(m) {
    switch (m.t) {
      case 'welcome':
        this.id = m.id;
        this.hostId = m.host;
        this.host = m.id === m.host;
        this.joined = true;
        (m.players || []).forEach((p) => { if (p.id !== this.id) this.ensurePlayer(p.id, p.name); });
        if (this.onStatus) this.onStatus();
        break;
      case 'join':
        if (m.id !== this.id) this.ensurePlayer(m.id, m.name);
        if (this.onStatus) this.onStatus();
        break;
      case 'leave':
        this.removePlayer(m.id);
        for (const [nid, b] of this.proxies) {
          if (b.owner === m.id) { this.removeProxy(nid); }
        }
        if (this.onStatus) this.onStatus();
        break;
      case 'host':
        this.hostId = m.id;
        this.host = m.id === this.id;
        if (this.onStatus) this.onStatus();
        break;
      case 'snap':
        for (const p of m.players || []) {
          if (p.id === this.id) continue;
          const rec = this.ensurePlayer(p.id, p.name);
          rec.target.set(p.x, p.y || 0, p.z);
          rec.yaw = p.yaw || 0;
          rec.dead = !!p.dead;
          rec.hp = p.hp;
          rec.inRaid = !!p.inRaid;
          rec.weapon = p.weapon || '';
        }
        break;
      case 'bots':
        if (!this.host) this.applyBots(m.b || []);
        break;
      case 'shot':
        if (m.o && m.e) {
          spawnTracer(new THREE.Vector3(m.o[0], m.o[1], m.o[2]), new THREE.Vector3(m.e[0], m.e[1], m.e[2]), 0xffe3a8, 0.06);
        }
        break;
      case 'crate':
        if (this.onCrate) this.onCrate(m);
        break;
      case 'dmg':
        if (this.onDmg) this.onDmg(m);
        break;
      case 'botHit':
        if (this.onBotHit) this.onBotHit(m);
        break;
      default:
        break;
    }
  },

  /* ---------------- 远程玩家 ---------------- */
  ensurePlayer(id, name) {
    let rec = this.players.get(id);
    if (rec) {
      if (name && rec.name !== name) {
        rec.name = name;
        const old = rec.group.userData.label;
        if (old) {
          rec.group.remove(old);
          if (old.material.map) old.material.map.dispose();
          old.material.dispose();
        }
        const nl = makeNameSprite(name);
        nl.position.y = 2.15;
        rec.group.add(nl);
        rec.group.userData.label = nl;
      }
      return rec;
    }
    const group = makeAvatar(name || '队友');
    group.visible = false;
    if (this.scene) this.scene.add(group);
    rec = {
      id,
      name: name || '队友',
      group,
      target: new THREE.Vector3(0, 0, 0),
      pos: new THREE.Vector3(0, 0, 0),
      yaw: 0,
      dead: false,
      inRaid: false,
      hp: 100,
      weapon: '',
      label: group.userData.label
    };
    this.players.set(id, rec);
    return rec;
  },

  removePlayer(id) {
    const rec = this.players.get(id);
    if (!rec) return;
    if (this.scene) this.scene.remove(rec.group);
    disposeGroup(rec.group);
    this.players.delete(id);
  },

  clearPlayers() {
    for (const id of [...this.players.keys()]) this.removePlayer(id);
  },

  /** 一局开始 / 结束 */
  setRaid(on) {
    this.inRaid = on;
    this.stateT = 0;
    this.botsT = 0;
    if (!on) {
      for (const rec of this.players.values()) {
        rec.inRaid = false;
        rec.group.visible = false;
      }
      this.clearProxies();
    }
  },

  clearProxies() {
    for (const id of [...this.proxies.keys()]) this.removeProxy(id);
  },

  removeProxy(netId) {
    const b = this.proxies.get(netId);
    if (!b) return;
    b.removeFromScene();
    this.proxies.delete(netId);
  },

  /* ---------------- 人机代理 ---------------- */
  applyBots(list) {
    const seen = new Set();
    for (const b of list) {
      seen.add(b.i);
      let proxy = this.proxies.get(b.i);
      if (!proxy) {
        proxy = new Bot(this.world, [b.x, b.z]);
        proxy.netId = b.i;
        proxy.proxy = true;
        proxy.netPos = new THREE.Vector3(b.x, 0, b.z);
        proxy.addTo(this.scene);
        this.proxies.set(b.i, proxy);
        if (this.onProxyBot) this.onProxyBot(proxy);
      }
      if (proxy.dead) continue;
      proxy.netPos.set(b.x, 0, b.z);
      proxy.yaw = b.yaw;
      proxy.hp = b.hp;
      if (b.d) {
        proxy.hp = 0;
        proxy.dead = true;
        proxy.deadT = 0;
      }
    }
    for (const [id, proxy] of [...this.proxies]) {
      if (!seen.has(id)) {
        this.removeProxy(id);
        if (this.onProxyRemove) this.onProxyRemove(proxy);
      }
    }
  },

  /* ---------------- 每帧 ---------------- */
  update(dt) {
    // 远程玩家插值
    for (const rec of this.players.values()) {
      const alive = rec.inRaid && this.inRaid && !rec.dead;
      rec.group.visible = alive;
      if (!alive) continue;
      const k = Math.min(1, dt * 12);
      rec.pos.lerp(rec.target, k);
      rec.group.position.set(rec.pos.x, rec.pos.y, rec.pos.z);
      const dy = Math.atan2(Math.sin(rec.yaw - rec.group.rotation.y), Math.cos(rec.yaw - rec.group.rotation.y));
      rec.group.rotation.y += dy * Math.min(1, dt * 12);
    }

    if (!this.connected) {
      this.retryT += dt;
      if (this.retryT > 3 && (!this.ws || this.ws.readyState > 1)) {
        this.retryT = 0;
        this.connect();
      }
      return;
    }

    // 位置上报 20Hz
    this.stateT += dt;
    if (this.stateT >= 0.05) {
      this.stateT = 0;
      if (typeof state === 'string' && state === 'raid' && typeof player !== 'undefined' && player) {
        this.send({
          t: 'state',
          x: +player.pos.x.toFixed(2),
          y: +player.pos.y.toFixed(2),
          z: +player.pos.z.toFixed(2),
          yaw: +camera.rotation.y.toFixed(3),
          dead: !!(typeof Game !== 'undefined' && Game.playerDead),
          hp: Math.round(player.hp),
          inRaid: true,
          name: this.name || '指挥官',
          weapon: (typeof wdef !== 'undefined' && wdef) ? wdef.name : ''
        });
      } else {
        this.send({ t: 'state', x: 0, y: 0, z: 0, yaw: 0, dead: false, inRaid: false, hp: 100, name: this.name || '指挥官' });
      }
    }

    // 房主：人机快照 10Hz
    this.botsT += dt;
    if (this.host && this.botsT >= 0.1) {
      this.botsT = 0;
      if (typeof bots !== 'undefined' && bots.length) {
        const list = bots.map((b, i) => ({
          i: b.netId !== undefined ? b.netId : i,
          x: +b.pos.x.toFixed(2),
          z: +b.pos.z.toFixed(2),
          yaw: +b.yaw.toFixed(2),
          hp: Math.round(b.hp),
          d: b.dead ? 1 : 0
        }));
        this.send({ t: 'bots', b: list });
      }
    }
  }
};

/* ---------------- 远程玩家模型 ---------------- */
function makeAvatar(name) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';

  const cloth = new THREE.MeshStandardMaterial({ color: col(0x44626f), roughness: 0.9, metalness: 0.05 });
  const vest = new THREE.MeshStandardMaterial({ color: col(0x263c42), roughness: 0.82, metalness: 0.2 });
  const skin = new THREE.MeshStandardMaterial({ color: col(0xb08a68), roughness: 0.85 });
  const gunMat = new THREE.MeshStandardMaterial({ color: col(0x2b2f33), roughness: 0.55, metalness: 0.3 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), cloth);
  torso.position.y = 1.16;
  torso.castShadow = true;
  g.add(torso);

  const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.4), vest);
  vestMesh.position.y = 1.1;
  vestMesh.castShadow = true;
  g.add(vestMesh);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skin);
  head.position.y = 1.63;
  head.castShadow = true;
  g.add(head);

  const legGeo = new THREE.BoxGeometry(0.19, 0.84, 0.21);
  const legL = new THREE.Mesh(legGeo, cloth);
  legL.position.set(-0.16, 0.4, 0);
  legL.castShadow = true;
  g.add(legL);
  const legR = new THREE.Mesh(legGeo, cloth);
  legR.position.set(0.16, 0.4, 0);
  legR.castShadow = true;
  g.add(legR);

  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.6), gunMat);
  gun.position.set(0.22, 1.2, -0.28);
  gun.castShadow = true;
  g.add(gun);

  const label = makeNameSprite(name);
  label.position.y = 2.15;
  g.add(label);
  g.userData.label = label;

  return g;
}

function makeNameSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(8,12,16,0.55)';
  ctx.fillRect(0, 18, 256, 28);
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fe3c0';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false
  }));
  sp.scale.set(2.2, 0.55, 1);
  return sp;
}

function disposeGroup(g) {
  g.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      if (o.material && o.material.dispose) o.material.dispose();
    }
    if (o.isSprite && o.material) {
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
  });
}
