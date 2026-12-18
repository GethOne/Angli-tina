/* Místnosti vrstev duše (příběh podle Cesty hrdiny) a pixel-art engine. */
(function () {
  "use strict";
  const T = 16, COLS = 9, ROWS = 11; // dlaždice 16 px, místnost 9×11 (řádky 0–1 = stěna)

  /* Cesta hrdiny (Joseph Campbell, 12 etap ve zkrácené podobě) */
  window.JOURNEY = [
    "Běžný svět", "Volání k dobrodružství", "Odmítnutí volání", "Setkání s mentorem",
    "Překročení prahu", "Zkoušky, spojenci, nepřátelé", "Přiblížení k nejhlubší jeskyni",
    "Zkouška", "Odměna", "Cesta zpět", "Vzkříšení", "Návrat s elixírem"
  ];

  window.ROOMS = {
    1: {
      title: "Pokoj masek", start: [4, 9], stages: [0, 1, 2], lessons: "1–2, 59–60, 65–66", chestAt: [7, 9],
      relic: { id: "mask", en: "the cracked mask", cs: "prasklá maska", icon: "🎭", lore: ["Behind every mask there is a face.", "Behind every face there is a feeling."], loreCs: ["Za každou maskou je tvář.", "Za každou tváří je pocit."] },
      wall: ["#3a2a4a", "#46335a"], floor: ["#5a4560", "#523e58"],
      riddleGiver: "mirror",
      objects: [
        { id: "window", spr: "window", x: 2, y: 1, en: "the window", cs: "okno", words: ["sad", "lonely", "sometimes"], line: "Za oknem prší." },
        { id: "masks", spr: "masks", x: 4, y: 1, en: "the masks", cs: "masky", words: ["ashamed", "guilty", "confused"], line: "Masky, které nosíme před ostatními." },
        { id: "mirror", spr: "mirror", x: 6, y: 1, en: "the mirror", cs: "zrcadlo", words: ["feel", "feeling", "body"], line: "Zrcadlo tiše září. Píše se na něm." },
        { id: "fireplace", spr: "fireplace", x: 8, y: 2, en: "the fireplace", cs: "krb", words: ["angry", "hurt", "stressed"], line: "Oheň hoří jako vztek." },
        { id: "bed", spr: "bed", x: 0, y: 3, en: "the bed", cs: "postel", words: ["tired", "need", "want"], line: "Postel láká k odpočinku." },
        { id: "rug", spr: "rug", x: 4, y: 6, en: "the rug", cs: "koberec", words: [], block: false, line: "Měkký koberec." },
        { id: "candle", spr: "candle", x: 1, y: 7, en: "the candle", cs: "svíčka", words: ["safe", "always", "why", "because"], line: "Malé světlo v temnotě." },
        { id: "plant", spr: "plant", x: 8, y: 7, en: "the plant", cs: "květina", words: ["calm", "breathe", "happy"], line: "Květina roste pomalu a klidně." },
        { id: "scroll1", spr: "scroll", x: 6, y: 8, en: "a scroll", cs: "svitek", words: [], text: "t1", line: "Na zemi leží svitek." },
        { id: "door", spr: "door", x: 4, y: 10, en: "the door", cs: "dveře", words: ["afraid", "worried", "never"], door: true, line: "Dveře hlouběji do duše." }
      ],
      riddles: [
        { en: "Here you sleep when you are tired.", cs: "Tady spíš, když jsi unavený.", answer: "bed" },
        { en: "It is hot. It is like anger.", cs: "Je horký. Je jako vztek.", answer: "fireplace" },
        { en: "People wear them when they are ashamed. They hide the face.", cs: "Lidé je nosí, když se stydí. Skrývají tvář.", answer: "masks" },
        { en: "Outside it is grey. Sometimes you feel sad and lonely here.", cs: "Venku je šedo. Tady se někdy cítíš smutně a osaměle.", answer: "window" },
        { en: "A small light. With it you feel safe.", cs: "Malé světlo. S ním se cítíš v bezpečí.", answer: "candle" },
        { en: "It is green and calm. It needs water.", cs: "Je zelená a klidná. Potřebuje vodu.", answer: "plant" }
      ],
      story: {
        intro: [
          { who: "narrator", cs: "Probouzíš se v tichém pokoji. Na stěně visí masky. Venku prší." },
          { who: "mirror", en: "Who are you? How do you feel?", cs: "Kdo jsi? Jak se cítíš?" },
          { who: "narrator", cs: "Duše k tobě mluví jazykem, kterému zatím nerozumíš. Slova jsou ukrytá v předmětech. Klepni na předmět s jiskrou ✦." }
        ],
        riddleStart: [
          { who: "mirror", en: "Do you understand me now? Answer my riddles.", cs: "Rozumíš mi už? Odpověz na mé hádanky." },
          { who: "narrator", cs: "Přečti hádanku a dojdi ke správnému předmětu." }
        ],
        doorLocked: [
          { who: "narrator", en: "The door is closed. Are you afraid?", cs: "Dveře jsou zavřené. Bojíš se?" },
          { who: "narrator", cs: "Část tebe chce zůstat tady, kde je to známé. Dveře se otevřou, až poznáš slova pokoje a rozluštíš tři hádanky zrcadla." }
        ],
        doorOpen: [
          { who: "mirror", en: "You are not afraid now. Go.", cs: "Teď už se nebojíš. Jdi." },
          { who: "narrator", cs: "Dveře se otevřely. Za nimi vedou schody hlouběji do duše." }
        ]
      },
      next: 2
    },
    2: {
      title: "Vstupní hala", start: [4, 9], stages: [3, 4], lessons: "3–8, 37, 44–45", chestAt: [8, 10],
      relic: { id: "notebook", en: "the old notebook", cs: "starý zápisník", icon: "📓", lore: ["The first question is: How are you?", "The second question is: How are you, really?"], loreCs: ["První otázka zní: Jak se máš?", "Druhá otázka zní: Jak se máš doopravdy?"] },
      wall: ["#2b2350", "#352c63"], floor: ["#4a3a6a", "#433562"],
      riddleGiver: "mentor",
      objects: [
        { id: "door", spr: "door", x: 1, y: 1, en: "the door", cs: "dveře", words: ["boundary", "relationship"], door: true, line: "Dveře hlouběji. Chrání sezení." },
        { id: "clock", spr: "clock", x: 4, y: 1, en: "the clock", cs: "hodiny", words: ["session", "appointment", "progress"], line: "Hodiny tiše tikají." },
        { id: "window", spr: "window", x: 6, y: 1, en: "the window", cs: "okno", words: [], line: "Venku je klidný den." },
        { id: "bookshelf", spr: "bookshelf", x: 8, y: 2, en: "the bookshelf", cs: "knihovna", words: ["story", "memory", "remember"], line: "Každá kniha je něčí příběh." },
        { id: "lamp", spr: "lamp", x: 0, y: 4, en: "the lamp", cs: "lampa", words: [], line: "Lampa dává teplé světlo." },
        { id: "mentor", spr: "mentor", x: 7, y: 4, en: "the guide", cs: "průvodkyně", words: [], npc: true, line: "Průvodkyně se na tebe vlídně dívá." },
        { id: "chair", spr: "armchair", x: 2, y: 5, en: "the client's chair", cs: "křeslo klienta", words: ["client", "trust", "share"], line: "Tady sedí klient." },
        { id: "tissues", spr: "tissues", x: 4, y: 5, en: "the tissues", cs: "kapesníky", words: ["talk", "understand", "silence"], line: "Kapesníky jsou vždy po ruce." },
        { id: "chair2", spr: "armchair", x: 6, y: 5, en: "the therapist's chair", cs: "křeslo terapeuta", words: ["therapist", "listen", "empathy"], line: "Tady sedí terapeut." },
        { id: "rug", spr: "rug", x: 4, y: 7, en: "the rug", cs: "koberec", words: ["tellmore", "howfeel"], block: false, line: "Na koberci zní nejčastější věty." },
        { id: "desk", spr: "desk", x: 1, y: 8, en: "the desk", cs: "stůl", words: ["goal", "question", "problem"], line: "Zápisník s poznámkami ze sezení." },
        { id: "scroll2", spr: "scroll", x: 3, y: 9, en: "a scroll", cs: "svitek", words: [], text: "t2", line: "Svitek o bezpečném místě." },
        { id: "scroll3", spr: "scroll", x: 6, y: 9, en: "a scroll", cs: "svitek", words: [], text: "t3", line: "Svitek o dospívající klientce." },
        { id: "plant", spr: "plant", x: 8, y: 8, en: "the plant", cs: "květina", words: ["change", "support", "notice"], line: "I květina potřebuje péči, aby rostla." }
      ],
      riddles: [
        { en: "Here the client sits. Trust starts here.", cs: "Tady sedí klient. Tady začíná důvěra.", answer: "chair" },
        { en: "Tick, tock. The session is fifty minutes.", cs: "Tik, tak. Sezení trvá padesát minut.", answer: "clock" },
        { en: "Many stories. Many memories. Many books.", cs: "Mnoho příběhů. Mnoho vzpomínek. Mnoho knih.", answer: "bookshelf" },
        { en: "When the client cries, he needs these.", cs: "Když klient pláče, potřebuje tohle.", answer: "tissues" },
        { en: "Write your goal and your questions here.", cs: "Sem si napiš svůj cíl a své otázky.", answer: "desk" },
        { en: "It grows slowly. Change needs time and support.", cs: "Roste pomalu. Změna potřebuje čas a podporu.", answer: "plant" }
      ],
      story: {
        intro: [
          { who: "narrator", cs: "Scházíš po schodech do teplé místnosti. U okna stojí žena s šedivými vlasy." },
          { who: "mentor", en: "Hello. I am your guide. I listen. You talk.", cs: "Ahoj. Jsem tvoje průvodkyně. Já poslouchám. Ty mluvíš." },
          { who: "mentor", en: "In this room, people share their stories. Find the words.", cs: "V této místnosti lidé sdílejí své příběhy. Najdi slova." }
        ],
        riddleStart: [
          { who: "mentor", en: "Good. Now I have questions for you.", cs: "Dobře. Teď mám pro tebe otázky." },
          { who: "narrator", cs: "Průvodkyně ti dává hádanky. Dojdi ke správnému předmětu." }
        ],
        doorLocked: [
          { who: "mentor", en: "Not yet. First, learn the words of this room.", cs: "Ještě ne. Nejdřív se nauč slova této místnosti." }
        ],
        doorOpen: [
          { who: "mentor", en: "You are ready. Go deeper. I am with you.", cs: "Jsi připravený. Jdi hlouběji. Jsem s tebou." },
          { who: "narrator", cs: "Překračuješ práh. Za dveřmi je Labyrint dětství. Tahle část příběhu se teprve píše a přijde v další verzi." }
        ]
      },
      next: null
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
  /* opts: isNew(wordId), onObject(obj), onShadow(id), shadows() -> [id], highlight() -> {obj|shadow}, doorOpen() */
  window.createRoom = function (canvas, room, opts) {
    const W = COLS * T, H = ROWS * T;
    const buf = document.createElement("canvas"); buf.width = W; buf.height = H;
    const b = buf.getContext("2d");
    const ctx = canvas.getContext("2d");
    canvas.width = W * 3; canvas.height = H * 3;
    ctx.imageSmoothingEnabled = false;

    const objAt = (x, y) => room.objects.find(o => o.x === x && o.y === y);
    const shadowPos = {};
    const fading = [];
    const shadowAt = (x, y) => Object.keys(shadowPos).find(id => shadowPos[id].x === x && shadowPos[id].y === y);
    const blockedByObj = (x, y) => room.objects.some(o => o.x === x && o.y === y && o.block !== false);
    const walkable = (x, y) => x >= 0 && y >= (room.minY == null ? 2 : room.minY) && x < COLS && y < ROWS && !blockedByObj(x, y) && !shadowAt(x, y);

    const p = { x: room.start[0], y: room.start[1], fx: room.start[0], fy: room.start[1],  path: [], target: null, flip: false };
    let marker = null, raf = 0, alive = true;

    function syncShadows() {
      const want = opts.shadows();
      Object.keys(shadowPos).forEach(id => { if (!want.includes(id)) delete shadowPos[id]; });
      want.forEach(id => {
        if (shadowPos[id]) return;
        const free = [];
        if (room.noShadows) return;
        for (let y = 3; y < ROWS - 1; y++) for (let x = 0; x < COLS; x++) {
          if (blockedByObj(x, y) || shadowAt(x, y) || objAt(x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) < 2) continue;
          free.push([x, y]);
        }
        if (!free.length) return;
        const [x, y] = free[Math.floor(Math.random() * free.length)];
        shadowPos[id] = { x, y, born: performance.now() };
      });
    }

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
    const around = (x, y) => [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1]].filter(g => walkable(g[0], g[1]));

    function goTo(tx, ty) {
      const sid = shadowAt(tx, ty);
      const o = objAt(tx, ty);
      if (sid) {
        const path = bfs(around(tx, ty));
        if (path) { p.path = path; p.target = { shadow: sid }; marker = [tx, ty]; if (!path.length) arrive(); }
      } else if (o) {
        const goals = o.block === false ? [[o.x, o.y]] : around(o.x, o.y);
        const path = bfs(goals);
        if (path) { p.path = path; p.target = { obj: o }; marker = [o.x, o.y]; if (!path.length) arrive(); }
      } else if (walkable(tx, ty)) {
        const path = bfs([[tx, ty]]);
        if (path) { p.path = path; p.target = null; marker = [tx, ty]; }
      }
    }
    function tap(ev) {
      const r = canvas.getBoundingClientRect();
      goTo(Math.floor((ev.clientX - r.left) / r.width * COLS), Math.floor((ev.clientY - r.top) / r.height * ROWS));
    }
    canvas.addEventListener("pointerdown", tap);

    function arrive() {
      marker = null;
      const t = p.target; p.target = null;
      if (!t) return;
      if (t.obj) opts.onObject(t.obj);
      else if (t.shadow && shadowPos[t.shadow]) opts.onShadow(t.shadow);
    }
    function update(dt) {
      if (!p.path.length) return;
      const [nx, ny] = p.path[0];
      const sp = dt * 6;
      const dx = nx - p.fx, dy = ny - p.fy, d = Math.hypot(dx, dy);
      if (dx) p.flip = dx < 0;
      if (d <= sp) {
        p.fx = p.x = nx; p.fy = p.y = ny; p.path.shift();
        if (!p.path.length) arrive();
      } else { p.fx += dx / d * sp; p.fy += dy / d * sp; }
    }

    function glow(x, y, rgb, r, a) {
      const g = b.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      b.fillStyle = g; b.fillRect(x - r, y - r, r * 2, r * 2);
    }

    function draw(now) {
      if (room.drawBg) room.drawBg(b, now, T); else {
      b.fillStyle = room.wall[0]; b.fillRect(0, 0, W, T);
      b.fillStyle = room.wall[1]; b.fillRect(0, T, W, T);
      b.fillStyle = "#1a1530"; b.fillRect(0, 2 * T - 2, W, 2);
      for (let y = 2; y < ROWS; y++) {
        b.fillStyle = room.floor[y % 2]; b.fillRect(0, y * T, W, T);
        b.fillStyle = "#00000022"; b.fillRect(0, y * T, W, 1);
        for (let x = (y % 2) * 2; x < COLS; x += 3) b.fillRect(x * T + 5, y * T, 1, T);
      }
      }
      room.objects.filter(o => ["lamp", "candle", "fireplace"].includes(o.spr)).forEach(o => glow(o.x * T + 8, o.y * T + 6, "255,210,120", 40, 0.28));
      const door = room.objects.find(o => o.door);
      if (door && opts.doorOpen()) glow(door.x * T + 8, door.y * T + 8, "242,196,109", 26 + Math.sin(now / 300) * 3, 0.55);
      if (marker) { b.strokeStyle = "#f2c46d"; b.strokeRect(marker[0] * T + 1.5, marker[1] * T + 1.5, T - 3, T - 3); }

      room.objects.filter(o => o.block === false).forEach(o => b.drawImage(sprite(o.spr), o.x * T, o.y * T));
      const list = room.objects.filter(o => o.block !== false).map(o => ({ y: o.y, o }))
        .concat(Object.keys(shadowPos).map(id => ({ y: shadowPos[id].y, sh: id })))
        .concat([{ y: p.fy + 0.01, player: true }]).sort((a, c) => a.y - c.y);
      list.forEach(it => {
        if (it.player) {
          const bob = p.path.length ? Math.floor(now / 120) % 2 : 0;
          const px = Math.round(p.fx * T), py = Math.round(p.fy * T) - 4 - bob;
          b.save();
          if (p.flip) { b.translate(px + T, py); b.scale(-1, 1); b.drawImage(sprite("player"), 0, 0); }
          else b.drawImage(sprite("player"), px, py);
          b.restore();
        } else if (it.sh) {
          const s = shadowPos[it.sh];
          const born = Math.min(1, (now - s.born) / 600);
          b.globalAlpha = 0.85 * born;
          glow(s.x * T + 8, s.y * T + 8, "120,90,200", 14, 0.35);
          b.drawImage(sprite("shadow"), s.x * T, s.y * T - 3 + Math.round(Math.sin(now / 350 + s.x) * 1.5));
          b.globalAlpha = 1;
        } else { if (it.o.dim) b.globalAlpha = 0.35; b.drawImage(sprite(it.o.spr), it.o.x * T, it.o.y * T); b.globalAlpha = 1; }
      });
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i], k = (now - f.t) / 700;
        if (k >= 1) { fading.splice(i, 1); continue; }
        b.fillStyle = f.ok ? "#f2c46d" : "#8a6fc8";
        for (let j = 0; j < 10; j++) {
          const a = j / 10 * Math.PI * 2;
          b.fillRect(f.x * T + 8 + Math.cos(a) * k * 14, f.y * T + 8 + Math.sin(a) * k * 14 - k * 6, 2, 2);
        }
      }
      const blink = Math.floor(now / 400) % 2;
      room.objects.forEach(o => {
        if (!o.glint && !o.words.some(opts.isNew)) return;
        const sx = o.x * T + 12, sy = o.y * T + (blink ? 1 : 2);
        b.fillStyle = "#fff6dd"; b.fillRect(sx, sy, 2, 2);
        b.fillStyle = "#f2c46d"; b.fillRect(sx - 1, sy, 1, 1); b.fillRect(sx + 2, sy, 1, 1);
      });
      const hl = opts.highlight();
      let hx = null, hy = null;
      if (hl && hl.obj) { const o = room.objects.find(x => x.id === hl.obj); if (o) { hx = o.x; hy = o.y; } }
      if (hl && hl.shadow && shadowPos[hl.shadow]) { hx = shadowPos[hl.shadow].x; hy = shadowPos[hl.shadow].y; }
      if (hx !== null && !p.path.length) {
        const ay = Math.max(1, hy * T - 7 + Math.round(Math.sin(now / 200) * 2));
        b.fillStyle = "#1a1530"; b.fillRect(hx * T + 4, ay - 1, 8, 5); b.fillRect(hx * T + 6, ay + 4, 4, 2);
        b.fillStyle = "#f2c46d"; b.fillRect(hx * T + 5, ay, 6, 3); b.fillRect(hx * T + 7, ay + 3, 2, 2);
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
    }

    let last = performance.now(), lastSync = 0;
    function loop(now) {
      if (!alive) return;
      if (!canvas.isConnected) { alive = false; return; }
      if (now - lastSync > 1000) { syncShadows(); lastSync = now; }
      update(Math.min(0.05, (now - last) / 1000)); last = now;
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    syncShadows();
    raf = requestAnimationFrame(loop);
    return {
      destroy() { alive = false; cancelAnimationFrame(raf); },
      dissolve(id, ok) { const s = shadowPos[id]; if (s) { fading.push({ x: s.x, y: s.y, t: performance.now(), ok }); delete shadowPos[id]; } },
      sync: syncShadows,
      goTo,
      pos: (id) => shadowPos[id] || null
    };
  };
})();
