// ---------------------------------------------------------------------------
// CPU player: simulates shots with the real physics, scores every weapon it has
// and picks one. The difficulty decides how well it aims and how sensible its
// choice of weapon is (an easy CPU often picks something silly and misses).
// ---------------------------------------------------------------------------

// Which flight a projectile weapon follows (weapons in one group share the simulated paths)
const AI_FLIGHT = {
  rocket: ['bazooka', 'nuke', 'tsar', 'slimebazooka', 'drillrocket'],          // wind, explodes on impact
  poop: ['poop'],                                                             // wind, thrown much further
  grenade: ['grenade', 'cluster', 'plasmagrenade', 'gas', 'flashbang'],       // bounces, timer
  magnet: ['magnet'],                                                         // bounces, 4 s timer
  heavy: ['cannon', 'musket', 'boulder'],                                     // no wind, explodes / rolls on impact
  plane: ['kamikaze'],                                                        // glides a little and drifts in the wind
};
// Tools a CPU knows how to use as part of a plan (others are used in the "before I attack" step or not at all)
const AI_TOOL_PLANS = new Set(['teleport', 'supply', 'sling', 'skip']);

class AIController {
  constructor(game, char) {
    this.g = game;
    this.c = char;
    this.phase = 'think';
    this.timer = 45;
    this.walked = false;
    this.walks = 0;
    this.plan = null;
    this.power = 0;
    this.stuck = 0;
    this.lastX = char.x;
    this.used = new Set();     // tools already used this turn (so it doesn't use them again and again)
    this.thinks = 0;
    this.preDone = false;
    this.crateTrips = 0;       // step 1: crates close by
    this.skipCrates = new Set();
    this.ropeTries = 0;        // step 2: getting closer (rope, digging, walking)
    this.stuckJumps = 0;
    this.stuckX = char.x;
  }

  get skill() { return DIFFICULTY[this.g.settings.difficulty] || DIFFICULTY.normal; }

