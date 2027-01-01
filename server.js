/* =====================================================================
 * server.js —— 局域网联机服务端（纯 Node，无任何依赖）
 *
 *   node server.js            默认端口 8123
 *   PORT=9000 node server.js  自定义端口
 *
 * 同时做两件事：
 *   1. 静态托管游戏文件（index.html / css / js / vendor）
 *   2. 在 /ws 提供 WebSocket 中转：玩家位置、人机快照、开枪、伤害、掉落
 * ===================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = process.env.PORT ? Number(process.env.PORT) : 8123;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8'
};

/* ---------------- 静态文件 ---------------- */
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404 ' + url);
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache'
    });
    fs.createReadStream(file).pipe(res);
  });
});

/* ---------------- WebSocket 工具 ---------------- */
function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.alloc(2);
    head[1] = len;
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[1] = 127;
    head.writeUInt32BE(0, 2);
    head.writeUInt32BE(len, 6);
  }
  head[0] = 0x81; // FIN + text
  return Buffer.concat([head, payload]);
}

/** 从缓冲区里尽量解析完整的帧，返回 [消息数组, 剩余缓冲] */
function decodeFrames(buf) {
  const out = [];
  let off = 0;
  while (off + 2 <= buf.length) {
    const b0 = buf[off];
    const b1 = buf[off + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) === 0x80;
    let len = b1 & 0x7f;
    let p = off + 2;
    if (len === 126) {
      if (p + 2 > buf.length) break;
      len = buf.readUInt16BE(p);
      p += 2;
    } else if (len === 127) {
      if (p + 8 > buf.length) break;
      len = Number(buf.readBigUInt64BE(p));
      p += 8;
    }
    if (len > 1 << 20) { out.push({ opcode: 8 }); off = buf.length; break; }
    const maskLen = masked ? 4 : 0;
    if (p + maskLen + len > buf.length) break;
    const mask = masked ? buf.slice(p, p + 4) : null;
    p += maskLen;
    const data = buf.slice(p, p + len);
    if (masked) for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
    p += len;
    out.push({ opcode, data });
    off = p;
  }
  return [out, buf.slice(off)];
}

/* ---------------- 房间状态 ---------------- */
let nextId = 1;
let hostId = null;
const clients = new Map();

const playerList = () => [...clients.values()].map((c) => ({
  id: c.id, name: c.name, host: c.id === hostId
}));

function sendTo(c, obj) {
  if (!c || c.socket.destroyed) return;
  try { c.socket.write(encodeFrame(JSON.stringify(obj))); } catch (e) { /* 忽略 */ }
}

function broadcast(obj, except) {
  const text = JSON.stringify(obj);
  for (const c of clients.values()) {
    if (c === except || c.socket.destroyed) continue;
    try { c.socket.write(encodeFrame(text)); } catch (e) { /* 忽略 */ }
  }
}

function electHost() {
  if (hostId && clients.has(hostId)) return;
  const first = clients.values().next().value;
  hostId = first ? first.id : null;
  if (hostId) broadcast({ t: 'host', id: hostId });
}

function addClient(socket) {
  const c = {
    id: nextId++,
    name: '玩家' + nextId,
    socket,
    state: null,
    buf: Buffer.alloc(0)
  };
  clients.set(c.id, c);
  if (!hostId) hostId = c.id;

  socket.on('data', (chunk) => {
    c.buf = Buffer.concat([c.buf, chunk]);
    const [frames, rest] = decodeFrames(c.buf);
    c.buf = rest;
    for (const f of frames) {
      if (f.opcode === 8) { socket.destroy(); return; }
      if (f.opcode === 9) {
        // ping → pong
        const head = Buffer.from([0x8a, f.data.length]);
        try { socket.write(Buffer.concat([head, f.data])); } catch (e) { /* 忽略 */ }
        continue;
      }
      if (f.opcode !== 1 && f.opcode !== 2) continue;
      let m;
      try { m = JSON.parse(f.data.toString('utf8')); } catch (e) { continue; }
      try { onMessage(c, m); } catch (e) { /* 单条消息出错不影响服务 */ }
    }
  });

  socket.on('error', () => socket.destroy());
  socket.on('close', () => {
    clients.delete(c.id);
    broadcast({ t: 'leave', id: c.id });
    electHost();
  });
}

