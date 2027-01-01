/* =====================================================================
 * world.js —— 灰区地图（280×280）：厂房、车库、集装箱区、掩体、物资箱、撤离点
 * ===================================================================== */

function buildWorld(scene) {
  const W = {
    solids: [],      // 参与子弹射线检测的网格
    colliders: [],   // AABB 碰撞盒
    crates: [],      // 物资箱
    markers: [],     // 需要上下浮动的发光标记
    anim: {},
    playerSpawn: new THREE.Vector3(0, 0, 122),
    extraction: { pos: new THREE.Vector3(-104, 0, -112), radius: 7 },
    bounds: 138,
    botSpawns: [
      [-80, 45], [-60, 34], [-88, 50], [80, -8], [72, -4],
      [26, -88], [14, -94], [-100, -66], [14, 66], [-40, 96],
      [60, 30], [0, -20], [-60, -30], [100, 20], [50, -70], [-40, -110],
      [86, 88], [100, -80], [-112, 92], [-64, -84],
      [24, -56], [122, 62], [-54, 110], [-120, -25], [10, -128]
    ],
    patrolPoints: [
      [-80, 45], [-60, 34], [-88, 50], [-52, 46],
      [80, -8], [72, -4], [86, -12], [26, -88], [14, -94], [36, -82],
      [-100, -66], [-96, -70], [0, 110], [10, 88], [-10, 68], [2, 46],
      [-20, 28], [10, 10], [-24, -6], [4, -26], [30, 28], [46, 48],
      [58, 64], [72, 84], [94, 100], [112, 60], [100, 18], [88, -2],
      [-40, 94], [-30, 68], [-52, 50], [-72, 18], [-92, -2], [-112, -24],
      [-122, -52], [-110, -92], [-88, -112], [-58, -100], [-28, -72],
      [0, -58], [22, -38], [42, -18], [62, -38], [82, -70], [102, -100],
      [58, -112], [28, -122], [-8, -108], [-30, 124], [30, 124],
      [-112, 92], [-118, 98], [-115, 20], [-108, 15],
      [86, 88], [78, 92], [96, 82], [100, -80], [92, -86], [108, -74],
      [-16, -38], [27, 72], [20, 74], [-64, -84], [-68, -88],
      [120, 20], [40, -125], [-80, 120], [128, 40], [-20, 105], [-120, 60],
      [20, -56], [30, -52], [114, 50], [122, 60], [-56, -8], [-46, -126],
      [110, -12], [126, 66], [10, -128], [24, -62], [-30, 108], [-90, 112],
      [32, -64], [-64, 112], [-126, -22], [-84, 112]
    ]
  };

  /* ---------------- 贴图与材质 ---------------- */
  const texGround = concreteTexture();
  texGround.repeat.set(80, 80);
  const texMarker = glowTexture();

  W.tex = { marker: texMarker, helipad: helipadTexture() };

  W.mat = {
    ground: new THREE.MeshStandardMaterial({ map: texGround, roughness: 0.98, metalness: 0, color: col(0xb4b7b0) }),
    concrete: new THREE.MeshStandardMaterial({ map: wallTexture('#8f918a'), roughness: 0.94, metalness: 0, color: col(0xc6c8c2) }),
    concreteDark: new THREE.MeshStandardMaterial({ map: wallTexture('#626a6f'), roughness: 0.93, metalness: 0.02, color: col(0xbfc3c6) }),
    roof: new THREE.MeshStandardMaterial({ map: wallTexture('#787f84'), color: col(0xb6bcc0), roughness: 0.92, metalness: 0.05 }),
    metalDark: new THREE.MeshStandardMaterial({ map: metalTexture('#4a5459', 1.2), roughness: 0.62, metalness: 0.22 }),
    containerA: new THREE.MeshStandardMaterial({ map: metalTexture('#2f5a6b', 1.1), roughness: 0.7, metalness: 0.18 }),
    containerB: new THREE.MeshStandardMaterial({ map: metalTexture('#6a4433', 1.5), roughness: 0.75, metalness: 0.16 }),
    containerC: new THREE.MeshStandardMaterial({ map: metalTexture('#4c5a3f', 1.2), roughness: 0.72, metalness: 0.16 }),
    woodCrate: new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.92, metalness: 0, color: col(0xe6dccd) }),
    milCrate: new THREE.MeshStandardMaterial({ map: metalTexture('#49563f', 0.8), roughness: 0.72, metalness: 0.18 }),
    barrier: new THREE.MeshStandardMaterial({ map: wallTexture('#94958d'), roughness: 0.96, metalness: 0, color: col(0xd5d7d0) }),
    skyline: new THREE.MeshStandardMaterial({ color: col(0x7d8a96), roughness: 1, metalness: 0 })
  };

  /* ---------------- 天空 / 雾 / 光照 ---------------- */
  scene.fog = new THREE.Fog(col(0xb0bdca), 95, 430);
  scene.background = col(0xb0bdca);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x4e719c) },
      bottomColor: { value: new THREE.Color(0xd6dfe6) }
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y * 1.7 + 0.32, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.85)), 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 18), skyMat);
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0x9db8d0, 0x4a463f, 0.58));

  const sun = new THREE.DirectionalLight(0xfff0d6, 1.15);
  sun.position.set(58, 92, 44);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // 阴影相机跟随玩家，保持近处阴影清晰
  sun.shadow.camera.left = -62;
  sun.shadow.camera.right = 62;
  sun.shadow.camera.top = 62;
  sun.shadow.camera.bottom = -62;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 240;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  W.anim.sun = sun;

  const fill = new THREE.DirectionalLight(0x9fbfe0, 0.16);
  fill.position.set(-60, 40, -50);
  scene.add(fill);

  /* ---------------- 基础构件 ---------------- */
  function box(w, h, d, mat, x, y, z, opts) {
    opts = opts || {};
    const collider = opts.collider !== false;
    const solid = opts.solid !== false;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    scene.add(mesh);
    if (solid) W.solids.push(mesh);
    if (collider) {
      W.colliders.push({
        minX: x - w / 2, maxX: x + w / 2,
        minY: y, maxY: y + h,
        minZ: z - d / 2, maxZ: z + d / 2
      });
    }
    return mesh;
  }

  function barrel(x, z) {
    const g = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12),
      Math.random() < 0.5 ? W.mat.containerB : W.mat.containerC
    );
    g.position.set(x, 0.53, z);
    g.castShadow = true;
    g.receiveShadow = true;
    scene.add(g);
    W.solids.push(g);
    W.colliders.push({ minX: x - 0.4, maxX: x + 0.4, minY: 0, maxY: 1.05, minZ: z - 0.4, maxZ: z + 0.4 });
    return g;
  }

  function container(x, z, alongX, y, mat) {
    const w = alongX ? 12 : 2.7;
    const d = alongX ? 2.7 : 12;
    const m = box(w, 2.7, d, mat || W.mat.containerA, x, y || 0, z, { solid: true });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.14, d + 0.06), W.mat.metalDark);
    trim.position.set(x, (y || 0) + 2.7, z);
    trim.castShadow = true;
    scene.add(trim);
    return m;
  }

  // 室内顶灯：灯管 + 点光源（intensity 为 0 时只放灯管，节省光源数量）
  function ceilingLamp(x, y, z, intensity, dist) {
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.12, 0.55),
      new THREE.MeshBasicMaterial({ color: 0xfff2d6 })
    );
    fixture.position.set(x, y, z);
    scene.add(fixture);
    if (!intensity) return null;
    const pl = new THREE.PointLight(0xffe3bd, intensity, dist || 42, 2);
    pl.position.set(x, y - 0.4, z);
    scene.add(pl);
    return pl;
  }

  // 简易建筑：四周外墙 + 单门洞 + 屋顶 + 灯管（不额外占光源）
  function shed(x1, z1, x2, z2, h, door, doorW) {
    const t = 1;
    const w = x2 - x1, d = z2 - z1;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const dw = doorW || 5;
    const wallNS = (z, side) => {
      if (door === side) {
        const seg = (w - dw) / 2;
        box(seg, h, t, W.mat.concrete, x1 + seg / 2, 0, z);
        box(seg, h, t, W.mat.concrete, x2 - seg / 2, 0, z);
      } else {
        box(w, h, t, W.mat.concrete, cx, 0, z);
      }
    };
    const wallEW = (x, side) => {
      if (door === side) {
        const seg = (d - dw) / 2;
        box(t, h, seg, W.mat.concrete, x, 0, z1 + seg / 2);
        box(t, h, seg, W.mat.concrete, x, 0, z2 - seg / 2);
      } else {
        box(t, h, d, W.mat.concrete, x, 0, cz);
      }
    };
    wallNS(z1, 'n');
    wallNS(z2, 's');
    wallEW(x1, 'w');
    wallEW(x2, 'e');
    box(w + 1, 0.45, d + 1, W.mat.roof, cx, h, cz);
    ceilingLamp(cx, h - 0.4, cz, 0, 0);
  }

  // 外部楼梯：台阶从地面升到 steps*rise 高度
  function stair(axis, dir, x, z, steps, rise, run, width, y0) {
    const baseY = y0 || 0;
    for (let i = 0; i < steps; i++) {
      const h = rise * (i + 1);
      const t = run * (i + 0.5);
      if (axis === 'x') {
        box(run, h, width, W.mat.concreteDark, x + dir * t, baseY, z);
      } else {
        box(width, h, run, W.mat.concreteDark, x, baseY, z + dir * t);
      }
    }
  }

  /* ---------------- 地面 ---------------- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), W.mat.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  W.solids.push(ground);

  // 十字主干道
  const roadMat = new THREE.MeshStandardMaterial({ color: col(0x44484a), roughness: 0.95 });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(20, 300), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.015, 0);
  roadNS.receiveShadow = true;
  scene.add(roadNS);

  const roadEWL = new THREE.Mesh(new THREE.PlaneGeometry(130, 14), roadMat);
  roadEWL.rotation.x = -Math.PI / 2;
  roadEWL.position.set(-75, 0.014, 0);
  roadEWL.receiveShadow = true;
  scene.add(roadEWL);

  const roadEWR = new THREE.Mesh(new THREE.PlaneGeometry(130, 14), roadMat);
  roadEWR.rotation.x = -Math.PI / 2;
  roadEWR.position.set(75, 0.014, 0);
  roadEWR.receiveShadow = true;
  scene.add(roadEWR);

  /* ---------------- 外围围墙 ---------------- */
  box(284, 8, 1.6, W.mat.concreteDark, 0, 0, -141);
  box(284, 8, 1.6, W.mat.concreteDark, 0, 0, 141);
  box(1.6, 8, 284, W.mat.concreteDark, -141, 0, 0);
  box(1.6, 8, 284, W.mat.concreteDark, 141, 0, 0);

  // 四角岗楼
  [[-138, -138], [138, -138], [-138, 138], [138, 138]].forEach(([x, z]) => {
    box(8, 10, 8, W.mat.concrete, x, 0, z);
    box(9.4, 0.5, 9.4, W.mat.roof, x, 10, z, { collider: false });
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc06a })
    );
    lamp.position.set(x, 11, z);
    scene.add(lamp);
  });

  // 瞭望塔（地标）
  [[112, 108], [-118, 104]].forEach(([x, z]) => {
    box(6, 8, 6, W.mat.concrete, x, 0, z);
    box(7.2, 0.5, 7.2, W.mat.roof, x, 8, z, { collider: false });
  });

  /* ---------------- 远景城市剪影 ---------------- */
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * PI2 + rand(-0.05, 0.05);
    const dist = rand(185, 285);
    const h = rand(16, 62);
    const w = rand(12, 26);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, rand(12, 26)), W.mat.skyline);
    b.position.set(Math.cos(a) * dist, h / 2, Math.sin(a) * dist);
    b.rotation.y = rand(0, PI2);
    scene.add(b);
  }

  /* ---------------- A 号厂房（西南，大型） ---------------- */
  // x[-95,-49] z[28,56] 高 7.5
  box(1, 7.5, 28, W.mat.concrete, -94.5, 0, 42);
  box(46, 7.5, 1, W.mat.concrete, -72, 0, 28.5);
  box(17, 7.5, 1, W.mat.concrete, -86.5, 0, 55.5);      // 南墙西段（门在 x -78~-70）
  box(21, 7.5, 1, W.mat.concrete, -59.5, 0, 55.5);      // 南墙东段
  box(1, 7.5, 10, W.mat.concrete, -49.5, 0, 33);        // 东墙北段（门在 z 38~46）
  box(1, 7.5, 10, W.mat.concrete, -49.5, 0, 51);        // 东墙南段
  box(47, 0.5, 29, W.mat.roof, -72, 7.5, 42);

  // 厂房内隔断与货架
  box(1, 4, 12, W.mat.concreteDark, -66, 0, 34);
  box(20, 2.6, 1, W.mat.metalDark, -84, 0, 44);
  box(20, 0.16, 1.4, W.mat.metalDark, -84, 2.6, 44);
  box(1, 2.6, 10, W.mat.metalDark, -56, 0, 46);
  box(0.16, 1.4, 10, W.mat.metalDark, -56, 2.6, 46);

  ceilingLamp(-86, 7.0, 36, 2.1, 46);
  ceilingLamp(-72, 7.0, 46, 2.1, 46);
  ceilingLamp(-58, 7.0, 36, 0, 0);

  // 二层夹层平台（北侧，高 3.75）+ 内部楼梯
  box(44, 0.25, 8.5, W.mat.metalDark, -72, 3.5, 33.25);
  for (const px of [-90, -78, -70, -58]) {
    box(0.35, 3.5, 0.35, W.mat.metalDark, px, 0, 35);
  }
  box(38, 0.9, 0.15, W.mat.metalDark, -75, 3.75, 37.4);   // 护栏（西段）
  box(1.4, 0.9, 0.15, W.mat.metalDark, -50.7, 3.75, 37.4); // 护栏（东段）
  stair('z', -1, -53, 42.5, 10, 0.375, 0.5, 3);

  /* ---------------- B 号仓库（东侧） ---------------- */
  // x[68,92] z[-18,2] 高 5.5
  box(1, 5.5, 6, W.mat.concrete, 68.5, 0, -15);
  box(1, 5.5, 6, W.mat.concrete, 68.5, 0, -1);
  box(24, 5.5, 1, W.mat.concrete, 80, 0, -17.5);
  box(1, 5.5, 20, W.mat.concrete, 91.5, 0, -8);
  box(8, 5.5, 1, W.mat.concrete, 72, 0, 1.5);
  box(8, 5.5, 1, W.mat.concrete, 88, 0, 1.5);
  box(25, 0.5, 21, W.mat.roof, 80, 5.5, -8);

  ceilingLamp(80, 5.0, -8, 1.9, 36);

  // 屋顶：东侧外部楼梯 + 掩体
  stair('x', -1, 100, -8, 15, 0.4, 0.5, 2.2);
  box(3.5, 1.0, 0.8, W.mat.barrier, 84, 6.0, -14);
  box(0.8, 1.0, 3.5, W.mat.barrier, 74, 6.0, 0.5);
  box(2.4, 0.6, 0.3, W.mat.barrier, 80, 6.0, 2.0);

  /* ---------------- C 号车库（北侧，大型） ---------------- */
  // x[9,43] z[-100,-76] 高 6
  box(11, 6, 1, W.mat.concrete, 14.5, 0, -75.5);        // 南墙西段（门 x 20~28）
  box(15, 6, 1, W.mat.concrete, 35.5, 0, -75.5);
  box(19, 6, 1, W.mat.concrete, 18.5, 0, -99.5);        // 北墙西段（门 x 28~36）
  box(7, 6, 1, W.mat.concrete, 39.5, 0, -99.5);
  box(1, 6, 24, W.mat.concrete, 9.5, 0, -88);
  box(1, 6, 24, W.mat.concrete, 42.5, 0, -88);
  box(35, 0.5, 25, W.mat.roof, 26, 6, -88);

  box(1, 3, 10, W.mat.metalDark, 20, 0, -92);
  box(10, 3, 1, W.mat.metalDark, 34, 0, -80);

  ceilingLamp(18, 5.5, -92, 2.0, 40);
  ceilingLamp(34, 5.5, -82, 0, 0);

  // 屋顶：南侧外部楼梯 + 掩体
  stair('z', -1, 36, -68, 17, 0.382, 0.5, 2.4);
  box(3.5, 1.0, 0.8, W.mat.barrier, 20, 6.5, -90);
  box(0.8, 1.0, 3.5, W.mat.barrier, 40, 6.5, -95);

  /* ---------------- D 号小屋（西北） ---------------- */
  // x[-108,-92] z[-74,-58] 高 4
  box(16, 4, 1, W.mat.concrete, -100, 0, -73.5);
  box(5, 4, 1, W.mat.concrete, -105.5, 0, -58.5);
  box(5, 4, 1, W.mat.concrete, -94.5, 0, -58.5);
  box(1, 4, 16, W.mat.concrete, -107.5, 0, -66);
  box(1, 4, 16, W.mat.concrete, -91.5, 0, -66);
  box(17, 0.4, 17, W.mat.roof, -100, 4, -66);

  ceilingLamp(-100, 3.5, -66, 1.7, 26);

  /* ---------------- E 号货仓（西南角） ---------------- */
  // x[-126,-98] z[80,104] 高 6，东侧开门
  box(1, 6, 24, W.mat.concrete, -125.5, 0, 92);
  box(28, 6, 1, W.mat.concrete, -112, 0, 80.5);
  box(28, 6, 1, W.mat.concrete, -112, 0, 103.5);
  box(1, 6, 6, W.mat.concrete, -97.5, 0, 83);
  box(1, 6, 10, W.mat.concrete, -97.5, 0, 99);
  box(29, 0.5, 25, W.mat.roof, -112, 6, 92);
  box(12, 2.4, 1, W.mat.metalDark, -118, 0, 96);
  ceilingLamp(-112, 5.6, 92, 2.0, 40);

  /* ---------------- F 号办公楼（西侧） ---------------- */
  // x[-127,-103] z[10,30] 高 5，东侧开门
  box(1, 5, 20, W.mat.concrete, -126.5, 0, 20);
  box(24, 5, 1, W.mat.concrete, -115, 0, 10.5);
  box(24, 5, 1, W.mat.concrete, -115, 0, 29.5);
  box(1, 5, 6, W.mat.concrete, -102.5, 0, 13);
  box(1, 5, 6, W.mat.concrete, -102.5, 0, 27);
  box(25, 0.4, 21, W.mat.roof, -115, 5, 20);
  box(10, 1.2, 1, W.mat.metalDark, -120, 0, 25);
  ceilingLamp(-115, 4.6, 20, 1.8, 34);

  /* ---------------- G 号仓库（东南） ---------------- */
  // x[70,102] z[76,100] 高 5.5，南侧开门
  box(10, 5.5, 1, W.mat.concrete, 75, 0, 75.5);
  box(14, 5.5, 1, W.mat.concrete, 95, 0, 75.5);
  box(32, 5.5, 1, W.mat.concrete, 86, 0, 99.5);
  box(1, 5.5, 24, W.mat.concrete, 69.5, 0, 88);
  box(1, 5.5, 24, W.mat.concrete, 101.5, 0, 88);
  box(33, 0.5, 25, W.mat.roof, 86, 5.5, 88);
  box(1, 2.6, 12, W.mat.metalDark, 82, 0, 90);
  ceilingLamp(86, 5.1, 88, 2.0, 40);

  // 屋顶：西侧外部楼梯 + 掩体
  stair('x', 1, 62, 88, 15, 0.4, 0.5, 2.2);
  box(3.5, 1.0, 0.8, W.mat.barrier, 80, 6.0, 96);
  box(0.8, 1.0, 3.5, W.mat.barrier, 98, 6.0, 84);

  /* ---------------- H 号厂房（东北） ---------------- */
  // x[86,114] z[-92,-68] 高 6，西侧开门
  box(28, 6, 1, W.mat.concrete, 100, 0, -91.5);
  box(28, 6, 1, W.mat.concrete, 100, 0, -67.5);
  box(1, 6, 24, W.mat.concrete, 113.5, 0, -80);
  box(1, 6, 8, W.mat.concrete, 86.5, 0, -88);
  box(1, 6, 8, W.mat.concrete, 86.5, 0, -72);
  box(29, 0.5, 25, W.mat.roof, 100, 6, -80);
  box(1, 2.6, 14, W.mat.metalDark, 108, 0, -84);
  ceilingLamp(100, 5.6, -80, 2.0, 40);

  // 屋顶：南侧外部楼梯 + 掩体
  stair('z', -1, 94, -59, 17, 0.382, 0.5, 2.4);
  box(3.5, 1.0, 0.8, W.mat.barrier, 95, 6.5, -88);
  box(0.8, 1.0, 3.5, W.mat.barrier, 108, 6.5, -72);

  /* ---------------- I 号哨所（中北） ---------------- */
  // x[-22,-10] z[-43,-33] 高 4，南侧开门
  box(1, 4, 10, W.mat.concrete, -21.5, 0, -38);
  box(1, 4, 10, W.mat.concrete, -9.5, 0, -38);
  box(13, 4, 1, W.mat.concrete, -16, 0, -42.5);
  box(3, 4, 1, W.mat.concrete, -20.5, 0, -32.5);
  box(3, 4, 1, W.mat.concrete, -11.5, 0, -32.5);
  box(13, 0.4, 11, W.mat.roof, -16, 4, -38);
  ceilingLamp(-16, 3.6, -38, 0, 0);

  /* ---------------- J 号长棚（南侧） ---------------- */
  // x[14,40] z[66,78] 高 4，南侧开门
  box(1, 4, 12, W.mat.concrete, 14.5, 0, 72);
  box(1, 4, 12, W.mat.concrete, 39.5, 0, 72);
  box(27, 4, 1, W.mat.concrete, 27, 0, 77.5);
  box(8, 4, 1, W.mat.concrete, 18, 0, 65.5);
  box(8, 4, 1, W.mat.concrete, 36, 0, 65.5);
  box(27, 0.4, 13, W.mat.roof, 27, 4, 72);
  ceilingLamp(27, 3.6, 72, 1.6, 22);

  // 屋顶：北侧外部楼梯 + 掩体
  stair('z', -1, 27, 84, 11, 0.4, 0.5, 2.4);
  box(3.0, 0.9, 0.8, W.mat.barrier, 20, 4.4, 76);

  /* ---------------- K 号碉楼（西北） ---------------- */
  // x[-72,-56] z[-92,-76] 高 5，东侧开门
  box(1, 5, 16, W.mat.concrete, -71.5, 0, -84);
  box(17, 5, 1, W.mat.concrete, -64, 0, -91.5);
  box(17, 5, 1, W.mat.concrete, -64, 0, -75.5);
  box(1, 5, 6, W.mat.concrete, -55.5, 0, -89);
  box(1, 5, 4, W.mat.concrete, -55.5, 0, -78);
  box(17, 0.4, 17, W.mat.roof, -64, 5, -84);
  ceilingLamp(-64, 4.6, -84, 0, 0);

  /* ---------------- L ~ W 号建筑群 ---------------- */
  shed(12, -64, 36, -48, 4.5, 'n');          // L 宿舍楼
  shed(104, 44, 128, 66, 5, 'w');            // M 五金库
  shed(-70, 106, -46, 126, 4, 'e');          // N 南货棚
  shed(-60, -16, -42, 2, 4.5, 's');          // O 修车棚
  shed(-52, -132, -30, -118, 4, 'e');        // P 北小仓
  shed(-132, -34, -112, -16, 5, 'e');        // Q 西仓库
  shed(104, -26, 126, -6, 5.5, 'n');         // R 东办公楼
  shed(116, 58, 134, 76, 4.5, 'w');          // S 东仓库
  shed(2, -136, 28, -118, 5, 's');           // T 北厂房
  shed(-38, 100, -18, 118, 4, 'w');          // U 南小屋
  shed(-96, 104, -74, 120, 4.5, 's');        // V 西货仓
  shed(24, -72, 38, -58, 4, 'w');            // W 东小屋

  /* ---------------- 集装箱区 ---------------- */
  container(4, 92, true, 0, W.mat.containerA);
  container(4, 92, true, 2.7, W.mat.containerB);
  container(-30, 96, false, 0, W.mat.containerC);
  container(10, 52, true, 0, W.mat.containerB);
  container(46, 30, false, 0, W.mat.containerA);
  container(58, 60, true, 0, W.mat.containerC);
  container(-6, 8, false, 0, W.mat.containerA);
  container(14, -18, true, 0, W.mat.containerB);
  container(-34, -8, true, 0, W.mat.containerC);
  container(60, -46, false, 0, W.mat.containerB);
  container(104, -58, true, 0, W.mat.containerA);
  container(-70, -34, false, 0, W.mat.containerA);
  container(48, -110, true, 0, W.mat.containerC);
  container(-30, -110, false, 0, W.mat.containerB);

  /* ---------------- 水泥掩体 / 沙袋 ---------------- */
  const barrierSpots = [
    [-6, 112, 3.4, 1], [6, 108, 1, 3.4], [20, 96, 3.4, 1],
    [-20, 60, 3.4, 1], [-50, 70, 1, 3.4], [46, 82, 3.4, 1],
    [80, 50, 3.4, 1], [94, 30, 1, 3.4], [70, 20, 3.4, 1],
    [-20, 20, 3.4, 1], [-40, -20, 1, 3.4], [20, -40, 3.4, 1],
    [0, -70, 1, 3.4], [40, -60, 3.4, 1], [60, -80, 1, 3.4],
    [90, -60, 3.4, 1], [124, -90, 3.4, 1], [120, -30, 1, 3.4],
    [-70, -60, 3.4, 1], [-90, -40, 1, 3.4], [-120, -80, 3.4, 1],
    [-110, -122, 1, 3.4], [-70, -110, 3.4, 1], [-120, 40, 3.4, 1],
    [-60, 100, 3.4, 1], [40, 110, 3.4, 1], [-100, 20, 3.4, 1],
    [30, 84, 1, 3.4]
  ];
  barrierSpots.forEach(([x, z, w, d]) => {
    box(w, 1.1, d, W.mat.barrier, x, 0, z);
  });

  // 长矮墙：切断远距离视线，增加推进路线
  const wallSpots = [
    [-50, 20, 14, 0.8], [20, 86, 0.8, 12], [-100, 60, 12, 0.8],
    [90, -30, 0.8, 12], [-20, -110, 12, 0.8], [60, 100, 12, 0.8],
    [-70, -20, 0.8, 10], [30, -40, 10, 0.8]
  ];
  wallSpots.forEach(([x, z, w, d]) => {
    box(w, 2.2, d, W.mat.concrete, x, 0, z);
  });

  // 低矮货台（可跳上去）
  box(10, 0.6, 8, W.mat.concreteDark, 10, 0, 60);
  box(8, 1.2, 6, W.mat.concreteDark, 70, 0, 40);
  box(10, 0.6, 8, W.mat.concreteDark, -40, 0, -60);

  // 油桶
  [[0, 84], [2, 85], [-2, 83], [34, 20], [36, 22], [-52, 60], [-90, 20],
   [60, -20], [100, 80], [20, -60], [-20, -80], [80, -90], [-80, -100], [110, -10]]
    .forEach(([x, z]) => barrel(x, z));

  /* ---------------- 撤离点 ---------------- */
  buildExtraction(W, scene, box, texMarker);

  /* ---------------- 物资箱：不再预置，全部由击杀掉落 ---------------- */
  W.dropped = [];
  W.spawnCrate = (x, z, tier) => {
    const c = makeCrate(W, scene, x, z, tier);
    W.dropped.push(c);
    return c;
  };
  W.clearDropped = () => {
    for (const c of W.dropped) removeCrate(W, scene, c);
    W.dropped = [];
  };

  /* ---------------- 高密度街区（程序化填充，巷道 3–6 米） ---------------- */
  let seed = 0x5ea1c0de;
  const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const dense = [];

  const blockedBy = (x1, z1, x2, z2) => {
    for (const c of W.colliders) {
      if (c.maxY < 2.4) continue;   // 小道具（箱子/桶/矮墙）可以让建筑压过去
      if (x1 < c.maxX + 1.4 && x2 > c.minX - 1.4 && z1 < c.maxZ + 1.4 && z2 > c.minZ - 1.4) return true;
    }
    return false;
  };

  const zoneClear = (x1, z1, x2, z2) => {
    if (x2 > -13 && x1 < 13) return false;                       // 纵向主干道
    if (z2 > -13 && z1 < 13) return false;                       // 横向主干道
    if (x1 < -134 || x2 > 134 || z1 < -134 || z2 > 134) return false;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    if (Math.hypot(mx, mz - 122) < 20) return false;             // 出生点留空地
    if (Math.hypot(mx + 104, mz + 112) < 18) return false;       // 撤离点留空地
    if (dense.some((r) => x1 < r.x2 + 1.2 && x2 > r.x1 - 1.2 && z1 < r.z2 + 1.2 && z2 > r.z1 - 1.2)) return false;
    return !blockedBy(x1, z1, x2, z2);
  };

  for (let gx = -128; gx <= 128; gx += 22) {
    for (let gz = -128; gz <= 128; gz += 22) {
      if (rnd() > 0.92) continue;
      const w = 14 + rnd() * 5;
      const d = 14 + rnd() * 5;
      const x1 = Math.round(gx - w / 2 + (rnd() - 0.5) * 2);
      const x2 = Math.round(x1 + w);
      const z1 = Math.round(gz - d / 2 + (rnd() - 0.5) * 2);
      const z2 = Math.round(z1 + d);
      if (!zoneClear(x1, z1, x2, z2)) continue;
      const h = 3.6 + rnd() * 2.8;
      const door = ['n', 's', 'w', 'e'][Math.floor(rnd() * 4)];
      shed(x1, z1, x2, z2, h, door, 4 + rnd() * 1.5);
      dense.push({ x1, z1, x2, z2 });
    }
  }

  // 清理被新建筑墙体压住的人机出生点/巡逻点
  const insideWall = (x, z) => W.colliders.some((c) => c.maxY > 2.0 && c.minY < 1.2 &&
    x > c.minX - 0.6 && x < c.maxX + 0.6 && z > c.minZ - 0.6 && z < c.maxZ + 0.6);
  W.botSpawns = W.botSpawns.filter((p) => !insideWall(p[0], p[1]));
  W.patrolPoints = W.patrolPoints.filter((p) => !insideWall(p[0], p[1]));

  // 地图（M 键）用的建筑轮廓
  W.mapRects = [
    { id: 'A', name: '厂房', x1: -95, z1: 28, x2: -49, z2: 56 },
    { id: 'B', name: '仓库', x1: 68, z1: -18, x2: 92, z2: 2 },
    { id: 'C', name: '车库', x1: 9, z1: -100, x2: 43, z2: -76 },
    { id: 'D', name: '小屋', x1: -108, z1: -74, x2: -92, z2: -58 },
    { id: 'E', name: '货仓', x1: -126, z1: 80, x2: -98, z2: 104 },
    { id: 'F', name: '办公楼', x1: -127, z1: 10, x2: -103, z2: 30 },
    { id: 'G', name: '仓库', x1: 70, z1: 76, x2: 102, z2: 100 },
    { id: 'H', name: '厂房', x1: 86, z1: -92, x2: 114, z2: -68 },
    { id: 'I', name: '哨所', x1: -22, z1: -43, x2: -10, z2: -33 },
    { id: 'J', name: '长棚', x1: 14, z1: 66, x2: 40, z2: 78 },
    { id: 'K', name: '碉楼', x1: -72, z1: -92, x2: -56, z2: -76 },
    { id: 'L', name: '宿舍', x1: 12, z1: -64, x2: 36, z2: -48 },
    { id: 'M', name: '五金库', x1: 104, z1: 44, x2: 128, z2: 66 },
    { id: 'N', name: '货棚', x1: -70, z1: 106, x2: -46, z2: 126 },
    { id: 'O', name: '修车棚', x1: -60, z1: -16, x2: -42, z2: 2 },
    { id: 'P', name: '小仓', x1: -52, z1: -132, x2: -30, z2: -118 },
    { id: 'Q', name: '西仓', x1: -132, z1: -34, x2: -112, z2: -16 },
    { id: 'R', name: '东楼', x1: 104, z1: -26, x2: 126, z2: -6 },
    { id: 'S', name: '东仓', x1: 116, z1: 58, x2: 134, z2: 76 },
    { id: 'T', name: '北厂', x1: 2, z1: -136, x2: 28, z2: -118 },
    { id: 'U', name: '南屋', x1: -38, z1: 100, x2: -18, z2: 118 },
    { id: 'V', name: '西货', x1: -96, z1: 104, x2: -74, z2: 120 },
    { id: 'W', name: '东屋', x1: 24, z1: -72, x2: 38, z2: -58 }
  ];
  // 程序化街区也进地图（不带编号）
  dense.forEach((r) => W.mapRects.push({ id: '', name: '', x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z2 }));

  return W;
}

