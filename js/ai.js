// ---------------------------------------------------------------------------
// CPU player: simulates many shots with the real physics and picks the best
// ---------------------------------------------------------------------------

class AIController {
  constructor(game, char) {
    this.g = game;
    this.c = char;
    this.phase = 'think';
    this.timer = 45;
    this.walked = false;
    this.plan = null;
    this.power = 0;
    this.stuck = 0;
    this.lastX = char.x;
  }

  update() {
    const g = this.g, c = this.c;
    if (g.hasFired) return; // nothing to do while retreating
    switch (this.phase) {
      case 'think':
        if (--this.timer > 0) return;
        this.plan = this.computePlan();
        if (this.plan.walkDir && !this.walked) {
          this.phase = 'walk';
          this.timer = randInt(60, 130);
        } else {
          this.phase = 'aim';
          g.selectWeapon(this.plan.weapon);
          if (this.plan.facing) c.facing = this.plan.facing;
        }
        return;

      case 'walk':
        g.walk(c, this.plan.walkDir);
        if (Math.abs(c.x - this.lastX) < 0.2) {
          if (++this.stuck > 12) { g.jump(c, false); this.stuck = 0; }
        } else this.stuck = 0;
        this.lastX = c.x;
        if (--this.timer <= 0) {
          this.walked = true;
          this.phase = 'settle';
        }
        return;

      case 'settle':
        if (!c.airborne) { this.phase = 'think'; this.timer = 15; }
        return;

      case 'aim': {
        const p = this.plan;
        if (p.angle != null) {
          const diff = p.angle - c.aim;
          if (Math.abs(diff) > 1.5) { c.aim += Math.sign(diff) * 1.5; return; }
          c.aim = p.angle;
        }
        this.phase = 'fire';
        this.timer = 20;
        this.power = 0;
        return;
      }

      case 'fire': {
        const p = this.plan;
        const w = WEAPON[p.weapon];
        if (w.charge) {
          this.power += 1 / CHARGE_TICKS;
          g.chargePower = this.power;
          g.charging = true;
          if (this.power >= p.power) {
            g.charging = false;
            g.fire(p.power);
          }
        } else if (--this.timer <= 0) {
          if (w.kind === 'target') g.fireAt(p.target.x, p.target.y);
          else g.fire(1);
          // a second shot is left (shotgun): look again, without walking
          if (g.lockedWeapon) { this.phase = 'think'; this.timer = 35; this.walked = true; }
        }
        return;
      }
    }
  }

  env() {
    return { terrain: this.g.terrain, wind: this.g.wind, chars: this.g.chars };
  }

  simulate(weapon, angle, facing, power) {
    const c = this.c;
    const shooter = { x: c.x, y: c.y, aim: angle, facing, id: c.id, team: c.team, r: c.r };
    const p = launchProjectile(weapon, shooter, power);
    const env = this.env();
    for (let i = 0; i < 700; i++) {
      const r = stepProjectile(p, env);
      if (r === 'impact' || r === 'fuse') return { x: p.x, y: p.y };
      if (r) return null;
    }
    return null;
  }

  scoreBlast(x, y, radius, damage, enemies, friends) {
    let score = 0;
    let minD = Infinity;
    const reach = radius + CHAR_R;
    for (const e of enemies) {
      const d = dist(x, y, e.x, e.y);
      minD = Math.min(minD, d);
      if (d < reach) {
        const dmg = damage * (1 - d / reach);
        score += Math.min(dmg, e.hp) * 10;
        if (dmg >= e.hp) score += 300;
      }
    }
    // Avoid our own team: with friendly fire on, count the damage we'd do to them (and to ourselves)
    for (const f of friends) {
      const d = dist(x, y, f.x, f.y);
      if (d >= reach) continue;
      if (this.g.friendlyFire) {
        const dmg = damage * (1 - d / reach);
        score -= Math.min(dmg, f.hp) * 14 + (dmg >= f.hp ? 400 : 0);
      } else score -= 40; // still blows the ground away under them
    }
    return score - minD * 0.05;
  }

