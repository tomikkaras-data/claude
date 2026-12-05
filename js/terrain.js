// ---------------------------------------------------------------------------
// Destructible terrain: a solid/empty bitmask plus a painted canvas
// ---------------------------------------------------------------------------

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

class Terrain {
  constructor(w, h, theme) {
    this.w = w;
    this.h = h;
    this.theme = theme;
    this.mask = new Uint8Array(w * h);
    this.cave = new Uint8Array(w * h);   // where caves were dug (drawn as a dark backdrop)
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.hard = new Uint8Array(w * h);   // indestructible pixels (city buildings and blocks)
    this.buildings = [];
    this.bunkers = [];                   // placed anti-nuke shelters (and watchtower rooms)
    this.ladders = [];                   // climbable ladders (watchtowers)
    this.roofs = [];                     // watchtower roofs (walking can't carry you over the battlements)
    this.bunkerMask = null;             // their (impenetrable) shell pixels                 // city buildings, so they can collapse when undermined
    this.dirty = false;
    this.hardCanvas = null;
    this.generate();
    this.paint();
    if (theme.city) this.buildCity();
  }

  isSolid(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || x >= this.w || y < 0) return false;
    if (y >= this.h) return true;
    return this.mask[y * this.w + x] === 1;
  }

  // Does a character-sized circle centred at (x, y) overlap solid ground?
  collides(x, y, r = CHAR_R) {
    if (r > 14) { // big bodies (the monster): check rings of points so thin ground can't slip between them
      if (this.isSolid(x, y)) return true;
      for (const rr of [r, r * 0.6]) {
        const n = Math.ceil(Math.PI * 2 * rr / 7);
        for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; if (this.isSolid(x + Math.cos(a) * rr, y + Math.sin(a) * rr)) return true; }
      }
      return false;
    }
    const d = r * 0.7;
    return this.isSolid(x, y) ||
      this.isSolid(x, y + r) || this.isSolid(x, y - r) ||
      this.isSolid(x + r, y) || this.isSolid(x - r, y) ||
      this.isSolid(x + d, y + d) || this.isSolid(x - d, y + d) ||
      this.isSolid(x + d, y - d) || this.isSolid(x - d, y - d);
  }

  fillEllipse(cx, cy, rx, ry, value, flatTop = false) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, cy + ry); y++) {
      const dy = (y - cy) / ry;
      if (flatTop && dy < -0.35) continue;
      const span = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
      for (let x = Math.max(0, Math.floor(cx - span)); x <= Math.min(this.w - 1, cx + span); x++) {
        this.mask[y * this.w + x] = value;
        if (!value) this.cave[y * this.w + x] = 1;
      }
    }
  }

  generate() {
    const { w, h } = this;
    const gen = this.theme.gen || { amp: 1, rough: 1, caves: 1, islands: 1, channel: 0.5 };
    const waves = [
      { amp: rand(80, 130) * gen.amp, freq: rand(1.0, 2.2) },
      { amp: rand(35, 65) * gen.amp,  freq: rand(3, 5) },
      { amp: rand(15, 30) * gen.rough, freq: rand(7, 11) },
      { amp: rand(4, 9) * gen.rough,   freq: rand(20, 30) },
    ].map(wv => ({ ...wv, phase: rand(0, Math.PI * 2) }));
    const base = h - 400 + rand(-40, 30);
    const heights = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      let y = base;
      for (const wv of waves) y += wv.amp * Math.sin((x / 1600) * Math.PI * 2 * wv.freq + wv.phase);
      heights[x] = Math.max(140, y);
      this.heights = heights;
    }

    // Sometimes cut watery channels through the land
    const channels = (Math.random() < gen.channel ? 1 : 0) + (w > 2000 && Math.random() < gen.channel + 0.1 ? 1 : 0);
    for (let ch = 0; ch < channels; ch++) {
      const cx = rand(w * 0.2, w * 0.8);
      const half = rand(25, 45);
      for (let x = Math.floor(cx - half * 2); x < cx + half * 2; x++) {
        if (x < 0 || x >= w) continue;
        const t = Math.max(0, 1 - Math.abs(x - cx) / (half * 2));
        const s = t * t * (3 - 2 * t);
        heights[x] = heights[x] * (1 - s) + (WATER_Y + 30) * s;
      }
    }

    for (let x = 0; x < w; x++) {
      for (let y = Math.ceil(heights[x]); y < h; y++) this.mask[y * w + x] = 1;
    }

    // Caves
    const scale = w / 1600;
    const caves = Math.round(randInt(4, 8) * scale * gen.caves);
    for (let i = 0; i < caves; i++) {
      const cx = rand(60, w - 60);
      const cy = heights[Math.floor(cx)] + rand(70, 220);
      if (cy > WATER_Y - 40) continue;
      const rx = rand(30, 70), ry = rand(18, 34);
      for (let k = 0; k < 4; k++) {
        this.fillEllipse(cx + rand(-rx, rx) * 0.6, cy + rand(-ry, ry) * 0.4, rx * rand(0.5, 0.9), ry * rand(0.6, 1), 0);
      }
    }

    // Floating islands
    const islands = Math.round(randInt(1, 3) * scale * gen.islands);
    for (let i = 0; i < islands; i++) {
      const rx = rand(55, 110), ry = rand(16, 28);
      const cx = rand(rx + 20, w - rx - 20);
      let ground = Infinity;
      for (let x = Math.floor(cx - rx); x < cx + rx; x++) ground = Math.min(ground, heights[x]);
      const cy = Math.min(ground - 90, rand(h - 730, h - 570));
      if (cy < 120) continue;
      this.fillEllipse(cx, cy, rx, ry, 1, true);
      this.fillEllipse(cx + rand(-rx, rx) * 0.4, cy + ry * 0.3, rx * 0.55, ry * 1.1, 1, true);
    }
  }

  paint() {
    const { w, h, theme } = this;
    const img = this.ctx.createImageData(w, h);
    const d = img.data;
    for (let x = 0; x < w; x++) {
      let depth = 0;
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        if (!this.mask[i]) { depth = 0; continue; }
        depth++;
        const n = hash2(x, y);
        let c;
        if (depth <= 4) c = theme.grass;
        else if (depth <= 8) c = theme.grassDark;
        else {
          const t = Math.min(1, depth / 160);
          const stripe = 0.92 + 0.08 * Math.sin(y * 0.18 + Math.sin(x * 0.03) * 3);
          c = [0, 1, 2].map(k => (theme.dirt[k] * (1 - t) + theme.rock[k] * t) * stripe);
          if (n < 0.012) c = c.map(v => v * 1.35);
        }
        const shade = 0.9 + n * 0.12;
        d[i * 4] = Math.min(255, c[0] * shade);
        d[i * 4 + 1] = Math.min(255, c[1] * shade);
        d[i * 4 + 2] = Math.min(255, c[2] * shade);
        d[i * 4 + 3] = 255;
      }
    }
    this.ctx.putImageData(img, 0, 0);

    // Dark rock wall visible behind caves, so they read as tunnels
    this.backdrop = document.createElement('canvas');
    this.backdrop.width = w;
    this.backdrop.height = h;
    const bctx = this.backdrop.getContext('2d');
    const bimg = bctx.createImageData(w, h);
    const b = bimg.data;
    for (let i = 0; i < w * h; i++) {
      if (!this.cave[i]) continue;
      const shade = 0.4 + hash2(i % w, (i / w) | 0) * 0.06;
      b[i * 4] = theme.rock[0] * shade;
      b[i * 4 + 1] = theme.rock[1] * shade;
      b[i * 4 + 2] = theme.rock[2] * shade;
      b[i * 4 + 3] = 255;
    }
    bctx.putImageData(bimg, 0, 0);
  }

  isHard(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return false;
    return this.hard[y * this.w + x] === 1;
  }

  carve(cx, cy, r) {
    const r2 = r * r;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(this.h - 1, cy + r); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(this.w - 1, cx + r); x++) {
        const dx = x - cx, dy = y - cy, i = y * this.w + x;
        if (dx * dx + dy * dy <= r2 && !this.hard[i]) this.mask[i] = 0; // buildings can't be destroyed
      }
    }
    this.dirty = true;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000'; // fully opaque, or the hole is only partly erased
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = this.theme.burn;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // City theme: indestructible concrete and steel buildings on top of normal (destructible) ground,
  // plus a few loose blocks and steel girders. They're drawn on their own layer so blasts can't erase them.
  buildCity() {
    const { w, h } = this, H = this.heights;
    this.hardCanvas = document.createElement('canvas');
    this.hardCanvas.width = w;
    this.hardCanvas.height = h;
    const ctx = this.hardCanvas.getContext('2d');
    const solidRect = (x0, y0, x1, y1) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, y1); y++) {
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, x1); x++) { const i = y * w + x; this.mask[i] = 1; this.hard[i] = 1; }
      }
    };
    const concrete = (x0, y0, bw, bh) => {
      ctx.fillStyle = '#b9bdc4';
      ctx.fillRect(x0, y0, bw, bh);
      ctx.fillStyle = '#9ea3ab';
      ctx.fillRect(x0, y0, bw, 4);
      ctx.fillStyle = 'rgba(40,60,90,0.75)';                     // windows
      for (let y = y0 + 12; y < y0 + bh - 16; y += 18) for (let x = x0 + 8; x < x0 + bw - 10; x += 16) ctx.fillRect(x, y, 8, 10);
      ctx.strokeStyle = '#7d828a'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, bw - 2, bh - 2);
    };
    const steel = (x0, y0, bw, bh) => {
      ctx.fillStyle = '#5c6a79';
      ctx.fillRect(x0, y0, bw, bh);
      ctx.fillStyle = '#4a5664';
      for (let y = y0 + 14; y < y0 + bh; y += 22) ctx.fillRect(x0, y, bw, 4);   // girders
      ctx.fillStyle = '#8b97a5';
      for (let y = y0 + 6; y < y0 + bh; y += 22) for (let x = x0 + 5; x < x0 + bw - 3; x += 12) ctx.fillRect(x, y, 2, 2); // rivets
      ctx.fillStyle = 'rgba(255,220,120,0.55)';
      for (let y = y0 + 20; y < y0 + bh - 12; y += 22) for (let x = x0 + 10; x < x0 + bw - 12; x += 22) if ((x + y) % 3) ctx.fillRect(x, y - 4, 7, 6);
      ctx.strokeStyle = '#323b45'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, bw - 2, bh - 2);
    };
    // buildings along the surface
    for (let x = rand(40, 120); x < w - 80;) {
      const bw = rand(60, 150);
      const x0 = Math.floor(x), x1 = Math.floor(Math.min(w - 20, x + bw));
      let top = Infinity, low = -Infinity;
      for (let xi = x0; xi < x1; xi++) { top = Math.min(top, H[xi]); low = Math.max(low, H[xi]); }
      if (low < WATER_Y - 40 && x1 - x0 > 40) {
        const bh = rand(60, 210);
        const roof = Math.max(60, top - bh);
        solidRect(x0, roof, x1, low + 14);
        const kind = Math.random() < 0.5 ? 'concrete' : 'steel';
        (kind === 'concrete' ? concrete : steel)(x0, roof, x1 - x0, low + 14 - roof);
        this.buildings.push({ x0, x1, roof: Math.floor(roof), base: Math.ceil(low + 14), kind, support: 0 });
      }
      x += bw + rand(70, 220);
    }
    // loose concrete/steel blocks and floating girders
    const extras = Math.round(randInt(3, 6) * w / 1600);
    for (let i = 0; i < extras; i++) {
      const bx = rand(40, w - 100);
      if (Math.random() < 0.5) {                      // a girder in the air
        const gw = rand(70, 120), gy = H[Math.floor(bx)] - rand(110, 200);
        if (gy < 80) continue;
        solidRect(bx, gy, bx + gw, gy + 10);
        steel(bx, gy, gw, 10);
      } else {                                         // a block sitting on the ground
        const bw = rand(26, 44), bh = rand(18, 32), gy = H[Math.floor(bx + bw / 2)];
        if (gy > WATER_Y - 30) continue;
        solidRect(bx, gy - bh, bx + bw, gy + 6);
        (Math.random() < 0.5 ? concrete : steel)(bx, gy - bh, bw, bh + 6);
      }
    }
  }

  // A thin straight tunnel (plasma laser): clears every soft pixel within r of the segment
  carveLine(x0, y0, x1, y1, r) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 1.5)), r2 = r * r, { w, h } = this;
    let any = false;
    for (let k = 0; k <= n; k++) {
      const cx = x0 + (x1 - x0) * k / n, cy = y0 + (y1 - y0) * k / n;
      if (cx < -r || cx > w + r || cy < -r || cy > h + r) continue;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) {
          const i = y * w + x;
          if (this.mask[i] && !this.hard[i] && (x - cx) ** 2 + (y - cy) ** 2 <= r2) { this.mask[i] = 0; any = true; }
        }
      }
    }
    if (!any) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-atop';      // a scorched green rim
    ctx.strokeStyle = 'rgba(40,90,30,0.85)';
    ctx.lineWidth = r * 2 + 4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';  // the hole itself
    ctx.strokeStyle = '#000';
    ctx.globalAlpha = 1;
    ctx.lineWidth = r * 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.restore();
    this.dirty = true;
  }

  ensureHardCanvas() {
    if (this.hardCanvas) return this.hardCanvas;
    this.hardCanvas = document.createElement('canvas');
    this.hardCanvas.width = this.w;
    this.hardCanvas.height = this.h;
    return this.hardCanvas;
  }

  // Geometry of a bunker centred on (cx, cy)
  bunkerRect(cx, cy) {
    const B = BUNKER, x0 = Math.round(cx - B.w / 2), y0 = Math.round(cy - B.h / 2);
    const b = { x0, y0, x1: x0 + B.w, y1: y0 + B.h };
    b.ix0 = x0 + B.wall; b.ix1 = b.x1 - B.wall; b.iy0 = y0 + B.roof; b.iy1 = b.y1 - B.floor; // the room inside
    b.dy0 = b.iy1 - B.door;                                                                   // tunnel openings (bottom corners)
    return b;
  }

  // Is (x, y) in the room inside a bunker (or its tunnel openings)?
  shelterAt(x, y) {
    for (const b of this.bunkers) if (x >= b.x0 && x <= b.x1 && y >= b.iy0 && y <= b.iy1 && (x >= b.ix0 && x <= b.ix1 || y >= b.dy0)) return b;
    return null;
  }

  isBunker(x, y) {
    if (!this.bunkerMask) return false;
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return false;
    return this.bunkerMask[y * this.w + x] === 1;
  }

  placeBunker(cx, cy) {
    const b = this.bunkerRect(cx, cy), { w } = this;
    if (!this.bunkerMask) this.bunkerMask = new Uint8Array(this.w * this.h);
    const domes = [b.x0 + 0.2 * BUNKER.w, b.x0 + 0.8 * BUNKER.w];
    const inShell = (x, y) => {
      if (x < b.x0 || x >= b.x1) return false;
      // rounded ends, like a pillbox
      const r = 30;
      if (y < b.y0 + r && (x < b.x0 + r || x >= b.x1 - r)) {
        const ccx = x < b.x0 + r ? b.x0 + r : b.x1 - r;
        if ((x - ccx) ** 2 + (y - (b.y0 + r)) ** 2 > r * r) return false;
      }
      if (y >= b.y0 && y < b.y1) return true;
      return domes.some(d => (x - d) ** 2 + (y - b.y0) ** 2 <= 15 * 15 && y < b.y0); // cupolas on the roof
    };
    for (let y = Math.max(0, b.y0 - 16); y < Math.min(this.h, b.y1); y++) {
      for (let x = Math.max(0, b.x0); x < Math.min(w, b.x1); x++) {
        const i = y * w + x;
        if (y >= b.iy0 && y <= b.iy1 && ((x >= b.ix0 && x <= b.ix1) || y >= b.dy0)) {
          this.mask[i] = 0; this.hard[i] = 0; this.bunkerMask[i] = 0; continue; // hollow room and tunnels
        }
        if (inShell(x, y)) { this.mask[i] = 1; this.hard[i] = 1; this.bunkerMask[i] = 1; }
      }
    }
    // the soil that was inside the room is gone
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-out';
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(b.x0, b.iy0, BUNKER.w, b.iy1 - b.iy0 + 1);
    this.ctx.restore();
    this.drawBunker(b, domes);
    this.bunkers.push(b);
    return b;
  }

  drawBunker(b, domes) {
    const ctx = this.ensureHardCanvas().getContext('2d'), B = BUNKER, W = B.w;
    ctx.save();
    // concrete shell with rounded ends
    const r = 30;
    ctx.beginPath();
    ctx.moveTo(b.x0, b.y1);
    ctx.lineTo(b.x0, b.y0 + r);
    ctx.arc(b.x0 + r, b.y0 + r, r, Math.PI, Math.PI * 1.5);
    ctx.lineTo(b.x1 - r, b.y0);
    ctx.arc(b.x1 - r, b.y0 + r, r, Math.PI * 1.5, 0);
    ctx.lineTo(b.x1, b.y1);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, b.y0, 0, b.y1);
    g.addColorStop(0, '#9a9c92'); g.addColorStop(1, '#73766d');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // weathering: pale streaks and rusty patches running down the concrete
    for (let k = 0; k < 26; k++) {
      const x = b.x0 + ((k * 53) % W), len = 12 + (k * 17) % 50;
      ctx.fillStyle = k % 3 ? 'rgba(235,235,225,0.35)' : 'rgba(150,90,50,0.28)';
      ctx.fillRect(x, b.y0 + 4 + (k * 7) % 20, 2 + (k % 3), len);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(b.x0, b.y0 + 6, W, 3);
    // railing brackets along the front
    ctx.strokeStyle = '#3a3c37'; ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) {
      const x = b.ix0 + 14 + k * (b.ix1 - b.ix0 - 28) / 6;
      ctx.beginPath(); ctx.moveTo(x, b.y0 + 10); ctx.lineTo(x, b.y0 + 20); ctx.lineTo(x + 5, b.y0 + 24); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(b.ix0 + 10, b.y0 + 16); ctx.lineTo(b.ix1 - 10, b.y0 + 16); ctx.stroke();
    // embrasures (small gun slits) on the ends
    ctx.fillStyle = '#26271f';
    ctx.fillRect(b.x0 + 6, b.y0 + 40, 8, 6); ctx.fillRect(b.x1 - 14, b.y0 + 40, 8, 6);
    // the room inside: dark walls, stairs, a ladder up to a roof hatch, a lamp
    ctx.fillStyle = '#3c3e38';
    ctx.fillRect(b.ix0, b.iy0, b.ix1 - b.ix0, b.iy1 - b.iy0);
    ctx.fillRect(b.x0, b.dy0, B.wall + 1, B.door);           // tunnel openings at the bottom
    ctx.fillRect(b.ix1 - 1, b.dy0, B.wall + 1, B.door);
    ctx.fillStyle = '#26281f';
    ctx.beginPath(); ctx.ellipse(b.x0 + 2, b.dy0 + B.door / 2, 6, B.door / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x1 - 2, b.dy0 + B.door / 2, 6, B.door / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#55584f';                                  // stairs going down to the left
    for (let k = 0; k < 5; k++) ctx.fillRect(b.ix0 + 10 + k * 9, b.iy1 - 6 - (4 - k) * 5, 9, 6 + (4 - k) * 5);
    ctx.strokeStyle = '#8a8d80'; ctx.lineWidth = 1.5;          // ladder and hatch
    const lx = b.x0 + W * 0.62;
    ctx.beginPath(); ctx.moveTo(lx, b.iy0); ctx.lineTo(lx, b.iy1); ctx.moveTo(lx + 10, b.iy0); ctx.lineTo(lx + 10, b.iy1);
    for (let y = b.iy0 + 5; y < b.iy1; y += 7) { ctx.moveTo(lx, y); ctx.lineTo(lx + 10, y); }
    ctx.stroke();
    ctx.fillStyle = '#4b6b45'; ctx.fillRect(lx - 4, b.iy0 - 3, 18, 4);
    ctx.fillStyle = 'rgba(255,220,120,0.9)'; ctx.beginPath(); ctx.arc(b.x0 + W * 0.42, b.iy0 + 6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.08)'; ctx.beginPath(); ctx.moveTo(b.x0 + W * 0.42, b.iy0 + 6); ctx.lineTo(b.x0 + W * 0.3, b.iy1); ctx.lineTo(b.x0 + W * 0.54, b.iy1); ctx.fill();
    // a small sign by the door
    ctx.fillStyle = '#e9ecef'; ctx.fillRect(b.x0 + W * 0.47, b.iy0 + 8, 20, 9);
    ctx.fillStyle = '#c92a2a'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☢', b.x0 + W * 0.47 + 10, b.iy0 + 15);
    ctx.restore();
    ctx.strokeStyle = '#4a4c44'; ctx.lineWidth = 2; ctx.stroke();
    // green cupolas with viewing slits
    for (const d of domes) {
      ctx.fillStyle = '#5f7a5c';
      ctx.beginPath(); ctx.arc(d, b.y0 + 1, 15, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#7d9a78'; ctx.beginPath(); ctx.arc(d - 4, b.y0 - 5, 6, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#1e211c'; ctx.fillRect(d - 9, b.y0 - 6, 18, 3);
      ctx.fillStyle = '#6f726a'; ctx.fillRect(d - 17, b.y0 - 1, 34, 4);
    }
    // barbed wire along the roof
    ctx.strokeStyle = 'rgba(60,60,60,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = b.x0 + 30; x < b.x1 - 30; x += 6) { ctx.moveTo(x, b.y0 - 3); ctx.arc(x + 3, b.y0 - 5, 3.5, Math.PI, Math.PI * 3); }
    ctx.stroke();
    ctx.restore();
  }

  // Watchtower standing on the ground at (cx, gy): returns its geometry
  towerRect(cx, gy) {
    const T = TOWER, x0 = Math.round(cx - T.w / 2), x1 = x0 + T.w, y1 = Math.round(gy) + 4, y0 = y1 - T.h;
    const g = { cx: Math.round(cx), x0, x1, y0, y1 };
    g.roomTop = y0 + T.slab; g.roomBot = g.roomTop + T.room; g.floorBot = g.roomBot + T.slab; // room under the roof
    g.lx0 = g.cx - T.hatch; g.lx1 = g.cx + T.hatch;                                        // hatches / ladder column
    g.legL = [x0 + 8, x0 + 8 + T.leg]; g.legR = [x1 - 8 - T.leg, x1 - 8];                  // lower walls
    g.base = y1 - 4; g.doorTop = g.base - T.door;
    return g;
  }

  placeTower(cx, gy) {
    const g = this.towerRect(cx, gy), T = TOWER, { w, h } = this;
    if (!this.bunkerMask) this.bunkerMask = new Uint8Array(w * h);
    const solid = (x, y) => {
      if (y < g.y0 - T.parapet || y >= g.y1 || x < g.x0 || x >= g.x1) return 0;           // 0 = leave terrain alone
      const inHatch = x >= g.lx0 && x <= g.lx1;
      if (y < g.y0) return (x < g.x0 + 8 || x >= g.x1 - 8) ? 1 : -1;                    // battlements, open middle
      if (y < g.roomTop) return inHatch ? -1 : 1;                                        // roof slab with hatch
      if (y < g.roomBot) return (x < g.x0 + T.wall || x >= g.x1 - T.wall) ? 1 : -1;      // room walls / room
      if (y < g.floorBot) return inHatch ? -1 : 1;                                       // room floor with hatch
      const inLegL = x >= g.legL[0] && x < g.legL[1], inLegR = x >= g.legR[0] && x < g.legR[1];
      if (y >= g.base) return x >= g.legL[0] && x < g.legR[1] ? 1 : 0;                   // ground floor slab
      if (inLegL || inLegR) return y >= g.doorTop ? -1 : 1;                              // walls with doors at the bottom
      if (x >= g.legL[1] && x < g.legR[0]) return -1;                                    // hollow shaft
      return 0;
    };
    for (let y = Math.max(0, g.y0 - T.parapet); y < Math.min(h, g.y1); y++) {
      for (let x = Math.max(0, g.x0); x < Math.min(w, g.x1); x++) {
        const v = solid(x, y), i = y * w + x;
        if (v === 1) { this.mask[i] = 1; this.hard[i] = 1; this.bunkerMask[i] = 1; }
        else if (v === -1) { this.mask[i] = 0; this.hard[i] = 0; this.bunkerMask[i] = 0; }
      }
    }
    // clear the soil painted inside the hollow parts
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-out';
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(g.x0, g.roomTop, g.x1 - g.x0, g.roomBot - g.roomTop);
    this.ctx.fillRect(g.legL[0], g.floorBot, g.legR[1] - g.legL[0], g.base - g.floorBot);
    this.ctx.fillRect(g.x0, g.y0 - T.parapet, g.x1 - g.x0, T.parapet);
    this.ctx.restore();
    // the room under the roof is a shelter like the bunker's; the ladder runs from the ground floor to the roof
    this.bunkers.push({ tower: true, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.floorBot, ix0: g.x0 + T.wall, ix1: g.x1 - T.wall, iy0: g.roomTop, iy1: g.roomBot, dy0: Infinity });
    this.roofs.push({ x0: g.x0 + 8, x1: g.x1 - 8, y: g.y0 });
    this.ladders.push({ x0: g.cx - 16, x1: g.cx + 16, cx: g.cx, y0: g.y0 - CHAR_R - 1, y1: g.base - CHAR_R - 1 });
    this.drawTower(g);
    return g;
  }

  drawTower(g) {
    const ctx = this.ensureHardCanvas().getContext('2d'), T = TOWER;
    ctx.save();
    const stone = (x, y, ww, hh) => {
      ctx.fillStyle = '#9aa0a8'; ctx.fillRect(x, y, ww, hh);
      ctx.strokeStyle = 'rgba(60,64,70,0.45)'; ctx.lineWidth = 1;
      for (let yy = y + 8; yy < y + hh; yy += 8) { ctx.beginPath(); ctx.moveTo(x, yy + 0.5); ctx.lineTo(x + ww, yy + 0.5); ctx.stroke(); }
      for (let yy = y, r = 0; yy < y + hh; yy += 8, r++) for (let xx = x + (r % 2 ? 6 : 0); xx < x + ww; xx += 12) { ctx.beginPath(); ctx.moveTo(xx + 0.5, yy); ctx.lineTo(xx + 0.5, Math.min(y + hh, yy + 8)); ctx.stroke(); }
    };
    // dark insides first
    ctx.fillStyle = '#34373c';
    ctx.fillRect(g.legL[1], g.floorBot, g.legR[0] - g.legL[1], g.base - g.floorBot);
    ctx.fillRect(g.x0 + T.wall, g.roomTop, g.x1 - g.x0 - 2 * T.wall, g.roomBot - g.roomTop);
    ctx.fillStyle = '#2a2c30';
    ctx.fillRect(g.legL[0], g.doorTop, T.leg, g.base - g.doorTop); ctx.fillRect(g.legR[0], g.doorTop, T.leg, g.base - g.doorTop);
    // lower walls, room walls, floors, roof
    stone(g.legL[0], g.floorBot, T.leg, g.doorTop - g.floorBot); stone(g.legR[0], g.floorBot, T.leg, g.doorTop - g.floorBot);
    stone(g.legL[0], g.base, g.legR[1] - g.legL[0], 4);
    stone(g.x0, g.roomTop, T.wall, g.roomBot - g.roomTop); stone(g.x1 - T.wall, g.roomTop, T.wall, g.roomBot - g.roomTop);
    stone(g.x0, g.roomBot, g.lx0 - g.x0, T.slab); stone(g.lx1 + 1, g.roomBot, g.x1 - g.lx1 - 1, T.slab);
    stone(g.x0, g.y0, g.lx0 - g.x0, T.slab); stone(g.lx1 + 1, g.y0, g.x1 - g.lx1 - 1, T.slab);
    // battlements on the roof
    stone(g.x0, g.y0 - T.parapet, 8, T.parapet); stone(g.x1 - 8, g.y0 - T.parapet, 8, T.parapet);
    ctx.fillStyle = '#7d838c'; ctx.fillRect(g.x0, g.y0 - 2, g.x1 - g.x0, 2);
    // arrow slits in the room walls
    ctx.fillStyle = '#1d1f22';
    ctx.fillRect(g.x0 + 3, g.roomTop + 16, 4, 14); ctx.fillRect(g.x1 - 7, g.roomTop + 16, 4, 14);
    // ladder all the way up the middle
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.cx - 7, g.y0 - 4); ctx.lineTo(g.cx - 7, g.base); ctx.moveTo(g.cx + 7, g.y0 - 4); ctx.lineTo(g.cx + 7, g.base);
    for (let y = g.y0; y < g.base; y += 7) { ctx.moveTo(g.cx - 7, y); ctx.lineTo(g.cx + 7, y); }
    ctx.stroke();
    // open roof hatch lid, a lamp in the room, a flag on the battlement
    ctx.fillStyle = '#6b4226'; ctx.save(); ctx.translate(g.lx1 + 1, g.y0); ctx.rotate(-1.1); ctx.fillRect(0, -3, 18, 3); ctx.restore();
    ctx.fillStyle = 'rgba(255,220,120,0.9)'; ctx.beginPath(); ctx.arc(g.x0 + 20, g.roomTop + 6, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a4d52'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(g.x1 - 4, g.y0 - T.parapet); ctx.lineTo(g.x1 - 4, g.y0 - T.parapet - 26); ctx.stroke();
    ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.moveTo(g.x1 - 4, g.y0 - T.parapet - 26); ctx.lineTo(g.x1 + 14, g.y0 - T.parapet - 21); ctx.lineTo(g.x1 - 4, g.y0 - T.parapet - 16); ctx.fill();
    ctx.restore();
  }

  // How many columns under a building still have ground in the few rows below its foundation
  buildingSupport(b) {
    let n = 0;
    for (let x = b.x0; x < b.x1; x++) {
      for (let y = b.base; y < Math.min(this.h, b.base + 6); y++) if (this.mask[y * this.w + x]) { n++; break; }
    }
    return n;
  }

  // Buildings whose ground has been more than half dug away are removed and returned (to fall apart)
  checkCollapse() {
    this.dirty = false;
    const fallen = [];
    for (const b of this.buildings) {
      if (b.down) continue;
      if (!b.support) b.support = this.buildingSupport(b) || 1;
      if (this.buildingSupport(b) >= b.support * 0.5) continue;
      b.down = true;
      for (let y = Math.max(0, b.roof); y < Math.min(this.h, b.base); y++) {
        for (let x = b.x0; x < b.x1; x++) { const i = y * this.w + x; this.mask[i] = 0; this.hard[i] = 0; }
      }
      this.hardCanvas.getContext('2d').clearRect(b.x0, b.roof, b.x1 - b.x0, b.base - b.roof);
      this.ctx.clearRect(b.x0, b.roof, b.x1 - b.x0, b.base - b.roof);
      fallen.push(b);
    }
    return fallen;
  }

  // Leave a small (destructible) chunk of rubble on the map
  stampBlock(x0, y0, bw, bh, color) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    for (let y = Math.max(0, y0); y < Math.min(this.h, y0 + bh); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.w, x0 + bw); x++) this.mask[y * this.w + x] = 1;
    }
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.fillRect(x0, y0, bw, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x0, y0, bw, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x0, y0 + bh - 1.5, bw, 1.5);
  }

  // All the spots in a column where a character can stand
  standSpots(x) {
    const spots = [];
    for (let y = CHAR_R + 2; y < WATER_Y - CHAR_R - 6; y++) {
      if (this.isSolid(x, y + CHAR_R + 1) && !this.collides(x, y)) spots.push(y);
    }
    return spots;
  }
}

// Sky, distant hills and sun painted once per match
function paintBackground(theme) {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d');
  // (the sky gradient and sun are painted in screen space by the game)

  if (theme.city) { // a far-off skyline instead of hills
    theme.hills.forEach((col, layer) => {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.5 + layer * 0.2;
      for (let x = -20; x < WORLD_W; x += rand(30, 70)) {
        const bw = rand(28, 70), bh = rand(80, 260) - layer * 40;
        ctx.fillRect(x, WORLD_H - 420 + layer * 60 - bh, bw, bh + 400);
      }
    });
    ctx.globalAlpha = 1;
    return c;
  }
  theme.hills.forEach((col, layer) => {
    const base = WORLD_H - 495 + layer * 90;
    const ph1 = rand(0, 6), ph2 = rand(0, 6);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.55 + layer * 0.15;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W + 8; x += 8) {
      const y = base + Math.sin(x * 0.004 + ph1) * 60 + Math.sin(x * 0.011 + ph2) * 25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  return c;
}