  update() {
    const g = this.g, c = this.c;
    if (g.hasFired) { this.retreat(); return; } // after the attack: get away from anything dangerous nearby
    switch (this.phase) {
      case 'think':
        if (--this.timer > 0) return;
        if (!this.preDone) { this.preDone = true; if (this.beforeAttack()) { this.timer = 30; return; } }
        // 1. collect the crates close by before deciding anything
        if (!g.lockedWeapon) {
          const k = this.nearCrate();
          if (k) { this.crate = k; this.crateTrips++; this.phase = 'crate'; this.crateT = Math.round(90 + Math.abs(k.x - c.x) / WALK_SPEED * 1.5); this.crateHops = 0; return; }
        }
        this.thinks++;
        this.plan = this.computePlan();
        if (this.plan.walkDir) {
          // 2. no good shot from here: get closer – swing on the rope, dig, or walk
          this.walked = true; this.walks++;
          this.startApproach(this.plan.walkDir);
        } else {
          // 3. choose the weapon and fire
          this.phase = 'aim';
          g.selectWeapon(this.plan.weapon);
          if (this.plan.facing) c.facing = this.plan.facing;
          if (this.plan.fuse && WEAPON[this.plan.weapon].fuseSelect) c.fuse = this.plan.fuse;
        }
        return;

      case 'walk':
        this.moveStep(this.plan.walkDir, 'walk');
        if (this.phase === 'walk' && --this.timer <= 0) this.phase = 'settle';
        return;

      case 'crate': {
        const k = this.crate;
        if (k.dead || !g.crates.includes(k)) { this.phase = 'settle'; return; }          // got it
        if (--this.crateT <= 0 || g.turnTimer < 8) { this.giveUpCrate(k); return; }
        const dx = k.x - c.x;
        if (Math.abs(dx) > 5) { this.moveStep(Math.sign(dx), 'crate', k); return; }
        if (c.airborne) return;
        if (k.y > c.y + 25) {                                                    // it's in a hollow below us: drill down to it
          if (this.has('drill') && g.digLeft.drill > 30) this.startDig('drill', c.facing, -90, Math.min(220, (k.y - c.y) * 1.4), 'crate');
          else this.giveUpCrate(k);
        } else if (k.y < c.y - 12) {                                             // right under it: hop up
          if (this.crateHops++ < 3) g.jump(c, true); else this.giveUpCrate(k);
        }
        return;
      }

      case 'dig': {
        // pickaxe (any direction) or drill (straight down) through the ground
        c.facing = this.digDir; c.aim = this.digAim;
        g.digging = true;
        g.dig(c);
        const reached = this.after === 'crate' && this.crate && (this.crate.dead || c.y >= this.crate.y - 4);
        if (!g.digging || --this.timer <= 0 || reached) { g.digging = false; this.stuck = 0; this.phase = this.after; }
        return;
      }

      case 'rope': {
        const r = g.rope;
        if (this.ropeState === 'cast') {
          g.selectWeapon('rope');
          c.facing = this.ropeDir; c.aim = this.ropeAngle;
          g.fireRope();
          this.ropeState = 'fly'; this.timer = 0;
          return;
        }
        if (this.ropeState === 'fly') {
          if (!r) { this.ropeTries++; this.phase = 'walk'; this.timer = randInt(60, 120); return; } // missed: walk instead
          if (r.state === 'attached') { this.ropeState = 'swing'; this.timer = 0; this.ropeStart = c.x; }
          return;
        }
        // swinging: pump towards the enemy and let go when the jump would land somewhere useful
        if (!r) { g.ropeSwing = 0; g.ropeReel = 0; this.phase = 'settle'; return; }
        this.timer++;
        const dir = this.ropeDir;
        g.ropeSwing = this.timer < 330 ? dir : 0;
        g.ropeReel = r.len > 200 ? -1 : 0;
        const forward = c.vx * dir > 3 && (c.x - r.ax) * dir > -10;
        const land = (forward || this.timer > 330) && this.predictLanding();
        const useful = land && ((land.x - this.ropeStart) * dir > 60 || this.timer > 330);
        const going = this.timer < 150 || Math.abs(c.x - this.ropeStart) > 40;  // a swing that isn't getting anywhere: let go
        if (useful || !going || this.timer > 460 || g.turnTimer < 6) {
          g.ropeSwing = 0; g.ropeReel = 0;
          g.releaseRope();
          this.ropeTries++;
          this.phase = 'settle';
        }
        return;
      }

      case 'settle':
        if (!c.airborne && !c.chute) { this.phase = 'think'; this.timer = 15; }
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
          if (this.power < p.power) return;
          g.charging = false;
          g.fire(p.power);
        } else {
          if (--this.timer > 0) return;
          if (w.kind === 'target') g.fireAt(p.target.x, p.target.y);
          else g.fire(1);
        }
        // a second shot is left (shotgun, MP5): look again, without walking
        if (g.lockedWeapon) { this.phase = 'think'; this.timer = 35; this.walked = true; return; }
        // used a tool that doesn't end the attack (slingshot, supply call…): land, then think again
        if (!g.hasFired && !g.gunBurst) {
          this.used.add(p.weapon);
          this.walked = true;
          this.phase = this.thinks > 6 ? 'idle' : 'settle';
        }
        return;
      }
    }
  }

  // ---- moving about ---------------------------------------------------------------------------------

  // the nearest crate we could walk to (barrels can't be opened)
  nearCrate() {
    const g = this.g, c = this.c;
    if (this.crateTrips >= 4 || g.turnTimer < 10) return null;
    const reach = c.monster ? 160 : 450;
    return g.crates.filter(k => !k.dead && !k.airborne && !g.isBarrel(k) && !this.skipCrates.has(k) && !(k.aiFails >= 2) &&
        Math.abs(k.x - c.x) < reach && k.y - c.y > -100 && k.y - c.y < 220 && k.y < WATER_Y - 5 &&
        !g.mines.some(m => !m.dead && dist(m.x, m.y, k.x, k.y) < 35))
      .sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y))[0] || null;
  }

  giveUpCrate(k) {
    k.aiFails = (k.aiFails || 0) + 1;   // remembered between turns, so nobody keeps trying for it
    this.skipCrates.add(k);
    this.phase = 'settle';
  }

  // one step of walking; when stuck: jump, and if that doesn't help, dig through with the pickaxe
  moveStep(dir, back, target) {
    const g = this.g, c = this.c;
    g.walk(c, dir);
    if (Math.abs(c.x - this.stuckX) > 40) { this.stuckJumps = 0; this.stuckX = c.x; }
    if (Math.abs(c.x - this.lastX) < 0.2 && !c.airborne) {
      if (++this.stuck > 12) {
        this.stuck = 0;
        if (this.stuckJumps++ < 2 || c.monster) g.jump(c, this.stuckJumps === 2);
        else if (this.has('pickaxe') && g.digLeft.pickaxe > 30) {
          const ty = target ? target.y : c.y;
          this.startDig('pickaxe', dir, clamp(Math.atan2(c.y - ty, 60) * 180 / Math.PI + 10, -30, 40), 90, back);
        } else if (back === 'crate' && this.crate) this.giveUpCrate(this.crate);
      }
    } else this.stuck = 0;
    this.lastX = c.x;
  }

  startDig(tool, dir, aim, ticks, after) {
    const g = this.g;
    g.releaseRope();
    g.selectWeapon(tool);
    if (this.c.weapon !== tool) return false;
    this.digDir = dir; this.digAim = aim; this.timer = ticks; this.after = after || 'settle';
    this.phase = 'dig';
    this.stuckJumps = 0; this.stuckX = this.c.x;
    return true;
  }

  // no good shot: work out the best way to get closer to the nearest enemy
  startApproach(dir) {
    const g = this.g, c = this.c;
    const enemies = g.chars.filter(o => o.alive && o.team !== c.team);
    let e = enemies[0];
    for (const o of enemies) if (dist(o.x, o.y, c.x, c.y) < dist(e.x, e.y, c.x, c.y)) e = o;
    const dx = e ? e.x - c.x : dir * 300, dy = e ? e.y - c.y : 0;
    this.phase = 'walk'; this.timer = randInt(70, 140);
    if (c.monster || !e) return;
    // they're down below us: drill straight down
    if (dy > 110 && Math.abs(dx) < 130 && this.has('drill') && g.digLeft.drill > 60 && g.terrain.isSolid(c.x, c.y + RAD(c) + 4)) {
      this.startDig('drill', dir, -90, Math.min(180, dy * 1.2), 'settle');
      return;
    }
    // a wall right in front (the rope can't swing through it): walk up to it and dig through
    const wall = this.blockedAhead(dir, 220);
    if (wall != null && this.has('pickaxe') && g.digLeft.pickaxe > 60) {
      if (wall < 40) this.startDig('pickaxe', dir, clamp(Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI + 10, -20, 35), 150, 'settle');
      else { this.phase = 'walk'; this.timer = Math.round(wall / WALK_SPEED) + 40; this.stuckJumps = 2; } // goes straight to digging when it gets stuck
      return;
    }
    // far away: swing there on the ninja rope
    if (Math.abs(dx) > 240 && this.ropeTries < 3 && this.has('rope') && g.ropeShots > 0 && Math.sign(dx) === dir) {
      const a = this.ropeAnchor(dir);
      if (a != null) { this.phase = 'rope'; this.ropeState = 'cast'; this.ropeDir = dir; this.ropeAngle = a; return; }
    }
    // a wall in the way that's too tall to step up: dig through it
    if (this.has('pickaxe') && g.digLeft.pickaxe > 60 && this.wallAhead(dir) && Math.abs(dy) < 120) {
      this.startDig('pickaxe', dir, clamp(Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI + 10, -20, 35), 120, 'settle');
    }
  }

  // distance to rock straight ahead at chest height (null: open for that far)
  blockedAhead(dir, range) {
    const c = this.c, t = this.g.terrain;
    for (let d = RAD(c) + 4; d <= range; d += 6) {
      const x = c.x + dir * d;
      if (x < 0 || x > WORLD_W) return null;
      if (t.isSolid(x, c.y - 22) && t.isSolid(x, c.y - 45)) return d - RAD(c);
    }
    return null;
  }

  wallAhead(dir) {
    const c = this.c, t = this.g.terrain;
    for (let d = 14; d <= 34; d += 4) if (!t.collides(c.x + dir * d, c.y - MAX_CLIMB - 2, RAD(c))) return false;
    return true;
  }

  // the rope angle (towards dir) that hooks onto something furthest ahead and well above us
  ropeAnchor(dir) {
    const c = this.c, t = this.g.terrain;
    let best = null, bestX = -Infinity;
    for (let ang = 85; ang >= 30; ang -= 5) {
      const a = ang * Math.PI / 180, ux = Math.cos(a) * dir, uy = -Math.sin(a);
      for (let l = 20; l < ROPE_MAX - 10; l += 4) {
        const x = c.x + ux * l, y = c.y + uy * l;
        if (x < 0 || x > WORLD_W) break;
        if (t.isSolid(x, y)) {
          if (c.y - y > 50 && l > 70 && (x - c.x) * dir > Math.max(bestX, 50)) { bestX = (x - c.x) * dir; best = ang; }
          break;
        }
      }
    }
    return best;
  }

  // where would we land if we let go of the rope now? (null: in the sea or off the map)
  predictLanding() {
    const c = this.c, t = this.g.terrain;
    let x = c.x, y = c.y, vx = c.vx, vy = c.vy;
    for (let i = 0; i < 400; i++) {
      vy += GRAVITY; x += vx; y += vy;
      if (x < 5 || x > WORLD_W - 5 || y > WATER_Y - 4) return null;
      if (t.collides(x, y, RAD(c))) return { x, y };
    }
    return null;
  }

  // During the retreat time: walk away from the nearest danger (our own tornado, mouse, mines, fire, sludge, gas…)
  retreat() {
    const g = this.g, c = this.c;
    if (!c.alive || c.airborne || g.state !== 'turn' || Math.random() > this.skill.smart + 0.2) return;
    const R = RAD(c) + 130;
    let fx = 0, n = 0;
    const flee = (x, y, w = 1) => { if (Math.abs(x - c.x) < R && Math.abs(y - c.y) < R) { fx += Math.sign(c.x - x || 1) * w; n++; } };
    for (const p of g.projectiles) if (p.tornado || p.mouse || p.walker || p.dozer || p.bounce || p.magnet) flee(p.x, p.y, 2);
    for (const m of g.mines) if (!m.dead && m.ownerTeam !== -2) flee(m.x, m.y);
    for (const f of g.fires) flee(f.x, f.y, 0.3);
    for (const d of g.toxic) flee(d.x, d.y, 0.1);
    for (const q of g.gases) if (dist(q.x, q.y, c.x, c.y) < q.r + 40) flee(q.x, q.y, 2);
    if (!n || !fx) return;
    g.walk(c, fx > 0 ? 1 : -1);
  }

  env() {
    return { terrain: this.g.terrain, wind: this.g.wind, chars: this.g.chars };
  }

  has(id) {
    const g = this.g, c = this.c;
    if (g.lockedWeapon) return g.lockedWeapon === id;
    if (this.used.has(id)) return false;
    return g.hasAmmo(c, id);
  }

  // ---- things done before choosing the attack (they don't use it up) ------------------------

  beforeAttack() {
    const g = this.g, c = this.c, sk = this.skill;
    if (c.monster) return false;
    // put the Hazmat suit on when standing in (or right next to) gas or toxic sludge
    if (!c.suit && (this.has('suit') || c.ownsSuit) && Math.random() < sk.smart) {
      const nearGas = g.gases.some(q => dist(q.x, q.y, c.x, c.y) < q.r + 30) || g.toxic.some(d => dist(d.x, d.y, c.x, c.y) < 60);
      if (nearGas) { g.selectWeapon('suit'); g.toggleSuit(c); return true; }
    }
    // hurt, with an enemy closing in: wall yourself off with a concrete block
    const enemies = g.chars.filter(o => o.alive && o.team !== c.team);
    if (this.has('concrete') && c.hp < c.maxHp * 0.5 && Math.random() < sk.smart * 0.6) {
      const e = enemies.filter(e => Math.abs(e.x - c.x) < 400 && Math.abs(e.y - c.y) < 150).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
      if (e) {
        const x = c.x + Math.sign(e.x - c.x) * 40, y = c.y - 14;
        g.selectWeapon('concrete'); c.buildAngle = 90;
        const before = g.teams[c.team].ammo.concrete;
        g.fireAt(x, y);
        c.buildAngle = 0;
        if (g.teams[c.team].ammo.concrete < before) return true;
      }
    }
    return false;
  }

  // ---- simulation ----------------------------------------------------------------------------------

  // the kamikaze plane: falls a little slower than a stone and drifts with half the wind
  simulatePlane(angle, facing, power) {
    const c = this.c, t = this.g.terrain, a = angle * Math.PI / 180, sp = Math.max(0.15, power) * WEAPON.kamikaze.power;
    let x = c.x + Math.cos(a) * facing * 18, y = c.y - 8 - Math.sin(a) * 18, vx = Math.cos(a) * facing * sp, vy = -Math.sin(a) * sp;
    for (let i = 0; i < 700; i++) {
      vy = Math.min(vy + GRAVITY * 0.85, 11);
      vx += this.g.wind * WIND_ACC * 0.5;
      const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) / 2));
      for (let k = 0; k < n; k++) {
        x += vx / n; y += vy / n;
        if (t.isSolid(x, y)) return { x, y };
        if (i > 12 && this.g.chars.some(o => o.alive && dist(o.x, o.y, x, y) < RAD(o) + 6)) return { x, y };
      }
      if (y > WATER_Y || x < -100 || x > WORLD_W + 100) return null;
    }
    return null;
  }

  simulate(weapon, angle, facing, power, fuseTicks) {
    const c = this.c;
    if (weapon === 'plane') return this.simulatePlane(angle, facing, power);
    const shooter = { x: c.x, y: c.y, aim: angle, facing, id: c.id, team: c.team, r: c.r };
    const p = launchProjectile(weapon, shooter, power, fuseTicks);
    const env = this.env();
    for (let i = 0; i < 700; i++) {
      const r = stepProjectile(p, env);
      if (r === 'impact' || r === 'fuse') return { x: p.x, y: p.y };
      if (r) return null;
    }
    return null;
  }

  flightWeapon(kind) {
    switch (kind) {
      case 'rocket': return WEAPON.bazooka;
      case 'poop': return WEAPON.poop;
      case 'grenade': return WEAPON.grenade;
      case 'magnet': return WEAPON.magnet;
      case 'plane': return 'plane';
      default: return { id: 'heavy', wind: false, bounce: false, radius: 0, damage: 0 };
    }
  }

  // damage-based score of a blast at (x, y); hurting your own team (or yourself) counts against it
  scoreBlast(x, y, radius, damage, enemies, friends) {
    let score = 0;
    let minD = Infinity;
    for (const e of enemies) {
      const reach = radius + RAD(e);
      const d = dist(x, y, e.x, e.y);
      minD = Math.min(minD, d);
      if (d < reach) {
        const dmg = damage * (1 - d / reach);
        score += Math.min(dmg, e.hp) * 10;
        if (dmg >= e.hp) score += 300;
      }
    }
    for (const f of friends) {
      const reach = radius + RAD(f);
      const d = dist(x, y, f.x, f.y);
      if (d >= reach) continue;
      if (this.g.friendlyFire || f === this.c) {
        const dmg = damage * (1 - d / reach);
        score -= Math.min(dmg, f.hp) * 14 + (dmg >= f.hp ? 400 : 0);
      } else score -= 40; // still blows the ground away under them
    }
    return score - minD * 0.05;
  }

  // how good it is for a weapon to land at (x, y), counting its extras (clusters, gas, fire, mud…)
  scoreLanding(id, x, y, enemies, friends) {
    const w = WEAPON[id], B = (r, d) => this.scoreBlast(x, y, r, d, enemies, friends);
    switch (id) {
      case 'cluster': return B(w.radius, w.damage) + 0.35 * B(w.bombletRadius * 2.2, w.bombletDamage * w.cluster * 0.3);
      case 'plasmagrenade': return B(w.radius, w.damage) + 0.4 * B(130, 70);
      case 'slimebazooka': return B(w.radius, w.damage) + 0.4 * B(100, 40);
      case 'poop': return B(w.radius, w.damage) + 0.4 * B(w.gasR + 50, w.gasDmg + 25);
      case 'gas': return 0.8 * B(w.radius, w.damage);
      case 'magnet': return B(w.pullRadius, w.damage);
      case 'drillrocket': return B(w.radius, w.damage);
      case 'cannon': return B(w.radius, w.damage) + 0.3 * B(120, w.bombletDamage);
      case 'musket': return B(28, w.damage * w.pellets * 0.55);
      case 'boulder': return B(w.radius, w.damage) + 0.35 * B(110, 30);
      case 'kamikaze': return B(70, w.bombletDamage * 2.5);
      case 'flashbang': { // no damage: daze everyone caught (but not ourselves)
        let s = 0;
        for (const e of enemies) if (dist(x, y, e.x, e.y) < w.radius) s += 45;
        if (dist(x, y, this.c.x, this.c.y) < w.radius) s -= 90;
        return s - 30;
      }
      default: return B(w.radius, w.damage);
    }
  }

  clearSky(x, y) {
    for (let yy = 0; yy < y - 12; yy += 3) if (this.g.terrain.isSolid(x, yy)) return false;
    return true;
  }

  lineOfSight(e, extra = 10) {
    const c = this.c, dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
    const facing = dx >= 0 ? 1 : -1;
    const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
    if (Math.abs(angle) > 85) return null;
    const a = angle * Math.PI / 180;
    const hit = traceRay(this.env(), c.x, c.y, Math.cos(a) * facing, -Math.sin(a), d + extra, c.id);
    return hit.hit === e ? { angle, facing, d } : null;
  }

  // characters near a straight line from us at the given angle (for weapons that go through rock)
  alongLine(angle, facing, range, width, chars) {
    const c = this.c, a = angle * Math.PI / 180, dx = Math.cos(a) * facing, dy = -Math.sin(a);
    const out = [];
    for (const o of chars) {
      if (o === c) continue;
      const t = (o.x - c.x) * dx + (o.y - c.y) * dy;
      if (t < 10 || t > range) continue;
      const off = Math.abs((o.x - c.x) * dy - (o.y - c.y) * dx);
      if (off < RAD(o) + width) out.push({ o, t });
    }
    return out;
  }

  findTeleportSpot(near, far) {
    const g = this.g, enemies = g.chars.filter(o => o.alive && o.team !== this.c.team);
    for (let attempt = 0; attempt < 50; attempt++) {
      const x = far ? rand(60, WORLD_W - 60) : clamp(near.x + (Math.random() < 0.5 ? -1 : 1) * rand(160, 320), 20, WORLD_W - 20);
      const spots = g.terrain.standSpots(x);
      if (!spots.length) continue;
      const y = spots[0];
      if (g.mines.some(m => dist(m.x, m.y, x, y) < 50)) continue;
      if (far && enemies.some(e => dist(e.x, e.y, x, y) < 450)) continue;
      return { x, y: y - 4 };
    }
    return null;
  }

  // ---- the plan ---------------------------------------------------------------------------------------

  computePlan() {
    const g = this.g, c = this.c, sk = this.skill;
    const has = id => this.has(id);
    // enemies hidden in smoke can't be seen
    const enemies = g.chars.filter(o => o.alive && o.team !== c.team && !g.inSmoke(o.x, o.y));
    const friends = g.chars.filter(o => o.alive && o.team === c.team);
    const allChars = g.chars.filter(o => o.alive);
    const killBonus = (dmg, e) => Math.min(dmg, e.hp) * 10 + (dmg >= e.hp ? 300 : 0);
    // a random taste for each weapon this turn, so CPUs vary their choices
    const taste = {};
    const like = (id, sc) => {
      if (taste[id] == null) taste[id] = rand(0.8, 1.15) * (WEAPON[id].group === 'legendary' ? 0.85 : 1);
      return sc > 0 ? sc * taste[id] : sc;
    };
    // the best way to use each weapon
    const bestPer = {};
    let tooClose = false;   // a great weapon we can't use from here: step back first
    const add = plan => {
      plan.score = like(plan.weapon, plan.score);
      if (!bestPer[plan.weapon] || plan.score > bestPer[plan.weapon].score) bestPer[plan.weapon] = plan;
    };

    // --- anything that flies: simulate the real paths for many angles and powers
    const aStep = sk.coarse ? 8 : 5, pStep = sk.coarse ? 0.1 : 0.07;
    for (const [kind, ids] of Object.entries(AI_FLIGHT)) {
      const usable = ids.filter(has);
      if (!usable.length) continue;
      const fw = this.flightWeapon(kind);
      const fuse = kind === 'grenade' ? c.fuse * TICK_RATE : undefined;
      for (const facing of [-1, 1]) {
        for (let angle = -60; angle <= 85; angle += aStep) {
          for (let power = 0.2; power <= 1.0001; power += pStep) {
            const pt = this.simulate(fw, angle, facing, power, fuse);
            if (!pt) continue;
            for (const id of usable) add({ score: this.scoreLanding(id, pt.x, pt.y, enemies, friends), weapon: id, angle, facing, power, fuse: kind === 'grenade' ? c.fuse : null });
          }
        }
      }
    }

    // --- guns: need a clear line to the target
    for (const id of ['shotgun', 'deagle', 'sniper', 'gatling', 'mp5']) {
      if (!has(id)) continue;
      const w = WEAPON[id];
      for (const e of enemies) {
        const los = this.lineOfSight(e);
        if (!los || los.d > w.range - 20) continue;
        const d = los.d;
        let expected = w.damage;
        if (id === 'shotgun') expected = w.pellets * w.damage * clamp(110 / d, 0.25, 1);
        if (id === 'gatling') expected = w.bullets * w.damage * clamp(160 / d, 0.15, 0.7);
        if (id === 'mp5') expected = w.burst * w.damage * clamp(250 / d, 0.4, 1) * (g.lockedWeapon ? 1 : 2);
        add({ score: killBonus(expected, e) + 15, weapon: id, angle: los.angle, facing: los.facing, power: 1 });
      }
    }

    // --- weapons that go straight through rock: plasma gatling lasers and alien blaster bolts
    if (has('plasmagatling') || has('blaster')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        const facing = dx >= 0 ? 1 : -1, angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 85 || d < 30) continue;
        if (has('plasmagatling')) {
          const hits = this.alongLine(angle, facing, WORLD_W * 2, 4, allChars);
          let s = 0;
          for (const h of hits) {
            const dmg = 100 * WEAPON.plasmagatling.damage * Math.min(1, 380 / h.t);
            s += h.o.team === c.team ? -(Math.min(dmg, h.o.hp) * 14 + (g.friendlyFire ? 0 : -Math.min(dmg, h.o.hp) * 14)) : killBonus(dmg, h.o);
          }
          add({ score: s, weapon: 'plasmagatling', angle, facing, power: 1 });
        }
        if (has('blaster')) {
          const w = WEAPON.blaster, range = w.speed * w.life;
          let s = 0;
          for (const off of [-w.boltSpread, 0, w.boltSpread]) {
            for (const h of this.alongLine(angle + off, facing, range, 6, allChars)) {
              const dmg = w.damage + 8;
              s += h.o.team === c.team ? (g.friendlyFire ? -dmg * 14 : 0) : killBonus(dmg, h.o);
            }
          }
          add({ score: s - 10, weapon: 'blaster', angle, facing, power: 1 });
        }
      }
    }

    // --- drones: fly straight at an enemy in sight (the alien one also bombs from above)
    for (const id of ['drone', 'aliendrone']) {
      if (!has(id)) continue;
      for (const e of enemies) {
        const los = this.lineOfSight(e, 20);
        if (!los || los.d > (id === 'drone' ? 520 : 650)) continue;
        add({ score: killBonus(id === 'drone' ? WEAPON.drone.damage * 0.85 : 70, e) - 10, weapon: id, angle: clamp(los.angle + (id === 'aliendrone' ? 25 : 0), -85, 85), facing: los.facing, power: 1 });
      }
    }

    // --- vacuum robot: grab someone and drop them in the sea beyond the edge of the map
    if (has('vacuum')) {
      for (const e of enemies) {
        if (e.monster || Math.abs(e.x - c.x) > 600) continue;
        const nearEdge = Math.min(e.x, WORLD_W - e.x) < 700;
        add({ score: killBonus(nearEdge ? e.hp * 0.6 : 25, e) + 10, weapon: 'vacuum', angle: 40, facing: e.x >= c.x ? 1 : -1, power: 1 });
      }
    }

    // --- Star Cannon: goes through anything, set off next to them
    if (has('plasma')) {
      for (const e of enemies) {
        const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
        if (d > 700) continue;
        if (d < 380) { tooClose = true; continue; } // its huge blast and flying plasma would reach us
        const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (Math.abs(angle) > 85) continue;
        if (friends.some(f => f !== c && dist(f.x, f.y, e.x, e.y) < 380)) continue;
        add({ score: killBonus(WEAPON.plasma.bombletDamage * 0.8, e) + 30, weapon: 'plasma', angle, facing: dx >= 0 ? 1 : -1, power: 1 });
      }
    }

    // --- things that travel along the ground at someone on the same level
    for (const e of enemies) {
      const dx = e.x - c.x, dy = e.y - c.y, facing = dx >= 0 ? 1 : -1;
      if (has('tornado') && Math.abs(dx) < 380 && Math.abs(dx) > 40 && Math.abs(dy) < 90)
        add({ score: killBonus(WEAPON.tornado.damage + 15, e) + 20, weapon: 'tornado', angle: c.aim, facing, power: 1 });
      if (has('dozer') && Math.abs(dx) < 450 && Math.abs(dx) > 60 && Math.abs(dy) < 120)
        add({ score: killBonus(WEAPON.dozer.damage * 0.8 + 20, e) + 10, weapon: 'dozer', angle: null, facing, power: 1 });
      if (has('frog') && Math.abs(dx) < 420 && Math.abs(dx) > 50 && Math.abs(dy) < 120)
        add({ score: killBonus(WEAPON.frog.damage * 0.7 + 25, e), weapon: 'frog', angle: null, facing, power: 1 });
      if (has('mouse') && Math.abs(dx) < 330 && Math.abs(dx) > 50 && Math.abs(dy) < 80)
        add({ score: killBonus(40, e), weapon: 'mouse', angle: null, facing, power: 1 });
      if (has('leakbarrel') && Math.abs(dx) < 320 && Math.abs(dx) > 40 && dy > 15)
        add({ score: killBonus(30, e), weapon: 'leakbarrel', angle: null, facing, power: 1 });
    }

    // --- boomerang, flamethrower and bat up close
    for (const e of enemies) {
      const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy);
      const facing = dx >= 0 ? 1 : -1;
      const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
      if (Math.abs(angle) > 85) continue;
      if (has('boomerang') && d < 220 && d > 25 && Math.abs(angle) < 70 && this.lineOfSight(e))
        add({ score: killBonus(WEAPON.boomerang.damage + 10, e) + 10, weapon: 'boomerang', angle: clamp(angle + 4, -85, 85), facing, power: clamp(0.35 + d / 400, 0.4, 0.95) });
      if (has('flamer') && d < 150 && this.lineOfSight(e, 20))
        add({ score: killBonus(WEAPON.flamer.damage * 7, e) + 5, weapon: 'flamer', angle, facing, power: 1 });
      if (has('bat') && d < RAD(c) + RAD(e) + WEAPON.bat.radius) // swing a little upwards so they fly far
        add({ score: killBonus(WEAPON.bat.damage + 15, e) + 25, weapon: 'bat', angle: clamp(angle + 25, -40, 60), facing, power: 1 });
    }

    // --- strikes from the sky: need open sky above the target
    const skyIds = ['airstrike', 'anvil', 'napalm', 'zeppelin', 'armageddon'].filter(has);
    for (const id of skyIds) {
      const w = WEAPON[id];
      for (const e of enemies) {
        if (!this.clearSky(e.x, e.y)) continue;
        let s;
        if (id === 'airstrike') s = this.scoreBlast(e.x, e.y, 70, w.damage * 1.6, enemies, friends) - 30;
        else if (id === 'napalm') s = this.scoreBlast(e.x, e.y, 80, 45, enemies, friends) - 20;
        else if (id === 'anvil') s = this.scoreBlast(e.x, e.y, w.radius + 10, w.damage, enemies, friends) - 10;
        else if (id === 'zeppelin') s = this.scoreBlast(e.x, e.y, 140, w.damage * 1.3, enemies, friends) - 20;
        else { // armageddon: everyone near it suffers – stay well out of it
          if (friends.some(f => dist(f.x, f.y, e.x, e.y) < w.area + 260)) { if (dist(c.x, c.y, e.x, e.y) < w.area + 260) tooClose = true; continue; }
          s = this.scoreBlast(e.x, e.y, w.area + 60, 150, enemies, friends) - 60;
        }
        add({ score: s, weapon: id, angle: null, target: { x: e.x, y: e.y } });
      }
    }

    // ---- choose: the better the CPU, the more sensible its choice
    let list = Object.values(bestPer).filter(p => p.score > -150).sort((a, b) => b.score - a.score);
    this.considered = list.map(p => `${p.weapon}:${Math.round(p.score)}`); // (handy when testing)
    let best = list[0] || { score: -Infinity };
    if (list.length > 1 && !g.lockedWeapon) {
      const r = Math.random();
      if (r > sk.smart) {
        // a worse pick: one of the next few, or (easy) just anything we have aimed roughly at someone
        const near = list.slice(1, 4);
        best = near[randInt(0, near.length - 1)];
        if (sk.wild && Math.random() < sk.wild) {
          const wild = this.wildPlan(enemies);
          if (wild) best = wild;
        }
      }
    }

    let nearest = enemies[0];
    for (const e of enemies) if (dist(e.x, e.y, c.x, c.y) < dist(nearest.x, nearest.y, c.x, c.y)) nearest = e;

    if (g.lockedWeapon) {
      // second shotgun / MP5 shot with nothing in sight: fire towards the nearest enemy anyway
      if (best.weapon !== g.lockedWeapon && nearest) {
        const dx = nearest.x - c.x, dy = nearest.y - c.y;
        best = { score: 0, weapon: g.lockedWeapon, facing: dx >= 0 ? 1 : -1, angle: clamp(Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI, -85, 85), power: 1 };
      }
    } else if (!best.wild) {
      // hurt with an enemy right next to us: get away
      if (c.hp < c.maxHp * 0.35 && nearest && dist(nearest.x, nearest.y, c.x, c.y) < 220 && best.score < 300 && has('teleport') && Math.random() < sk.smart) {
        const spot = this.findTeleportSpot(c, true);
        if (spot) return { score: 0, weapon: 'teleport', angle: null, target: spot };
      }
      // (a CPU whose only good weapons work up close keeps walking towards them while there's time)
      if ((best.score < 50 || !best.weapon) && nearest && (this.walks < 1 || (this.walks < 6 && g.turnTimer > 10))) {
        // nothing worth shooting at: get closer to the nearest enemy (or step back from one that's too close for our big gun)
        const towards = nearest.x >= c.x ? 1 : -1;
        best = { ...best, walkDir: tooClose ? -towards : towards };
      } else if (best.score < 0 && this.walked && nearest && Math.abs(nearest.x - c.x) > 600) {
        // still nothing after walking and the enemy is far away: teleport closer, or fling yourself there
        const spot = has('teleport') && this.findTeleportSpot(nearest, false);
        if (spot) best = { score: 0, weapon: 'teleport', angle: null, target: spot };
        else if (has('sling')) best = { score: 0, weapon: 'sling', angle: rand(40, 55), facing: nearest.x >= c.x ? 1 : -1, power: rand(0.6, 0.85) };
      }
      // nothing worth shooting at: call in a supply crate right next to us
      if (best.score < 30 && this.walked && has('supply') && !best.weapon?.startsWith('tele') && best.weapon !== 'sling') {
        const x = clamp(c.x + rand(-40, 40), 40, WORLD_W - 40);
        best = { score: 0, weapon: 'supply', angle: null, target: { x, y: c.y } };
      }
      // hurt and nothing worth shooting at: rest and heal instead
      if (best.score < 30 && this.walked && c.hp < c.maxHp * 0.4 && has('skip')) best = { score: 0, weapon: 'skip', angle: null };
    }
    if (!best.weapon || !g.hasAmmo(c, best.weapon)) {
      const fb = g.fallbackWeapon(c);
      best = { ...best, weapon: fb, angle: 45, facing: c.facing, power: 0.6, target: nearest ? { x: nearest.x, y: nearest.y } : { x: c.x + 200, y: c.y } };
    }

    // human-like aiming error (the sniper scope helps a lot)
    if (best.angle != null) {
      const k = WEAPON[best.weapon].scope ? 0.3 : 1;
      best.angle = clamp(best.angle + rand(-sk.angle, sk.angle) * k, -85, 85);
      best.power = clamp((best.power || 1) + rand(-sk.power, sk.power), 0.1, 1);
    }
    if (best.target && WEAPON[best.weapon].kind === 'target' && !AI_TOOL_PLANS.has(best.weapon)) {
      best.target = { x: clamp(best.target.x + rand(-sk.target, sk.target), 10, WORLD_W - 10), y: best.target.y };
    }
    return best;
  }

  // An easy CPU sometimes just grabs something and lets fly roughly at the nearest enemy
  wildPlan(enemies) {
    const g = this.g, c = this.c;
    const pool = WEAPONS.filter(w => w.group !== 'tool' && w.kind !== 'skip' && this.has(w.id) && !['dynamite', 'mine', 'claymore', 'smoke'].includes(w.id));
    if (!pool.length || !enemies.length) return null;
    const w = pool[randInt(0, pool.length - 1)];
    const e = enemies[randInt(0, enemies.length - 1)];
    const dx = e.x - c.x, dy = e.y - c.y;
    const angle = clamp(Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI + rand(5, 35), -80, 80);
    return { score: 0, wild: true, weapon: w.id, angle, facing: dx >= 0 ? 1 : -1, power: rand(0.4, 0.95), target: { x: e.x + rand(-120, 120), y: e.y } };
  }
}
