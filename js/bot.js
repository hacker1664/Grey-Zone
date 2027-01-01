/* =====================================================================
 * bot.js —— 人机 AI：巡逻 / 搜索 / 交战 / 阵亡
 * ===================================================================== */

const BOT_NAMES = ['游荡者', '拾荒者', '雇佣兵', '哨兵', '掠夺者'];

class Bot {
  constructor(world, spawnPos) {
    this.world = world;
    this.pos = new THREE.Vector3(spawnPos[0], 0, spawnPos[1]);
    this.yaw = rand(0, PI2);
    this.hp = 100;
    this.maxHp = 100;
    this.dead = false;
    this.deadT = 0;

    this.state = 'patrol';
    this.canSee = false;
    this.losTimer = rand(0, 0.25);
    this.lastSeen = -99;
    this.fireTimer = rand(0.8, 1.8);
    this.burst = randInt(1, 2);
    this.reaction = 0;
    this.alertPos = null;
    this.searchTimer = 0;
    this.waypoint = this.pickWaypoint();
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = rand(1.2, 3);
    this.moving = false;
    this.legPhase = rand(0, PI2);
    this.name = pick(BOT_NAMES);
    this.losRay = new THREE.Raycaster();
    this.losRay.far = 80;
    this._eye = new THREE.Vector3();

    this.build();
  }