/* ==================== 撤离点 ==================== */
function buildExtraction(W, scene, box, texMarker) {
  const p = W.extraction.pos;
  const r = W.extraction.radius;

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(r, 48),
    new THREE.MeshBasicMaterial({ map: W.tex.helipad, transparent: true, opacity: 0.9, depthWrite: false })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(p.x, 0.03, p.z);
  scene.add(pad);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.28, r + 0.06, 72),
    new THREE.MeshBasicMaterial({
      color: 0x5fe39a, transparent: true, opacity: 0.6,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(p.x, 0.06, p.z);
  scene.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.62, r * 0.92, 30, 28, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x54ffab, transparent: true, opacity: 0.075,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    })
  );
  beam.position.set(p.x, 15, p.z);
  scene.add(beam);

  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    map: textSprite('撤 离 点', 'LZ - ALPHA'), transparent: true, depthWrite: false
  }));
  label.scale.set(10, 2.5, 1);
  label.position.set(p.x, 6.6, p.z);
  scene.add(label);

  const lights = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const lx = p.x + Math.cos(a) * (r + 1.8);
    const lz = p.z + Math.sin(a) * (r + 1.8);
    box(0.24, 2.3, 0.24, W.mat.metalDark, lx, 0, lz, { solid: false });
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x7dffc0 })
    );
    bulb.position.set(lx, 2.42, lz);
    scene.add(bulb);
    lights.push(bulb);
  }

  const pl = new THREE.PointLight(0x4dffa8, 1.4, 40, 2);
  pl.position.set(p.x, 3.2, p.z);
  scene.add(pl);

  W.anim.extraction = { ring, beam, label, lights, pl };
}

