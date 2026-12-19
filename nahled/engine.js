/* Engine v3: mapa větší než obrazovka, kamera sleduje hrdinu, klepnutím se chodí (BFS),
   postavy 16×24 s chůzí do 4 stran, předměty, NPC, viditelné příšery (slova k opakování). */
(function () {
  "use strict";
  const T = 16; // šířka pohledu: 12 až 14 dlaždic podle mapy (pak se škáluje na displej)
  const paintCache = {};
  const paint = (map) => paintCache[map.id] || (paintCache[map.id] = window.ART.paintMap(map));

  window.createWorld = function (canvas, map, opts) {
    const P = paint(map);
    const MW = P.w, MH = P.h;
    const ctx = canvas.getContext("2d");
    // malé místnosti celé na šířku displeje, velké mapy přiblížené (9 dlaždic)
    const VIEW_W = (MW <= 10 ? MW : 9) * T;
    let VW = VIEW_W, VH = 260, D = 1;
    function resize() {
      const r = canvas.parentElement.getBoundingClientRect();
      if (!r.width || !r.height) return;
      VW = VIEW_W; VH = Math.max(120, Math.round(VIEW_W * r.height / r.width));
      D = Math.max(1, Math.min(4, Math.round(r.width * (window.devicePixelRatio || 1) / VIEW_W)));
      canvas.width = VW * D; canvas.height = VH * D; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    }
    resize();
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas.parentElement);

    const objs = map.objects || [];
    objs.forEach(o => {
      if (o.roam) {
        if (!o.home) o.home = [o.x, o.y];
        o.fx = o.x; o.fy = o.y; o.flip = o.flip || 0;
        o.next = performance.now() + 900 + Math.random() * 2400;
      }
    });
    const foot = (o) => { const out = []; for (let j = 0; j < (o.h || 1); j++) for (let i = 0; i < (o.w || 1); i++) out.push([o.x + i, o.y + j]); return out; };
    const objAt = (x, y) => objs.find(o => !o.hidden && foot(o).some(([a, b]) => a === x && b === y));
    const blockedObj = (x, y) => objs.some(o => !o.hidden && o.block !== false && !o.animal && foot(o).some(([a, b]) => a === x && b === y));
    const mons = {}; // id -> {x,y,fx,fy,born,next}
    let attacked = false;
    const fading = [];
    const monAt = (x, y) => Object.keys(mons).find(id => mons[id].x === x && mons[id].y === y);
    const inside = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
    const freeTile = (x, y) => inside(x, y) && !P.blocked[y * MW + x] && !blockedObj(x, y);
    const walkable = (x, y) => freeTile(x, y) && !monAt(x, y);

    let start = opts.start || map.start;
    if (!start || !freeTile(start[0], start[1])) start = map.start;
    const p = { x: start[0], y: start[1], fx: start[0], fy: start[1], dir: opts.dir || "up", path: [], target: null, step: 0 };
    let cam = { x: 0, y: 0 }, camInit = false, marker = null, raf = 0, alive = true;

    // mlha: mapa se kreslí, jak jdeš (roguelike)
    const fog = map.explore && opts.fog ? (opts.fog.load(MW * MH) || new Uint8Array(MW * MH)) : null;
    let fogPat = null, walkTotal = 0;
    if (fog) for (let i = 0; i < MW * MH; i++) if (!P.blocked[i]) walkTotal++;
    function reveal(sx, sy) {
      if (!fog) return;
      if (sx == null) { sx = p.x; sy = p.y; }
      const R = map.revealR || (MW > 16 ? 4 : 3), seen = new Map([[sy * MW + sx, 0]]), q = [[sx, sy]];
      let changed = false;
      const mark = (x, y) => { if (inside(x, y) && !fog[y * MW + x]) { fog[y * MW + x] = 1; changed = true; } };
      while (q.length) {
        const [cx, cy] = q.shift(), d = seen.get(cy * MW + cx);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mark(cx + i, cy + j);
        if (d >= R) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy, k = ny * MW + nx;
          if (!inside(nx, ny) || P.blocked[k] || seen.has(k)) continue;
          seen.set(k, d + 1); q.push([nx, ny]);
        }
      }
      if (changed) { let n = 0; for (let i = 0; i < MW * MH; i++) if (fog[i] && !P.blocked[i]) n++; opts.fog.save(fog, Math.round(100 * n / Math.max(1, walkTotal))); }
    }
    function drawFog(ox, oy) {
      if (!fog) return;
      if (!fogPat) {
        const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
        g.fillStyle = "#efe6d2"; g.fillRect(0, 0, 32, 32); g.strokeStyle = "rgba(95,134,184,.22)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, 0.5); g.lineTo(32, 0.5); g.moveTo(0.5, 0); g.lineTo(0.5, 32); g.moveTo(0, 16.5); g.lineTo(32, 16.5); g.moveTo(16.5, 0); g.lineTo(16.5, 32); g.stroke();
        fogPat = ctx.createPattern(c, "repeat");
      }
      const x0 = Math.max(0, Math.floor(ox / T)), x1 = Math.min(MW, Math.ceil((ox + VW) / T) + 1), y0 = Math.max(0, Math.floor(oy / T)), y1 = Math.min(MH, Math.ceil((oy + VH) / T) + 1);
      ctx.fillStyle = fogPat;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!fog[y * MW + x]) ctx.fillRect(x * T - 0.3, y * T - 0.3, T + 0.6, T + 0.6);
      // okraj: roztřesená tušová linka mezi známým a neznámým
      ctx.strokeStyle = "rgba(29,27,32,.9)"; ctx.lineWidth = 0.8; ctx.setLineDash([2, 1.2]); ctx.beginPath();
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        if (fog[y * MW + x]) continue;
        const X = x * T, Y = y * T;
        if (inside(x, y - 1) && fog[(y - 1) * MW + x]) { ctx.moveTo(X, Y); ctx.lineTo(X + T, Y); }
        if (inside(x, y + 1) && fog[(y + 1) * MW + x]) { ctx.moveTo(X, Y + T); ctx.lineTo(X + T, Y + T); }
        if (inside(x - 1, y) && fog[y * MW + x - 1]) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + T); }
        if (inside(x + 1, y) && fog[y * MW + x + 1]) { ctx.moveTo(X + T, Y); ctx.lineTo(X + T, Y + T); }
      }
      ctx.stroke(); ctx.setLineDash([]);
    }

    function syncMonsters() {
      const want = map.noMonsters ? [] : opts.monsters();
      Object.keys(mons).forEach(id => { if (!want.includes(id)) delete mons[id]; });
      const cand = [];
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        if (!freeTile(x, y) || objAt(x, y)) continue;
        const d = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (d < 3 || d > 9) continue;
        cand.push([x, y]);
      }
      want.forEach(id => {
        if (mons[id] || !cand.length) return;
        const k = Math.floor(Math.random() * cand.length), [x, y] = cand.splice(k, 1)[0];
        if (monAt(x, y)) return;
        mons[id] = { x, y, fx: x, fy: y, born: performance.now(), next: performance.now() + 1500 + Math.random() * 2000, home: [x, y], spr: opts.monsterSprite ? opts.monsterSprite(id) : "rat" };
      });
    }
    function wander(now) {
      Object.keys(mons).forEach(id => {
        const m = mons[id];
        if (Math.abs(m.fx - m.x) > 0.01 || Math.abs(m.fy - m.y) > 0.01) { m.fx += Math.sign(m.x - m.fx) * Math.min(0.06, Math.abs(m.x - m.fx)); m.fy += Math.sign(m.y - m.fy) * Math.min(0.06, Math.abs(m.y - m.fy)); return; }
        if (opts.hunt && opts.paused && opts.paused()) { m.next = now + 2000; return; }
        if (opts.hunt && now - m.born > 3500) {
          if (now < m.next || attacked) return;
          m.next = now + 750;
          const dist = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
          if (dist <= 1) { attacked = true; p.path = []; p.target = null; face(m.x, m.y); opts.onMonster(id, true); return; }
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [m.x + dx, m.y + dy]).filter(([nx, ny]) => walkable(nx, ny) && !(nx === p.x && ny === p.y) && !objAt(nx, ny))
            .sort((a, b) => (Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y)) - (Math.abs(b[0] - p.x) + Math.abs(b[1] - p.y)) + (Math.random() - 0.5) * 0.5);
          if (dirs.length && Math.abs(dirs[0][0] - p.x) + Math.abs(dirs[0][1] - p.y) <= dist) { m.x = dirs[0][0]; m.y = dirs[0][1]; }
          return;
        }
        if (now < m.next || (p.target && p.target.mon === id)) return;
        m.next = now + 1800 + Math.random() * 2500;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5);
        for (const [dx, dy] of dirs) {
          const nx = m.x + dx, ny = m.y + dy;
          if (walkable(nx, ny) && !(nx === p.x && ny === p.y) && !objAt(nx, ny) && Math.abs(nx - m.home[0]) + Math.abs(ny - m.home[1]) <= 2) { m.x = nx; m.y = ny; break; }
        }
      });
      // Volně pobíhající zvířátka v městečku
      objs.forEach(o => {
        if (!o.roam || o.hidden) return;
        const dx = o.x - o.fx, dy = o.y - o.fy;
        if (Math.abs(dx) > 0.015 || Math.abs(dy) > 0.015) {
          const sp = o.swim ? 0.024 : o.hop ? 0.065 : (o.spr === "horse" || o.spr === "dog") ? 0.048 : 0.032;
          o.fx += Math.sign(dx) * Math.min(sp, Math.abs(dx));
          o.fy += Math.sign(dy) * Math.min(sp, Math.abs(dy));
          return;
        }
        o.fx = o.x; o.fy = o.y;
        if (o.still || now < o.next || (p.target && p.target.obj === o)) return;
        o.next = now + (o.hop ? 1600 : 2100) + Math.random() * 2800;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5);
        const maxR = o.range || 3;
        for (const [mx, my] of dirs) {
          const nx = o.x + mx, ny = o.y + my;
          if (!inside(nx, ny) || Math.abs(nx - o.home[0]) + Math.abs(ny - o.home[1]) > maxR) continue;
          if (o.swim) {
            if (map.tiles[ny][nx] === "w" && !objs.some(q => q !== o && q.x === nx && q.y === ny)) {
              if (mx !== 0) o.flip = mx > 0 ? 1 : 0;
              o.x = nx; o.y = ny; break;
            }
          } else {
            const tile = map.tiles[ny][nx];
            const isDoorOrExit = (map.exits || []).some(e => e.x === nx && e.y === ny) || objs.some(q => q !== o && (q.door || q.board || q.x === nx && q.y === ny));
            if (walkable(nx, ny) && tile !== "w" && tile !== "b" && !(nx === p.x && ny === p.y) && !isDoorOrExit) {
              if (mx !== 0) o.flip = mx > 0 ? 1 : 0;
              o.x = nx; o.y = ny; break;
            }
          }
        }
      });
    }

    function bfs(goals) {
      const key = (x, y) => y * MW + x;
      const gs = new Set(goals.map(g => key(g[0], g[1])));
      if (gs.has(key(p.x, p.y))) return [];
      const prev = new Map([[key(p.x, p.y), -1]]), q = [[p.x, p.y]];
      while (q.length) {
        const [cx, cy] = q.shift();
        for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
          if (prev.has(k) || !walkable(nx, ny)) continue;
          prev.set(k, key(cx, cy));
          if (gs.has(k)) {
            const path = []; let c = k;
            while (c !== key(p.x, p.y)) { path.unshift([c % MW, Math.floor(c / MW)]); c = prev.get(c); }
            return path;
          }
          q.push([nx, ny]);
        }
      }
      return null;
    }
    const around = (cells) => {
      const out = [];
      cells.forEach(([x, y]) => [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]].forEach(g => { if (walkable(g[0], g[1]) && !out.some(o => o[0] === g[0] && o[1] === g[1])) out.push(g); }));
      return out;
    };
    function goTo(tx, ty) {
      const mid = monAt(tx, ty), o = objAt(tx, ty);
      let goals, target = null;
      if (mid) { goals = around([[tx, ty]]); target = { mon: mid }; }
      else if (o) {
        if (o.swim) {
          goals = [];
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (walkable(o.x + dx, o.y + dy)) goals.push([o.x + dx, o.y + dy]);
        } else goals = (o.block === false || o.animal) ? [[o.x, o.y]] : around(foot(o));
        if (o.animal && !o.swim) { const a = around([[o.x, o.y]]); if (a.length) goals = a; }
        target = { obj: o };
      }
      else if (walkable(tx, ty)) goals = [[tx, ty]];
      else return;
      const path = bfs(goals);
      if (!path) return;
      p.path = path; p.target = target; marker = [tx, ty];
      if (!path.length) arrive();
    }
    function tap(ev) {
      const r = canvas.getBoundingClientRect();
      const sx = (ev.clientX - r.left) / r.width * VW + cam.x, sy = (ev.clientY - r.top) / r.height * VH + cam.y;
      let tx = Math.floor(sx / T), ty = Math.floor(sy / T);
      // klepnutí na hlavu postavy (16×24) počítej jako na postavu
      if (!objAt(tx, ty) && !monAt(tx, ty)) { const o2 = objAt(tx, ty + 1); if (o2 && o2.npc) ty += 1; }
      if (fog && inside(tx, ty) && !fog[ty * MW + tx]) return;
      goTo(tx, ty);
    }
    canvas.addEventListener("pointerdown", tap);

    function face(tx, ty) { const dx = tx - p.x, dy = ty - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
    function arrive() {
      marker = null;
      const t = p.target; p.target = null;
      if (!t) return;
      if (t.obj) {
        const o = t.obj, c = foot(o).sort((a, b) => Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y) - Math.abs(b[0] - p.x) - Math.abs(b[1] - p.y))[0];
        face(c[0], c[1]);
        if (o.npc) { const dx = p.x - o.x, dy = p.y - o.y; o.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
        opts.onObject(o);
      } else if (t.mon && mons[t.mon]) { face(mons[t.mon].x, mons[t.mon].y); opts.onMonster(t.mon); }
    }
    function update(dt) {
      if (!p.path.length) return;
      const [nx, ny] = p.path[0];
      if (p.revealFor !== ny * MW + nx) { p.revealFor = ny * MW + nx; reveal(nx, ny); }
      if (!walkable(nx, ny) && !(nx === p.x && ny === p.y)) { p.path = []; return; }
      const sp = dt * 5.5, dx = nx - p.fx, dy = ny - p.fy, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) p.dir = dx > 0 ? "right" : "left"; else if (dy) p.dir = dy > 0 ? "down" : "up";
      p.step += dt;
      if (d <= sp) {
        p.fx = p.x = nx; p.fy = p.y = ny; p.path.shift();
        reveal();
        if (opts.onStep) opts.onStep(p.x, p.y);
        if (!p.path.length) arrive();
      } else { p.fx += dx / d * sp; p.fy += dy / d * sp; }
    }

    const sprCache = {};
    function spr16(name) {
      if (sprCache[name]) return sprCache[name];
      const c = document.createElement("canvas"); window.drawSprite(c, name, 1); return (sprCache[name] = c);
    }
    function glow(g, x, y, rgb, r, a) { const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    function star(x, y, r) {
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath();
      ctx.fillStyle = "#f2c03c"; ctx.fill(); ctx.lineWidth = 0.45; ctx.strokeStyle = "#1d1b20"; ctx.lineJoin = "round"; ctx.stroke();
    }
    const flakes = map.snow ? Array.from({ length: 50 }, () => [Math.random() * 400, Math.random() * 400, 0.3 + Math.random() * 0.7]) : null;
    let dark = null;

    function draw(now) {
      // kamera
      const cov = Math.round((opts.cover ? opts.cover() : 0) * VH), vis = VH - cov;
      const tx = Math.max(0, Math.min(MW * T - VW, p.fx * T + 8 - VW / 2));
      const ty = Math.max(0, Math.min(MH * T - vis, p.fy * T - vis / 2 + 4));
      const cx = MW * T < VW ? -(VW - MW * T) / 2 : tx, cy = MH * T < vis ? -(vis - MH * T) / 2 : ty;
      if (!camInit) { cam.x = cx; cam.y = cy; camInit = true; } else { cam.x += (cx - cam.x) * 0.2; cam.y += (cy - cam.y) * 0.2; }
      const ox = Math.round(cam.x * D) / D, oy = Math.round(cam.y * D) / D;
      ctx.setTransform(D, 0, 0, D, 0, 0);
      ctx.fillStyle = map.bg || "#07060c"; ctx.fillRect(0, 0, VW, VH);
      ctx.setTransform(D, 0, 0, D, -ox * D, -oy * D);
      ctx.drawImage(P.ground.stable || P.ground, 0, 0, MW * T, MH * T);
      // třpyt vody
      if (map.water) {
        ctx.fillStyle = "#f3ead6";
        const x0 = Math.max(0, Math.floor(ox / T)), x1 = Math.min(MW, Math.ceil((ox + VW) / T)), y0 = Math.max(0, Math.floor(oy / T)), y1 = Math.min(MH, Math.ceil((oy + VH) / T));
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (map.tiles[y][x] === "w") {
          const k = Math.floor(now / 160 + x * 3 + y * 5) % 16; ctx.fillRect(x * T + k, y * T + 5 + ((x + y) % 2) * 5, 3, 0.5);
        }
      }
      // předměty pod postavami
      objs.forEach(o => { if (!o.hidden && o.under) drawObj(o, now); });
      (map.exits || []).forEach(e => drawExit(e, now));
      if (marker) { ctx.fillStyle = "rgba(217,80,63,.14)"; ctx.fillRect(marker[0] * T + 0.6, marker[1] * T + 0.6, T - 1.2, T - 1.2); ctx.strokeStyle = "#d9503f"; ctx.lineWidth = 0.8; ctx.setLineDash([1.8, 1.1]); ctx.strokeRect(marker[0] * T + 0.6, marker[1] * T + 0.6, T - 1.2, T - 1.2); ctx.setLineDash([]); }
      // seřazené podle y
      const list = objs.filter(o => !o.hidden && !o.under).map(o => ({ y: (o.roam ? o.fy : o.y) + (o.h || 1) - 1, o }))
        .concat(Object.keys(mons).map(id => ({ y: mons[id].fy, m: id })))
        .concat([{ y: p.fy + 0.01, pl: true }]).sort((a, b) => a.y - b.y);
      list.forEach(it => {
        if (it.pl) {
          const moving = p.path.length > 0, fr = moving ? 1 + (Math.floor(now / 150) % 2) * 2 : 0;
          const frame = p.dir === "left" || p.dir === "right" ? (moving ? Math.floor(now / 150) % 2 : 0) : fr;
          const px = Math.round(p.fx * T), py = Math.round(p.fy * T);
          ctx.fillStyle = "rgba(29,27,32,.28)"; ctx.beginPath(); ctx.ellipse(px + 8, py + 14, 5, 2, 0, 0, 7); ctx.fill();
          ctx.drawImage(window.ART.charSprite(opts.hero || "hero", p.dir, frame), px - 1, py - 12, 18, 27);
        } else if (it.m) {
          const m = mons[it.m], born = Math.min(1, (now - m.born) / 500);
          const name = m.spr;
          ctx.globalAlpha = born;
          ctx.fillStyle = "rgba(29,27,32,.28)"; ctx.beginPath(); ctx.ellipse(m.fx * T + 8, m.fy * T + 14, 6, 2, 0, 0, 7); ctx.fill();
          ctx.drawImage(spr16(name), m.fx * T, m.fy * T - 2 + Math.sin(now / 250 + m.x) * 1, 16, 16);
          ctx.globalAlpha = 1;
        } else drawObj(it.o, now);
      });
      ctx.drawImage(P.fg.stable || P.fg, 0, 0, MW * T, MH * T);
      drawFog(ox, oy);
      if (window.INK && window.INK.paperOver) window.INK.paperOver(ctx, ox - 2, oy - 2, VW + 4, VH + 4, 0.9);
      ctx.setTransform(D, 0, 0, D, 0, 0);
      // tma v jeskyni
      if (map.dark) {
        if (!dark || dark.width !== VW || dark.height !== VH) { dark = document.createElement("canvas"); dark.width = VW; dark.height = VH; }
        const d = dark.getContext("2d"); d.globalCompositeOperation = "source-over"; d.clearRect(0, 0, VW, VH);
        d.fillStyle = "rgba(29,27,32,0.6)"; d.fillRect(0, 0, VW, VH);
        d.globalCompositeOperation = "destination-out";
        const lx = p.fx * T + 8 - ox, ly = p.fy * T + 2 - oy, rad = 62 + Math.sin(now / 300) * 2;
        const gr = d.createRadialGradient(lx, ly, 8, lx, ly, rad); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        d.fillStyle = gr; d.fillRect(0, 0, VW, VH);
        objs.forEach(o => { if (o.light && !o.hidden) { const x = o.x * T + 8 - ox, y = o.y * T + 4 - oy, g2 = d.createRadialGradient(x, y, 2, x, y, 40); g2.addColorStop(0, "rgba(0,0,0,0.9)"); g2.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = g2; d.fillRect(x - 40, y - 40, 80, 80); } });
        ctx.drawImage(dark, 0, 0);
      }
      if (map.tint) { ctx.fillStyle = map.tint; ctx.fillRect(0, 0, VW, VH); }
      if (flakes) {
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(29,27,32,.55)"; ctx.lineWidth = 0.3;
        flakes.forEach(f => { f[1] += f[2] * 0.4; f[0] += Math.sin(now / 900 + f[1] / 25) * 0.2; if (f[1] > VH) { f[1] = -2; f[0] = Math.random() * VW; } ctx.beginPath(); ctx.arc(f[0] % VW, f[1], 0.5 + f[2] * 0.5, 0, 7); ctx.fill(); ctx.stroke(); });
      }
      // jiskry a šipka až nad tmou, aby byly vidět i ve sklepě
      ctx.setTransform(D, 0, 0, D, -ox * D, -oy * D);
      // jiskry u předmětů a zvířátek s novými slovy
      const blink = Math.floor(now / 400) % 2;
      objs.forEach(o => {
        const hasNewAnimal = o.animal && o.wordId && opts.isNew && opts.isNew(o.wordId);
        if (o.hidden || !(o.glint || hasNewAnimal || (o.words || []).some(opts.isNew))) return;
        if (fog && !fog[o.y * MW + o.x]) return;
        const sx = (o.roam ? o.fx : o.x) * T + 12, sy = (o.roam ? o.fy : o.y) * T + (o.npc ? -10 : o.animal ? -3 : -1) + (blink ? 0 : 1);
        star(sx + 1, sy + 1, blink ? 2.6 : 2);
      });
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i], k = (now - f.t) / 700; if (k >= 1) { fading.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - k; for (let j = 0; j < 8; j++) { const a = j / 8 * 6.28; star(f.x * T + 8 + Math.cos(a) * k * 14, f.y * T + 8 + Math.sin(a) * k * 14, 1.6); } ctx.globalAlpha = 1;
      }
      // šipka k dalšímu kroku
      const hl = opts.highlight && opts.highlight();
      let hx = null, hy = null, tall = false;
      if (hl && hl.obj) { const o = objs.find(x => x.id === hl.obj && !x.hidden); if (o) { hx = o.x + ((o.w || 1) - 1) / 2; hy = o.y; tall = !!o.npc; } }
      if (hl && hl.mon && mons[hl.mon]) { hx = mons[hl.mon].fx; hy = mons[hl.mon].fy; }
      if (hx !== null && fog && !fog[Math.round(hy) * MW + Math.round(hx)]) hx = null;
      if (hx !== null && !p.path.length) {
        const ax = Math.round(hx * T), ay = Math.round(hy * T) - (tall ? 18 : 9) + Math.round(Math.sin(now / 200) * 2);
        ctx.beginPath(); ctx.moveTo(ax + 4.5, ay - 1); ctx.lineTo(ax + 11.5, ay - 1); ctx.lineTo(ax + 8, ay + 5); ctx.closePath();
        ctx.fillStyle = "#d9503f"; ctx.fill(); ctx.lineWidth = 0.6; ctx.lineJoin = "round"; ctx.strokeStyle = "#1d1b20"; ctx.stroke();
      }
      ctx.setTransform(D, 0, 0, D, 0, 0);
    }
    function drawExit(e, now) {
      const X = e.x * T, Y = e.y * T, t = map.tiles[e.y][e.x];
      const d = e.arrow || (e.y === MH - 1 ? "down" : e.y === 0 ? "up" : e.x === 0 ? "left" : "right");
      if ("_sd".includes(t)) { ctx.fillStyle = "#d9503f"; ctx.strokeStyle = "#1d1b20"; ctx.lineWidth = 0.6; ctx.fillRect(X + 1.5, Y + 3.5, 13, 10); ctx.strokeRect(X + 1.5, Y + 3.5, 13, 10); ctx.strokeRect(X + 3, Y + 5, 10, 7); }
      const b = (Math.sin(now / 250) + 1) * 0.8, rot = { down: 0, up: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[d];
      ctx.save(); ctx.translate(X + 8, Y + 8); ctx.rotate(rot); ctx.translate(0, b);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [lw, col] of [[2.2, "#1d1b20"], [1, "#f2c03c"]]) { ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(-3.5, -3); ctx.lineTo(0, 0); ctx.lineTo(3.5, -3); ctx.moveTo(-3.5, 0.5); ctx.lineTo(0, 3.5); ctx.lineTo(3.5, 0.5); ctx.stroke(); }
      ctx.restore();
    }
    function drawObj(o, now) {
      const X = (o.roam ? o.fx : o.x) * T, Y = (o.roam ? o.fy : o.y) * T;
      if (o.light && !map.dark) glow(ctx, X + 8, Y + 4, "255,200,110", 26, 0.25);
      if (o.npc) {
        ctx.fillStyle = "rgba(29,27,32,.28)"; ctx.beginPath(); ctx.ellipse(X + 8, Y + 14, 5, 2, 0, 0, 7); ctx.fill();
        ctx.drawImage(window.ART.charSprite(o.npc, o.face || "down", 0), X - 1, Y - 12 + Math.sin(now / 600 + o.x) * 0.3, 18, 27);
        return;
      }
      if (o.animal && o.spr) {
        const big = (o.spr === "cow" || o.spr === "horse" || o.spr === "donkey") ? 22 : (o.spr === "sheep" || o.spr === "dog" || o.spr === "fox") ? 19 : (o.spr === "frog" || o.spr === "hedgehog") ? 15 : 17;
        const moving = Math.abs(o.x - o.fx) > 0.02 || Math.abs(o.y - o.fy) > 0.02;
        const hopY = o.hop ? (moving ? -Math.abs(Math.sin(now / 95)) * 5 : 0) : o.swim ? Math.sin(now / 360 + o.x) * 0.9 : moving ? -Math.abs(Math.sin(now / 130)) * 1.4 : Math.sin(now / 700 + o.home[0]) * 0.35;
        if (!o.swim) { ctx.fillStyle = "rgba(21,19,24,.22)"; ctx.beginPath(); ctx.ellipse(X + 8, Y + 14, big * 0.34, 2.2, 0, 0, 7); ctx.fill(); }
        ctx.save();
        ctx.translate(X + 8, Y + 14 + hopY);
        if (o.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr16(o.spr), -big / 2, -big + 1, big, big);
        ctx.restore();
        return;
      }
      if (o.draw) { const d = window.INK && window.INK.DRAWS[o.draw.name]; (d || o.draw)(ctx, X, Y, now); return; }
      if (o.spr) {
        if (o.block !== false && !o.under && !o.wall) { ctx.fillStyle = "rgba(29,27,32,.22)"; ctx.beginPath(); ctx.ellipse(X + 8 * (o.w || 1), Y + 16 * (o.h || 1) - 2, 7 * (o.w || 1), 2.5, 0, 0, 7); ctx.fill(); }
        if (o.dim) ctx.globalAlpha = 0.45;
        if (o.boss || (o.run && o.run.type === "boss")) { const bw = 40; ctx.drawImage(spr16(o.spr), X + 8 - bw / 2, Y + 16 - bw, bw, bw); ctx.globalAlpha = 1; return; }
        ctx.drawImage(spr16(o.spr), X, Y, 16 * (o.w || 1), 16 * (o.h || 1));
        ctx.globalAlpha = 1;
      }
    }

    let last = performance.now(), lastSync = 0;
    function loop(now) {
      if (!alive) return;
      if (!canvas.isConnected) { alive = false; if (ro) ro.disconnect(); return; }
      if (now - lastSync > 1000) { syncMonsters(); lastSync = now; }
      update(Math.min(0.05, (now - last) / 1000)); last = now;
      wander(now);
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    reveal();
    syncMonsters();
    raf = requestAnimationFrame(loop);
    return {
      destroy() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); },
      dissolve(id) { const m = mons[id]; if (m) { fading.push({ x: m.x, y: m.y, t: performance.now() }); delete mons[id]; } },
      sync: syncMonsters,
      goTo,
      pos: (id) => mons[id] || null,
      player: () => ({ x: p.x, y: p.y, dir: p.dir }),
      resize,
      ground: () => P.ground
    };
  };
  window.createWorld.paint = paint;
})();
