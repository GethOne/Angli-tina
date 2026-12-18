/* Místnosti vrstev duše a malý pixel-art engine (chůze klepnutím, předměty = slova). */
(function () {
  "use strict";
  const T = 16, COLS = 9, ROWS = 11; // dlaždice 16 px, místnost 9×11 (řádky 0–1 = stěna)

  window.ROOMS = {
    1: {
      title: "Pokoj masek", start: [4, 9],
      wall: ["#3a2a4a", "#46335a"], floor: ["#5a4560", "#523e58"],
      objects: [
        { spr: "window", x: 2, y: 1, en: "the window", cs: "okno", words: ["sad", "lonely", "sometimes"], line: "Za oknem prší." },
        { spr: "masks", x: 4, y: 1, en: "the masks", cs: "masky", words: ["ashamed", "guilty", "confused"], line: "Masky, které nosíme před ostatními." },
        { spr: "mirror", x: 6, y: 1, en: "the mirror", cs: "zrcadlo", words: ["feel", "feeling", "body"], line: "V zrcadle vidíš, co cítíš." },
        { spr: "fireplace", x: 8, y: 2, en: "the fireplace", cs: "krb", words: ["angry", "hurt", "stressed"], line: "Oheň hoří jako vztek." },
        { spr: "bed", x: 0, y: 3, en: "the bed", cs: "postel", words: ["tired", "need", "want"], line: "Postel láká k odpočinku." },
        { spr: "rug", x: 4, y: 6, en: "the rug", cs: "koberec", words: [], block: false, line: "Měkký koberec." },
        { spr: "candle", x: 1, y: 7, en: "the candle", cs: "svíčka", words: ["safe", "always", "why", "because"], line: "Malé světlo v temnotě." },
        { spr: "plant", x: 8, y: 7, en: "the plant", cs: "květina", words: ["calm", "breathe", "happy"], line: "Květina roste pomalu a klidně." },
        { spr: "door", x: 4, y: 10, en: "the door", cs: "dveře", words: ["afraid", "worried", "never"], line: "Dveře hlouběji. Za nimi je strach." }
      ]
    },
    2: {
      title: "Vstupní hala", start: [4, 9],
      wall: ["#2b2350", "#352c63"], floor: ["#4a3a6a", "#433562"],
      objects: [
        { spr: "door", x: 1, y: 1, en: "the door", cs: "dveře", words: ["boundary", "relationship"], line: "Zavřené dveře chrání sezení." },
        { spr: "clock", x: 4, y: 1, en: "the clock", cs: "hodiny", words: ["session", "appointment", "progress"], line: "Hodiny tiše tikají." },
        { spr: "window", x: 6, y: 1, en: "the window", cs: "okno", words: [], line: "Venku je klidný den." },
        { spr: "bookshelf", x: 8, y: 2, en: "the bookshelf", cs: "knihovna", words: ["story", "memory", "remember"], line: "Každá kniha je něčí příběh." },
        { spr: "lamp", x: 0, y: 4, en: "the lamp", cs: "lampa", words: [], line: "Lampa dává teplé světlo." },
        { spr: "armchair", x: 2, y: 5, en: "the client's chair", cs: "křeslo klienta", words: ["client", "trust", "share"], line: "Tady sedí klient." },
        { spr: "tissues", x: 4, y: 5, en: "the tissues", cs: "kapesníky", words: ["talk", "understand", "silence"], line: "Kapesníky jsou vždy po ruce." },
        { spr: "armchair", x: 6, y: 5, en: "the therapist's chair", cs: "křeslo terapeuta", words: ["therapist", "listen", "empathy"], line: "Tady sedí terapeut." },
        { spr: "rug", x: 4, y: 7, en: "the rug", cs: "koberec", words: ["tellmore", "howfeel"], block: false, line: "Na koberci zní nejčastější věty." },
        { spr: "desk", x: 1, y: 8, en: "the desk", cs: "stůl", words: ["goal", "question", "problem"], line: "Zápisník s poznámkami ze sezení." },
        { spr: "plant", x: 8, y: 8, en: "the plant", cs: "květina", words: ["change", "support", "notice"], line: "I květina potřebuje péči, aby rostla." }
      ]
    }
  };

  // ---------- Sprity do plátna ----------
  const cache = {};
  function sprite(name) {
    if (cache[name]) return cache[name];
    let rows = window.SPRITES[name];
    if (typeof rows === "string") rows = window.SPRITES[rows];
    const c = document.createElement("canvas"); c.width = T; c.height = T;
    const x = c.getContext("2d");
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch !== ".") { x.fillStyle = window.PALETTE[ch]; x.fillRect(i, j, 1, 1); } } });
    return (cache[name] = c);
  }
  window.drawSprite = function (canvas, name, scale) {
    canvas.width = T * scale; canvas.height = T * scale;
    const x = canvas.getContext("2d"); x.imageSmoothingEnabled = false;
    x.drawImage(sprite(name), 0, 0, T * scale, T * scale);
  };

  // ---------- Engine ----------
  window.createRoom = function (canvas, room, opts) {
    const W = COLS * T, H = ROWS * T;
    const buf = document.createElement("canvas"); buf.width = W; buf.height = H;
    const b = buf.getContext("2d");
    const ctx = canvas.getContext("2d");
    const avail = Math.min(canvas.parentElement.clientWidth || 360, 520);
    const S = Math.max(2, Math.floor(avail / W));
    canvas.width = W * S; canvas.height = H * S;
    ctx.imageSmoothingEnabled = false;

    const objAt = (x, y) => room.objects.find(o => o.x === x && o.y === y);
    const walkable = (x, y) => x >= 0 && y >= 2 && x < COLS && y < ROWS && !room.objects.some(o => o.x === x && o.y === y && o.block !== false);

    const p = { x: room.start[0], y: room.start[1], fx: room.start[0], fy: room.start[1], path: [], target: null, flip: false };
    let marker = null, t0 = performance.now(), raf = 0, alive = true;

    function bfs(goals) {
      const key = (x, y) => x + "," + y;
      const goalSet = new Set(goals.map(g => key(g[0], g[1])));
      if (goalSet.has(key(p.x, p.y))) return [];
      const prev = { [key(p.x, p.y)]: null }, q = [[p.x, p.y]];
      while (q.length) {
        const [cx, cy] = q.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
          if (k in prev || !walkable(nx, ny)) continue;
          prev[k] = [cx, cy];
          if (goalSet.has(k)) {
            const path = [[nx, ny]]; let c = [cx, cy];
            while (c && !(c[0] === p.x && c[1] === p.y)) { path.unshift(c); c = prev[key(c[0], c[1])]; }
            return path;
          }
          q.push([nx, ny]);
        }
      }
      return null;
    }

    function tap(ev) {
      const r = canvas.getBoundingClientRect();
      const tx = Math.floor((ev.clientX - r.left) / r.width * COLS);
      const ty = Math.floor((ev.clientY - r.top) / r.height * ROWS);
      const o = objAt(tx, ty);
      if (o) {
        const goals = o.block === false ? [[o.x, o.y]] : [[o.x, o.y + 1], [o.x - 1, o.y], [o.x + 1, o.y], [o.x, o.y - 1]].filter(g => walkable(g[0], g[1]));
        const path = bfs(goals);
        if (path) { p.path = path; p.target = o; marker = [o.x, o.y]; }
      } else if (walkable(tx, ty)) {
        const path = bfs([[tx, ty]]);
        if (path) { p.path = path; p.target = null; marker = [tx, ty]; }
      }
    }
    canvas.addEventListener("pointerdown", tap);

    function update(dt) {
      if (!p.path.length) return;
      const [nx, ny] = p.path[0];
      const sp = dt * 6; // dlaždic za sekundu
      const dx = nx - p.fx, dy = ny - p.fy, d = Math.hypot(dx, dy);
      if (dx) p.flip = dx < 0;
      if (d <= sp) {
        p.fx = p.x = nx; p.fy = p.y = ny; p.path.shift();
        if (!p.path.length) {
          marker = null;
          if (p.target) { const o = p.target; p.target = null; opts.onObject(o); }
        }
      } else { p.fx += dx / d * sp; p.fy += dy / d * sp; }
    }

    function draw(now) {
      // stěna
      b.fillStyle = room.wall[0]; b.fillRect(0, 0, W, T);
      b.fillStyle = room.wall[1]; b.fillRect(0, T, W, T);
      b.fillStyle = "#1a1530"; b.fillRect(0, 2 * T - 2, W, 2);
      // podlaha z prken
      for (let y = 2; y < ROWS; y++) {
        b.fillStyle = room.floor[y % 2]; b.fillRect(0, y * T, W, T);
        b.fillStyle = "#00000022"; b.fillRect(0, y * T, W, 1);
        for (let x = (y % 2) * 2; x < COLS; x += 3) b.fillRect(x * T + 5, y * T, 1, T);
      }
      // světlo lampy / svíčky
      room.objects.filter(o => o.spr === "lamp" || o.spr === "candle" || o.spr === "fireplace").forEach(o => {
        const g = b.createRadialGradient(o.x * T + 8, o.y * T + 6, 2, o.x * T + 8, o.y * T + 6, 40);
        g.addColorStop(0, "rgba(255,210,120,0.28)"); g.addColorStop(1, "rgba(255,210,120,0)");
        b.fillStyle = g; b.fillRect(o.x * T - 40, o.y * T - 40, 96, 96);
      });
      if (marker) { b.strokeStyle = "#f2c46d"; b.strokeRect(marker[0] * T + 1.5, marker[1] * T + 1.5, T - 3, T - 3); }
      // předměty a hráč seřazené podle hloubky
      const flat = room.objects.filter(o => o.block === false);
      const rest = room.objects.filter(o => o.block !== false);
      flat.forEach(o => b.drawImage(sprite(o.spr), o.x * T, o.y * T));
      const list = rest.map(o => ({ y: o.y, o })).concat([{ y: p.fy + 0.01, player: true }]).sort((a, c) => a.y - c.y);
      const blink = Math.floor((now - t0) / 400) % 2;
      list.forEach(it => {
        if (it.player) {
          const bob = p.path.length ? Math.floor(now / 120) % 2 : 0;
          b.save();
          const px = Math.round(p.fx * T), py = Math.round(p.fy * T) - 4 - bob;
          if (p.flip) { b.translate(px + T, py); b.scale(-1, 1); b.drawImage(sprite("player"), 0, 0); }
          else b.drawImage(sprite("player"), px, py);
          b.restore();
        } else b.drawImage(sprite(it.o.spr), it.o.x * T, it.o.y * T);
      });
      // jiskry nad předměty s novými slovy
      room.objects.forEach(o => {
        if (!o.words.some(opts.isNew)) return;
        const sx = o.x * T + 12, sy = o.y * T + (blink ? 1 : 2);
        b.fillStyle = "#fff6dd"; b.fillRect(sx, sy, 2, 2);
        b.fillStyle = "#f2c46d"; b.fillRect(sx - 1, sy + 0.5, 1, 1); b.fillRect(sx + 2, sy + 0.5, 1, 1);
      });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
    }

    let last = performance.now();
    function loop(now) {
      if (!alive) return;
      if (!canvas.isConnected) { alive = false; return; }
      update(Math.min(0.05, (now - last) / 1000)); last = now;
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return { destroy() { alive = false; cancelAnimationFrame(raf); } };
  };
})();