  /* ---------------- 模型 ---------------- */
  build() {
    const clothColors = [0x5b656e, 0x606550, 0x63544a, 0x4f5c67];
    const cloth = new THREE.MeshStandardMaterial({ color: col(pick(clothColors)), roughness: 0.92, metalness: 0.05 });
    const vest = new THREE.MeshStandardMaterial({ color: col(0x353b41), roughness: 0.85, metalness: 0.2 });
    const skin = new THREE.MeshStandardMaterial({ color: col(0xb08a68), roughness: 0.85 });
    const helmet = new THREE.MeshStandardMaterial({ color: col(0x494f56), roughness: 0.6, metalness: 0.35 });
    const gunMat = new THREE.MeshStandardMaterial({ color: col(0x2b2f33), roughness: 0.55, metalness: 0.3 });

    const g = new THREE.Group();
    g.rotation.order = 'YXZ';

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

    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 10, 0, PI2, 0, Math.PI * 0.62), helmet);
    helm.position.y = 1.66;
    helm.castShadow = true;
    g.add(helm);

    const mkPivot = (x, y) => {
      const p = new THREE.Group();
      p.position.set(x, y, 0);
      g.add(p);
      return p;
    };
    this.legL = mkPivot(-0.16, 0.82);
    this.legR = mkPivot(0.16, 0.82);
    this.armL = mkPivot(-0.39, 1.42);
    this.armR = mkPivot(0.39, 1.42);

    const legGeo = new THREE.BoxGeometry(0.19, 0.84, 0.21);
    const legLm = new THREE.Mesh(legGeo, cloth);
    legLm.position.y = -0.42;
    legLm.castShadow = true;
    this.legL.add(legLm);
    const legRm = new THREE.Mesh(legGeo, cloth);
    legRm.position.y = -0.42;
    legRm.castShadow = true;
    this.legR.add(legRm);

    const armGeo = new THREE.BoxGeometry(0.14, 0.56, 0.16);
    const armLm = new THREE.Mesh(armGeo, cloth);
    armLm.position.y = -0.28;
    armLm.castShadow = true;
    this.armL.add(armLm);
    const armRm = new THREE.Mesh(armGeo, cloth);
    armRm.position.y = -0.28;
    armRm.castShadow = true;
    this.armR.add(armRm);

    // 步枪
    const gun = new THREE.Group();
    gun.position.set(0.2, 1.3, -0.3);
    const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.62), gunMat);
    gunBody.castShadow = true;
    gun.add(gunBody);
    const gunMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.08), gunMat);
    gunMag.position.set(0, -0.11, 0);
    gun.add(gunMag);
    g.add(gun);
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -0.36);
    gun.add(this.muzzle);

    // 命中盒标记
    [torso, vestMesh, head, legLm, legRm].forEach((m) => { m.userData.bot = this; });
    head.userData.head = true;

    this.mesh = g;
    this.hitMeshes = [torso, vestMesh, head, legLm, legRm];
    this.mesh.position.copy(this.pos);
    this.scene = null;
  }

  addTo(scene) {
    this.scene = scene;
    scene.add(this.mesh);
  }

  removeFromScene() {
    if (this.scene) this.scene.remove(this.mesh);
    this.mesh.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        if (o.material && o.material.dispose) o.material.dispose();
      }
    });
  }

  eye(out) {
    return (out || this._eye).set(this.pos.x, this.pos.y + 1.6, this.pos.z);
  }

  muzzleWorld(out) {
    this.mesh.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(out || new THREE.Vector3());
  }

  pickWaypoint() {
    const pts = this.world.patrolPoints;
    return new THREE.Vector3(pts[randInt(0, pts.length - 1)][0], 0, pts[randInt(0, pts.length - 1)][1]);
  }

  checkLOS(targetEye, dist) {
    const from = this.eye(this._eye);

    // 烟幕遮蔽：视线穿过烟幕圈就算看不见
    const zones = this.world.smokeZones;
    if (zones && zones.length) {
      const now = performance.now() / 1000;
      const dxs = targetEye.x - from.x;
      const dzs = targetEye.z - from.z;
      const len2 = dxs * dxs + dzs * dzs;
      for (const z of zones) {
        if (z.until <= now) continue;
        let t = len2 > 0 ? ((z.x - from.x) * dxs + (z.z - from.z) * dzs) / len2 : 0;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        const cx = from.x + dxs * t;
        const cz = from.z + dzs * t;
        if (Math.hypot(z.x - cx, z.z - cz) < z.r) return false;
      }
    }

    const dir = new THREE.Vector3().subVectors(targetEye, from);
    const len = dir.length();
    if (len < 0.5) return true;
    dir.normalize();
    this.losRay.set(from, dir);
    this.losRay.far = Math.max(0.5, len - 0.6);
    const hits = this.losRay.intersectObjects(this.world.solids, false);
    return hits.length === 0;
  }

  alert(pos) {
    if (this.dead || this.state === 'combat') return;
    this.state = 'search';
    this.alertPos = pos.clone();
    this.alertPos.y = 0;
    this.searchTimer = rand(6, 9);
  }

  takeDamage(dmg) {
    if (this.dead) return false;
    this.hp -= dmg;
    // 被击中会立刻进入警戒
    if (this.state !== 'combat') {
      this.state = 'combat';
      this.reaction = 0.15;
    }
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.dead = true;
    this.deadT = 0;
    this.mesh.rotation.order = 'YXZ';
  }

  /* ---------------- 主更新 ---------------- */
  update(dt, game) {
    // 联机代理：位置由房主快照驱动，不跑 AI
    if (this.proxy) {
      if (this.netPos && !this.dead) {
        const k = Math.min(1, dt * 14);
        this.pos.x += (this.netPos.x - this.pos.x) * k;
        this.pos.z += (this.netPos.z - this.pos.z) * k;
        this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
        this.mesh.rotation.y = this.yaw;
      }
    }

    if (this.dead) {
      this.deadT += dt;
      const t = Math.min(1, this.deadT / 0.5);
      const e = 1 - (1 - t) * (1 - t);
      this.mesh.rotation.x = -Math.PI * 0.5 * e;
      this.mesh.position.y = -0.12 * e;
      if (this.deadT > 30) this.mesh.visible = false;
      return;
    }
    if (this.proxy) return;

    // 目标：单人时只有自己，联机时包含队友，取最近的可见目标
    this.losTimer -= dt;
    if (this.losTimer <= 0) {
      this.losTimer = 0.3;
      const viewRange = game.raidAge < 6 ? 18 : 50;
      const list = game.targetsFor ? game.targetsFor() : [{
        id: 'self', pos: game.player.pos, eye: game.playerEyePos(), dead: !!game.playerDead
      }];
      let best = null;
      let bestD = 1e9;
      for (const tg of list) {
        if (tg.dead) continue;
        const d = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
        if (d > viewRange) continue;
        if (!this.checkLOS(tg.eye, d)) continue;
        if (d < bestD) { bestD = d; best = tg; }
      }
      this.canSee = !!best;
      if (best) this.target = best;
    }

    const target = this.target || {
      id: 'self', pos: game.player.pos, eye: game.playerEyePos(), dead: !!game.playerDead
    };
    this.target = target;
    const dx = target.pos.x - this.pos.x;
    const dz = target.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (this.canSee) {
      this.lastSeen = game.elapsed;
      if (this.state !== 'combat') {
        this.state = 'combat';
        this.reaction = rand(0.55, 1.0);
      }
    }

    let mvx = 0, mvz = 0, speed = 2.2, faceYaw = this.yaw;

    if (this.state === 'combat') {
      if (!this.canSee && game.elapsed - this.lastSeen > 7) {
        this.state = 'patrol';
        this.waypoint = this.pickWaypoint();
      } else {
        faceYaw = Math.atan2(-dx, -dz);

        if (this.canSee) {
          this.reaction -= dt;
          if (this.reaction <= 0) {
            this.fireTimer -= dt;
            if (this.fireTimer <= 0) {
              game.botShoot(this);
              // 短点射 + 较长间隔，给玩家换位/还击的窗口
              if (this.burst > 0) {
                this.burst--;
                this.fireTimer = 0.16;
              } else {
                this.burst = randInt(1, 2);
                this.fireTimer = rand(1.7, 2.9);
              }
            }
          }
        }

        const d = dist || 1;
        const nx = dx / d, nz = dz / d;
        if (dist > 16) {
          mvx += nx * 0.9;
          mvz += nz * 0.9;
        } else if (dist < 7) {
          mvx -= nx * 0.7;
          mvz -= nz * 0.7;
        }
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) {
          this.strafeTimer = rand(1.3, 2.6);
          this.strafeDir *= -1;
        }
        mvx += -nz * this.strafeDir * 0.55;
        mvz += nx * this.strafeDir * 0.55;
        speed = 3.1;
      }
    } else if (this.state === 'search') {
      this.searchTimer -= dt;
      if (this.alertPos) {
        const ax = this.alertPos.x - this.pos.x;
        const az = this.alertPos.z - this.pos.z;
        const ad = Math.hypot(ax, az);
        if (ad > 1.6) {
          mvx = ax / ad;
          mvz = az / ad;
          speed = 3.0;
          faceYaw = Math.atan2(-mvx, -mvz);
        }
      }
      if (this.searchTimer <= 0) {
        this.state = 'patrol';
        this.alertPos = null;
        this.waypoint = this.pickWaypoint();
      }
    } else {
      const wx = this.waypoint.x - this.pos.x;
      const wz = this.waypoint.z - this.pos.z;
      const wd = Math.hypot(wx, wz);
      if (wd < 1.8) {
        this.waypoint = this.pickWaypoint();
        this.idleTimer = rand(0.4, 1.6);
      }
      if (!this.idleTimer || this.idleTimer <= 0) {
        if (wd > 0.01) {
          mvx = wx / wd;
          mvz = wz / wd;
          speed = 2.25;
          faceYaw = Math.atan2(-mvx, -mvz);
        }
      } else {
        this.idleTimer -= dt;
      }
    }

    // 朝向
    this.yaw = dampAngle(this.yaw, faceYaw, this.state === 'combat' ? 7 : 4, dt);

    // 位移
    const len = Math.hypot(mvx, mvz);
    if (len > 0.001) {
      mvx /= len;
      mvz /= len;
      const step = speed * dt;
      const px = this.pos.x, pz = this.pos.z;
      moveEntity(this.pos, mvx * step, mvz * step, 0.45, this.pos.y, 1.8, this.world.colliders, this.world.bounds);
      const moved = Math.hypot(this.pos.x - px, this.pos.z - pz);
      this.moving = moved > step * 0.35;
      if (!this.moving) {
        this.stuck = (this.stuck || 0) + dt;
        if (this.stuck > 0.6) {
          this.stuck = 0;
          if (this.state === 'patrol') this.waypoint = this.pickWaypoint();
          this.strafeDir *= -1;
        }
      } else {
        this.stuck = 0;
      }
    } else {
      this.moving = false;
    }

    // 动画
    if (this.moving) this.legPhase += dt * 9.5;
    const swing = this.moving ? Math.sin(this.legPhase) * 0.62 : 0;
    this.legL.rotation.x = damp(this.legL.rotation.x, swing, 14, dt);
    this.legR.rotation.x = damp(this.legR.rotation.x, -swing, 14, dt);
    this.armL.rotation.x = damp(this.armL.rotation.x, -swing * 0.55, 12, dt);
    this.armR.rotation.x = damp(this.armR.rotation.x, swing * 0.35 - 0.5, 12, dt);
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.rotation.y = this.yaw;
  }
}