function onMessage(c, m) {
  switch (m.t) {
    case 'join': {
      c.name = String(m.name || '玩家').slice(0, 12);
      c.sid = String(m.sid || '').slice(0, 40);
      // 同一页面刷新留下的旧连接：直接顶掉，避免出现幽灵玩家
      if (c.sid) {
        for (const other of [...clients.values()]) {
          if (other !== c && other.sid === c.sid) {
            clients.delete(other.id);
            try { other.socket.destroy(); } catch (e) { /* 忽略 */ }
            broadcast({ t: 'leave', id: other.id }, c);
          }
        }
      }
      sendTo(c, { t: 'welcome', id: c.id, host: hostId, players: playerList().filter((p) => p.id !== c.id) });
      broadcast({ t: 'join', id: c.id, name: c.name }, c);
      if (c.id === hostId) sendTo(c, { t: 'host', id: hostId });
      break;
    }
    case 'state':
      c.state = m;
      break;
    case 'shot':
      broadcast({ t: 'shot', id: c.id, o: m.o, e: m.e }, c);
      break;
    case 'bots':
      if (c.id === hostId) broadcast({ t: 'bots', b: m.b }, c);
      break;
    case 'dmg': {
      const host = clients.get(hostId);
      if (host && host !== c) sendTo(host, { t: 'dmg', from: c.id, bot: m.bot, dmg: m.dmg, head: m.head });
      break;
    }
    case 'botHit': {
      const target = clients.get(m.to);
      if (target) sendTo(target, { t: 'botHit', dmg: m.dmg, from: c.id });
      break;
    }
    case 'crate':
      broadcast({ t: 'crate', x: m.x, z: m.z, tier: m.tier }, c);
      break;
    default:
      break;
  }
}

server.on('upgrade', (req, socket) => {
  socket.on('error', () => socket.destroy());
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  try {
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
    );
  } catch (e) {
    socket.destroy();
    return;
  }
  socket.setNoDelay(true);
  addClient(socket);
});

process.on('uncaughtException', (e) => {
  console.error('[服务端异常]', e && e.message ? e.message : e);
});

server.on('error', (e) => {
  if (e && e.code === 'EADDRINUSE') {
    console.error('[错误] 端口 ' + PORT + ' 已被占用。');
    console.error('       关掉占用它的程序，或换个端口启动：set PORT=9000 ^&^& start-server.bat');
  } else {
    console.error('[错误]', e && e.message ? e.message : e);
  }
  process.exit(1);
});

/* ---------------- 广播循环 ---------------- */
setInterval(() => {
  if (!clients.size) return;
  const players = [];
  for (const c of clients.values()) {
    if (!c.state) continue;
    players.push({ id: c.id, ...c.state });
  }
  if (!players.length) return;
  broadcast({ t: 'snap', players });
}, 66);

setInterval(() => {
  for (const c of [...clients.values()]) {
    if (c.socket.destroyed || !c.socket.writable) {
      clients.delete(c.id);
      broadcast({ t: 'leave', id: c.id });
      electHost();
      continue;
    }
    try { c.socket.write(Buffer.from([0x89, 0x00])); } catch (e) { /* 忽略 */ }
  }
}, 20000);

server.listen(PORT, () => {
  const nets = require('os').networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family === 'IPv4' && !ni.internal) ips.push(ni.address);
    }
  }
  console.log('灰区行动 · 联机服务已启动');
  console.log('  本机：   http://localhost:' + PORT);
  ips.forEach((ip) => console.log('  局域网： http://' + ip + ':' + PORT));
  console.log('同一 WiFi 下的玩家打开局域网地址即可加入，先进的人负责跑人机。');
});