/* ==================== 物资箱 ==================== */
function makeCrate(W, scene, x, z, tier, baseY) {
  const y0 = baseY || 0;
  const group = new THREE.Group();
  group.position.set(x, y0, z);

  const bodyMat = tier === 2 ? W.mat.milCrate : W.mat.woodCrate;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 1.15), bodyMat);
  body.position.y = 0.425;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (const yy of [0.16, 0.64]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.29, 0.07, 1.19), W.mat.metalDark);
    band.position.y = yy;
    band.castShadow = true;
    group.add(band);
  }

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.85, -0.575);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 1.15), bodyMat);
  lid.position.set(0, 0.05, 0.575);
  lid.castShadow = true;
  lidPivot.add(lid);
  group.add(lidPivot);

  const marker = new THREE.Sprite(new THREE.SpriteMaterial({
    map: W.tex.marker,
    color: tier === 2 ? 0x8fd8ff : 0x9dffcf,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  marker.position.y = 1.75;
  marker.scale.set(0.55, 0.55, 1);
  group.add(marker);

  scene.add(group);

  const collider = {
    minX: x - 0.62, maxX: x + 0.62,
    minY: y0, maxY: y0 + 0.9,
    minZ: z - 0.58, maxZ: z + 0.58
  };
  W.colliders.push(collider);
  W.solids.push(body, lid);
  W.markers.push(marker);

  const crate = {
    group, lid: lidPivot, marker, body, collider,
    solids: [body, lid],
    pos: new THREE.Vector3(x, y0, z),
    tier: tier || 1,
    opened: false,
    label: tier === 2 ? '军用物资箱' : '木制物资箱'
  };
  W.crates.push(crate);
  return crate;
}

/** 从世界里移除一个箱子（击杀掉落的箱子在每局开始时清掉） */
function removeCrate(W, scene, crate) {
  scene.remove(crate.group);
  crate.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  let i = W.crates.indexOf(crate);
  if (i >= 0) W.crates.splice(i, 1);
  i = W.colliders.indexOf(crate.collider);
  if (i >= 0) W.colliders.splice(i, 1);
  i = W.markers.indexOf(crate.marker);
  if (i >= 0) W.markers.splice(i, 1);
  for (const s of crate.solids) {
    i = W.solids.indexOf(s);
    if (i >= 0) W.solids.splice(i, 1);
  }
}