  findTeleportSpot(enemy) {
    const g = this.g;
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = clamp(enemy.x + (Math.random() < 0.5 ? -1 : 1) * rand(160, 320), 20, WORLD_W - 20);
      const spots = g.terrain.standSpots(x);
      if (!spots.length) continue;
      const y = spots[0];
      if (g.mines.some(m => dist(m.x, m.y, x, y) < 50)) continue;
      return { x, y: y - 4 };
    }
    return null;
  }

  computePlan() {
    const g = this.g, c = this.c;
    const ammo = g.teams[c.team].ammo;
    const has = id => g.lockedWeapon ? g.lockedWeapon === id : c.monster ? MONSTER_WEAPONS.has(id) : ammo[id] > 0; // the monster only has its own weapons (unlimited)
    // enemies hidden in smoke can't be seen
    const enemies = g.chars.filter(o => o.alive && o.team !== c.team && !g.inSmoke(o.x, o.y));
    const friends = g.chars.filter(o => o.alive && o.team === c.team);
    const noise = DIFFICULTY[g.settings.difficulty] || DIFFICULTY.normal;
    let best = { score: -Infinity };
    const killBonus = (dmg, e) => Math.min(dmg, e.hp) * 10 + (dmg >= e.hp ? 300 : 0);
    // A random taste for each weapon this turn, so CPUs vary their choices
    // (otherwise, with unlimited ammo, the strongest weapon would win every time)
    const taste = {};
    const like = (id, sc) => {
      if (taste[id] == null) taste[id] = WEAPON[id].crate ? rand(0.55, 1.05) : rand(0.8, 1.15);
      return sc > 0 ? sc * taste[id] : sc;
    }

    // Ballistic weapons: simulate the real flight for many angles and powers
    for (const id of ['bazooka', 'grenade', 'nuke', 'slimebazooka', 'poop']) {
      if (!has(id)) continue;
      const w = WEAPON[id];
      for (const facing of [-1, 1]) {
        for (let angle = -60; angle <= 85; angle += 4) {
          for (let power = 0.2; power <= 1.0001; power += 0.06) {
            const pt = this.simulate(w, angle, facing, power);
            if (!pt) continue;
            const s = like(id, this.scoreBlast(pt.x, pt.y, w.radius, w.damage, enemies, friends));
            if (s > best.score) best = { score: s, weapon: id, angle, facing, power };
          }
        }
      }
    }

    // Guns: need a clear line of sight to an enemy
    for (const id of ['shotgun', 'deagle', 'sniper', 'gatling', 'mp5']) {
      if (!has(id)) continue;
      const w = WEAPON[id];
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        if (d > w.range - 20) continue;
        const facing = dx >= 0 ? 1 : -1;
        const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 85) continue;
        const a = angle * Math.PI / 180;
        const hit = traceRay(this.env(), c.x, c.y, Math.cos(a) * facing, -Math.sin(a), w.range, c.id);
        if (hit.hit !== e) continue;
        let expected = w.damage;
        if (id === 'shotgun') expected = w.pellets * w.damage * clamp(110 / d, 0.25, 1);
        if (id === 'gatling') expected = w.bullets * w.damage * clamp(160 / d, 0.15, 0.7);
        if (id === 'mp5') expected = w.burst * w.damage * clamp(250 / d, 0.4, 1) * (g.lockedWeapon ? 1 : 2);
        const s = like(id, killBonus(expected, e) + 15);
        if (s > best.score) best = { score: s, weapon: id, angle, facing, power: 1 };
      }
    }

    // Drone: flies straight at an enemy in sight and homes in
    if (has('drone')) {
      const w = WEAPON.drone;
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        if (d > 520) continue;
        const facing = dx >= 0 ? 1 : -1;
        const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 85) continue;
        const a = angle * Math.PI / 180;
        const hit = traceRay(this.env(), c.x, c.y, Math.cos(a) * facing, -Math.sin(a), d + 20, c.id);
        if (hit.hit !== e) continue;
        const s = like('drone', killBonus(w.damage * 0.85, e) - 10);
        if (s > best.score) best = { score: s, weapon: 'drone', angle, facing, power: 1 };
      }
    }

    // Star Cannon: goes through anything, so any enemy in range will do (it's set off next to them)
    if (has('plasma')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        if (d > 700 || d < 90) continue;
        const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 85) continue;
        const s = like('plasma', killBonus(WEAPON.plasma.bombletDamage * 0.8, e) + 30);
        if (s > best.score) best = { score: s, weapon: 'plasma', angle, facing: dx >= 0 ? 1 : -1, power: 1 };
      }
    }

    // Tornado: send it at an enemy standing on the same stretch of ground
    if (has('tornado')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y;
        if (Math.abs(dx) > 380 || Math.abs(dx) < 40 || Math.abs(dy) > 90) continue;
        const s = like('tornado', killBonus(WEAPON.tornado.damage + 15, e) + 20);
        if (s > best.score) best = { score: s, weapon: 'tornado', angle: c.aim, facing: dx >= 0 ? 1 : -1, power: 1 };
      }
    }

    // Boomerang: a throw straight at a nearby enemy in sight
    if (has('boomerang')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        if (d > 220 || d < 25) continue;
        const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 70) continue;
        const a = angle * Math.PI / 180;
        const facing = dx >= 0 ? 1 : -1;
        const hit = traceRay(this.env(), c.x, c.y, Math.cos(a) * facing, -Math.sin(a), d + 10, c.id);
        if (hit.hit !== e) continue;
        const s = like('boomerang', killBonus(WEAPON.boomerang.damage + 10, e) + 10);
        if (s > best.score) best = { score: s, weapon: 'boomerang', angle: clamp(angle + 4, -85, 85), facing, power: clamp(0.35 + d / 400, 0.4, 0.95) };
      }
    }

    // Robo dozer: drive it at an enemy on roughly the same level
    if (has('dozer')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y;
        if (Math.abs(dx) > 450 || Math.abs(dx) < 60 || Math.abs(dy) > 120) continue;
        const s = like('dozer', killBonus(WEAPON.dozer.damage * 0.8 + 20, e) + 10);
        if (s > best.score) best = { score: s, weapon: 'dozer', angle: null, facing: dx >= 0 ? 1 : -1, power: 1 };
      }
    }

    // Up close: flamethrower or baseball bat
    for (const e of enemies) {
      const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
      const facing = dx >= 0 ? 1 : -1;
      const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
      if (Math.abs(angle) > 85) continue;
      const a = angle * Math.PI / 180;
      if (has('flamer') && d < 150) {
        const hit = traceRay(this.env(), c.x, c.y, Math.cos(a) * facing, -Math.sin(a), 170, c.id);
        if (hit.hit === e) {
          const s = like('flamer', killBonus(WEAPON.flamer.damage * 7, e) + 5);
          if (s > best.score) best = { score: s, weapon: 'flamer', angle, facing, power: 1 };
        }
      }
      if (has('bat') && d < CHAR_R * 2 + WEAPON.bat.radius) {
        // swing a little upwards so the enemy flies far (into the water, ideally)
        const s = like('bat', killBonus(WEAPON.bat.damage + 15, e) + 25);
        if (s > best.score) best = { score: s, weapon: 'bat', angle: clamp(angle + 25, -40, 60), facing, power: 1 };
      }
    }

    // Things that fall from the sky need open sky above the target
    for (const id of ['airstrike', 'anvil', 'napalm']) {
      if (!has(id)) continue;
      const w = WEAPON[id];
      for (const e of enemies) {
        let open = true;
        for (let y = 0; y < e.y - CHAR_R - 2; y += 3) {
          if (g.terrain.isSolid(e.x, y)) { open = false; break; }
        }
        if (!open) continue;
        const expected = id === 'airstrike' ? w.damage * 1.5 : id === 'napalm' ? w.damage * 12 : w.damage * 0.9;
        const s = like(id, killBonus(expected, e) - (id === 'airstrike' ? 50 : 20));
        if (s > best.score) best = { score: s, weapon: id, angle: null, target: { x: e.x, y: e.y } };
      }
    }

    // the plasma frag grenade flies exactly like a grenade: sometimes throw that instead
    if (best.weapon === 'grenade' && has('plasmagrenade') && Math.random() < 0.5) best.weapon = 'plasmagrenade';
    else if (best.weapon === 'grenade' && has('magnet') && Math.random() < 0.35) best.weapon = 'magnet'; // lands in the same spot and drags them in

    let nearest = enemies[0];
    for (const e of enemies) if (dist(e.x, e.y, c.x, c.y) < dist(nearest.x, nearest.y, c.x, c.y)) nearest = e;

    if (g.lockedWeapon) {
      // second shotgun shot with nothing in sight: fire towards the nearest enemy anyway
      if (best.weapon !== g.lockedWeapon && nearest) {
        const dx = nearest.x - c.x, dy = nearest.y - c.y;
        best = { score: 0, weapon: g.lockedWeapon, facing: dx >= 0 ? 1 : -1, angle: clamp(Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI, -85, 85), power: 1 };
      }
    } else if ((best.score < 50 || !best.weapon) && !this.walked && nearest) {
      // Nothing worth shooting at: walk to a nearby crate, or towards the nearest enemy
      const crate = g.crates.filter(k => !k.airborne && (k.type === 'wood' || k.type === 'toolbox' || k.type === 'steel' || k.type === 'alien' || k.type === 'supply') && Math.abs(k.x - c.x) < 450 && Math.abs(k.y - c.y) < 120)
        .sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
      best.walkDir = (crate ? crate.x : nearest.x) >= c.x ? 1 : -1;
    } else if (best.score < 0 && this.walked && nearest && has('teleport') &&
             Math.abs(nearest.x - c.x) > 700) {
      // Still nothing after walking and the enemy is far away: teleport closer (big maps)
      const spot = this.findTeleportSpot(nearest);
      if (spot) best = { score: 0, weapon: 'teleport', angle: null, target: spot };
    }
    // nothing worth shooting at (Survival games often start like this): call in a supply crate right next to us
    if (!g.lockedWeapon && best.score < 30 && this.walked && has('supply')) {
      const x = clamp(c.x + rand(-40, 40), 40, WORLD_W - 40);
      best = { score: 0, weapon: 'supply', angle: null, target: { x, y: c.y } };
    }
    // hurt and nothing worth shooting at: rest and heal instead
    if (!g.lockedWeapon && best.score < 30 && this.walked && c.hp < c.maxHp * 0.4 && has('skip')) {
      best = { score: 0, weapon: 'skip', angle: null };
    }
    if (!best.weapon) {
      best = { ...best, weapon: c.monster ? 'slimebazooka' : 'bazooka', angle: 45, facing: c.facing, power: 0.6 };
    }

    // Human-like aiming error (the sniper scope helps a lot)
    if (best.angle != null) {
      const k = WEAPON[best.weapon].scope ? 0.3 : 1;
      best.angle = clamp(best.angle + rand(-noise.angle, noise.angle) * k, -85, 85);
      best.power = clamp(best.power + rand(-noise.power, noise.power), 0.1, 1);
    }
    return best;
  }
}
