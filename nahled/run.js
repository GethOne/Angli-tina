/* Roguelite výpravy (fáze 1): generátor pater se seedem, stav výpravy, balíček karet,
   typy místností, krb, požehnání, konec výpravy a souhrn. Napojuje se na app.js přes RUN.install(api). */
(function () {
  "use strict";
  const COLS = 3, ROWS = 3, SW = 8, SH = 7, FLOORS = 3, START_HP = 5;

  // ---------- Náhoda se seedem (mulberry32) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- Typy místností ----------
  const TYPES = {
    start: { icon: "🚪", cs: "vstup" },
    battle: { icon: "⚔️", cs: "boj" },
    elite: { icon: "💀", cs: "elita" },
    puzzle: { icon: "🧩", cs: "hádanka" },
    chest: { icon: "🎁", cs: "truhla" },
    frozen: { icon: "🧊", cs: "zamrzlý člověk" },
    camp: { icon: "🔥", cs: "krb" },
    exit: { icon: "🪜", cs: "schody dolů" },
    boss: { icon: "👑", cs: "boss" },
    lib: { icon: "📘", cs: "knihovnička" }
  };
  // povinné místnosti podle patra, zbytek se doplní z EXTRA
  const MUST = { 1: ["battle", "battle", "puzzle"], 2: ["battle", "frozen", "elite", "camp"], 3: ["battle", "elite", "camp"] };
  const EXTRA = { 1: ["chest", "battle"], 2: ["battle", "chest"], 3: ["battle", "chest", "puzzle"] };
  const CAVE_DECOR = ["sacks", "puddle", "bones", "skull", "rubble", "candles", "logs", "basket", "books"];
  const PUZZLE_KINDS = ["words", "tetris", "pairs"];

  // ---------- Požehnání (dočasné bonusy během výpravy) ----------
  const BLESSINGS = [
    { id: "tea", icon: "🍵", name: "Elinin čaj", desc: "+1 srdce navíc a jedno hned vyléčí." },
    { id: "wisp", icon: "✨", name: "Bludička", desc: "U psaní a skládání ti pošeptá první písmeno." },
    { id: "anvil", icon: "🔨", name: "Bramova kovadlina", desc: "Kritický zásah už po 2 správných odpovědích za sebou." },
    { id: "soup", icon: "🥣", name: "Marina polévka", desc: "+5 s plamínku u každé otázky." },
    { id: "pocket", icon: "👝", name: "Pipova kapsa", desc: "Truhly dávají 2 předměty." },
    { id: "light", icon: "🕯️", name: "Lilyino světlo", desc: "Odkryje celé patro, i každé další." }
  ];

  // ---------- Generátor patra ----------
  function genFloor(seed, floor, ep, extra) {
    extra = extra || {};
    const R = rng(seed * 31 + floor * 7919 + 17), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pk = (a) => a[Math.floor(R() * a.length)];
    const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const W = COLS * SW + 1, H = ROWS * SH + 1;
    const g = Array.from({ length: H }, () => Array(W).fill("="));
    const roomAt = Array.from({ length: H }, () => Array(W).fill(-1));
    // sloty místností: náhodný strom ze sousedních slotů
    const n = floor === FLOORS ? ri(5, 6) : ri(5, 7);
    const slots = [], used = {}, edges = [];
    const s0 = [ri(0, COLS - 1), ri(0, ROWS - 1)]; slots.push(s0); used[s0] = 0;
    for (let guard = 0; slots.length < n && guard < 600; guard++) {
      const i = Math.floor(R() * slots.length), [c, r] = slots[i];
      const nb = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS && used[[a, b]] == null);
      if (!nb.length) continue;
      const s = pk(nb); used[s] = slots.length; slots.push(s); edges.push([i, slots.length - 1]);
    }
    // jedna smyčka navíc, ať jde volit cestu
    for (let k = 0; k < 8; k++) {
      const i = Math.floor(R() * slots.length), [c, r] = slots[i];
      const j = used[[c + 1, r]] != null ? used[[c + 1, r]] : used[[c, r + 1]];
      if (j != null && !edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) { edges.push([i, j]); break; }
    }
    const rooms = slots.map(([c, r], id) => {
      const w = ri(4, 6), h = ri(3, 4);
      const x0 = c * SW + 1 + ri(0, SW - 1 - w), y0 = r * SH + 2 + ri(0, SH - 2 - h);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { g[y][x] = "d"; roomAt[y][x] = id; }
      return { id, c, r, x0, y0, w, h, cx: x0 + Math.floor(w / 2), cy: y0 + Math.floor(h / 2) };
    });
    // chodby: lomené přes hranici slotů
    const carve = (x, y) => { if (g[y][x] === "=") g[y][x] = "d"; };
    edges.forEach(([a, b]) => {
      const A = rooms[a], B = rooms[b];
      if (A.r === B.r) {
        const L = A.c < B.c ? A : B, Rr = A.c < B.c ? B : A, mx = Rr.c * SW;
        const ya = ri(L.y0, L.y0 + L.h - 1), yb = ri(Rr.y0, Rr.y0 + Rr.h - 1);
        for (let x = L.x0 + L.w; x <= mx; x++) carve(x, ya);
        for (let y = Math.min(ya, yb); y <= Math.max(ya, yb); y++) carve(mx, y);
        for (let x = mx; x < Rr.x0; x++) carve(x, yb);
      } else {
        const T = A.r < B.r ? A : B, Bt = A.r < B.r ? B : A, my = Bt.r * SH + 1;
        const xa = ri(T.x0, T.x0 + T.w - 1), xb = ri(Bt.x0, Bt.x0 + Bt.w - 1);
        for (let y = T.y0 + T.h; y <= my; y++) carve(xa, y);
        for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) carve(x, my);
        for (let y = my; y < Bt.y0; y++) carve(xb, y);
      }
    });
    // vzdálenosti po chodbách: nejvzdálenější místnost = schody / boss
    const adj = rooms.map(() => []); edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
    const dist = rooms.map(() => -1); dist[0] = 0; const q = [0];
    while (q.length) { const c = q.shift(); adj[c].forEach(nb => { if (dist[nb] < 0) { dist[nb] = dist[c] + 1; q.push(nb); } }); }
    const far = rooms.slice(1).reduce((b, r) => (dist[r.id] > dist[b.id] ? r : b), rooms[1]);
    rooms[0].type = "start"; far.type = floor === FLOORS ? "boss" : "exit";
    const rest = rooms.filter(r => !r.type), pool = shuf(MUST[floor].slice(0, rest.length).concat(shuf(EXTRA[floor])).slice(0, rest.length));
    rest.forEach((r, i) => { r.type = pool[i] || "battle"; });
    // předměty
    const objects = [], decor = [], taken = new Set();
    const key = (x, y) => x + "," + y, take = (x, y) => taken.add(key(x, y));
    const nearDoor = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] === "d" && roomAt[y + dy][x + dx] < 0);
    const freeCell = (rm) => {
      for (let k = 0; k < 40; k++) {
        const x = ri(rm.x0, rm.x0 + rm.w - 1), y = ri(rm.y0, rm.y0 + rm.h - 1);
        if (!taken.has(key(x, y)) && !(x === rm.cx && y === rm.cy) && !nearDoor(x, y)) { take(x, y); return [x, y]; }
      }
      return null;
    };
    const D = (window.INK && window.INK.DRAWS) || {};
    const MON = extra.mon || { 1: "rat", 2: "imp", 3: "goblin" }[floor];
    rooms.forEach(rm => {
      take(rm.cx, rm.cy);
      // pochodně na zdi nad místností
      for (let k = 0; k < 2; k++) { const x = ri(rm.x0, rm.x0 + rm.w - 1); if (R() < 0.75 && g[rm.y0 - 1][x] === "=" && !taken.has(key(x, rm.y0 - 1))) { take(x, rm.y0 - 1); objects.push({ id: `tr${rm.id}${k}`, x, y: rm.y0 - 1, draw: D.drawTorch, light: true, wall: true, en: "a torch", cs: "pochodeň", line: "Pochodeň slabě hoří." }); } }
      for (let k = ri(1, 2); k > 0; k--) { const p = freeCell(rm); if (p) decor.push({ k: pk(CAVE_DECOR), x: p[0], y: p[1] }); }
      const base = { id: "rm" + rm.id, x: rm.cx, y: rm.cy, block: false, run: { room: rm.id, type: rm.type } };
      const o = {
        start: floor === 1 ? Object.assign({}, base, { x: rm.x0, y: rm.y0, draw: D.drawLadder, under: true, en: "the ladder", cs: "žebřík nahoru", line: "Žebřík nahoru do hostince. Odejít znamená ukončit výpravu." }) : null,
        battle: Object.assign({}, base, { spr: MON, en: "monsters", cs: "příšery", line: "Ve tmě se něco hýbe." }),
        elite: Object.assign({}, base, { spr: "skeleton", en: "a strong monster", cs: "silná příšera", line: "Silná příšera. Za výhru dostaneš požehnání." }),
        puzzle: Object.assign({}, base, { draw: D.drawLetterGrid, kind: pk(extra.puzzles || PUZZLE_KINDS), en: "a riddle stone", cs: "kámen s hádankou", line: "Kámen s písmeny. Vyřeš hádanku." }),
        chest: Object.assign({}, base, { spr: "chest", mimic: R() < 0.35, en: "a chest", cs: "truhla", line: "Truhla. Nebo mimik?" }),
        frozen: Object.assign({}, base, { npc: extra.frozenNpc || pk(["oldman", "villager", "tom"]), frag: Math.floor(R() * 100), en: "a frozen person", cs: "zamrzlý člověk", line: "Člověk pokrytý námrazou. Poslouchej ho." }),
        camp: Object.assign({}, base, { draw: campfire, light: true, en: "a fire", cs: "krb", line: "Malý oheň. Odpočiň si." }),
        exit: Object.assign({}, base, { spr: "trapdoor", under: true, en: "the stairs", cs: "schody dolů", line: "Schody vedou hlouběji." }),
        boss: Object.assign({}, base, extra.bossLook || { draw: D.drawHole, en: "a big hole", cs: "velká díra", line: "Z díry svítí dvě žluté oči." })
      }[rm.type];
      if (o) objects.push(o);
    });
    // věci s jiskrou pro nové karty (slova doplní app podle balíčku)
    const finds = rooms.filter(r => r.type !== "start" && r.type !== "boss");
    for (let k = 0; k < 2 && finds.length; k++) {
      const rm = finds.splice(Math.floor(R() * finds.length), 1)[0], p = freeCell(rm);
      if (p) objects.push({ id: "find" + k, x: p[0], y: p[1], block: false, spr: pk(["crate", "barrel"]), find: k, words: [], en: pk(["an old crate", "a barrel"]), cs: "věc s jiskrou", line: "Něco se tu třpytí." });
    }
    // předměty navíc ve vstupní místnosti (např. knihovnička s kouzlem)
    (extra.startObjects || []).forEach(o => { const p = freeCell(rooms[0]); if (p) objects.push(Object.assign({ x: p[0], y: p[1], block: false }, o)); });
    const s = rooms[0];
    return {
      id: `run-${seed}-${floor}`, name: extra.name || "Sklep", sub: "", episode: ep, cave: true, bg: window.INK ? window.INK.colors.PAPER : "#030206",
      seed: (seed % 997) + floor, tiles: g.map(r => r.join("")), start: [s.cx, s.cy], explore: true, revealR: 3, noMonsters: true, run: true,
      decor, objects, rooms, roomAt, edges, floor, W, H
    };
  }
  // krb: polena a plamen
  function campfire(g, X, Y, now) {
    g.fillStyle = "rgba(29,27,32,.25)"; g.beginPath(); g.ellipse(X + 8, Y + 13, 7, 2.2, 0, 0, 7); g.fill();
    g.lineWidth = 0.6; g.strokeStyle = "#1d1b20";
    [[3, 11, 13, 9], [4, 9, 12, 12]].forEach(([a, b, c, d]) => { g.lineWidth = 2.6; g.strokeStyle = "#1d1b20"; g.beginPath(); g.moveTo(X + a, Y + b); g.lineTo(X + c, Y + d); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = "#c79463"; g.stroke(); });
    if (window.INK && window.INK.flame) window.INK.flame(g, X + 8, Y + 8.5, now, 1.5);
  }

  // ---------- Napojení na hru ----------
  function install(A) {
    const S = () => A.S();
    const R = () => S().run || null;
    const TOP = () => (window.TOPICS || {})[R() ? R().topic : "time"];
    const FL = () => TOP().floors[R().floor - 1];
    const meta = () => (S().meta = Object.assign({ crystals: 0, runs: 0, wins: 0, falls: 0 }, S().meta || {}));
    const has = (id) => !!(R() && R().blessings.includes(id));
    const mapId = (r, f) => `run-${r.seed}-${f || r.floor}`;
    const cards = () => S().cards;
    let pendingResume = false;

    function register(r) {
      const id = mapId(r);
      if (A.M[id]) return A.M[id];
      const T = (window.TOPICS || {})[r.topic], F = T.floors[r.floor - 1];
      const startObjects = F.spell ? [{ id: "lib", spr: "bookshelf", run: { room: -2, type: "lib" }, en: "a small bookcase", cs: "knihovnička", line: "Knihovnička s jednou zářící knihou: kouzlo at / on / in." }] : [];
      const m = genFloor(r.seed, r.floor, 1, { name: `${T.place} · ${F.name}`, mon: F.mon, puzzles: F.puzzles, frozenNpc: (T.frozen[r.floor - 1] || {}).npc, startObjects,
        bossLook: { spr: T.bossType || "timelord", en: T.boss, cs: T.boss, line: "Postava v plášti z ciferníků. Drží ukradené ručičky." } });
      // věci s jiskrou: nová slova tohoto patra
      const fresh = T.words(r.floor).filter(w => !cards()[w]);
      m.objects.forEach(o => {
        if (o.find != null) { const w = fresh[o.find]; if (w) o.words = [w]; else o.hidden = true; }
        if (o.run && r.done[r.floor + ":" + o.run.room] && !["start", "exit", "lib"].includes(o.run.type)) o.hidden = true;
      });
      A.M[id] = m;
      return m;
    }
    function status() {
      const r = R(); if (!r) return "";
      return `${FL().name} ${r.floor}/${FLOORS} · ❤️ ${r.hp}/${r.max} · ✦ ${r.sparks}`;
    }
    function curRoom() {
      const m = A.curMap(), v = A.V(); if (!m.run || !v.pos) return null;
      const id = (m.roomAt[v.pos[1]] || [])[v.pos[0]];
      return id >= 0 ? m.rooms[id] : null;
    }
    const isDone = (r, f, i) => !!r.done[f + ":" + i];
    function markDone(room) { const r = R(); r.done[r.floor + ":" + room] = 1; r.cleared++; const o = A.curMap().objects.find(x => x.run && x.run.room === room); if (o && o.run.type !== "exit") o.hidden = true; A.save(); }
    function addCrystals(n) { if (!n) return; meta().crystals += n; R().crystals += n; A.save(); }
    const floorWords = (f) => TOP().words(f || R().floor);

    // ---------- Start výpravy ----------
    function enter(topic) {
      const r = R();
      if (r && r.topic === topic) return resume();
      if (r) return A.toast("Nejdřív dokonči rozpracovanou výpravu.");
      A.go("runStart", topic);
    }
    function resume() {
      const r = R(), m = register(r), v = A.V();
      v.map = m.id; if (v.posMap !== m.id) { v.pos = m.start; v.posMap = m.id; }
      A.save(); A.go("game");
    }
    function begin(topic) {
      const s = S(), T = window.TOPICS[topic], hp = START_HP + A.skill("odolnost");
      s.run = {
        v: 2, topic, seed: (Date.now() % 1000000) + Math.floor(Math.random() * 1000), floor: 1, done: {}, hp, max: hp,
        sparks: 0, blessings: [], items: {}, crystals: 0, cleared: 0, best: 0,
        known0: Object.keys(s.cards).length, pct: {}, started: Date.now(), lastRoom: 0, used: {}, back: A.V().map === "town" ? A.V().pos : null
      };
      meta().runs++;
      const m = register(s.run), v = A.V();
      v.map = m.id; v.pos = m.start; v.posMap = m.id; v.dir = "down";
      A.save();
      A.go("game");
      setTimeout(() => A.dialog(T.intro, A.refreshQuest), 250);
    }

    A.screens.runStart = (topic) => {
      const T = window.TOPICS[topic || "time"], now = Date.now();
      const trophy = (A.V().trophies || {})[T.id];
      const due = A.dueIds().length;
      A.h(`<section class="screen fit run-start">${A.back("game", "Zpět")}
        <h1>${trophy ? T.trophy.icon : "🕰️"} ${A.esc(T.place)}</h1>
        <p class="small">3 síně po 5 až 7 místnostech, nahoře ${A.esc(T.boss)}. Začínáš s ${START_HP + A.skill("odolnost")} srdci. Když padneš, vánice tě odnese zpátky. <b>Slova, hvězdy a krystaly zůstávají</b>, ztratíš jen jiskry, požehnání a předměty z výpravy.</p>
        <div class="halls">${T.floors.map(F => {
          const ws = T.words(F.n), known = ws.filter(id => cards()[id]).length, ok = ws.filter(id => cards()[id] && cards()[id].due > now).length;
          return `<div class="hall"><b>${F.n}. ${A.esc(F.name)}</b><small>${A.esc(F.stageCs)}</small>
            <div class="bar"><i style="width:${Math.round(100 * known / ws.length)}%"></i></div><small>${known}/${ws.length} slov · ${ws.length - known ? (ws.length - known) + " nových" : "vše objeveno"}${known - ok ? ` · ❄️ ${known - ok}` : ""}</small></div>`;
        }).join("")}</div>
        ${due ? `<p class="soft small">❄️ Námraza: ${due} karet čeká na opakování. Pár jich přimíchám do bojů.</p>` : ""}
        ${trophy ? `<p class="small">${T.trophy.icon} Trofej ${A.esc(T.trophy.name)} už máš. Věž zůstává otevřená na opakování.</p>` : ""}
        <button class="primary big" id="goRun">Vstoupit do věže ▸</button>
      </section>`);
      A.bindBack();
      A.on("#goRun", "click", () => begin(T.id));
    };

    // ---------- Pohyb a místnosti ----------
    function onStep(x, y) {
      const r = R(), m = A.curMap(); if (!r || !m.run) return;
      const id = (m.roomAt[y] || [])[x];
      if (id == null || id < 0 || id === r.lastRoom) return;
      r.lastRoom = id; A.save(); A.refreshQuest();
      const rm = m.rooms[id];
      if ((rm.type === "battle" || rm.type === "elite") && !isDone(r, r.floor, id)) {
        A.ambush(rm.type === "elite" ? "💀 Silná příšera!" : "⚔️ Přepadení!");
        setTimeout(() => fight(id), 600);
      }
    }
    function onObject(o) {
      const r = R(); if (!r || !o.run) return false;
      const t = o.run.type, room = o.run.room;
      if (t === "start") return leaveSheet(), true;
      if (t === "lib") return libSheet(), true;
      if (t === "battle" || t === "elite") return fight(room), true;
      if (t === "puzzle") return A.go("puzzle", { kind: o.kind, map: A.curMap().id, id: o.id, run: true, room }), true;
      if (t === "chest") return chestSheet(o), true;
      if (t === "frozen") return frozenSheet(o), true;
      if (t === "camp") return campSheet(o), true;
      if (t === "exit") return nextFloor(), true;
      if (t === "boss") return bossSheet(), true;
      return false;
    }

    // slova patra: nejdřív k opakování, pak nová, pak málo použitá
    function pickWords(k, onlyKnown) {
      const r = R(), now = Date.now(), c = cards();
      let ws = floorWords().filter(id => A.wordById(id) && (!onlyKnown || c[id]));
      if (!ws.length && onlyKnown) ws = TOP().floors.flatMap(F => TOP().words(F.n)).filter(id => c[id]);
      const score = (id) => (c[id] ? (c[id].due <= now ? 0 : 3) : 1) + (r.used[id] || 0) * 2 + Math.random() * 1.5;
      const ids = ws.sort((a, b) => score(a) - score(b)).slice(0, k);
      ids.forEach(id => { r.used[id] = (r.used[id] || 0) + 1; });
      return ids;
    }
    // jedna karta s námrazou odjinud (ne z tohoto tématu)
    function frostWord() {
      const own = new Set(TOP().floors.flatMap(F => TOP().words(F.n)));
      return A.dueIds().find(id => !own.has(id) && !R().used[id]);
    }
    function fight(room) {
      const r = R(), m = A.curMap(), rm = m.rooms[room], F = FL();
      const elite = rm.type === "elite";
      const k = elite ? 2 : r.floor === 1 ? 2 : 3;
      const mix = pickWords(k - 1);
      if (F.gen && F.gen.length) mix.push(TOP().gen(F.gen[Math.floor(Math.random() * F.gen.length)]));
      const fw = r.floor >= 2 && Math.random() < 0.6 ? frostWord() : null;
      if (fw) { r.used[fw] = 1; mix.push(fw); }
      while (mix.length < k) mix.push(TOP().gen(F.gen[0]));
      A.save();
      A.battle({ mix, modes: F.modes, run: { room, type: rm.type }, elite, monType: F.mon });
    }

    // výsledek boje ve výpravě: vrací poznámku a co dál
    function afterBattle(kind, B) {
      const r = R(); if (!r || !B.run) return null;
      r.hp = Math.max(0, Math.min(r.max, B.hearts)); r.best = Math.max(r.best, B.best || 0);
      if (kind === "dead") { A.save(); return { dead: true }; }
      if (kind !== "win") { A.save(); return { html: `<p class="small soft">Příšery tu zůstaly. Srdce: ${r.hp}/${r.max}.</p>`, label: "Zpět do věže" }; }
      const t = B.run.type;
      if (t === "boss") {
        const ph = B.run.phase, T = TOP();
        if (ph < T.bossPhases.length) { A.save(); return { html: `<p class="small">${A.esc(T.boss)} vrávorá. Ještě není konec.</p>`, label: `Dál: ${T.bossPhases[ph].title}`, next: () => bossFight(ph + 1) }; }
        return { html: `<p class="small">${A.esc(T.boss)} je poražen!</p>`, label: "Dál ▸", next: bossWin };
      }
      const foes = B.foes.length, sp = foes * 2 + (t === "elite" ? 3 : 0), cr = t === "elite" ? 2 : 1;
      r.sparks += sp; if (B.run.room >= 0) markDone(B.run.room); addCrystals(cr);
      return { html: `<p class="small">+${sp} ✦ jisker · +${cr} 💎 · ❤️ ${r.hp}/${r.max}</p>`, label: t === "elite" ? "✨ Vybrat požehnání" : "Zpět do věže", next: t === "elite" ? blessingSheet : null };
    }

    // ---------- Panely místností ----------
    function blessingSheet() {
      const r = R(), opts = A.shuffle(BLESSINGS.filter(b => !r.blessings.includes(b.id))).slice(0, 3);
      if (!opts.length) { r.sparks += 5; A.save(); return A.toast("Všechna požehnání už máš: +5 ✦"); }
      const p = A.sheet(`<div class="kicker">✨ Vyber si požehnání (do konce výpravy)</div>
        <div class="bless">${opts.map(b => `<button class="list-item" data-b="${b.id}"><b>${b.icon} ${A.esc(b.name)}</b><small>${A.esc(b.desc)}</small></button>`).join("")}</div>`);
      A.on("[data-b]", "click", e => gainBlessing(e.currentTarget.dataset.b), p);
    }
    function gainBlessing(id) {
      const r = R(); if (r.blessings.includes(id)) return;
      r.blessings.push(id);
      if (id === "tea") { r.max++; r.hp = Math.min(r.max, r.hp + 1); }
      A.save(); A.buzz("win");
      const b = BLESSINGS.find(x => x.id === id); A.toast(`${b.icon} ${b.name}`);
      if (id === "light") return revealFloor(true);
      A.go("game");
    }
    function revealFloor(rerender) {
      const m = A.curMap(), v = A.V(); if (!m.run) return;
      v.fog = v.fog || {}; v.fogPct = v.fogPct || {};
      v.fog[m.id] = "1".repeat(m.W * m.H); v.fogPct[m.id] = 100; A.save();
      if (rerender) A.go("game");
    }

    function chestSheet(o) {
      const r = R(), room = o.run.room;
      const ids = pickWords(1, true), w = ids.length ? A.wordById(ids[0]) : null;
      let chkBonus = 0;
      const p = A.sheet(`<div class="obj-title"><b>${A.esc(o.en)}</b> ${A.speakBtn(o.en, false)} <span class="soft">${A.esc(o.cs)}</span></div>
        <p class="small">Truhla, nebo mimik? Otevři ji rovnou, nebo ji nejdřív prověř slovem.</p>
        ${w ? `<form id="chk" class="ans"><span class="small">Jak se řekne <b>${A.esc(w.cs)}</b>?</span><input id="chkIn" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="Napiš anglicky…"><button class="primary" aria-label="Prověřit">🔍</button></form>` : ""}
        <div id="chkOut"></div>
        <div class="two"><button class="primary" id="openC">🎁 Otevřít</button><button class="ghost small" id="closeObj">Odejít</button></div>`);
      A.bindSpeak(p);
      A.on("#closeObj", "click", A.idle, p);
      const open = (bonus) => {
        if (o.mimic) { A.toast("Překvapení! Je to mimik!"); A.buzz("bad"); return setTimeout(() => A.battle({ mix: ids.length ? ids : pickWords(1), modes: FL().modes, run: { room, type: "chest" }, forceType: "mimic" }), 500); }
        const n = has("pocket") ? 2 : 1, got = []; for (let i = 0; i < n; i++) { const it = A.randomItem(); A.giveItem(it); got.push(it); }
        const sp = 3 + (bonus || 0); r.sparks += sp; markDone(room); A.buzz("win");
        p.innerHTML = `<div class="kicker">🎁 Truhla</div><div class="loot">${got.map(A.itemLine).join("")}</div><p class="small">+${sp} ✦ jisker. Předměty platí do konce výpravy.</p><button class="ghost small" id="closeObj">Zavřít</button>`;
        A.bindSpeak(p); A.on("#closeObj", "click", () => A.go("game"), p);
      };
      A.on("#openC", "click", () => open(chkBonus), p);
      A.on("#chk", "submit", e => {
        e.preventDefault(); const val = p.querySelector("#chkIn").value; if (!val.trim()) return;
        const res = A.checkTyped(val, [A.coreEn(w), w.en]), ok = res === "ok" || res === "close";
        A.grade(w.id, ok ? 3 : 1);
        const out = p.querySelector("#chkOut"); p.querySelector("#chk").hidden = true;
        if (!ok) { out.innerHTML = `<div class="feedback no">Správně je <b>${A.esc(w.en)}</b>. Truhla mlčí, nevíš, co je zač.</div>`; return; }
        if (o.mimic) { out.innerHTML = `<div class="feedback ok">Truhla sebou cukla. Je to mimik! Připrav se na boj.</div>`; p.querySelector("#openC").textContent = "⚔️ Bojovat s mimikem"; }
        else { out.innerHTML = `<div class="feedback ok">Je to obyčejná truhla. Za odvahu +2 ✦.</div>`; chkBonus = 2; }
      }, p);
    }

    function campSheet(o) {
      const r = R(), room = o.run.room;
      const list = pickWords(3, true).map(A.wordById).filter(Boolean);
      let i = 0;
      const p = A.sheet("");
      const finish = () => {
        const before = r.hp; r.hp = r.max; markDone(room); A.buzz("win");
        p.innerHTML = `<div class="kicker">🔥 Odpočinek u ohně</div><p class="small">Srdce: ${before} → <b>${r.hp}/${r.max}</b>. Oheň zhasíná.</p><button class="primary" id="closeObj">Dál</button>`;
        A.on("#closeObj", "click", () => A.go("game"), p);
      };
      const show = (flip) => {
        if (i >= list.length) return finish();
        const w = list[i];
        p.innerHTML = `<div class="kicker">🔥 Krb · zopakuj ${list.length} karty a srdce se vrátí (${i + 1}/${list.length})</div>
          <div class="mini-card"><div class="meaning">${A.esc(w.cs)}</div>${flip ? `<div class="word">${A.esc(w.en)} ${A.speakBtn(w.en)}</div><div class="ex">${A.esc(w.ex)}</div>` : ""}</div>
          ${flip ? `<div class="two"><button class="primary" data-g="3">✓ Věděl jsem</button><button class="ghost" data-g="1">✗ Nevěděl</button></div>` : `<button class="primary" id="flip">Ukázat anglicky</button>`}`;
        A.bindSpeak(p);
        if (flip) A.speak(w.en);
        A.on("#flip", "click", () => show(true), p);
        A.on("[data-g]", "click", e => { A.grade(w.id, +e.currentTarget.dataset.g); i++; show(false); }, p);
      };
      show(false);
    }

    // výběr odpovědi a pak věta z kousků (zamrzlí lidé)
    function choiceThenSentence(p, title, f, done) {
      const opts = A.shuffle(f.options.slice());
      p.innerHTML = `${title}<div class="dlg-en">${A.esc(f.en)} ${A.speakBtn(f.en, false)}</div><div class="dlg-cs soft small">${A.esc(f.cs)}</div>
        <div class="kicker">${A.esc(f.q)}</div>
        <div class="feel-row">${opts.map((o, i) => `<button class="fcard" data-i="${i}"><b>${A.esc(o)}</b></button>`).join("")}</div><div id="fOut"></div>`;
      A.bindSpeak(p); A.speak(f.en);
      A.on("[data-i]", "click", e => {
        const o = opts[+e.currentTarget.dataset.i];
        if (o !== f.answer) { A.buzz("bad"); e.currentTarget.disabled = true; p.querySelector("#fOut").innerHTML = `<div class="feedback no">To ne. Poslouchej znovu.</div>`; return; }
        A.buzz("ok"); A.speak(o); sentence(p, f.say, f.sayCs, f.extra, done);
      }, p);
    }
    function sentence(p, target, cs, extraTok, done) {
      const parts = target.replace(/\.$/, "").split(" "), tiles = A.shuffle(parts.concat(extraTok ? [extraTok] : [])); let placed = [];
      const render = (msg) => {
        p.innerHTML = `<div class="kicker">Slož větu: <i>${A.esc(cs)}</i></div>
          <div class="slots">${placed.map(i => `<span class="tile placed">${A.esc(tiles[i])}</span>`).join(" ") || "&nbsp;"}</div>
          <div class="tiles">${tiles.map((t, i) => `<button class="tile" data-t="${i}" ${placed.includes(i) ? "disabled" : ""}>${A.esc(t)}</button>`).join("")}</div>
          <div class="sk-bar"><button class="ghost small" id="undo">⌫</button></div>${msg || ""}`;
        A.on("[data-t]", "click", e => {
          placed.push(+e.currentTarget.dataset.t);
          if (placed.length === parts.length) {
            if (placed.map(i => tiles[i]).join(" ") === parts.join(" ")) { A.buzz("win"); A.speak(target); return done(); }
            A.buzz("bad"); placed = []; return render(`<div class="feedback no">Skoro. Zkus to znovu.</div>`);
          }
          render();
        }, p);
        A.on("#undo", "click", () => { placed.pop(); render(); }, p);
      };
      render();
    }
    function frozenSheet(o) {
      const r = R(), room = o.run.room, T = TOP(), f = T.frozen[r.floor - 1] || T.frozen[0];
      const p = A.sheet("");
      choiceThenSentence(p, `<div class="obj-title"><b>🧊 ${A.esc(f.name)}</b> <span class="soft">zamrzlá</span></div>`, f, () => {
        markDone(room); addCrystals(3); r.sparks += 4;
        const it = A.randomItem(); A.giveItem(it);
        const fr = T.fragments[o.frag % T.fragments.length];
        p.innerHTML = `<div class="kicker">🧊 → 💧 ${A.esc(f.name)} roztála</div><div class="loot">${A.itemLine(it)}</div><p class="small">+3 💎 · +4 ✦</p>
          <div class="dlg-en">„${A.esc(fr.en)}“ ${A.speakBtn(fr.en, false)}</div><div class="dlg-cs soft small">${A.esc(fr.cs)}</div>
          <button class="primary" id="closeObj">Dál</button>`;
        A.bindSpeak(p); A.speak(fr.en); A.on("#closeObj", "click", () => A.go("game"), p);
      });
    }
    function libSheet() {
      const F = FL(), v = A.V(), learned = !!(v.spells || {})[F.spell];
      const p = A.sheet(`<div class="obj-title"><b>📘 Kouzlo at / on / in</b></div>
        <p class="small">${learned ? "Kouzlo už máš v Knize kouzel. Můžeš si ho připomenout." : "V téhle síni budeš skládat věty s časem. Nejdřív se nauč kouzlo: krátká myšlenková mapa a procvičení. Pak ti zůstane v Knize kouzel."}</p>
        <div class="two"><button class="primary" id="learn">📘 Otevřít kouzlo</button><button class="ghost small" id="closeObj">Zavřít</button></div>`);
      A.on("#closeObj", "click", A.idle, p);
      A.on("#learn", "click", () => { v.spells = v.spells || {}; if (!v.spells[F.spell]) { v.spells[F.spell] = A.todayKey(); A.toast("📘 Nové kouzlo v Knize kouzel!"); } A.save(); A.go("gram", F.spell); }, p);
    }
    function leaveSheet() {
      const p = A.sheet(`<div class="obj-title"><b>Dveře ven</b></div>
        <p class="small">Vrátit se na náměstí? Výprava skončí. Slova a krystaly ti zůstanou, jiskry a předměty z výpravy ne.</p>
        <div class="two"><button class="primary" id="stay">Zůstat</button><button class="ghost small" id="leave">Odejít</button></div>`);
      A.on("#stay", "click", A.idle, p);
      A.on("#leave", "click", () => endRun("leave"), p);
    }
    function nextFloor() {
      const r = R(), T = TOP(), NF = T.floors[r.floor];
      const p = A.sheet(`<div class="obj-title"><b>🪜 Schody nahoru</b></div><p class="small">${NF ? `${r.floor + 1}. ${A.esc(NF.name)}: ${A.esc(NF.stageCs)}.` : ""} Zpátky už se nevrátíš.${A.curMap().rooms.some(rm => !["start", "exit"].includes(rm.type) && !isDone(r, r.floor, rm.id)) ? " Některé místnosti tu zůstaly neprozkoumané." : ""}</p>
        <div class="two"><button class="primary" id="down">Jít nahoru</button><button class="ghost small" id="closeObj">Ještě ne</button></div>`);
      A.on("#closeObj", "click", A.idle, p);
      A.on("#down", "click", () => {
        const v = A.V(); r.pct[r.floor] = (v.fogPct || {})[A.curMap().id] || 0;
        r.floor++; r.lastRoom = 0; addCrystals(1);
        const m = register(r), F = FL();
        v.map = m.id; v.pos = m.start; v.posMap = m.id; v.dir = "down"; A.save();
        if (has("light")) revealFloor(false);
        A.go("game");
        const lines = [{ who: "narrator", cs: `${F.name} (${r.floor}/${FLOORS}): ${F.stageCs}. Za schody +1 💎.` }];
        if (F.spell && !(v.spells || {})[F.spell]) lines.push({ who: "elin", en: "Here you need a spell. Look at the bookcase.", cs: "Tady potřebuješ kouzlo. Podívej se do knihovničky." });
        if (r.floor === FLOORS) lines.push({ who: "narrator", cs: `Shora je slyšet tikání. ${T.boss} je blízko.` });
        setTimeout(() => A.dialog(lines, A.refreshQuest), 250);
      }, p);
    }

    // ---------- Boss tématu: fáze podle tématu ----------
    function bossSheet() {
      const T = TOP();
      const p = A.sheet(`<div class="obj-title"><b>👑 ${A.esc(T.boss)}</b> <span class="soft">mistrovská zkouška tématu</span></div>
        <p class="small">${T.bossPhases.map((ph, i) => `${i + 1}) ${A.esc(ph.title.replace(/^Fáze \d: /, ""))}`).join(" · ")}. Zrychluje plamínek.</p>
        <button class="primary" id="bossGo">⚔️ Vyzvat</button>
        <button class="ghost small" id="closeObj">Ještě ne</button>`);
      A.on("#closeObj", "click", A.idle, p);
      A.on("#bossGo", "click", () => A.dialog(T.bossIntro, () => bossFight(1)), p);
    }
    function bossFight(phase) {
      const T = TOP(), ph = T.bossPhases[phase - 1];
      let modes = ph.modes;
      if (A.quiet() && modes.includes("dict")) modes = ["type"];
      A.battle({ bossPool: ph.items(), modes, run: { room: -1, type: "boss", phase }, forceType: T.bossType, title: `👑 ${T.boss} · ${ph.title}` });
    }
    function bossWin() {
      const T = TOP(), v = A.V();
      const first = !(v.trophies || {})[T.id];
      v.trophies = v.trophies || {}; if (first) v.trophies[T.id] = A.todayKey();
      addCrystals(first ? 10 : 4); R().sparks += 10; A.save();
      A.dialog(first ? T.bossWin : [{ who: "narrator", cs: `${T.boss} znovu poražen. Hodiny jdou dál. (+4 💎)` }], () => endRun("win"));
    }

    // ---------- Konec výpravy a souhrn ----------
    function endRun(kind) {
      const s = S(), r = R(); if (!r) return A.go("game");
      const v = A.V(), m = A.curMap(), T = TOP();
      if (m.run) r.pct[r.floor] = (v.fogPct || {})[m.id] || 0;
      const M2 = meta(), today = A.todayKey();
      let comfort = 0;
      if (kind === "fall") { M2.falls++; if (M2.fallDay !== today) { M2.fallDay = today; comfort = 1; addCrystals(1); } }
      if (kind === "win") { M2.wins++; s.inv = s.inv || {}; Object.keys(r.items).forEach(k => { if (r.items[k]) s.inv[k] = (s.inv[k] || 0) + r.items[k]; }); }
      const pcts = Object.values(r.pct), sum = {
        kind, topic: r.topic, place: T.place, floor: r.floor, crystals: r.crystals, comfort, cards: Math.max(0, Object.keys(s.cards).length - r.known0),
        pct: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0, best: r.best, rooms: r.cleared,
        lostSparks: kind === "win" ? 0 : r.sparks, lostBless: kind === "win" ? 0 : r.blessings.length, lostItems: kind === "win" ? 0 : Object.values(r.items).reduce((a, b) => a + b, 0),
        mins: Math.max(1, Math.round((Date.now() - r.started) / 60000)), date: today, trophy: kind === "win" ? T.trophy : null
      };
      for (let f = 1; f <= FLOORS; f++) { const id = mapId(r, f); delete A.M[id]; if (v.fog) delete v.fog[id]; if (v.fogPct) delete v.fogPct[id]; }
      s.lastRun = sum; delete s.run;
      v.map = "town"; v.pos = [4, 17]; v.posMap = "town"; v.dir = "down";
      A.save();
      A.go("runEnd", sum);
    }
    A.screens.runEnd = (sum) => {
      sum = sum || S().lastRun; if (!sum) return A.go("game");
      const win = sum.kind === "win", fall = sum.kind === "fall";
      A.h(`<section class="screen fit run-end">
        <div class="b-result ${fall ? "dead" : ""}">
          <div class="glyph">${win ? (sum.trophy ? sum.trophy.icon : "👑") : fall ? "❄️" : "🚪"}</div>
          <h2>${win ? "Věž je tvoje!" : fall ? "Vánice tě odnesla zpátky" : "Vrátil ses na náměstí"}</h2>
          <div class="taunt-line">„${fall ? "You are back. Sit by the fire." : win ? "Listen! The clock is working!" : "Welcome back. Rest a little."}“ <span class="soft">${fall ? "Jsi zpátky. Sedni si k ohni." : win ? "Poslouchej! Hodiny jdou!" : "Vítej zpátky. Trochu si odpočiň."}</span></div>
          <div class="stats-row"><div><b>+${sum.cards}</b><small>nová slova</small></div><div><b>+${sum.crystals}</b><small>💎 krystaly</small></div><div><b>${sum.pct} %</b><small>zmapováno</small></div><div><b>×${sum.best}</b><small>série</small></div></div>
          <p class="small">Síň ${sum.floor}/${FLOORS} · místností: ${sum.rooms} · ${sum.mins} min${sum.comfort ? " · útěcha za první pád dne +1 💎" : ""}</p>
          ${!win && (sum.lostSparks || sum.lostBless || sum.lostItems) ? `<p class="soft small">Rozplynulo se: ${[sum.lostSparks ? sum.lostSparks + " ✦ jisker" : "", sum.lostBless ? sum.lostBless + " požehnání" : "", sum.lostItems ? sum.lostItems + " předmětů" : ""].filter(Boolean).join(", ")}. Slova, hvězdy a krystaly zůstávají.</p>` : ""}
          <p class="soft small">Krystaly celkem: ${meta().crystals} 💎. Brzy za ně půjdou vylepšení v Oakvale.</p>
          <button class="primary big" id="toTown">Zpět do Oakvale</button>
        </div></section>`);
      A.on("#toTown", "click", () => A.go("game"));
    };

    // ---------- Panel dole: další krok a sousední místnosti ----------
    const DIRS = { "1,0": "➡️", "-1,0": "⬅️", "0,1": "⬇️", "0,-1": "⬆️" };
    function neighbours(m, rm) {
      return m.edges.filter(e => e.includes(rm.id)).map(e => m.rooms[e[0] === rm.id ? e[1] : e[0]]).map(nb => ({ nb, dir: DIRS[`${Math.sign(nb.c - rm.c)},${Math.sign(nb.r - rm.r)}`] || "•" }));
    }
    function nextStep() {
      const r = R(), m = A.curMap(), rm = curRoom();
      if (!r || !m.run) return null;
      if (!rm) return { icon: "🧭", text: "Chodba. Jdi dál do další místnosti.", hl: null };
      const t = rm.type, done = isDone(r, r.floor, rm.id), T = TYPES[t];
      const nbs = neighbours(m, rm).map(({ nb, dir }) => `${dir} ${TYPES[nb.type].icon}${isDone(r, r.floor, nb.id) && !["exit", "start"].includes(nb.type) ? "✓" : ""}`).join("  ");
      const F = FL(), needSpell = F.spell && !(A.V().spells || {})[F.spell];
      let text;
      if (t === "start" && needSpell) return { icon: "📘", text: "Nejdřív se nauč kouzlo v knihovničce. Cesty: " + nbs, hl: { obj: "lib" } };
      if (t === "exit") text = "Schody nahoru. Klepni na ně, až budeš chtít jít výš.";
      else if (t === "boss") text = `${TOP().boss} čeká. Klepni na něj.`;
      else if (t === "start") text = r.floor === 1 ? "Vstup. Dveře vedou zpátky na náměstí." : "Sem jsi vyšel po schodech.";
      else if (!done) text = `${T.icon} ${T.cs[0].toUpperCase() + T.cs.slice(1)}: klepni na ni.`;
      else text = `${T.icon} Hotovo.`;
      return { icon: T.icon, text: `${text} Cesty: ${nbs}`, hl: t !== "start" && (!done || t === "exit" || t === "boss") ? { obj: "rm" + rm.id } : null };
    }
    function sheetExtra() {
      const r = R(); if (!r) return "";
      const bl = r.blessings.map(b => BLESSINGS.find(x => x.id === b).icon).join(" ");
      return `<div class="run-row small"><span>💎 ${meta().crystals}${bl ? " · " + bl : ""}</span><button class="ghost small" id="runInfo">🎴 Výprava</button></div>`;
    }
    function bindSheet(p) { A.on("#runInfo", "click", () => infoSheet(), p); }
    function infoSheet() {
      const r = R(), c = cards(), now = Date.now(), ids = floorWords();
      const p = A.sheet(`<div class="kicker">🎴 ${A.esc(FL().name)}: slova patra · ${status()}</div>
        <div class="deck small">${ids.map(id => { const w = A.wordById(id), k = c[id]; if (!w) return "";
          return `<span class="dcard ${k ? "" : "fresh"} ${k && k.due <= now ? "due" : ""}"><b>${k ? A.esc(w.en) : "✦ ?"}</b>${k && k.due <= now ? "<i>❄️</i>" : ""}</span>`; }).join("")}</div>
        ${r.blessings.length ? `<div class="small">${r.blessings.map(b => { const x = BLESSINGS.find(y => y.id === b); return `${x.icon} <b>${A.esc(x.name)}</b>: ${A.esc(x.desc)}`; }).join("<br>")}</div>` : `<p class="soft small">Požehnání dostaneš za porážku elity.</p>`}
        <div class="two"><button class="ghost small" id="closeObj">Zavřít</button><button class="link-danger" id="giveUp">Vzdát výpravu</button></div>`);
      A.on("#closeObj", "click", A.idle, p);
      A.on("#giveUp", "click", () => endRun("leave"), p);
    }
    function storyOnEnter(m) {
      if (!m.run || !pendingResume) return;
      pendingResume = false;
      const p = A.sheet(`<div class="kicker">🕰️ Rozpracovaná výprava</div><p class="small">${status()}. Pokračuješ tam, kde jsi skončil.</p>
        <div class="two"><button class="primary" id="cont">Pokračovat</button><button class="ghost small" id="giveUp">Ukončit výpravu</button></div>`);
      A.on("#cont", "click", A.idle, p);
      A.on("#giveUp", "click", () => endRun("leave"), p);
    }
    function puzzleWon(cfg) {
      const r = R(); if (!r) return null;
      if (!isDone(r, r.floor, cfg.room)) {
        markDone(cfg.room); addCrystals(2);
        const nw = floorWords().find(id => !cards()[id]);
        if (nw) { A.learnWord(nw); setTimeout(() => A.toast(`+2 💎 · nové slovo: ${A.wordById(nw).en}`), 400); }
        else setTimeout(() => A.toast("+2 💎"), 400);
      }
      return null;
    }
    // slova pro hádanky ve výpravě: z patra, objevená přednostně
    function puzzlePool(k) {
      const c = cards(), ws = floorWords().map(A.wordById).filter(Boolean);
      return A.shuffle(ws.filter(w => c[w.id])).concat(A.shuffle(ws.filter(w => !c[w.id]))).slice(0, k);
    }
    function boot() {
      const s = S(), v = A.V();
      if (s.run && s.run.v !== 2) delete s.run; // stará testovací výprava
      if (s.run) {
        try { const m = register(s.run); if (v.map !== m.id) { v.map = m.id; v.pos = m.start; v.posMap = m.id; } pendingResume = true; if (has("light")) revealFloor(false); }
        catch (e) { delete s.run; v.map = "town"; v.pos = [4, 17]; v.posMap = "town"; }
      } else if (/^run-/.test(v.map || "")) { v.map = "town"; v.pos = [4, 17]; v.posMap = "town"; }
      A.save();
    }
    // věžní hodiny po trofeji: What time is it?
    function towerSheet(o) {
      const T = window.TOPICS[o.runTopic], v = A.V(), trophy = (v.trophies || {})[T.id];
      const c = trophy && T.now ? T.now() : null;
      const p = A.sheet(`<div class="obj-title"><b>${A.esc(o.en)}</b> ${A.speakBtn(o.en, false)} <span class="soft">${A.esc(o.cs)}</span></div>
        ${c ? `<div class="tower-q">${T.clockSvg(c.h, c.m, 64)}<form id="twF" class="ans"><span class="small">What time is it?</span><input id="twIn" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="It's…"><button class="primary" aria-label="Odpovědět">🕰️</button></form></div><div id="twOut"></div>`
          : `<p class="small">${A.esc(o.line)}</p>`}
        ${R() && R().topic === T.id ? `<p class="small">Výprava je rozpracovaná: ${status()}.</p>` : ""}
        <div class="two"><button class="primary" id="goTower">${R() && R().topic === T.id ? "Pokračovat ve výpravě" : "Vstoupit do věže"}</button><button class="ghost small" id="closeObj">Zavřít</button></div>`);
      A.bindSpeak(p); A.speak(o.en);
      A.on("#closeObj", "click", A.idle, p);
      A.on("#goTower", "click", () => enter(T.id), p);
      A.on("#twF", "submit", e => {
        e.preventDefault(); const val = p.querySelector("#twIn").value; if (!val.trim()) return;
        const res = A.checkTyped(val, c.alts), ok = res === "ok" || res === "close";
        A.buzz(ok ? "ok" : "bad"); A.speak("It's " + c.en);
        p.querySelector("#twOut").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Správně!" : "Skoro."} It's <b>${A.esc(c.en)}</b>.</div>`;
        if (ok) A.addXp(2);
      }, p);
    }

    return {
      active: () => !!R(), has, items: () => R().items, status, enter, onStep, onObject, afterBattle, nextStep, sheetExtra, bindSheet, storyOnEnter, puzzleWon, puzzlePool, boot, endRun, towerSheet,
      hearts: () => ({ hp: R().hp, max: R().max }), mapSub: () => status()
    };
  }

  window.RUN = { genFloor, install, BLESSINGS, TYPES, FLOORS };
})();
