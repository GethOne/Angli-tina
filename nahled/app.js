/* Do hloubi duše v3: vlastní fantasy příběh v Oakvale, mapa shora, epizody se stromem dovedností angličtiny. */
(function () {
  "use strict";
  const D = window.DATA, R = window.ROOMS;
  const KEY = "duse-v1";
  const DAY = 86400000;
  const $app = document.getElementById("app");

  // ---------- Stav ----------
  const defaults = () => ({
    cards: {}, custom: [], xp: 0, days: {}, textsRead: [],
    settings: { vib: 3, sound: true, newPerDay: 4, reminder: "07:00", reading: "under" },
    pausedUntil: 0, lastActive: null,
    story: { layer: 1, view: 1, stage: 0, seen: {}, solved: {}, order: {}, passed: {} },
    skills: {}
  });
  let S = load();
  let RUNX = null; // roguelite výpravy (run.js), nastaví se na konci
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) {
        const d = defaults();
        const s = Object.assign(d, raw, { settings: Object.assign(d.settings, raw.settings || {}) });
        s.story = Object.assign(defaults().story, raw.story || {});
        return s;
      }
    } catch (e) { /* poškozená data: začni znovu */ }
    return defaults();
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  const todayKey = (t) => { const d = new Date(t || Date.now()); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const allWords = () => D.words.concat(S.custom);
  const wordById = (id) => allWords().find(w => w.id === id);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Úrovně ----------
  const TITLES = [[0, "Student"], [300, "Praktikant"], [1000, "Terapeut"], [2500, "Supervizor"]];
  function level() {
    const lvl = Math.floor(S.xp / 100) + 1;
    let title = TITLES[0][1];
    TITLES.forEach(([x, t]) => { if (S.xp >= x) title = t; });
    return { lvl, title, inLvl: S.xp % 100 };
  }
  const layerById = (id) => D.layers.find(l => l.id === id);

  // ---------- Týden (pružná série) ----------
  const WEEK_GOAL = 4;
  function weekDays() {
    const now = new Date(), dow = (now.getDay() + 6) % 7, out = [];
    for (let i = 0; i < 7; i++) {
      const k = todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i).getTime());
      out.push({ k, label: "PÚSČPSN"[i], done: !!(S.days[k] && S.days[k].n), today: i === dow });
    }
    return out;
  }

  // ---------- Vibrace a zvuk ----------
  const VIB = [null, [8], [18], [35], [60], [100]];
  const VIB_NAMES = ["Vypnuto", "Velmi jemné", "Jemné", "Střední", "Silné", "Velmi silné"];
  function buzz(kind) {
    const base = VIB[S.settings.vib];
    if (base && navigator.vibrate) navigator.vibrate(kind === "bad" ? [base[0], 70, base[0]] : kind === "win" ? [base[0], 60, base[0], 60, base[0] * 2] : base);
    if (S.settings.sound && !quiet()) tone(kind);
  }
  let actx;
  function tone(kind) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = kind === "bad" ? [220] : kind === "win" ? [523, 659, 784] : [660];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "square"; o.frequency.value = f;
        const t = actx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { /* bez zvuku */ }
  }

  // ---------- Britská výslovnost ----------
  let voice = null;
  function pickVoice() {
    const vs = speechSynthesis.getVoices();
    voice = vs.find(v => v.lang === "en-GB" && /female|google/i.test(v.name)) || vs.find(v => v.lang === "en-GB") || vs.find(v => /^en/.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  const quiet = () => (S.settings.quietUntil || 0) > Date.now();
  // Předgenerované britské nahrávky (Kokoro, hlasy bf_emma a bm_george); co v nich není, přečte hlas prohlížeče.
  let AUDIO = null, curAudio = null;
  fetch("audio/index.json").then(r => r.ok ? r.json() : null).then(j => { AUDIO = j; }).catch(() => {});
  const audioKey = (t) => String(t).replace(/\(.*?\)/g, "").toLowerCase().replace(/[’`´]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  function speak(text, slow) {
    if (quiet()) return;
    if (curAudio) { curAudio.pause(); curAudio = null; }
    const h = AUDIO && S.settings.voice !== "tts" ? AUDIO[audioKey(text)] : null;
    if (h) {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      const a = new Audio("audio/" + h + ".mp3"); a.preservesPitch = true; a.playbackRate = slow ? 0.7 : 1; curAudio = a;
      a.play().catch(() => { if (curAudio === a) { curAudio = null; ttsSpeak(text, slow); } });
      return;
    }
    ttsSpeak(text, slow);
  }
  function ttsSpeak(text, slow) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB"; if (voice) u.voice = voice;
    u.rate = slow ? 0.6 : 0.9;
    speechSynthesis.speak(u);
  }

  // ---------- XP a aktivita ----------
  function dayRec() { const k = todayKey(); return (S.days[k] = S.days[k] || { xp: 0, n: 0 }); }
  function addXp(n, label) {
    const before = level().lvl;
    S.xp += n; dayRec().xp += n; save();
    if (label) toast(label + " +" + n + " XP");
    if (level().lvl > before) { setTimeout(() => toast("Nová úroveň " + level().lvl + "! +1 bod schopností"), 900); buzz("win"); }
    refreshHud();
  }
  function act() {
    const k = todayKey();
    const comeback = S.lastActive && S.lastActive !== k && (new Date(k) - new Date(S.lastActive)) / DAY >= 3;
    S.lastActive = k; dayRec().n += 1; save();
    if (comeback) addXp(20, "Vítej zpátky!");
  }
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }

  // ---------- Opakování: stíny ----------
  const MAX_SHADOWS = 6;
  function dueIds() {
    const now = Date.now();
    return Object.keys(S.cards).filter(id => S.cards[id].due <= now && wordById(id)).sort((a, b) => S.cards[a].due - S.cards[b].due);
  }
  const shadowIds = () => dueIds().slice(0, MAX_SHADOWS);
  function grade(id, g) {
    if (typeof practice !== "undefined" && practice) return;
    const prev = S.cards[id] || { first: Date.now() };
    S.cards[id] = Object.assign(window.FSRS.review(prev, g), { first: prev.first || Date.now() });
    save();
  }
  function learnWord(id) {
    if (S.cards[id]) return false;
    S.cards[id] = { first: Date.now(), due: Date.now() + 2 * 60000 }; // stín se objeví za 2 minuty
    act(); save(); addXp(5, "Objeveno!"); buzz("ok");
    return true;
  }
  const newToday = () => Object.values(S.cards).filter(c => c.first && todayKey(c.first) === todayKey()).length;

  // ---------- Svět v3: mapy, epizody, strom dovedností ----------
  const M = window.MAPS, STORY = window.STORY, EPS = window.EPISODES;
  function V() {
    if (!S.v3) S.v3 = { map: "inn", pos: null, posMap: null, dir: "up", flags: {}, badges: {}, exams: {}, solved: {}, order: {}, seen: {}, prac: {}, talk: {} };
    return S.v3;
  }
  const hasBadge = (id) => !!V().badges[id];
  const BUILT = EPS.filter(e => e.map).length;
  const epNow = () => { let n = 1; while (n < BUILT && hasBadge(EPS[n - 1].badge.id)) n++; return n; };
  const epDoneAll = () => hasBadge(EPS[BUILT - 1].badge.id);
  const epWords = (n) => D.words.filter(w => w.layer === EPS[n - 1].wordsLayer).map(w => w.id);
  const mapWords = (m) => (m.objects || []).reduce((a, o) => a.concat(o.words || []), []).filter(wordById);
  const mapNew = (m) => mapWords(m).filter(w => !S.cards[w]).length;
  const curMap = () => M[V().map] || M.inn;
  const hashStr = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

  // Hádanky: objevují se postupně podle objevených slov
  const RIDDLES_NEEDED = 3;
  function riddleState(mid) {
    const m = M[mid];
    if (!m || !m.riddles) return { solved: 0, active: null, found: 0, nextAt: 0 };
    const v = V();
    if (!v.order[mid]) { v.order[mid] = shuffle(m.riddles.map((_, i) => i)); save(); }
    const solved = v.solved[mid] || 0, total = mapWords(m).length, found = total - mapNew(m);
    const per = Math.max(2, Math.floor(total / (RIDDLES_NEEDED + 1)));
    const unlocked = Math.min(RIDDLES_NEEDED, Math.floor(found / per));
    const active = solved < unlocked ? m.riddles[v.order[mid][solved]] : null;
    return { solved, active, nextAt: (solved + 1) * per, found };
  }
  const mapDone = (mid) => mapNew(M[mid]) === 0 && (V().solved[mid] || 0) >= RIDDLES_NEEDED;

  // Strom dovedností: 5 uzlů v každé epizodě
  const NODES = [
    { id: "words", name: "Slova", icon: "🔤", how: "Objev všechna slova epizody a každé aspoň jednou poraz jako příšeru." },
    { id: "grammar", name: "Gramatika", icon: "🧩", how: "Nauč se pravidla v Knize kouzel (myšlenkové mapy) a procvič je. Počítá se i skládání vět (Kostlivec) a oprava chyb (Mimik). 10 správných odpovědí." },
    { id: "listen", name: "Poslech", icon: "👂", how: "Napiš správně, co slyšíš (Bludička). 10 správných diktátů." },
    { id: "read", name: "Čtení", icon: "📜", how: "Přečti všechny svitky epizody (najdeš je ve světě nebo v menu Svitky)." },
    { id: "speak", name: "Mluvení", icon: "🎤", how: "Přečti nahlas do mikrofonu 5 vět." }
  ];
  const GOALS = { grammar: 10, listen: 10, speak: 5 };
  const prac = (n) => (V().prac[n] = Object.assign({ grammar: 0, listen: 0, speak: 0 }, V().prac[n] || {}));
  const canSpeak = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const okReps = (id) => { const c = S.cards[id]; return c ? (c.reps || 0) - (c.lapses || 0) : 0; };
  function nodes(n) {
    const e = EPS[n - 1], ws = epWords(n), p = prac(n);
    const learned = ws.filter(id => okReps(id) >= 1).length, tx = e.texts || [], read = tx.filter(id => S.textsRead.includes(id)).length;
    const cnt = (k) => ({ have: Math.min(p[k], GOALS[k]), goal: GOALS[k], txt: `${Math.min(p[k], GOALS[k])}/${GOALS[k]}` });
    return {
      words: { have: learned, goal: ws.length, txt: `${learned}/${ws.length}` },
      grammar: cnt("grammar"), listen: cnt("listen"),
      read: { have: read, goal: tx.length || 1, txt: `${read}/${tx.length} svitků` },
      speak: canSpeak() ? cnt("speak") : { have: 1, goal: 1, txt: "prohlížeč neumí mikrofon, přeskočeno", skip: true }
    };
  }
  const nodeOk = (x) => x.have >= x.goal;
  const examReady = (n) => Object.values(nodes(n)).every(nodeOk);
  const examRec = (n) => (V().exams[n] = V().exams[n] || { days: [], tries: 0, best: 0 });
  function nodeBump(kind) {
    const n = epNow(), before = nodeOk(nodes(n)[kind]);
    prac(n)[kind]++; save();
    if (!before && nodeOk(nodes(n)[kind])) setTimeout(() => toast(`🌳 Uzel ${NODES.find(x => x.id === kind).name} je upevněný!`), 600);
  }

  // Typ příšery pro slovo: stejný na mapě i v boji. Chybějící uzly stromu mají přednost.
  function monsterType(wid) {
    const w = wordById(wid); if (!w) return "rat";
    const ep = Math.max(epNow(), w.layer || 1);
    const pool = D.bestiary.filter(m => !m.boss && m.ep <= ep && m.modes.some(md => MODE_OK[md](w) && !(quiet() && md === "dict")));
    if (!pool.length) return "rat";
    const nd = nodes(epNow()), bag = [];
    pool.forEach(m => {
      let k = m.weight || 2;
      if (!nodeOk(nd.grammar) && m.modes.some(md => md === "fix" || md === "build")) k += 3;
      if (!nodeOk(nd.listen) && m.modes.includes("dict")) k += 3;
      for (let i = 0; i < k; i++) bag.push(m.id);
    });
    const c = S.cards[wid] || {};
    return bag[hashStr(wid + ":" + (c.reps || 0)) % bag.length];
  }

  /* Jeden jasný další krok */
  const innFound = () => mapWords(M.inn).filter(w => S.cards[w]).length;
  const CELLAR_AT = 8;
  function examStep(n, objId) {
    const r = examRec(n);
    if (!examReady(n)) return { icon: "🌳", text: "Upevni všech 5 uzlů stromu dovedností (🌳 nahoře). Pak tě čeká finální zkouška.", hl: null };
    if (r.days.includes(todayKey())) return { icon: "🌙", text: "Dnes máš zkoušku složenou. Podruhé ji slož jiný den, pak dostaneš odznak.", hl: null };
    return { icon: "👑", text: r.days.length ? "Finální zkouška podruhé. Dojdi k bossovi." : "Jsi připravený na finální zkoušku epizody. Dojdi k bossovi.", hl: { obj: objId } };
  }
  // kde teď žijí příšery (mise aktuální epizody)
  function missionMap() { const ep = epNow(); if (ep === 1) return V().flags.cellarOpen ? "cellar" : null; if (ep === 2) return hasBadge("b1") ? "guild" : null; return null; }
  function towardMission(mid, text) {
    const m = curMap();
    if (mid === "cellar") return { icon: "🕳️", text, hl: { obj: m.id === "inn" ? "trapdoor" : m.id === "town" ? "innDoor" : m.id === "world" ? "wOak" : null } };
    if (mid === "guild") return { icon: "🏛️", text, hl: { obj: m.id === "town" ? "guildDoor" : m.id === "world" ? "wOak" : null } };
    return { icon: "🧭", text, hl: null };
  }
  function nextStep() {
    const v = V(), m = curMap(), ep = epNow(), mons = shadowIds();
    if (m.run && RUNX) { const rn = RUNX.nextStep(); if (rn) return rn; }
    const rs = riddleState(m.id);
    if (m.mission && rs.active) return { icon: "🗝️", text: "Hádanka: " + rs.active.en, riddle: rs.active, hl: null };
    if (m.mission && mons.length) return { icon: "⚔️", text: `Příšery ze slov k opakování: ${mons.length}. Půjdou po tobě, nebo na ně klepni sám.`, hl: { mon: mons[0] } };
    if (mapNew(m)) {
      const o = m.objects.find(x => (x.words || []).some(w => wordById(w) && !S.cards[w]));
      const extra = newToday() >= S.settings.newPerDay ? " (dnešní dávku máš, dál jen když chceš)" : "";
      const goal = m.id === "inn" && !v.flags.cellarOpen ? ` Po ${CELLAR_AT} slovech začne mise.` : "";
      if (m.id === "inn" && v.flags.cellarOpen && !hasBadge("b1") && (extra || mons.length)) return { icon: "🕳️", text: `Mise je otevřená: padací dveře do sklepa. V hostinci zbývá ${mapNew(m)} slov, ta počkají.`, hl: { obj: "trapdoor" } };
      return { icon: "✦", text: `Objev slova ve věcech s jiskrou: zbývá ${mapNew(m)}${extra}.${goal}`, hl: { obj: o.id } };
    }
    const chest = (m.objects || []).find(o => o.chest);
    if (chest && S.chestDay !== todayKey()) return { icon: "🎁", text: "V truhle na tebe něco čeká.", hl: { obj: chest.id } };
    const mm = missionMap();
    if (!m.mission && mons.length && mm) return towardMission(mm, `Příšery ze slov k opakování (${mons.length}) čekají v misi. Můžou tě přepadnout i na cestách po kraji.`);
    if (ep === 1 && !hasBadge("b1")) {
      if (m.id === "cellar") {
        if (rs.solved < RIDDLES_NEEDED) return { icon: "🗝️", text: `Hlas ze tmy dá další hádanku po ${rs.nextAt} objevených slovech ve sklepě (máš ${rs.found}).`, hl: null };
        const pz = (m.objects || []).find(o => o.puzzle && !puzzleDone(m.id, o.id));
        if (pz) return { icon: "🧩", text: `Jazyková hádanka: ${pz.cs}.`, hl: { obj: pz.id } };
        return examStep(1, "hole");
      }
      if (!v.flags.cellarOpen && innFound() >= CELLAR_AT) return towardMission("cellar", "Vrať se do hostince. Mara má pro tebe misi.");
      if (!v.flags.cellarOpen) return { icon: "✦", text: `Objev aspoň ${CELLAR_AT} slov v hostinci (máš ${innFound()}).`, hl: m.id === "town" ? { obj: "innDoor" } : null };
      return towardMission("cellar", "Mise: Krysy ve sklepě. Sejdi padacími dveřmi do sklepa.");
    }
    if (ep === 2 && !hasBadge("b2")) {
      if (m.id === "guild") {
        if (rs.solved < RIDDLES_NEEDED) return { icon: "🗝️", text: `Další hádanka od Elin se objeví po ${rs.nextAt} objevených slovech (máš ${rs.found}).`, hl: null };
        const pz = (m.objects || []).find(o => o.puzzle && !puzzleDone(m.id, o.id));
        if (pz) return { icon: "🧩", text: `Jazyková hádanka: ${pz.cs}.`, hl: { obj: pz.id } };
        return examStep(2, "elin2");
      }
      return towardMission("guild", "Mise: Elin tě čeká v Cechu léčitelů (modrá střecha).");
    }
    return { icon: "✓", text: epDoneAll() ? "Další epizoda se teprve píše. Zatím opakuj slova, čti svitky a mluv." : "Tady je hotovo.", hl: null };
  }

  // ---------- Pomocné UI ----------
  function h(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  function on(sel, ev, fn, root) { (root || $app).querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  const speakBtn = (text, slow = true) => `<button class="icon-btn speak" data-say="${esc(text)}" aria-label="Přehrát výslovnost">🔊</button>${slow ? `<button class="icon-btn speak slow" data-say="${esc(text)}" data-slow="1" aria-label="Přehrát pomalu">🐢</button>` : ""}`;
  function bindSpeak(root) { on("[data-say]", "click", e => { e.stopPropagation(); speak(e.currentTarget.dataset.say, !!e.currentTarget.dataset.slow); }, root); }
  const back = (to, label) => `<button class="back" data-back="${to}">← ${label}</button>`;
  function bindBack() { on("[data-back]", "click", e => go(e.currentTarget.dataset.back)); }

  const screens = {};
  function go(name, arg) { document.querySelectorAll(".card-overlay").forEach(el => el.remove()); if (game) { game.destroy(); game = null; } (screens[name] || screens.game)(arg); }

  // ---------- Herní obrazovka: mapa přes celý displej ----------
  let game = null, sheetMode = "idle", coverK = 0;
  function refreshHud() {
    const hud = document.getElementById("hud"); if (!hud) return;
    const lv = level();
    hud.querySelector(".hud-lvl").textContent = `Úr. ${lv.lvl}`;
    hud.querySelector(".bar i").style.width = lv.inLvl + "%";
    hud.querySelector("#ptsDot").hidden = !freePoints();
    hud.querySelector("#treeDot").hidden = !(examReady(epNow()) && !hasBadge(EPS[epNow() - 1].badge.id));
  }
  function refreshQuest() { if (sheetMode === "idle") idleSheet(); }

  screens.game = () => {
    const v = V(), m = curMap();
    sheetMode = "idle";
    if (m.run && RUNX) m.sub = RUNX.mapSub();
    h(`<section class="screen fit play">
      <header id="hud" class="hud2">
        <div class="hud-place"><b>${esc(m.name)}</b><small>${esc(m.sub || "")}${m.explore ? ` · <span id="mapPct">zmapováno ${(V().fogPct || {})[m.id] || 0} %</span>` : ""}</small></div>
        <div class="hud-lv"><span class="hud-lvl"></span><div class="bar"><i></i></div></div>
        ${quiet() ? `<button class="icon-btn" id="quietBtn" aria-label="Tichý režim je zapnutý, klepni pro vypnutí">🔇</button>` : ""}
        <button class="icon-btn" id="treeBtn" aria-label="Strom dovedností">🌳<i class="dot-new" id="treeDot" hidden></i></button>
        <button class="icon-btn" id="menuBtn" aria-label="Menu">☰<i class="dot-new" id="ptsDot" hidden></i></button>
      </header>
      <div class="stage" id="stage">
        <canvas id="worldCanvas" aria-label="Mapa. Klepni a postava tam dojde."></canvas>
        <div id="sheet" class="sheet"></div>
        <div id="dialog" class="dialog" hidden></div>
      </div>
    </section>`);
    on("#menuBtn", "click", () => go("menu"));
    on("#treeBtn", "click", () => go("tree"));
    on("#quietBtn", "click", () => { S.settings.quietUntil = 0; save(); toast("🔊 Zvuk je zase zapnutý."); go("game"); });
    refreshHud();
    const stage = $app.querySelector("#stage"), sheet = $app.querySelector("#sheet"), dlg = $app.querySelector("#dialog");
    const measure = () => { const H = stage.offsetHeight || 1; coverK = Math.min(0.62, Math.max(dlg.hidden ? 0 : dlg.offsetHeight, sheet.offsetHeight) / H); };
    if (window.ResizeObserver) { const ro = new ResizeObserver(measure); [stage, sheet, dlg].forEach(x => ro.observe(x)); }
    new MutationObserver(measure).observe(dlg, { attributes: true, attributeFilter: ["hidden"] });
    const start = v.pos && v.posMap === m.id ? v.pos : m.start;
    game = window.createWorld($app.querySelector("#worldCanvas"), m, {
      start, dir: v.dir || "up", hero: "hero",
      monsters: () => (m.mission ? shadowIds() : []),
      monsterSprite: (wid) => monster(monsterType(wid)).spr,
      isNew: (w) => !!wordById(w) && !S.cards[w],
      highlight: () => nextStep().hl,
      cover: () => coverK,
      onObject: (o) => onObject(o),
      onMonster: (wid, attack) => { if (attack) { toast("⚔️ Příšera útočí!"); const st = $app.querySelector(".stage"); if (st) st.classList.add("ambush"); return setTimeout(() => startBattle(wid), 500); } startBattle(wid); },
      hunt: !!m.mission,
      fog: {
        load: (n) => { const f = (v.fog || {})[m.id]; if (!f || f.length !== n) return null; const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = f.charCodeAt(i) === 49 ? 1 : 0; return a; },
        save: (a, pct) => {
          v.fog = v.fog || {}; v.fogPct = v.fogPct || {}; v.fog[m.id] = Array.from(a).join(""); v.fogPct[m.id] = pct; save();
          const el = document.getElementById("mapPct"); if (el) el.textContent = `zmapováno ${pct} %`;
        }
      },
      paused: () => !!battle || !document.getElementById("dialog") || !document.getElementById("dialog").hidden || sheetMode !== "idle",
      onStep: (x, y) => onStep(x, y)
    });
    idleSheet();
    measure();
    storyOnEnter(m);
  };
  // příšery se objevují i během hraní
  setInterval(() => { if (game && !battle) { game.sync(); refreshQuest(); refreshHud(); } }, 15000);

  let briefFor = null;
  function storyOnEnter(m) {
    const v = V();
    if (m.run) { if (RUNX) RUNX.storyOnEnter(m); return; }
    if (briefFor !== m.id) briefFor = null;
    if (!v.seen.intro) {
      v.seen.intro = 1; save();
      const lines = (S.story && S.story.seen && Object.keys(S.story.seen).length ? [{ who: "narrator", cs: "Verze 3: nový příběh a nový svět. Tvoje objevená slova, XP, předměty a schopnosti zůstaly." }] : []).concat(STORY.intro);
      v.seen.v31 = 1;
      return dialog(lines, refreshQuest);
    }
    if (!v.seen.v31) {
      v.seen.v31 = 1; save();
      return dialog([
        { who: "narrator", cs: "Verze 3.1: příšery teď žijí jen v misích (sklep, cech). Na cestách po kraji tě můžou přepadnout." },
        { who: "narrator", cs: "Hádanky a nové jazykové hádanky (osmisměrka, pexeso) najdeš jen v misích. Svitky vyprávějí příběh." },
        { who: "elin", en: "I have a spell book for you.", cs: "Mám pro tebe knihu kouzel. Gramatika v myšlenkových mapách: menu ☰ → 📘 Kniha kouzel." },
        { who: "narrator", cs: "Když nemůžeš poslouchat, klepni v boji na „🔇 Teď nemůžu poslouchat“. Bludičky pak nedávají diktát." }
      ], () => { refreshQuest(); if (m.id === "inn" && !v.flags.cellarOpen && innFound() >= CELLAR_AT) openCellar(false); });
    }
    if (m.id === "inn" && !v.flags.cellarOpen && innFound() >= CELLAR_AT) return openCellar(false);
    if (m.id === "guild" && !v.seen.guild) { v.seen.guild = 1; briefFor = m.id; save(); return dialog(STORY.guildIntro.concat((m.mission && missionBrief(m)) || []), refreshQuest); }
    const brief = m.mission && briefFor !== m.id ? missionBrief(m) : null;
    if (m.mission) briefFor = m.id;
    if (m.id === "cellar" && !v.seen.cellar) { v.seen.cellar = 1; save(); return dialog([{ who: "narrator", cs: "Ve sklepě je tma. Slyšíš pištění. Někde vzadu svítí dvě žluté oči." }].concat(brief || []), refreshQuest); }
    if (brief) return dialog(brief, refreshQuest);
  }

  function idleSheet() {
    const p = document.getElementById("sheet"); if (!p) return;
    sheetMode = "idle";
    const st = nextStep(), m = curMap();
    let extra = "";
    if (st.riddle) {
      const giver = (m.objects || []).find(o => o.id === m.riddleGiver) || (STORY.names[m.riddleGiver] ? { en: STORY.names[m.riddleGiver] } : null);
      extra = `<div class="riddle"><span>${esc(st.riddle.en)}</span> ${speakBtn(st.riddle.en)}</div>
        ${skill("vhled") ? `<div class="ex-cs">👁️ ${esc(st.riddle.cs)}</div>` : `<button class="ghost small" id="hint">Překlad</button><div id="hintText" class="ex-cs" hidden>${esc(st.riddle.cs)}</div>`}
        <div class="soft small">Hádanka ${riddleState(m.id).solved + 1}/${RIDDLES_NEEDED}${giver ? " od " + esc(giver.en) : ""}: dojdi k věci, která je odpovědí.</div>`;
    }
    p.innerHTML = `<div class="q2"><span class="q-icon">${st.icon}</span><span class="q-text">${esc(st.riddle ? "Hádanka" : st.text)}</span>
      ${dayRec().n ? "" : `<span class="easy-tag" title="Těžký den? Stačí jedna příšera nebo jedno slovo.">1 min stačí</span>`}</div>${extra}${m.run && RUNX ? RUNX.sheetExtra() : ""}`;
    bindSpeak(p);
    if (m.run && RUNX) RUNX.bindSheet(p);
    on("#hint", "click", () => { p.querySelector("#hintText").hidden = false; p.querySelector("#hint").hidden = true; }, p);
    if (st.riddle && !V().seen["riddles" + m.id] && document.getElementById("dialog").hidden) {
      V().seen["riddles" + m.id] = 1; save(); dialog(STORY.riddleStart);
    }
  }

  function onStep(x, y) {
    const v = V(), m = curMap();
    v.pos = [x, y]; v.posMap = m.id; if (game) v.dir = game.player().dir;
    const e = (m.exits || []).find(z => z.x === x && z.y === y);
    if (e) return travel(e.to, e.tx, e.ty, e.dir);
    save();
    if (m.run && RUNX) return RUNX.onStep(x, y);
    if (m.encounters && shadowIds().length) {
      v.steps = (v.steps || 0) + 1;
      if (v.steps >= 4 && Math.random() < 0.2) { v.steps = 0; save(); encounter(); }
    }
  }
  function encounter() {
    const st = document.getElementById("stage");
    buzz("bad"); toast("⚔️ Přepadení na cestě!");
    if (st) st.classList.add("ambush");
    setTimeout(() => startBattle(shadowIds()[0]), 650);
  }
  function travel(to, x, y, dir) {
    const v = V(); v.map = to; v.pos = [x, y]; v.posMap = to; v.dir = dir || "down"; save();
    const st = document.getElementById("stage");
    if (st) st.classList.add("fade");
    setTimeout(() => go("game"), 180);
  }

  // ---------- Předměty, dveře, postavy ----------
  function onObject(o) {
    act();
    if (o.run && RUNX && RUNX.onObject(o)) return;
    if (o.runTopic && RUNX) return RUNX.towerSheet(o);
    if (o.text) return go("text", o.text);
    if (o.board) return go("board");
    if (o.chest) return openChest(o);
    if (o.door) return useDoor(o);
    if (o.locked) return dialog([{ who: "narrator", en: o.locked, cs: o.lockedCs }]);
    if (o.boss) return bossAt(o.boss);
    if (o.puzzle) return go("puzzle", { kind: o.puzzle, map: curMap().id, id: o.id });
    if (o.ep) return worldSpot(o);
    if (o.cellar) return trapdoor(o);
    if (o.animal) return showAnimal(o);
    if (o.npc) return talkTo(o);
    if (o.say) return dialog(o.say, () => showObject(o));
    showObject(o);
  }
  function useDoor(o) {
    const d = o.door;
    if (d.need && !hasBadge(d.need)) {
      const e = EPS.find(x => x.badge.id === d.need);
      return dialog([{ who: "narrator", cs: `${o.cs[0].toUpperCase() + o.cs.slice(1)}: vstup jen s odznakem „${e.badge.name}“ ${e.badge.icon}. Získáš ho za finální zkoušku epizody ${e.n}.` }]);
    }
    travel(d.to, d.x, d.y, d.dir);
  }
  function trapdoor(o) {
    const v = V();
    if (v.flags.cellarOpen) return travel("cellar", 2, 3, "down");
    if (innFound() >= CELLAR_AT) return openCellar(true);
    dialog(STORY.cellarLocked);
  }
  function openCellar(go2) {
    const v = V(); if (v.flags.cellarOpen) return;
    dialog(STORY.cellarQuest, () => { v.flags.cellarOpen = 1; save(); if (go2) travel("cellar", 2, 3, "down"); else refreshQuest(); });
  }
  function talkTo(o) {
    const v = V(), m = curMap(), rs = riddleState(m.id);
    if (o.id === m.riddleGiver && rs.active) return dialog([{ who: o.talk, en: rs.active.en, cs: rs.active.cs }, { who: "narrator", cs: "Dojdi k věci, která je odpovědí, a klepni na „Tohle je odpověď“." }]);
    if (o.id === "elin2" && epNow() === 2 && !hasBadge("b2") && mapDone("guild")) return bossAt(2);
    const sets = STORY.talk[o.talk] || [[{ who: o.talk, en: "Hello!", cs: "Ahoj!" }]];
    const i = (v.talk[o.talk] || 0) % sets.length; v.talk[o.talk] = i + 1; save();
    dialog(sets[i], o.talk === "elin" ? () => elinSheet(o) : null);
  }
  function elinSheet(o) {
    const p = document.getElementById("sheet"); if (!p) return; sheetMode = "object";
    p.innerHTML = `<div class="obj-title"><b>Elin</b> <span class="soft">léčitelka a mág slov</span></div>
      <p class="small">„Every spell has rules.“ <span class="soft">Každé kouzlo má pravidla. Elin tě učí gramatiku ze své Knihy kouzel.</span></p>
      <div class="two"><button class="primary" id="toBook">📘 Kniha kouzel</button><button class="ghost small" id="closeObj">Zavřít</button></div>`;
    on("#toBook", "click", () => go("book"), p);
    on("#closeObj", "click", idleSheet, p);
  }
  function worldSpot(o) {
    const e = EPS[o.ep - 1], n = (window.NOTICES || []).find(x => x.ep === o.ep);
    const p = document.getElementById("sheet"); sheetMode = "object";
    p.innerHTML = `<div class="obj-title"><b>${esc(o.en)}</b> ${speakBtn(o.en, false)} <span class="soft">${esc(o.cs)}</span></div>
      <p class="soft small">${esc(o.line)}</p>
      <p class="small">Epizoda ${e.n} · ${esc(e.level)} · ${esc(e.title)} ${e.badge.icon}</p>
      ${n ? `<p class="small">📜 <i>${esc(n.title)}</i></p>` : ""}
      <p class="small lock">${e.map ? "🔒 Otevře se odznakem předchozí epizody." : "🌫️ Tahle epizoda se teprve píše."}</p>
      <button class="ghost small" id="closeObj">Zavřít</button>`;
    bindSpeak(p); speak(o.en);
    on("#closeObj", "click", idleSheet, p);
  }

  function showObject(o) {
    sheetMode = "object";
    const p = document.getElementById("sheet"), m = curMap();
    const ws = (o.words || []).map(wordById).filter(Boolean);
    const rs = riddleState(m.id), v = V();
    const cellarBtn = o.cellar && v.flags.cellarOpen ? `<button class="primary" id="goCellar">🕳️ Sejít do sklepa</button>` : "";
    const cellarLock = o.cellar && !v.flags.cellarOpen ? `<p class="small lock">🔒 Mara tě zatím do sklepa nepustí. Objev aspoň ${CELLAR_AT} slov v hostinci.</p>` : "";
    p.innerHTML = `${rs.active && ws.length ? `<button class="primary riddle-btn" id="answer">🗝️ Tohle je odpověď na hádanku</button>` : ""}
      <div class="obj-title"><b>${esc(o.en)}</b> ${speakBtn(o.en, false)} <span class="soft">${esc(o.cs)}</span></div>
      <p class="soft small">${esc(o.line || "")}</p>${cellarLock}${cellarBtn}
      ${ws.length ? `<div class="obj-words">${ws.map(w => `<button class="obj-word ${S.cards[w.id] ? "known" : "new"}" data-wid="${esc(w.id)}">
        <span class="en">${S.cards[w.id] ? "" : "✦ "}${esc(S.cards[w.id] ? w.en : "???")}</span><span class="cs">${S.cards[w.id] ? esc(w.cs) : "klepni a objev"}</span></button>`).join("")}</div>` : ""}
      <div id="wordDetail"></div>
      <button class="ghost small" id="closeObj">Zavřít</button>`;
    bindSpeak(p); speak(o.en);
    on("#closeObj", "click", idleSheet, p);
    on("#goCellar", "click", () => travel("cellar", 2, 3, "down"), p);
    on("#answer", "click", () => {
      if (rs.active.answer === o.id) {
        v.solved[m.id] = rs.solved + 1; save();
        buzz("win"); addXp(10, "Hádanka rozluštěna!");
        idleSheet();
        if (v.solved[m.id] === RIDDLES_NEEDED) setTimeout(() => toast("🗝️ Všechny hádanky rozluštěné!"), 900);
      } else {
        buzz("bad");
        p.querySelector("#answer").outerHTML = `<div class="feedback no">To není ono. Zkus jinou věc.</div>`;
      }
    }, p);
    on(".obj-word", "click", e => {
      const btn = e.currentTarget, w = wordById(btn.dataset.wid);
      const fresh = learnWord(w.id);
      if (fresh && m.id === "inn" && !V().flags.cellarOpen && innFound() >= CELLAR_AT) setTimeout(() => openCellar(false), 900);
      const detail = p.querySelector("#wordDetail");
      detail.innerHTML = `<div class="mini-card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="meaning">${esc(w.cs)}</div>
        ${(w.ipa || w.pron) ? `<div class="small soft">${w.ipa ? esc(w.ipa) : ""}${w.pron ? ` · čte se: <b>${esc(w.pron)}</b>` : ""}</div>` : ""}
        <div class="ex">${esc(w.ex)} ${speakBtn(w.ex, false)}</div><div class="ex-cs">${esc(w.exCs)}</div>
        ${w.mnemo ? `<div class="small" style="margin-top:4px">💡 ${fmtMnemo(w.mnemo)}</div>` : ""}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px">
          ${fresh ? `<span class="kicker">Objeveno · uloženo ve Slovíčkách</span>` : `<span class="small soft">Ve Slovíčkách</span>`}
          <button class="ghost small" id="openWordCard">🃏 Karta</button>
        </div></div>`;
      bindSpeak(detail); speak(w.en);
      on("#openWordCard", "click", () => openCardModal(w, { backTo: "game" }), detail);
      btn.classList.remove("new"); btn.classList.add("known");
      btn.querySelector(".en").textContent = w.en; btn.querySelector(".cs").textContent = w.cs;
      refreshHud();
    }, p);
  }

  // Boss epizody: finální zkouška
  function bossAt(n) {
    const X = STORY.exam[n], E = EPS[n - 1];
    if (hasBadge(E.badge.id)) return dialog(X.gone);
    if (!examReady(n)) return dialog(X.weak, () => go("tree"));
    if (examRec(n).days.includes(todayKey())) return dialog(X.today);
    dialog(X.intro, () => startExam(n));
  }

  // ---------- Truhla a batoh ----------
  const ITEMS = {
    tea: { en: "calming tea", cs: "uklidňující čaj", icon: "🍵", desc: "V boji vrátí 1 srdce." },
    feather: { en: "feather of insight", cs: "pírko vhledu", icon: "🪶", desc: "V boji ukáže nápovědu k otázce." },
    candle: { en: "candle of courage", cs: "svíčka odvahy", icon: "🕯️", desc: "V boji dá jeden pokus navíc." },
    shard: { en: "mirror shard", cs: "střep zrcadla", icon: "🪞", desc: "V boji přidá 15 vteřin času." }
  };
  const inv = () => (RUNX && RUNX.active() ? RUNX.items() : (S.inv = S.inv || {}));
  function randomItem() { const k = Object.keys(ITEMS); return k[Math.floor(Math.random() * k.length)]; }
  function giveItem(id, n = 1) { inv()[id] = (inv()[id] || 0) + n; save(); }
  const itemLine = (id) => { const it = ITEMS[id]; return `<div class="loot-item"><span class="li-icon">${it.icon}</span><span><b>${esc(it.en)}</b> ${speakBtn(it.en, false)}<br><small class="soft">${esc(it.cs)} · ${esc(it.desc)}</small></span></div>`; };
  function openChest(o) {
    sheetMode = "object";
    const p = document.getElementById("sheet");
    if (S.chestDay === todayKey()) {
      p.innerHTML = `<div class="obj-title"><b>${esc(o.en)}</b> <span class="soft">${esc(o.cs)}</span></div><p class="soft">Truhla je prázdná. Zítra bude zase plná.</p><button class="ghost small" id="closeObj">Zavřít</button>`;
    } else {
      S.chestDay = todayKey();
      const got = [randomItem(), randomItem()];
      got.forEach(id => giveItem(id)); save();
      buzz("win"); addXp(5, "Truhla!");
      p.innerHTML = `<div class="kicker">🎁 Denní truhla</div><div class="loot">${got.map(itemLine).join("")}</div>
        <p class="soft small">Předměty použiješ v boji. Truhla se zase naplní zítra.</p><button class="ghost small" id="closeObj">Zavřít</button>`;
    }
    bindSpeak(p);
    on("#closeObj", "click", idleSheet, p);
  }
  screens.bag = () => {
    const items = Object.keys(ITEMS).filter(k => inv()[k]);
    const badges = EPS.filter(e => hasBadge(e.badge.id));
    h(`<section class="screen">${back("menu", "Menu")}<h1>Batoh</h1>
      <div class="kicker">Předměty do boje</div>
      ${items.length ? `<div class="loot">${items.map(k => itemLine(k).replace("</b>", `</b> <span class="gold">×${inv()[k]}</span>`)).join("")}</div>` : `<p class="soft">Zatím prázdno. Předměty padají z příšer a z truhel.</p>`}
      <div class="kicker">Odznaky</div>
      ${badges.length ? `<div class="badges">${badges.map(e => `<div class="badge-big">${e.badge.icon}<small>${esc(e.badge.name)}</small></div>`).join("")}</div>` : `<p class="soft">Odznak dostaneš za finální zkoušku epizody.</p>`}
    </section>`);
    bindBack(); bindSpeak();
  };
  const st = () => (S.stats = S.stats || { kills: 0, bestCombo: 0 });

  // ---------- Vývěska ----------
  screens.board = () => {
    V().seen.board = 1; save();
    const tilt = ["-1.2deg", "0.8deg", "-0.4deg", "1.1deg", "-0.9deg", "0.5deg", "0.7deg"];
    const ep = epNow(), shown = (window.NOTICES || []).filter(n => n.ep <= ep + 1);
    h(`<section class="screen">${back("game", "Zpět do města")}<h1>Vývěska</h1>
      <p class="soft">Prosby lidí z Oakvale. Přečti si je anglicky, překlad je pod nimi.</p>
      <div class="notices">${shown.map((n, i) => {
        const e = EPS[n.ep - 1], done = hasBadge(e.badge.id);
        return `<div class="notice ${done ? "done" : ""}" style="--tilt:${tilt[i % tilt.length]}">
          <h3>${esc(n.title)}</h3>
          <div class="n-en">${esc(n.en)} ${speakBtn(n.en, true)}</div>
          <div class="n-cs">${esc(n.cs)}</div>
          <div class="n-foot"><span>Epizoda ${e.n} · odznak ${e.badge.icon}</span>
            ${done ? `<span class="stamp">✓ Splněno</span>` : n.ep === ep ? `<span>📍 Teď</span>` : `<span>${e.map ? "🔒 Po odznaku" : "🌫️ Brzy"}</span>`}</div>
        </div>`;
      }).join("")}</div>
      <p class="soft small center">Další prosby se objeví s dalšími odznaky.</p>
    </section>`);
    bindBack(); bindSpeak($app);
  };

  // ---------- Schopnosti hrdiny ----------
  const SKILLS = [
    { id: "empatie", name: "Empatie", icon: "💗", max: 2, desc: "V boji odhalí další písmeno, kousek věty nebo chybné slovo. Počet použití za boj = úroveň." },
    { id: "vhled", name: "Vhled", icon: "👁️", max: 1, req: "empatie", desc: "V boji ukáže nápovědu (větu, překlad nebo začátek). Hádanky mají překlad hned." },
    { id: "odvaha", name: "Odvaha", icon: "🛡️", max: 2, desc: "Když se spleteš, dostaneš druhý pokus. Počet za boj = úroveň." },
    { id: "odolnost", name: "Odolnost", icon: "❤️", max: 2, req: "odvaha", desc: "+1 srdce v každém boji za úroveň." },
    { id: "naslouchani", name: "Naslouchání", icon: "👂", max: 1, desc: "V boji prozradí první písmeno slova nebo věty." }
  ];
  const skill = (id) => (S.skills && S.skills[id]) || 0;
  const spentPoints = () => Object.values(S.skills || {}).reduce((a, b) => a + b, 0);
  const freePoints = () => Math.max(0, level().lvl - 1 - spentPoints());
  const maxHearts = () => 3 + skill("odolnost");

  function heroSkillsHtml() {
    const pts = freePoints();
    const card = (sk) => {
      const lv = skill(sk.id), locked = sk.req && !skill(sk.req), full = lv >= sk.max;
      return `<div class="skill ${lv ? "has" : ""} ${locked ? "locked" : ""}">
        <div class="sk-head"><span class="sk-icon">${sk.icon}</span><b>${sk.name}</b><span class="sk-lv">${lv}/${sk.max}</span></div>
        <p class="small">${esc(sk.desc)}</p>
        ${locked ? `<p class="small soft">Nejdřív: ${esc(SKILLS.find(x => x.id === sk.req).name)}</p>`
          : full ? `<p class="small soft">Naplno rozvinuto ✓</p>`
            : `<button class="primary small-btn" data-learn="${sk.id}" ${pts ? "" : "disabled"}>Rozvinout (1 bod)</button>`}
      </div>`;
    };
    return `<p class="soft">Za každou novou úroveň hrdiny dostaneš 1 bod. Volné body: <b class="gold">${pts}</b></p>
      <div class="tree">
        <div class="branch">${card(SKILLS[0])}<div class="link"></div>${card(SKILLS[1])}</div>
        <div class="branch">${card(SKILLS[2])}<div class="link"></div>${card(SKILLS[3])}</div>
        <div class="branch">${card(SKILLS[4])}</div>
      </div>`;
  }

  // ---------- Strom dovedností angličtiny (epizody, uzly, zkouška, odznaky) ----------
  let treeTab = "en";
  screens.skills = () => { treeTab = "hero"; screens.tree(); };
  screens.tree = () => {
    const cur = epNow();
    const epCard = (e) => {
      const got = hasBadge(e.badge.id), isCur = e.n === cur && !got, open = e.n <= cur || got;
      const nd = open && e.map ? nodes(e.n) : null, r = examRec(e.n);
      return `<div class="ep ${got ? "got" : isCur ? "cur" : "locked"}">
        <div class="ep-head"><span class="ep-badge ${got ? "" : "dim"}">${e.badge.icon}</span>
          <div><b>${e.n}. ${esc(e.title)}</b><small>${esc(e.level)} · ${esc(e.badge.name)}${got ? " ✓" : ""}</small></div></div>
        <div class="ep-gram small">📖 ${e.grammar.map(g => `${esc(g.name)} <span class="soft">(lekce ${esc(g.lessons)})</span>`).join(" · ")}</div>
        ${nd && !got ? `<div class="nodes">${NODES.map(k => {
          const x = nd[k.id], ok = nodeOk(x);
          const unread = (e.texts || []).find(id => !S.textsRead.includes(id));
          const btn = k.id === "grammar" ? `<span class="btns"><button class="ghost small" data-go="book">📘 Učit se</button><button class="ghost small" data-train="grammar">⚔️ Trénink</button></span>`
            : k.id === "listen" ? `<button class="ghost small" data-train="listen">⚔️ Trénink</button>`
            : k.id === "read" && unread ? `<button class="ghost small" data-read="${unread}">📜 Číst</button>`
              : k.id === "speak" && !x.skip ? `<button class="ghost small" data-speak="${e.n}">🎤 Mluvit</button>` : "";
          return `<div class="node ${ok ? "ok" : ""}"><div class="node-head"><span>${k.icon} <b>${k.name}</b></span><span class="small">${ok ? "✓ " : ""}${esc(x.txt)}</span></div>
            <div class="bar thin"><i style="width:${Math.round(Math.min(1, x.have / x.goal) * 100)}%"></i></div>
            <div class="node-foot"><small class="soft">${esc(k.how)}</small>${ok ? "" : btn}</div></div>`;
        }).join("")}</div>
        <div class="exam-box ${examReady(e.n) ? "ready" : ""}">
          <b>👑 Finální zkouška</b>
          <p class="small">Slova, gramatika, poslech, čtení${canSpeak() ? " a mluvení" : ""}. Projdeš při 85 % celkem a aspoň 70 % v každé části. Musíš ji složit dvakrát, pokaždé jiný den. Pak dostaneš odznak a příběh pokračuje.</p>
          <p class="small">Složeno: <b class="gold">${r.days.length}/2</b>${r.best ? ` · nejlepší výsledek ${r.best} %` : ""}</p>
          <p class="small ${examReady(e.n) ? "gold" : "soft"}">${examReady(e.n) ? `Připraveno! Zkouška čeká: ${esc(STORY.exam[e.n].where)}.` : "Zkouška se otevře, až budou všechny uzly upevněné."}</p>
        </div>` : ""}
        ${!open ? `<p class="small soft">${e.map ? "🔒 Otevře se odznakem předchozí epizody." : "🔒 Připravuje se."}</p>` : ""}
      </div>`;
    };
    h(`<section class="screen">${back("game", "Zpět do hry")}<h1>Strom dovedností</h1>
      <div class="seg" role="group"><button data-tab="en" class="${treeTab === "en" ? "on" : ""}">Angličtina</button><button data-tab="hero" class="${treeTab === "hero" ? "on" : ""}">Hrdina${freePoints() ? " •" : ""}</button></div>
      ${treeTab === "en" ? `<p class="soft small">Sedm epizod od A1 do B1. Každá má pět uzlů a finální zkoušku. Gramatika jde podle tvé učebnice Essential Grammar in Use.</p>
        <div class="eps">${EPS.map(epCard).join("")}</div>` : heroSkillsHtml()}
    </section>`);
    bindBack();
    on("[data-tab]", "click", e => { treeTab = e.currentTarget.dataset.tab; screens.tree(); });
    on("[data-train]", "click", e => trainBattle(e.currentTarget.dataset.train));
    on("[data-read]", "click", e => go("text", e.currentTarget.dataset.read));
    on("[data-go]", "click", e => go(e.currentTarget.dataset.go));
    on("[data-speak]", "click", e => go("speak", +e.currentTarget.dataset.speak));
    on("[data-learn]", "click", e => {
      const id = e.currentTarget.dataset.learn;
      if (!freePoints()) return;
      S.skills = S.skills || {}; S.skills[id] = skill(id) + 1; save(); buzz("win");
      toast(SKILLS.find(x => x.id === id).name + " " + S.skills[id]);
      screens.tree();
    });
  };

  // ---------- Kniha kouzel: gramatika jako myšlenkové mapy ----------
  const gramDone = () => (V().gram = V().gram || {});
  screens.book = () => {
    const cur = epNow();
    const eps = [...new Set(GR().filter(t => !t.spell).map(t => t.ep))], spells = GR().filter(t => t.spell && (V().spells || {})[t.id]);
    h(`<section class="screen">${back("game", "Zpět do hry")}<h1>📘 Kniha kouzel</h1>
      <p class="soft">Elinina kniha gramatiky. Každé pravidlo je jedna myšlenková mapa. Přečti si ji, pak ji procvič v souboji. Čísla lekcí odkazují na tvou učebnici Essential Grammar in Use.</p>
      ${eps.map(n => {
        const e = EPS[n - 1], open = n <= cur;
        return `<div class="kicker">Epizoda ${n} · ${esc(e.title)} ${open ? "" : "🔒"}</div>
          <div class="list">${GR().filter(t => t.ep === n && !t.spell).map(t => `<button class="list-item" data-gram="${t.id}" ${open ? "" : "disabled"}>
            <b>${esc(t.title)}</b><small>Lekce ${esc(t.lessons)}${gramDone()[t.id] ? ` · procvičeno ${gramDone()[t.id]}×` : ""}${open ? "" : " · otevře se s epizodou"}</small></button>`).join("")}</div>`;
      }).join("")}
      ${spells.length ? `<div class="kicker">Kouzla z výprav</div><div class="list">${spells.map(t => `<button class="list-item" data-gram="${t.id}"><b>${esc(t.title)}</b><small>${esc(t.lessons)}${gramDone()[t.id] ? ` · procvičeno ${gramDone()[t.id]}×` : ""}</small></button>`).join("")}</div>` : ""}
    </section>`);
    bindBack();
    on("[data-gram]", "click", e => go("gram", e.currentTarget.dataset.gram));
  };
  function mindMapSvg(t, sel) {
    const W = 360, H = 300, cx = W / 2, cy = H / 2, n = t.branches.length;
    const pos = t.branches.map((b, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [cx + Math.cos(a) * 128, cy + Math.sin(a) * 108]; });
    const lines = pos.map(([x, y], i) => `<path d="M${cx},${cy} Q${(cx + x) / 2 + (y - cy) * 0.15},${(cy + y) / 2 - (x - cx) * 0.15} ${x},${y}" stroke="${t.branches[i].color}" stroke-width="${sel === i ? 5 : 3}" fill="none" stroke-linecap="round" opacity="${sel === i || sel == null ? 1 : 0.45}"/>`).join("");
    const nodesSvg = pos.map(([x, y], i) => { const b = t.branches[i], on = sel === i;
      return `<g class="mm-node" data-b="${i}" style="cursor:pointer"><rect x="${x - 50}" y="${y - 17}" width="100" height="34" rx="10" fill="${on ? b.color : "#0b1350"}" stroke="${b.color}" stroke-width="3"/>
        <text x="${x}" y="${y + 6}" text-anchor="middle" font-size="16" font-family="Pixelify Sans, sans-serif" fill="${on ? "#140f22" : "#ffffff"}">${esc(b.label)}</text></g>`; }).join("");
    return `<svg class="mindmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Myšlenková mapa: ${esc(t.title)}">${lines}
      <circle cx="${cx}" cy="${cy}" r="48" fill="#ffd75e" stroke="#fff6d0" stroke-width="3"/>
      <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="${t.center.length > 5 ? 17 : 22}" font-weight="700" font-family="Pixelify Sans, sans-serif" fill="#2a1600">${esc(t.center)}</text>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="12" font-family="Pixelify Sans, sans-serif" fill="#5a3a00">${esc(t.centerCs)}</text>${nodesSvg}</svg>`;
  }
  screens.gram = (id) => {
    const t = GR().find(x => x.id === id) || GR()[0];
    let sel = null;
    const card = (b, i) => `<div class="mm-card" id="mm${i}" style="--c:${b.color}"><b>${esc(b.title)}</b>
      ${b.items.map(([en, cs]) => `<div class="mm-ex"><span class="en">${esc(en)}</span>${/^[✗✓]/.test(en) ? "" : speakBtn(en.replace(/\(.*?\)/g, ""), false)}${cs ? `<small class="soft">${esc(cs)}</small>` : ""}</div>`).join("")}
      ${b.note ? `<p class="small mm-note">💡 ${esc(b.note)}</p>` : ""}</div>`;
    const render = () => {
      h(`<section class="screen gram">${back("book", "Kniha kouzel")}<h1>${esc(t.title)}</h1>
        <p class="soft small">Lekce ${esc(t.lessons)} v Essential Grammar in Use · ${esc(t.intro)}</p>
        <div class="mm-wrap">${mindMapSvg(t, sel)}</div>
        <p class="soft small center">Klepni na větev mapy a ukážu ti ji.</p>
        <button class="primary big" id="drill">⚔️ Procvičit (4 otázky)</button>
        <div class="mm-cards">${t.branches.map(card).join("")}</div>
        <button class="primary big" id="drill2">⚔️ Procvičit</button>
      </section>`);
      bindBack(); bindSpeak();
      $app.querySelectorAll(".mm-node").forEach(g => g.addEventListener("click", () => {
        sel = +g.dataset.b; const y = window.scrollY; render(); window.scrollTo(0, y);
        const c = $app.querySelector("#mm" + sel); if (c) { c.classList.add("hl"); c.scrollIntoView({ behavior: "smooth", block: "center" }); }
      }));
      on("#drill, #drill2", "click", () => { gramDone()[t.id] = (gramDone()[t.id] || 0) + 1; save(); trainBattle("grammar", t.id); });
    };
    render();
  };

  // ---------- Sbírka hádanek a zadání mise ----------
  screens.puzzles = () => {
    const P = window.PUZZLES || {}, met = new Set();
    Object.values(M).forEach(m => (m.objects || []).forEach(o => { if (o.puzzle && puzzleDone(m.id, o.id)) met.add(o.puzzle); }));
    h(`<section class="screen">${back("game", "Zpět do hry")}<h1>🧩 Sbírka hádanek</h1>
      <p class="soft small">V každé misi potkáš jednu nebo dvě. Tady si můžeš zahrát kteroukoli, za trénink dostaneš jen trochu XP. Předměty dávají hádanky v misích.</p>
      ${(window.PUZZLE_ORDER || []).filter(k => P[k]).map(k => `<button class="list-item" data-pz="${k}"><b>${P[k].icon} ${esc(P[k].name)}${met.has(k) ? " ✓" : ""}</b><small>${esc(P[k].trains)}</small></button>`).join("")}
    </section>`);
    bindBack();
    on("[data-pz]", "click", e => go("puzzle", { kind: e.currentTarget.dataset.pz, map: "practice", id: "practice" }));
  };
  function missionBrief(m) {
    const rs = riddleState(m.id), who = (STORY.names || {})[m.riddleGiver] || "Někdo";
    if (!(m.riddles || []).length || rs.solved >= RIDDLES_NEEDED) return null;
    if (rs.active) return [{ who: "narrator", cs: `🗝️ Hádanka ${rs.solved + 1}/${RIDDLES_NEEDED} od: ${who}. Najdi věc, o které mluví. Hádanku uvidíš i dole v panelu.` }, { who: m.riddleGiver === "rats" ? "rats" : "elin", en: rs.active.en, cs: rs.active.cs }];
    return [{ who: "narrator", cs: `🗝️ ${who} ti dá hádanku, až tady objevíš ${rs.nextAt} slov (máš ${rs.found}). Objeví se dole v panelu.` }];
  }


  // ---------- Jazykové hádanky: osmisměrka a pexeso ----------
  const puzzleKey = (mapId, id) => mapId + ":" + id;
  const puzzleDone = (mapId, id) => !!((V().puzzles || {})[puzzleKey(mapId, id)]);
  function puzzleWords(mapId, k, maxLen) {
    if (M[mapId] && M[mapId].run && RUNX && RUNX.active()) return RUNX.puzzlePool(40).filter(w => /^[a-z]+$/i.test(coreEn(w)) && coreEn(w).length >= 3 && coreEn(w).length <= maxLen).slice(0, k);
    const m = M[mapId] || { episode: epNow() }, n = m.episode || epNow();
    let ws = epWords(n).map(wordById).filter(w => w && S.cards[w.id] && /^[a-z]+$/i.test(coreEn(w)) && coreEn(w).length >= 3 && coreEn(w).length <= maxLen);
    if (ws.length < k) ws = ws.concat(epWords(n).map(wordById).filter(w => w && !ws.includes(w) && /^[a-z]+$/i.test(coreEn(w)) && coreEn(w).length >= 3 && coreEn(w).length <= maxLen));
    return shuffle(ws).slice(0, k);
  }
  function puzzleWin(cfg, label) {
    V().puzzles = V().puzzles || {};
    if (cfg.run && RUNX && RUNX.active()) { addXp(10, label); save(); return RUNX.puzzleWon(cfg); }
    const key = puzzleKey(cfg.map, cfg.id), today = todayKey(), first = !V().puzzles[key], daily = V().puzzleDay !== today;
    V().puzzles[key] = (V().puzzles[key] || 0) + 1;
    let got = null;
    if (cfg.map === "practice") { addXp(3); save(); buzz("win"); return null; }
    if (first || daily) { V().puzzleDay = today; got = randomItem(); giveItem(got); addXp(first ? 20 : 10, label); } else addXp(3);
    save(); buzz("win");
    return got;
  }
  function makeGrid(words, N) {
    const dirs = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1]];
    for (let attempt = 0; attempt < 60; attempt++) {
      const g = Array.from({ length: N }, () => Array(N).fill("")), placed = [];
      let ok = true;
      for (const w of words) {
        const word = coreEn(w).toUpperCase(); let done = false;
        for (let t = 0; t < 200 && !done; t++) {
          const [dx, dy] = dirs[Math.floor(Math.random() * (attempt < 30 ? 8 : 3))];
          const x0 = Math.floor(Math.random() * N), y0 = Math.floor(Math.random() * N), x1 = x0 + dx * (word.length - 1), y1 = y0 + dy * (word.length - 1);
          if (x1 < 0 || y1 < 0 || x1 >= N || y1 >= N) continue;
          let fits = true;
          for (let i = 0; i < word.length; i++) { const c = g[y0 + dy * i][x0 + dx * i]; if (c && c !== word[i]) { fits = false; break; } }
          if (!fits) continue;
          const cells = [];
          for (let i = 0; i < word.length; i++) { g[y0 + dy * i][x0 + dx * i] = word[i]; cells.push([x0 + dx * i, y0 + dy * i]); }
          placed.push({ w, word, cells }); done = true;
        }
        if (!done) { ok = false; break; }
      }
      if (!ok) continue;
      const AB = "ABCDEFGHIKLMNOPRSTUWY";
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!g[y][x]) g[y][x] = AB[Math.floor(Math.random() * AB.length)];
      return { g, placed };
    }
    return null;
  }
  function puzzlePool(ep, k, filter) {
    const cur = EPS[ep - 1] ? EPS[ep - 1].wordsLayer : 1;
    const okW = (w) => w && filter(w);
    const known = allWords().filter(w => w.layer <= cur && S.cards[w.id] && okW(w));
    let out = shuffle(known.filter(w => w.layer === cur)).concat(shuffle(known.filter(w => w.layer !== cur)));
    if (out.length < k) out = out.concat(shuffle(allWords().filter(w => w.layer === cur && !S.cards[w.id] && okW(w))));
    return out.slice(0, k);
  }
  screens.puzzle = (cfg) => {
    cfg = cfg || { kind: "words", map: curMap().id, id: "grid" };
    const practice = cfg.map === "practice";
    const m = practice ? { id: "practice", episode: epNow(), objects: [] } : (M[cfg.map] || curMap()), o = (m.objects || []).find(x => x.id === cfg.id) || { cs: "hádanka", en: "a puzzle" };
    const backTo = practice ? "puzzles" : "game";
    const PZ = (window.PUZZLES || {})[cfg.kind];
    if (PZ && PZ.run) {
      const ep = m.episode || epNow();
      h(`<section class="screen puzzle pz-${cfg.kind}">${back(backTo, "Zpět")}<h1>${PZ.icon} ${esc(PZ.name)}</h1>
        <p class="soft small">${esc(o.line || "")} ${esc(PZ.how)}</p><div id="pzBody"></div><div id="pzOut"></div></section>`);
      bindBack();
      const ctx = {
        root: $app.querySelector("#pzBody"), out: $app.querySelector("#pzOut"), ep, all: allWords(),
        pool: (k, f) => (cfg.run && RUNX && RUNX.active() ? RUNX.puzzlePool(k * 3).filter(f || (() => true)).slice(0, k) : puzzlePool(ep, k, f)), esc, shuffle, speak, buzz, norm, coreEn, makeError, toast, score: speechScore,
        none: () => { toast("Nejdřív objev víc slov."); go(backTo); },
        win: (msg) => {
          const got = puzzleWin(cfg, PZ.name + "!");
          ctx.out.innerHTML = `<div class="feedback ok">${esc(msg)}${got ? ` Odměna: ${ITEMS[got].icon} ${esc(ITEMS[got].cs)}` : ""}</div><button class="primary big" id="pzBack">${practice ? "Zpět do sbírky" : "Zpět do hry"}</button>`;
          on("#pzBack", "click", () => go(backTo)); ctx.out.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
      return PZ.run(ctx);
    }
    if (cfg.kind === "pairs") return pairsPuzzle(cfg, o);
    const N = 8, words = puzzleWords(m.id, 6, N);
    if (words.length < 3) { toast("Nejdřív objev víc slov."); return go(backTo); }
    const G = makeGrid(words, N); if (!G) return go(backTo);
    const found = new Set(); let start = null;
    h(`<section class="screen puzzle">${back(backTo, "Zpět")}<h1>🧩 Osmisměrka</h1>
      <p class="soft small">${esc(o.line || "")} Najdi anglická slova. Hledej všemi směry, i pozpátku a šikmo. Klepni na první a pak na poslední písmeno slova.</p>
      <div class="ws-grid" style="--n:${N}">${G.g.map((row, y) => row.map((c, x) => `<button class="ws-c" data-x="${x}" data-y="${y}">${c}</button>`).join("")).join("")}</div>
      <div class="ws-list">${G.placed.map((p, i) => `<span class="ws-w" id="ww${i}"><b>${esc(p.w.cs)}</b><i>?</i></span>`).join("")}</div>
      <div id="pzOut"></div>
    </section>`);
    bindBack();
    const cell = (x, y) => $app.querySelector(`.ws-c[data-x="${x}"][data-y="${y}"]`);
    const colors = ["#5fd3a0", "#ff8f8f", "#8fb8ff", "#ffd75e", "#c89aff", "#ffb070"];
    $app.querySelectorAll(".ws-c").forEach(b => b.addEventListener("click", () => {
      const x = +b.dataset.x, y = +b.dataset.y;
      if (!start) { start = [x, y]; b.classList.add("sel"); return; }
      const [sx, sy] = start; cell(sx, sy).classList.remove("sel"); start = null;
      const hit = G.placed.findIndex((p, i) => !found.has(i) && ((p.cells[0][0] === sx && p.cells[0][1] === sy && p.cells[p.cells.length - 1][0] === x && p.cells[p.cells.length - 1][1] === y) || (p.cells[0][0] === x && p.cells[0][1] === y && p.cells[p.cells.length - 1][0] === sx && p.cells[p.cells.length - 1][1] === sy)));
      if (hit < 0) { buzz("bad"); b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 300); return; }
      found.add(hit); const p = G.placed[hit], col = colors[hit % colors.length];
      p.cells.forEach(([cx, cy]) => { const c = cell(cx, cy); c.classList.add("found"); c.style.setProperty("--fc", col); });
      const tag = $app.querySelector("#ww" + hit); tag.classList.add("ok"); tag.querySelector("i").textContent = p.word.toLowerCase(); tag.style.setProperty("--fc", col);
      speak(p.word.toLowerCase()); buzz("ok");
      if (found.size === G.placed.length) {
        const got = puzzleWin(cfg, "Osmisměrka!");
        $app.querySelector("#pzOut").innerHTML = `<div class="feedback ok">Všechna slova nalezena!${got ? ` Odměna: ${ITEMS[got].icon} ${esc(ITEMS[got].cs)}` : ""}</div><button class="primary big" id="pzBack">Zpět do hry</button>`;
        on("#pzBack", "click", () => go(backTo));
      }
    }));
  };
  function pairsPuzzle(cfg, o) {
    const m = cfg.map === "practice" ? { id: "practice" } : (M[cfg.map] || curMap()), words = puzzleWords(m.id, 6, 12), backTo = cfg.map === "practice" ? "puzzles" : "game";
    if (words.length < 3) { toast("Nejdřív objev víc slov."); return go(backTo); }
    const cards = shuffle(words.flatMap((w, i) => [{ i, t: coreEn(w), en: true }, { i, t: w.cs.split(",")[0], en: false }]));
    let open = [], done = new Set(), moves = 0, lock = false;
    h(`<section class="screen puzzle">${back(backTo, "Zpět")}<h1>🃏 Pexeso</h1>
      <p class="soft small">${esc(o.line || "")} Najdi dvojice: anglické slovo a jeho český význam.</p>
      <div class="pairs">${cards.map((c, k) => `<button class="card-p" data-k="${k}"><span>${esc(c.t)}</span></button>`).join("")}</div>
      <p class="soft small center" id="moves">Tahů: 0</p><div id="pzOut"></div>
    </section>`);
    bindBack();
    $app.querySelectorAll(".card-p").forEach(b => b.addEventListener("click", () => {
      const k = +b.dataset.k, c = cards[k];
      if (lock || done.has(c.i) || open.includes(k)) return;
      b.classList.add("up"); open.push(k); if (c.en) speak(c.t);
      if (open.length < 2) return;
      moves++; $app.querySelector("#moves").textContent = "Tahů: " + moves;
      const [a, b2] = open.map(x => cards[x]);
      if (a.i === b2.i && a.en !== b2.en) {
        done.add(a.i); open.forEach(x => $app.querySelector(`.card-p[data-k="${x}"]`).classList.add("ok")); open = []; buzz("ok");
        if (done.size === words.length) {
          const got = puzzleWin(cfg, "Pexeso!");
          $app.querySelector("#pzOut").innerHTML = `<div class="feedback ok">Všechny dvojice! ${moves} tahů.${got ? ` Odměna: ${ITEMS[got].icon} ${esc(ITEMS[got].cs)}` : ""}</div><button class="primary big" id="pzBack">Zpět do hry</button>`;
          on("#pzBack", "click", () => go(backTo));
        }
      } else {
        lock = true;
        setTimeout(() => { open.forEach(x => $app.querySelector(`.card-p[data-k="${x}"]`).classList.remove("up")); open = []; lock = false; }, 900);
      }
    }));
  }

  // ---------- Mluvení (rozpoznávání řeči, britská angličtina) ----------
  function speechScore(heard, target) {
    const a = norm(heard).split(" "), b = norm(target).split(" ").filter(Boolean);
    let hit = 0; const pool = a.slice();
    b.forEach(w => { const i = pool.findIndex(x => x === w || (w.length >= 5 && lev(x, w) <= 1)); if (i >= 0) { hit++; pool.splice(i, 1); } });
    return b.length ? hit / b.length : 0;
  }
  function listenOnce(target, cb) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return cb({ err: "none" });
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    const r = new SR(); r.lang = "en-GB"; r.interimResults = false; r.maxAlternatives = 3;
    let done = false;
    r.onresult = (e) => {
      if (done) return; done = true;
      const alts = Array.from(e.results[0]).map(x => x.transcript);
      const best = alts.map(x => ({ x, s: speechScore(x, target) })).sort((p, q) => q.s - p.s)[0];
      cb({ heard: best.x, score: best.s });
    };
    r.onerror = (e) => { if (!done) { done = true; cb({ err: e.error || "error" }); } };
    r.onend = () => { if (!done) { done = true; cb({ err: "no-speech" }); } };
    try { r.start(); } catch (e) { done = true; cb({ err: "start" }); }
    return r;
  }
  const speechErr = (err) => ({ "not-allowed": "Prohlížeč nemá povolený mikrofon. Povol ho v nastavení stránky.", "no-speech": "Nic jsem neslyšel. Zkus to znovu a mluv hned po klepnutí.", "network": "Rozpoznávání řeči potřebuje internet.", none: "Tento prohlížeč neumí rozpoznávat řeč." }[err] || "Mikrofon teď nejde. Zkus to znovu.");
  const MIC_LABEL = "🎤 Mluv";
  screens.speak = (n) => {
    n = n || epNow();
    const pool = epWords(n).map(wordById).filter(w => w && S.cards[w.id] && nWords(w.ex) <= 8);
    const list = pool.length ? pool : epWords(n).map(wordById).filter(w => w && nWords(w.ex) <= 8);
    const w = pick(list);
    const done = prac(n).speak;
    h(`<section class="screen">${back("tree", "Strom dovedností")}<h1>Mluvení</h1>
      <p class="soft">Poslechni si větu, pak klepni na mikrofon a přečti ji nahlas. Stačí, když trefíš 70 % slov.</p>
      <div class="card"><div class="sentence big-en">${esc(w.ex)}</div><div class="play-row">${speakBtn(w.ex)}</div><div class="ex-cs">${esc(w.exCs)}</div></div>
      <button class="primary big" id="mic">${MIC_LABEL}</button>
      <div id="heard" class="center"></div>
      <p class="soft small center">Upevněno: ${Math.min(done, GOALS.speak)}/${GOALS.speak}</p>
      <button class="ghost" id="nextS">Jiná věta</button>
    </section>`);
    bindBack(); bindSpeak();
    on("#nextS", "click", () => screens.speak(n));
    on("#mic", "click", e => {
      const b = e.currentTarget, out = $app.querySelector("#heard");
      b.disabled = true; b.textContent = "🎙️ Poslouchám…";
      listenOnce(w.ex, res => {
        b.disabled = false; b.textContent = MIC_LABEL;
        if (res.err) { out.innerHTML = `<div class="feedback no">${esc(speechErr(res.err))}</div>`; return; }
        const okk = res.score >= 0.7;
        out.innerHTML = `<div class="feedback ${okk ? "ok" : "no"}">${okk ? "Výborně!" : "Ještě jednou."} Slyšel jsem: „${esc(res.heard)}“ · ${Math.round(res.score * 100)} %</div>`;
        if (okk) { buzz("win"); addXp(3); nodeBump("speak"); setTimeout(() => screens.speak(n), 1600); } else buzz("bad");
      });
    });
  };

  // ---------- Boj na tahy (vybavování, čas, smrt) ----------
  const monster = (id) => D.bestiary.find(m => m.id === id) || D.bestiary[0];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const coreEn = (w) => w.en.replace(/^to /, "").replace(/[.?!]$/, "");
  const nWords = (s) => s.trim().split(/\s+/).length;
  const norm = (s) => String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/^\s*to\s+/, "").replace(/[.,!?;:"]/g, "").replace(/\s+/g, " ").trim();
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function checkTyped(input, answers) {
    const x = norm(input), xs = x.replace(/'/g, "");
    if (!x) return "no";
    if (answers.some(a => norm(a) === x || norm(a).replace(/'/g, "") === xs)) return "ok";
    if (answers.some(a => { const y = norm(a); const tol = y.length >= 10 ? 2 : y.length >= 5 ? 1 : 0; return tol && lev(xs, y.replace(/'/g, "")) <= tol; })) return "close";
    return "no";
  }
  const fillRe = (w) => new RegExp("\\b" + coreEn(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*", "i");

  // Chyba do věty pro Mimika: gramatika z prvních lekcí (am/is/are, a/an, do/does, have/has)
  const SUBJ = ["i", "you", "we", "they"], SUBJ3 = ["he", "she", "it"];
  function makeError(s) {
    const t = s.split(" "), cands = [];
    t.forEach((tok, i) => {
      const m = tok.match(/^([A-Za-z']+)(.*)$/); if (!m) return;
      const low = m[1].toLowerCase(), next = (t[i + 1] || "").toLowerCase(), prev = (t[i - 1] || "").toLowerCase().replace(/[^a-z']/g, "");
      let bad = null;
      if (low === "am") bad = "is";
      else if (low === "is") bad = "are";
      else if (low === "are") bad = "is";
      else if (low === "was") bad = "were";
      else if (low === "were") bad = "was";
      else if (low === "does") bad = "do";
      else if (low === "doesn't") bad = "don't";
      else if (low === "don't" && SUBJ.includes(prev)) bad = "doesn't";
      else if (low === "has" && SUBJ3.includes(prev)) bad = "have";
      else if (low === "have" && SUBJ.includes(prev)) bad = "has";
      else if (low === "a" && /^[bcdfgjklmnpqrstvwxyz]/.test(next)) bad = "an";
      else if (low === "an") bad = "a";
      else if (low === "my") bad = "me";
      else if (m[1] === "I" && i === 0) bad = "Me";
      if (!bad) return;
      if (/^[A-Z]/.test(m[1])) bad = bad[0].toUpperCase() + bad.slice(1);
      cands.push({ i, good: m[1], bad, rest: m[2] });
    });
    if (!cands.length) return null;
    const c = pick(cands);
    const tokens = t.slice(); tokens[c.i] = c.bad + c.rest;
    return { tokens, i: c.i, good: c.good, bad: c.bad, rest: c.rest };
  }

  const MODE_OK = {
    type: w => !!(w.alts || w.html) || nWords(coreEn(w)) <= 2,
    dict: w => nWords(w.en) <= 6,
    fill: w => !!w.gap || (nWords(coreEn(w)) <= 2 && fillRe(w).test(w.ex)),
    anagram: w => /^[a-z]{3,10}$/i.test(coreEn(w)),
    build: w => nWords(w.ex) >= 3,
    fix: w => !!makeError(w.ex),
    speak: w => nWords(w.ex) <= 8,
    choose: w => !!w.cs && !w.gap,
    listen: w => !!w.cs && !w.html && !w.gap
  };
  const MODE_SECS = { type: 20, dict: 22, fill: 20, anagram: 24, build: 24, fix: 28, speak: 0, choose: 14, listen: 16 };
  const PART = { words: "Slova", grammar: "Gramatika", listen: "Poslech", read: "Čtení", speak: "Mluvení" };
  const TIMER = [{ n: "Vypnuto", k: 0 }, { n: "Klidně", k: 1.6 }, { n: "Normálně", k: 1 }, { n: "Ostře", k: 0.7 }];
  const timerLevel = () => (S.settings.timer == null ? 2 : S.settings.timer);

  function chunksOf(sentence) {
    const t = sentence.trim().split(/\s+/);
    while (t.length > 6) { const i = Math.floor(Math.random() * (t.length - 1)); t.splice(i, 2, t[i] + " " + t[i + 1]); }
    return t;
  }

  function makeQuestion(w, m, avoid, force) {
    let mode = force;
    if (!mode) {
      const can = (md) => MODE_OK[md](w) && !(quiet() && (md === "dict" || md === "speak"));
      let ok = m.modes.filter(can);
      if (!ok.length) ok = ["type", "fill", "build", "anagram"].filter(can);
      const fresh = ok.filter(md => md !== avoid);
      mode = pick(fresh.length ? fresh : ok);
    }
    const q = { mode, secs: MODE_SECS[mode] };
    if (mode === "choose" || mode === "listen") {
      // poznat: výběr ze 4 možností (z témy a patra, nebo připravené w.opts)
      const same = allWords().filter(x => x.id !== w.id && x.en !== w.en && (w.topic ? x.topic === w.topic && x.floor === w.floor : x.layer === w.layer));
      const wrong = shuffle(w.opts ? w.opts.map(en => ({ en, cs: en })) : same).slice(0, 3);
      q.opts = shuffle([w].concat(wrong)); q.correct = q.opts.indexOf(w); q.answers = [w.en];
      if (mode === "listen") { q.say = w.en; q.prompt = `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Poslechni si a vyber, co to znamená</div>`; q.labels = q.opts.map(o => o.cs.split(",")[0]); }
      else { q.say = w.en; q.prompt = `<div class="word">${esc(w.cs)}</div><div class="hint">Vyber anglické slovo</div>`; q.labels = q.opts.map(o => o.en); }
    } else if (mode === "type") {
      q.answers = [coreEn(w), w.en].concat(w.alts || []);
      q.prompt = w.html ? `<div class="clock-q">${w.html}</div>` : `<div class="word">${esc(w.cs)}</div><div class="hint">Napiš anglicky</div>`;
    } else if (mode === "dict") {
      q.answers = [w.en, coreEn(w)].concat(w.alts || []);
      q.say = w.en;
      q.prompt = `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Diktát: napiš, co slyšíš</div>`;
    } else if (mode === "fill" && w.gap) {
      q.answers = [w.en]; q.say = w.ex;
      q.prompt = `<div class="sentence">${esc(w.gap)}</div><div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Doplň chybějící slovo${w.topic ? ` · ${esc(w.topic)}` : ""}</div>`;
    } else if (mode === "fill") {
      const ans = w.ex.match(fillRe(w))[0];
      q.answers = [ans]; q.say = w.ex;
      q.prompt = `${w.ctx ? `<div class="ctx soft small">${esc(w.ctx)}</div>` : ""}<div class="sentence">${esc(w.ex.replace(fillRe(w), "_____"))}</div><div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Doplň chybějící slovo</div>`;
    } else if (mode === "anagram") {
      const word = coreEn(w).toLowerCase();
      q.seq = word.split("");
      let tiles, n = 0; do { tiles = shuffle(q.seq); n++; } while (tiles.join("") === word && n < 20);
      q.tiles = tiles; q.joiner = ""; q.answers = [word];
      q.prompt = `<div class="word">${esc(w.cs)}</div><div class="hint">Skřítek zpřeházel písmena. Slož slovo.</div>`;
    } else if (mode === "build") {
      const target = w.ex;
      q.seq = chunksOf(target);
      let tiles = q.seq.slice();
      const err = epNow() >= 2 && q.seq.length === nWords(target) ? makeError(target) : null;
      if (err) tiles.push(err.tokens[err.i]);
      let n = 0; do { tiles = shuffle(tiles); n++; } while (tiles.slice(0, q.seq.length).join(" ") === q.seq.join(" ") && n < 20);
      q.tiles = tiles; q.joiner = " "; q.answers = [target]; q.secs += q.seq.length * 2; q.say = target;
      q.prompt = `<div class="ex-cs big-cs">${esc(w.exCs)}</div><div class="hint">Slož větu ve správném pořadí${err ? " (jeden kousek je navíc a špatně)" : ""}</div>`;
    } else if (mode === "fix") {
      const e = makeError(w.ex);
      Object.assign(q, { tokens: e.tokens, badI: e.i, rest: e.rest, answers: [e.good], step: 1, say: w.ex });
      q.prompt = `<div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Ve větě je jedna chyba. Klepni na chybné slovo.</div>`;
    } else if (mode === "speak") {
      q.answers = [w.ex]; q.say = w.ex;
      q.prompt = `<div class="sentence">${esc(w.ex)} ${speakBtn(w.ex, false)}</div><div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Přečti větu nahlas anglicky</div>`;
    }
    return q;
  }

  let battle = null;
  let practice = false;
  function startBattle(wid) {
    const others = shadowIds().filter(x => x !== wid).slice(0, 2);
    act(); practice = false;
    go("battle", { ids: [wid].concat(others) });
  }
  // Gramatická cvičení z Knihy kouzel jako "slova" do boje
  const GR = () => window.GRAMMAR || [];
  function drillWords(topicIds, k) {
    const out = [];
    topicIds.forEach(tid => { const t = GR().find(x => x.id === tid); if (t) t.drills.forEach((d, i) => out.push({ id: "g:" + tid + ":" + i, en: d[1], cs: "", gap: d[0], ex: d[0].replace("___", d[1]).replace(/\s*\([^)]*\)\s*$/, ""), exCs: d[2], topic: t.title })); });
    return shuffle(out).slice(0, k);
  }
  const epTopics = (n) => GR().filter(t => t.ep === n && !t.spell).map(t => t.id);
  // Trénink uzlu stromu: počítá se do uzlu, ale neposouvá opakování slov
  function trainBattle(kind, topic) {
    const n = epNow();
    if (kind === "grammar" && (topic || epTopics(n).length)) {
      const ws = drillWords(topic ? [topic] : epTopics(n), 4);
      act(); practice = true;
      return go("battle", { pseudo: ws, train: "grammar", topic });
    }
    if (kind === "listen" && quiet()) return toast("🔇 Máš zapnutý tichý režim. Poslech potrénuj, až budeš moct poslouchat.");
    const known = shuffle(epWords(n).filter(id => S.cards[id]).map(wordById).filter(Boolean));
    const want = kind === "listen" ? ["dict"] : ["build", "fix"];
    const ok = known.filter(w => want.some(md => MODE_OK[md](w))).slice(0, 3);
    if (!ok.length) return toast("Nejdřív objev pár slov ve věcech s jiskrou.");
    act(); practice = true;
    go("battle", { ids: ok.map(w => w.id), train: kind });
  }
  function startExam(n) {
    if (quiet()) return dialog([{ who: "narrator", cs: "Zkouška prověřuje i poslech a mluvení. Máš zapnutý tichý režim. Vypni ho (🔇 nahoře), až budeš moct poslouchat a mluvit." }]);
    act(); practice = false; go("battle", { exam: n });
  }

  // Plán zkoušky: slova 8, gramatika 4+3, poslech 5, čtení 3, mluvení 3
  function readingItems(n, k) {
    const texts = (EPS[n - 1].texts || []).map(id => D.texts.find(x => x.id === id)).filter(Boolean); if (!texts.length) return [];
    const ew = epWords(n).map(id => coreEn(wordById(id)).toLowerCase());
    const out = [], all = [];
    texts.forEach(t => t.sentences.forEach((s, i) => all.push({ t, i })));
    shuffle(all).forEach(({ t, i }) => {
      if (out.length >= k) return;
      const [en, cs] = t.sentences[i];
      const toks = en.split(/\s+/).map(x => x.replace(/[^A-Za-z']/g, "")).filter(x => x.length >= 3 && !/^[A-Z]/.test(x) && !x.includes("'"));
      if (!toks.length) return;
      const tok = toks.find(x => ew.includes(x.toLowerCase())) || toks.sort((a, b) => b.length - a.length)[0];
      out.push({ part: "read", mode: "fill", w: { id: "read:" + t.id + i, en: tok, cs: "", ex: en, exCs: cs, ctx: i ? t.sentences[i - 1][0] : "" } });
    });
    return out;
  }
  function examPlan(n) {
    const ws = epWords(n).map(wordById).filter(w => w && S.cards[w.id]);
    const out = [];
    const take = (part, mode, k) => {
      const used = out.filter(x => x.part === part).map(x => x.w.id);
      shuffle(ws).filter(w => MODE_OK[mode](w) && !used.includes(w.id)).slice(0, k).forEach(w => out.push({ part, mode, w }));
    };
    take("words", "type", 8);
    take("grammar", "fix", 3); take("grammar", "build", 2);
    drillWords(epTopics(n), 3).forEach(w => out.push({ part: "grammar", mode: "fill", w }));
    take("listen", "dict", 5);
    readingItems(n, 3).forEach(x => out.push(x));
    if (canSpeak()) take("speak", "speak", 3);
    return out;
  }

  const sprCache = {};
  function sprImg(name, tint) {
    const k = name + (tint || "");
    if (sprCache[k]) return sprCache[k];
    const c = document.createElement("canvas"); window.drawSprite(c, name, 1);
    if (tint && !window.INK) { const x = c.getContext("2d"); x.globalCompositeOperation = "source-atop"; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); }
    return (sprCache[k] = c);
  }
  // Pozadí boje: výřez mapy kolem hrdiny
  function battleBg(boss, H) {
    H = H || 72;
    const Q = window.INK ? 4 : 1;
    const bg = document.createElement("canvas"); bg.width = 144 * Q; bg.height = H * Q;
    const g = bg.getContext("2d"), m = curMap(), v = V();
    g.scale(Q, Q);
    const P0 = window.createWorld.paint(m), gk = P0.k || 1, G0 = P0.ground.stable || P0.ground, ground = { width: G0.width / gk, height: G0.height / gk };
    const pos = (v.posMap === m.id && v.pos) || m.start;
    const cw = Math.min(144, ground.width), ch = Math.min(H, ground.height);
    const sx = Math.max(0, Math.min(ground.width - cw, pos[0] * 16 + 8 - 72)), sy = Math.max(0, Math.min(ground.height - ch, pos[1] * 16 + 8 - Math.round(H * 0.62)));
    if (window.INK) return inkArena(g, bg, boss, H, m);
    g.fillStyle = "#000"; g.fillRect(0, 0, 144, H);
    g.drawImage(G0, sx * gk, sy * gk, cw * gk, ch * gk, Math.round((144 - cw) / 2), H - ch, cw, ch);
    if (window.INK) {
      g.fillStyle = m.dark ? "rgba(29,27,32,.55)" : "rgba(243,234,214,.25)"; g.fillRect(0, 0, 144, H);
      const vg = g.createRadialGradient(72, H * 0.55, 20, 72, H * 0.55, Math.max(90, H)); vg.addColorStop(0, "rgba(29,27,32,0)"); vg.addColorStop(1, boss ? "rgba(217,80,63,.55)" : "rgba(29,27,32,.45)"); g.fillStyle = vg; g.fillRect(0, 0, 144, H);
      // rám jako tarotová karta
      g.strokeStyle = "#1d1b20"; g.lineWidth = 1.2; g.strokeRect(2.5, 2.5, 139, H - 5); g.lineWidth = 0.4; g.strokeRect(4.5, 4.5, 135, H - 9);
      return bg;
    }
    g.fillStyle = m.dark ? "#000000a0" : "#00000038"; g.fillRect(0, 0, 144, H);
    const vg = g.createRadialGradient(72, H * 0.55, 20, 72, H * 0.55, Math.max(90, H)); vg.addColorStop(0, "#00000000"); vg.addColorStop(1, boss ? "#3a0010d0" : "#000000a0"); g.fillStyle = vg; g.fillRect(0, 0, 144, H);
    return bg;
  }

  // Aréna jako ručně kreslená linorytová deska na čtverečkovaném papíru
  function inkArena(g, bg, boss, H, m) {
    const C = window.INK.colors, t = (H - 72) * 0.5, x0 = 4, y0 = 5, w = 136, h = H - 9;
    let sd = ((m && m.seed) || 7) * 997 + (boss ? 313 : 17);
    const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const rr = (a, b) => a + R() * (b - a);
    const rLine = (ax, ay, bx, by, lw, col, rough = 0.45, n = 2) => {
      const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
      g.strokeStyle = col; g.lineCap = "round";
      for (let s = 0; s < n; s++) {
        const o1 = rr(0, 1.3 * rough), o2 = rr(0, 1.3 * rough);
        const x1 = ax - ux * o1 + rr(-0.4, 0.4) * rough, y1 = ay - uy * o1 + rr(-0.4, 0.4) * rough;
        const x2 = bx + ux * o2 + rr(-0.4, 0.4) * rough, y2 = by + uy * o2 + rr(-0.4, 0.4) * rough;
        const bow = rr(-0.7, 0.7) * rough;
        g.lineWidth = lw * (s === 0 ? 1 : 0.6); g.globalAlpha = s === 0 ? 0.96 : 0.68;
        g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2 + nx * bow, (y1 + y2) / 2 + ny * bow, x2, y2); g.stroke();
      }
      g.globalAlpha = 1;
    };
    const rBox = (x, y, bw, bh, fill, lw, stroke, rough = 0.7) => {
      const pts = [[x + rr(-rough, rough), y + rr(-rough, rough)], [x + bw + rr(-rough, rough), y + rr(-rough, rough)],
        [x + bw + rr(-rough, rough), y + bh + rr(-rough, rough)], [x + rr(-rough, rough), y + bh + rr(-rough, rough)]];
      if (fill) { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); }
      if (stroke) for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; rLine(a[0], a[1], b[0], b[1], lw, stroke, rough, 2); }
    };
    const rGear = (cx, cy, rad, teeth, alpha) => {
      g.save(); g.translate(cx, cy); g.rotate(rr(0, 0.4)); g.globalAlpha = alpha;
      const pts = [];
      for (let i = 0; i < teeth * 2; i++) {
        const a1 = (i / (teeth * 2)) * 6.283, a2 = ((i + 0.72) / (teeth * 2)) * 6.283, r0 = i % 2 ? rad * 0.78 : rad;
        pts.push([Math.cos(a1) * r0, Math.sin(a1) * r0], [Math.cos(a2) * r0, Math.sin(a2) * r0]);
      }
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; rLine(a[0], a[1], b[0], b[1], 0.55, C.INK, 0.4, 1); }
      g.strokeStyle = C.INK; g.lineWidth = 0.5; g.beginPath(); g.arc(0, 0, rad * 0.34, 0, 7); g.stroke();
      g.restore();
    };

    g.fillStyle = "#25232a"; g.fillRect(0, 0, 144, H);
    // Tvrdý posunutý stín + křivá deska
    g.save();
    g.translate(x0 + w / 2, y0 + h / 2); g.rotate(boss ? 0.008 : -0.01); g.translate(-w / 2, -h / 2);
    rBox(1.8, 2.2, w, h, boss ? "#591d17" : "#110f14", 0, null, 0.9);
    rBox(0, 0, w, h, C.PAPER, 0, null, 0.9);

    // Ručně linkovaný čtverečkovaný papír uvnitř bojové desky
    g.save(); g.beginPath(); g.rect(1.5, 1.5, w - 3, h - 3); g.clip();
    g.strokeStyle = "rgba(75, 98, 118, 0.22)"; g.lineWidth = 0.32;
    for (let gx = 6; gx < w; gx += 6) {
      g.beginPath(); let cx = gx + rr(-0.25, 0.25); g.moveTo(cx, 0);
      for (let gy = 14; gy <= h + 14; gy += 14) { cx += rr(-0.2, 0.2); g.lineTo(cx, gy); }
      g.stroke();
    }
    for (let gy = 6; gy < h; gy += 6) {
      g.beginPath(); let cy = gy + rr(-0.25, 0.25); g.moveTo(0, cy);
      for (let gx = 14; gx <= w + 14; gx += 14) { cy += rr(-0.2, 0.2); g.lineTo(gx, cy); }
      g.stroke();
    }
    // Asymetrické ruční šrafování v protilehlých rozích
    for (let i = 0; i < 8; i++) rLine(2, 3 + i * 2.5, 14 - i * 1.4, 2, 0.32, "rgba(21,19,24,.22)", 0.3, 1);
    for (let i = 0; i < 8; i++) rLine(w - 22 + i * 2.5, h - 2, w - 2, h - 14 + i * 1.4, 0.32, "rgba(21,19,24,.22)", 0.3, 1);

    // Ruční ozubená kola a aura za příšerou
    const big = Math.min(1.5, Math.max(1, H / 90)), cx = 42, cy = 50 + t - 20 * big;
    if (boss) {
      g.fillStyle = "rgba(212, 75, 58, 0.16)"; g.beginPath(); g.arc(cx, cy, 22 * Math.min(big, 1.25), 0, 7); g.fill();
      g.strokeStyle = C.RED; g.lineWidth = 0.55; g.beginPath(); g.arc(cx, cy, 22 * Math.min(big, 1.25), 0, 7); g.stroke();
      rGear(cx - 19, cy - 13, 15, 10, 0.34);
      rGear(cx + 21, cy - 14, 12, 9, 0.28);
      rGear(cx + 2, cy + 4, 22, 13, 0.16);
    } else {
      rGear(cx - 4, cy - 2, 17, 10, 0.22);
      g.strokeStyle = "rgba(21,19,24,.22)"; g.setLineDash([1.2, 1.8]); g.lineWidth = 0.4;
      g.beginPath(); g.arc(cx - 2, cy - 2, 22, 0, 7); g.stroke(); g.setLineDash([]);
    }
    // Hrubá ručně šrafovaná podlaha
    const fy = 53 + t;
    rLine(4, fy, w - 5, fy + 0.8, 0.75, C.INK, 0.5, 2);
    for (let fx = 6; fx < w - 6; fx += rr(2.5, 4.8)) rLine(fx, fy + 0.5, fx - rr(1.2, 2.8), fy + rr(2.2, 4.4), 0.36, C.INK, 0.3, 1);
    g.restore();

    // Hrubý dvojitý tušový rámeček s přetaženými rohy
    rBox(0, 0, w, h, null, 0.95, C.INK, 0.85);
    rBox(2, 2, w - 4, h - 4, null, 0.32, C.INK, 0.55);

    // Křivé štítky (římské číslo nahoře, místo dole) písmem Caveat Brush
    const tab = (tx, ty, tw, txt, size, rot) => {
      g.save(); g.translate(tx, ty); g.rotate(rot);
      rBox(-tw / 2, -4, tw, 8, C.PAPER, 0.65, C.INK, 0.45);
      g.fillStyle = C.INK; g.font = `${size}px "Caveat Brush", "Patrick Hand", cursive`;
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 0, 0.4);
      g.restore();
    };
    const roman = ["I", "II", "III", "IV", "V", "VI", "VII"][Math.max(0, (m.episode || 1) - 1)] || "I";
    tab(w * 0.44, 0, 15, boss ? "III" : roman, 6.2, -0.04);
    const place = String(m.name || "").toUpperCase();
    tab(w - 30, h, Math.max(30, place.length * 3.5 + 8), place, 5.4, 0.025);
    g.restore();
    return bg;
  }

  screens.battle = (cfg) => {
    if (Array.isArray(cfg)) cfg = { ids: cfg };
    if (!cfg || (!cfg.ids && !cfg.exam && !cfg.pseudo && !cfg.mix && !cfg.bossPool)) return go("game");
    let foes, plan = null;
    if (cfg.exam) {
      const X = STORY.exam[cfg.exam], mb = monster(X.boss);
      plan = examPlan(cfg.exam);
      if (!plan.length) return go("game");
      foes = [{ type: mb.id, wid: null, hp: plan.length, max: plan.length }];
    } else if (cfg.pseudo) {
      foes = cfg.pseudo.map(w => ({ type: "goblin", wid: w.id, w, hp: 1, max: 1 }));
    } else if (cfg.bossPool) {
      // boss: jedna velká příšera, každý zásah = další otázka z fáze
      const mb = monster(cfg.forceType || "ratking"), n = cfg.bossPool.length;
      foes = [{ type: mb.id, wid: cfg.bossPool[0].id, w: cfg.bossPool[0], wpool: cfg.bossPool, hp: n, max: n, modes: cfg.modes || null }];
    } else if (cfg.mix) {
      // výprava: slova (id) i generované otázky (objekty) dohromady
      foes = cfg.mix.map(x => {
        const w = typeof x === "string" ? wordById(x) : x;
        let type = cfg.forceType || (typeof x === "string" ? monsterType(x) : cfg.monType || "goblin");
        if (!cfg.forceType && cfg.modes && cfg.modes.includes("listen") && Math.random() < 0.4) type = "wisp";
        const m = monster(type), hp = m.hp + (cfg.elite ? 1 : 0);
        return { type, wid: w.id, w: typeof x === "string" ? null : x, hp, max: hp, modes: cfg.modes || null };
      });
    } else {
      foes = cfg.ids.map(id => {
        let type = monsterType(id);
        if (cfg.train === "listen") type = "wisp";
        if (cfg.train === "grammar") type = MODE_OK.build(wordById(id)) && Math.random() < 0.5 ? "skeleton" : MODE_OK.fix(wordById(id)) ? "mimic" : "skeleton";
        const m = monster(type); return { type, wid: id, hp: m.hp, max: m.hp };
      });
    }
    foes.forEach(f => Object.assign(f, { state: "alive", x: 0, hit: 0, retried: false, q: null, prevMode: null }));
    battle = {
      foes, exam: cfg.exam || 0, plan, qi: 0, parts: {}, train: cfg.train || null, cur: 0, hearts: maxHearts(), max: maxHearts(), streak: 0, best: 0, xp: 0, won: 0, run: (RUNX && RUNX.active() && cfg.run) || null,
      uses: { empatie: cfg.exam ? 0 : skill("empatie"), odvaha: cfg.exam ? 0 : skill("odvaha") }, shake: 0, raf: 0, fx: [], loot: [],
      missed: {}, graded: {}, deadline: 0, tlen: 1, lock: true, met: {}
    };
    if (battle.run) { const hh = RUNX.hearts(); battle.hearts = hh.hp; battle.max = hh.max; }
    const title = cfg.exam ? `👑 Zkouška epizody ${cfg.exam}` : cfg.title ? esc(cfg.title) : battle.run && cfg.elite ? "💀 Elita" : cfg.train ? `⚔️ Trénink: ${cfg.train === "listen" ? "poslech" : "gramatika"}` : "⚔️ Souboj";
    battle.topic = cfg.topic || null;
    const isBoss = !!(cfg.exam || cfg.bossPool);
    h(`<section class="screen fit battle ${isBoss ? "boss" : ""}">
      <div class="b-top"><b>${title}</b><span id="hearts"></span><span id="combo" class="gold"></span><button class="ghost small" id="flee">${cfg.exam ? "Ukončit" : "Ustoupit"}</button></div>
      <div class="b-scene" id="scene"><canvas id="bcv"></canvas></div>
      <div class="tbar" id="tbar" ${timerLevel() ? "" : "hidden"}><i id="tfill"></i></div>
      <div id="bq" class="b-panel"></div>
    </section>`);
    on("#flee", "click", () => endBattle("flee"));
    const cv = $app.querySelector("#bcv"), scene = $app.querySelector("#scene");
    const ctx = cv.getContext("2d");
    const n = battle.foes.length;
    battle.foes.forEach((f, i) => { f.x = n === 1 ? 46 : 20 + i * (56 / Math.max(1, n - 1)); f.base = 56 + (n > 1 && i % 2 ? 4 : 0); });
    let VH = 72, bg = null;
    const BQ = window.INK ? 6 : 3;
    const fit = () => {
      const r = scene.getBoundingClientRect();
      const nh = r.width ? Math.max(56, Math.min(220, Math.round(144 * r.height / r.width))) : 72;
      if (bg && nh === VH) return;
      VH = nh; cv.width = 144 * BQ; cv.height = VH * BQ; ctx.imageSmoothingEnabled = !!window.INK;
      bg = battleBg(isBoss, VH);
    };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(scene);
    const tfill = $app.querySelector("#tfill");
    function draw(now) {
      if (!battle || !cv.isConnected) return;
      const B = battle;
      if (B.deadline && !B.lock) {
        const left = Math.max(0, B.deadline - now), k = left / B.tlen;
        if (tfill) { tfill.style.width = (k * 100) + "%"; tfill.className = k < 0.3 ? "low" : ""; }
        if (left <= 0) resolve("timeout");
      }
      if (!battle) return;
      ctx.setTransform(BQ, 0, 0, BQ, B.shake > now ? (Math.random() - 0.5) * 2 * BQ : 0, 0);
      ctx.fillStyle = window.INK ? "#25232a" : "#000"; ctx.fillRect(-4, 0, 152, VH);
      ctx.drawImage(bg, 0, 0, 144, VH);
      ctx.translate(0, Math.round((VH - 72) * (window.INK ? 0.5 : 0.85)));
      const big = window.INK ? Math.min(1.5, Math.max(1, VH / 90)) : 1;
      B.foes.forEach((f, i) => {
        if (f.state === "gone") return;
        const m = monster(f.type), img = sprImg(m.spr, m.tint);
        const bob = Math.sin(now / 300 + i) * 1.5;
        ctx.globalAlpha = f.state === "alive" ? 1 : Math.max(0, 1 - (now - f.t) / 600);
        if (f.state !== "alive" && ctx.globalAlpha <= 0) { f.state = "gone"; ctx.globalAlpha = 1; return; }
        const base = f.base || 56;
        ctx.fillStyle = "rgba(21,19,24,.3)"; ctx.beginPath(); ctx.ellipse(f.x, base, m.boss ? 18 : 9, 3, 0, 0, 7); ctx.fill();
        const scale = (m.boss ? Math.min(4.2 * big, (50 + (VH - 72) * 0.5) / 16) : 1.6 * Math.min(big, 1.25)) * (i === B.cur && f.state === "alive" && !m.boss ? 1.1 : 1);
        const w = 16 * scale;
        ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w);
        if (f.hit > now) { if (window.INK) { ctx.globalAlpha = 0.55; ctx.fillStyle = "#d44b3a"; ctx.beginPath(); ctx.arc(f.x, base - w / 2 + bob, w * 0.45, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.drawImage(img, f.x - w / 2 + Math.sin(now / 20) * 1.5, base - w + bob, w, w); } else { ctx.globalCompositeOperation = "lighter"; ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w); ctx.globalCompositeOperation = "source-over"; } }
        ctx.globalAlpha = 1;
        if (f.state === "alive") {
          if (f.max > 6) { ctx.fillStyle = "#151318"; ctx.fillRect(f.x - 21, base + 3, 42, 5); ctx.fillStyle = "#e9dbbc"; ctx.fillRect(f.x - 20, base + 4, 40, 3); ctx.fillStyle = "#d44b3a"; ctx.fillRect(f.x - 20, base + 4, Math.round(40 * f.hp / f.max), 3); }
          else if (f.max > 1) for (let j = 0; j < f.max; j++) { ctx.fillStyle = "#151318"; ctx.fillRect(f.x - f.max * 2 + j * 4 - 1, base + 3, 5, 4); ctx.fillStyle = j < f.hp ? "#d44b3a" : "#e9dbbc"; ctx.fillRect(f.x - f.max * 2 + j * 4, base + 4, 3, 2); }
          if (i === B.cur && B.foes.length > 1) { const ay = Math.max(1, base - w - 6) + Math.sin(now / 200) * 1.5; ctx.beginPath(); ctx.moveTo(f.x - 3.5, ay - 1); ctx.lineTo(f.x + 3.5, ay - 1); ctx.lineTo(f.x, ay + 4); ctx.closePath(); ctx.fillStyle = "#f0be38"; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = "#151318"; ctx.stroke(); }
        }
      });
      if (window.INK) {
        // Křivě nalepená kartička Poutnice s páskami (a červenou pečetí u bosse)
        ctx.save();
        ctx.translate(121, 40); ctx.rotate(isBoss ? 0.06 : -0.04);
        ctx.fillStyle = "rgba(17,15,20,.65)"; ctx.fillRect(-13, -19.5, 28, 42);
        ctx.fillStyle = "#e9dbbc"; ctx.fillRect(-14.5, -21, 28, 42);
        ctx.fillStyle = "#f5edd9"; ctx.fillRect(-13, -19.5, 25, 39);
        ctx.strokeStyle = "#151318"; ctx.lineWidth = 0.8; ctx.strokeRect(-14.5, -21, 28, 42);
        ctx.lineWidth = 0.35; ctx.strokeRect(-13, -19.5, 25, 39);
        // kousky lepicí pásky v horních rozích
        const tape = (tx, ty, a) => { ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.fillStyle = "rgba(232,215,175,.88)"; ctx.fillRect(-4.5, -1.4, 9, 2.8); ctx.strokeStyle = "rgba(21,19,24,.45)"; ctx.lineWidth = 0.3; ctx.strokeRect(-4.5, -1.4, 9, 2.8); ctx.restore(); };
        tape(-9, -20.5, -0.45); tape(9.5, -20, 0.38);
        if (isBoss) { ctx.fillStyle = "#d44b3a"; ctx.strokeStyle = "#151318"; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(0, 19.5, 2.8, 0, 7); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = "rgba(21,19,24,.28)"; ctx.beginPath(); ctx.ellipse(121, 57, 7.5, 1.8, 0, 0, 7); ctx.fill();
      const lunge = B.lunge > now ? -6 : 0, walk = B.lunge > now ? 1 : 0;
      ctx.drawImage(window.ART.charSprite("hero", "left", walk), 109 + lunge, 22 + (Math.floor(now / 500) % 2) * 0.5, 24, 36);
      for (let i = B.fx.length - 1; i >= 0; i--) {
        const p = B.fx[i], k = (now - p.t) / 700;
        if (k < 0) continue;
        if (k >= 1) { B.fx.splice(i, 1); continue; }
        ctx.fillStyle = p.c;
        for (let j = 0; j < 12; j++) { const a = j / 12 * 6.28; ctx.fillRect(p.x + Math.cos(a) * k * 18, p.y + Math.sin(a) * k * 18, 2, 2); }
        if (p.txt) { ctx.font = window.INK ? '9px "Caveat Brush", cursive' : "bold 8px monospace"; ctx.fillStyle = p.c; ctx.fillText(p.txt, p.x - 6, p.y - 10 - k * 10); }
      }
      if (window.INK && window.INK.paperOver) { ctx.setTransform(BQ, 0, 0, BQ, 0, 0); window.INK.paperOver(ctx, 0, 0, 144, VH, 0.9); }
      battle.raf = requestAnimationFrame(draw);
    }
    battle.raf = requestAnimationFrame(draw);
    const v = V();
    if (cfg.exam || !v.seen.battle3) {
      const p = $app.querySelector("#bq");
      p.innerHTML = cfg.exam
        ? `<div class="b-note"><b>Finální zkouška: ${plan.length} otázek</b><p class="small">${Object.keys(PART).filter(k => plan.some(x => x.part === k)).map(k => `${PART[k]} ${plan.filter(x => x.part === k).length}`).join(" · ")}</p>
            <p class="small">Projdeš při 85 % celkem a aspoň 70 % v každé části. Ve zkoušce nejsou nápovědy ani předměty a nemůžeš padnout. Časovač je podle Nastavení.</p>
            <button class="primary big" id="goB">Začít zkoušku</button></div>`
        : `<div class="b-note"><p class="small">Odpověď píšeš sám. Spleteš se, nebo nestihneš čas? Příšera tě zasáhne. Když dojdou srdce, padneš a probudíš se u vstupu. Přijdeš jen o kořist a XP z tohoto souboje. Délku času změníš v Nastavení.</p>
            <button class="primary big" id="goB">Rozumím</button></div>`;
      on("#goB", "click", () => { v.seen.battle3 = 1; save(); battleTurn(); }, p);
    } else battleTurn();
  };

  // Když odejdeš z aplikace, čas se zastaví
  document.addEventListener("visibilitychange", () => {
    const B = battle; if (!B || !B.deadline || B.lock) return;
    if (document.hidden) B.pausedLeft = B.deadline - performance.now();
    else if (B.pausedLeft != null) { B.deadline = performance.now() + B.pausedLeft; B.pausedLeft = null; }
  });
  function battleStats() {
    const B = battle, hv = Math.max(0, B.hearts);
    if (B.exam) {
      const it = B.plan[Math.min(B.qi, B.plan.length - 1)];
      $app.querySelector("#hearts").textContent = `${Math.min(B.qi + 1, B.plan.length)}/${B.plan.length} · ${PART[it.part]}`;
      $app.querySelector("#combo").textContent = "";
      return;
    }
    $app.querySelector("#hearts").innerHTML = "❤️".repeat(hv) + "🖤".repeat(Math.max(0, B.max - hv));
    $app.querySelector("#combo").textContent = B.streak >= 2 ? `×${B.streak}` : "";
  }
  const alive = () => battle.foes.filter(f => f.state === "alive");
  function startTimer(extra) {
    const B = battle, k = TIMER[timerLevel()].k, q = B.foes[B.cur].q;
    if (!k || !q.secs) { B.deadline = 0; const tf = $app.querySelector("#tfill"); if (tf) tf.style.width = "100%"; return; }
    const m = monster(B.foes[B.cur].type);
    B.tlen = (q.secs * k * (B.exam ? 1 : (m.tf || 1)) + (extra || 0) + (B.run && RUNX.has("soup") ? 5 : 0)) * 1000;
    B.deadline = performance.now() + B.tlen;
  }

  function battleTurn(keepTime) {
    const B = battle;
    battleStats();
    if (!B.exam && B.hearts <= 0) return endBattle("dead");
    if (!alive().length) return endBattle("win");
    if (B.foes[B.cur].state !== "alive") B.cur = B.foes.indexOf(alive()[0]);
    const f = B.foes[B.cur], m = monster(f.type);
    let w;
    if (B.exam) { const it = B.plan[B.qi]; w = it.w; f.wid = w.id; if (!f.q) f.q = makeQuestion(w, m, null, it.mode); }
    else { w = f.w || wordById(f.wid); if (!f.q) f.q = makeQuestion(w, f.modes ? Object.assign({}, m, { modes: f.modes }) : m, f.prevMode, f.w && f.w.gap ? "fill" : null); }
    const q = f.q;
    const p = $app.querySelector("#bq");
    const taunt = !B.met[B.cur] ? pick(m.taunts) : null; B.met[B.cur] = 1;
    const typed = ["type", "dict", "fill"].includes(q.mode) || (q.mode === "fix" && q.step === 2);
    const tiles = q.mode === "anagram" || q.mode === "build";
    q.placed = [];
    const items = !B.exam && Object.keys(ITEMS).some(k => inv()[k]);
    p.innerHTML = `<div class="b-head"><span class="kicker">${esc(m.cs)} · <i>${esc(m.en)}</i>${!B.exam && f.max > 1 ? ` · ${"♥".repeat(f.hp)}` : ""}${B.foes.length > 1 ? ` · ${B.cur + 1}/${B.foes.length}` : ""}</span>
        ${taunt ? `<span class="taunt-line">„${esc(taunt[0])}“ <span class="soft">${esc(taunt[1])}</span></span>` : ""}</div>
      <div class="qcard">${q.prompt}
        ${q.mode === "fix" ? `<div class="fixline">${q.tokens.map((t, i) => `<button class="tok ${q.step === 2 && i === q.badI ? "marked" : ""}" data-i="${i}" ${q.step === 2 ? "disabled" : ""}>${esc(t)}</button>`).join(" ")}</div>` : ""}
      </div>
      <div id="ansArea">
        ${typed ? `<form id="ansF" class="ans"><input id="ans" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="${q.mode === "fix" ? "Napiš správné slovo" : "Napiš anglicky…"}" aria-label="Odpověď"><button class="primary" aria-label="Odeslat">⚔️</button></form>` : ""}
        ${tiles ? `<div class="slots" id="slots"></div><div class="tiles" id="tiles">${q.tiles.map((t, i) => `<button class="tile" data-t="${i}">${esc(t)}</button>`).join("")}</div>` : ""}
        ${q.opts ? `<div class="opts">${q.labels.map((t, i) => `<button class="opt" data-o="${i}">${esc(t)}</button>`).join("")}</div>` : ""}
        ${(q.mode === "dict" || q.mode === "speak" || q.mode === "listen") && !B.exam ? `<button class="ghost small" id="cantHear">🔇 Teď nemůžu poslouchat</button>` : ""}
        ${q.mode === "speak" ? `<div class="mic-row"><button class="primary" id="mic">🎤 Mluv</button><button class="ghost small" id="skipSpeak">Mikrofon nejde</button></div><div id="heard" class="small soft"></div>` : ""}
        ${!B.exam ? `<div class="sk-bar">
          ${tiles ? `<button class="ghost small" id="undo">⌫</button>` : ""}
          ${skill("empatie") || B.uses.empatie ? `<button class="ghost small" id="useEmp" ${B.uses.empatie ? "" : "disabled"}>💗 ${B.uses.empatie}</button>` : ""}
          ${skill("vhled") ? `<button class="ghost small" id="useVhl">👁️</button>` : ""}
          ${skill("naslouchani") && (typed || tiles) ? `<button class="ghost small" id="useNas">👂</button>` : ""}
          ${skill("odvaha") || B.uses.odvaha ? `<span class="small soft">🛡️ ${B.uses.odvaha}</span>` : ""}
          ${items ? Object.keys(ITEMS).filter(k => inv()[k]).map(k => `<button class="ghost small" data-item="${k}" title="${esc(ITEMS[k].cs)}">${ITEMS[k].icon} ${inv()[k]}</button>`).join("") : ""}
        </div>` : tiles ? `<div class="sk-bar"><button class="ghost small" id="undo">⌫ Vrátit</button></div>` : ""}
        <div id="skHint" class="ex-cs small"></div>
      </div>
      <div id="after" hidden></div>`;
    bindSpeak(p);
    B.lock = false;
    if (q.mode === "dict" || q.mode === "listen") speak(q.say);
    if (!keepTime) startTimer(q.mode === "dict" || q.mode === "listen" ? 1.5 : 0);
    on(".opt", "click", e => { if (B.lock) return; const i = +e.currentTarget.dataset.o; resolve(i === q.correct ? "ok" : "no", q.labels[i]); }, p);
    const input = p.querySelector("#ans");
    if (input) { input.focus(); on("#ansF", "submit", e => { e.preventDefault(); if (!input.value.trim()) return; resolve(checkTyped(input.value, q.answers), input.value); }, p); }
    if (tiles) bindTiles(p, q);
    on(".tok", "click", e => {
      if (B.lock) return;
      const i = +e.currentTarget.dataset.i;
      if (i === q.badI) { q.step = 2; buzz("ok"); if (B.deadline) { B.deadline += 6000; B.tlen += 6000; } battleTurn(true); }
      else resolve("no", q.tokens[i]);
    }, p);
    on("#mic", "click", e => {
      if (B.lock) return;
      const b = e.currentTarget, out = p.querySelector("#heard");
      b.disabled = true; b.textContent = "🎙️ Poslouchám…";
      listenOnce(q.answers[0], res => {
        if (!battle || B.lock) return;
        b.disabled = false; b.textContent = "🎤 Mluv";
        if (res.err) { out.textContent = speechErr(res.err); return; }
        resolve(res.score >= 0.7 ? "ok" : "no", `${res.heard} (${Math.round(res.score * 100)} %)`);
      });
    }, p);
    on("#skipSpeak", "click", () => resolve("skip"), p);
    on("#cantHear", "click", () => {
      if (B.lock) return;
      S.settings.quietUntil = Date.now() + 2 * 3600000; save();
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      toast("🔇 Tichý režim na 2 hodiny. Diktáty počkají.");
      f.q = makeQuestion(w, m, q.mode); battleTurn();
    }, p);
    const clue = () => {
      const blank = w.ex.replace(fillRe(w), "…");
      return { type: blank, dict: w.cs, fill: w.cs, anagram: blank, build: "Začíná: " + (q.seq ? q.seq[0] : ""), fix: q.step === 2 ? "Správně: " + q.answers[0][0] + "…" : "Chyba bývá ve slovese (am/is/are, do/does) nebo ve členu (a/an)." }[q.mode];
    };
    const hintEl = p.querySelector("#skHint");
    if (B.run && RUNX.has("wisp") && (typed || tiles)) hintEl.textContent = "✨ Bludička šeptá: začíná na " + (tiles ? q.seq[0] : q.answers[0])[0].toUpperCase();
    on("#useEmp", "click", e => {
      if (!B.uses.empatie || B.lock) return;
      if (!reveal(p, q)) return;
      B.uses.empatie--;
      e.currentTarget.textContent = `💗 ${B.uses.empatie}`; if (!B.uses.empatie) e.currentTarget.disabled = true;
    }, p);
    on("#useVhl", "click", () => { hintEl.textContent = clue(); }, p);
    on("#useNas", "click", () => { hintEl.textContent = "Začíná na: " + (tiles ? q.seq[0] : q.answers[0])[0].toUpperCase(); }, p);
    on("[data-item]", "click", e => {
      const k = e.currentTarget.dataset.item; if (!inv()[k] || B.lock) return;
      if (k === "tea" && B.hearts >= B.max) return toast("Srdce máš plná.");
      if (k === "shard" && !B.deadline) return toast("Čas teď neběží, střep nepotřebuješ.");
      if (k === "tea") { B.hearts++; battleStats(); }
      if (k === "feather") hintEl.textContent = clue();
      if (k === "candle") B.uses.odvaha++;
      if (k === "shard") { B.deadline += 15000; B.tlen += 15000; }
      inv()[k]--; save(); buzz("ok"); toast(ITEMS[k].icon + " " + ITEMS[k].cs);
      e.currentTarget.textContent = ITEMS[k].icon + " " + inv()[k]; if (!inv()[k]) e.currentTarget.disabled = true;
    }, p);
  }

  function bindTiles(p, q) {
    const slots = p.querySelector("#slots");
    const render = () => {
      slots.innerHTML = q.placed.map((ti, j) => `<button class="tile placed" data-j="${j}">${esc(q.tiles[ti])}</button>`).join("") || `<span class="soft small">Klepej na kousky ve správném pořadí</span>`;
      p.querySelectorAll("#tiles .tile").forEach(b => { b.disabled = q.placed.includes(+b.dataset.t); });
      slots.querySelectorAll(".placed").forEach(b => b.onclick = () => { if (battle.lock) return; q.placed.splice(+b.dataset.j); render(); });
      if (q.placed.length === q.seq.length) {
        const got = q.placed.map(ti => q.tiles[ti]).join(q.joiner);
        resolve(got === q.seq.join(q.joiner) ? "ok" : "no", got);
      }
    };
    q.render = render;
    p.querySelectorAll("#tiles .tile").forEach(b => b.onclick = () => { if (battle.lock || q.placed.includes(+b.dataset.t)) return; q.placed.push(+b.dataset.t); render(); });
    on("#undo", "click", () => { if (battle.lock) return; q.placed.pop(); render(); }, p);
    render();
  }
  // Empatie: odhalí další písmeno / kousek / chybné slovo
  function reveal(p, q) {
    if (q.seq) {
      let n = 0; while (n < q.placed.length && q.tiles[q.placed[n]] === q.seq[n]) n++;
      q.placed.splice(n);
      const ti = q.tiles.findIndex((t, i) => t === q.seq[n] && !q.placed.includes(i));
      if (ti < 0) return false;
      q.placed.push(ti); q.render(); return true;
    }
    if (q.mode === "fix" && q.step === 1) { p.querySelector(`.tok[data-i="${q.badI}"]`).classList.add("marked"); return true; }
    const input = p.querySelector("#ans"); if (!input) return false;
    const a = q.answers[0];
    let n = 0; while (n < input.value.length && n < a.length && input.value[n].toLowerCase() === a[n].toLowerCase()) n++;
    if (n >= a.length) return false;
    input.value = a.slice(0, n + 1); input.focus(); return true;
  }

  function gradeOnce(id, g) { const B = battle; if (!wordById(id) || B.graded[id]) return; B.graded[id] = 1; grade(id, g); }

  function resolve(res, given) {
    const B = battle; if (!B || B.lock) return;
    const f = B.foes[B.cur], m = monster(f.type), q = f.q;
    const w = B.exam ? B.plan[B.qi].w : (f.w || wordById(f.wid));
    const p = $app.querySelector("#bq"), now = performance.now();
    const ok = res === "ok" || res === "close";
    if (!B.exam && !ok && res !== "timeout" && B.uses.odvaha > 0 && !f.retried) {
      B.uses.odvaha--; f.retried = true; B.missed[f.wid] = 1; buzz("bad");
      p.querySelector("#skHint").textContent = "🛡️ Odvaha tě chrání. Zkus to znovu.";
      const input = p.querySelector("#ans"); if (input) { input.value = ""; input.focus(); }
      if (q.seq) { q.placed = []; q.render(); }
      return;
    }
    B.lock = true; B.deadline = 0;
    const answerText = q.mode === "fix" ? q.tokens.map((t, i) => i === q.badI ? `<b>${esc(q.answers[0] + q.rest)}</b>` : esc(t)).join(" ")
      : q.mode === "build" || q.mode === "speak" ? esc(q.answers[0]) : `<b>${esc(q.answers[0])}</b>`;
    let msg;
    if (B.exam) {
      const part = B.plan[B.qi].part;
      B.parts[part] = B.parts[part] || { ok: 0, n: 0 };
      if (res !== "skip") { B.parts[part].n++; if (ok) B.parts[part].ok++; }
      if (ok) { gradeOnce(f.wid, 3); f.hit = now + 150; B.lunge = now + 200; B.fx.push({ x: f.x, y: 20, t: now, c: "#f2c46d", txt: "✓" }); buzz("ok"); msg = res === "close" ? "Správně, jen drobný překlep. Správně se píše:" : "Správně!"; }
      else if (res === "skip") { msg = "Přeskočeno, do výsledku se nepočítá."; }
      else { gradeOnce(f.wid, 1); B.shake = now + 300; B.fx.push({ x: 120, y: 40, t: now, c: "#f08a8a", txt: "✗" }); buzz("bad"); msg = res === "timeout" ? "Čas vypršel." : "Tohle není ono."; if (given && q.mode !== "build" && q.mode !== "anagram") msg += q.opts ? ` Vybral jsi: „${esc(given)}“.` : ` Napsal jsi: „${esc(given)}“.`; }
      f.hp = Math.max(0, B.plan.length - B.qi - 1);
    } else if (ok) {
      B.streak++; B.best = Math.max(B.best, B.streak);
      const crit = B.streak >= (B.run && RUNX.has("anvil") ? 2 : 3) && res === "ok";
      f.hp = Math.max(0, f.hp - (crit ? 2 : 1)); f.hit = now + 150; B.lunge = now + 200;
      if (!practice) gradeOnce(f.wid, B.missed[f.wid] ? 1 : 3);
      if (!q.counted) { q.counted = 1; if (q.mode === "fix" || q.mode === "build" || (f.w && f.w.gap)) nodeBump("grammar"); if (q.mode === "dict") nodeBump("listen"); }
      B.xp += 3 + (crit ? 2 : 0);
      B.fx.push({ x: f.x, y: 30, t: now, c: "#f2c46d", txt: crit ? "KRIT!" : "-1" });
      buzz(crit ? "win" : "ok");
      if (f.hp <= 0) {
        f.state = "dead"; f.t = now; B.won++;
        if (!practice) {
          st().kills++; st().bestCombo = Math.max(st().bestCombo, B.streak);
          S.bestiary = S.bestiary || {}; S.bestiary[f.type] = (S.bestiary[f.type] || 0) + 1; save();
          if (Math.random() < 0.3) { const it = randomItem(); B.loot.push(it); B.fx.push({ x: f.x, y: 44, t: now + 200, c: "#5fd3a0", txt: ITEMS[it].icon }); }
        }
        msg = `${crit ? "Kritický zásah!" : "Zásah!"} ${m.cs} je poražen${m.fem ? "a" : ""}.`;
      } else {
        msg = crit ? "Kritický zásah!" : "Zásah!";
        f.prevMode = q.mode; f.q = null;
        if (f.wpool) { f.w = f.wpool[(f.wpool.indexOf(f.w) + 1) % f.wpool.length]; f.wid = f.w.id; }
      }
      if (res === "close") msg += " Skoro přesně, správně se píše:";
    } else {
      B.streak = 0;
      const dmg = res === "timeout" ? (m.tdmg || m.dmg) : m.dmg;
      B.hearts -= dmg; B.shake = now + 350;
      B.missed[f.wid] = 1; if (!practice) gradeOnce(f.wid, 1);
      B.fx.push({ x: 120, y: 46, t: now, c: "#f08a8a", txt: dmg > 1 ? "-❤❤" : "-❤" });
      buzz("bad");
      msg = res === "timeout" ? `Čas vypršel. ${m.cs} útočí!` : `${m.cs} tě zasáh${m.fem ? "la" : "l"}.`;
      if (given && q.mode !== "build" && q.mode !== "anagram") msg += q.opts ? ` Vybral jsi: „${esc(given)}“.` : ` Napsal jsi: „${esc(given)}“.`;
      f.prevMode = q.mode; f.q = null; f.retried = false;
    }
    if (q.mode !== "speak") speak(q.say || w.en);
    battleStats();
    const dead = !B.exam && B.hearts <= 0;
    p.querySelector("#ansArea").hidden = true;
    p.querySelectorAll(".tok").forEach(b => { b.disabled = true; });
    const after = p.querySelector("#after"); after.hidden = false;
    after.innerHTML = `<div class="feedback ${ok ? "ok" : res === "skip" ? "" : "no"}">${msg}
      <div class="fb-word">${answerText} ${speakBtn(q.say || w.en, false)}</div>${w.cs ? `<div class="soft small">${esc(w.en)} = ${esc(w.cs)}</div>` : ""}</div>
      <button class="primary big" id="cont">${dead ? "☠ Dál" : "Dál"}</button>`;
    bindSpeak(after);
    on("#cont", "click", () => {
      if (!battle) return;
      if (B.exam) { B.qi++; f.q = null; if (B.qi >= B.plan.length) return endBattle("exam"); return battleTurn(); }
      const list = alive();
      if (list.length) B.cur = B.foes.indexOf(list.find(x => B.foes.indexOf(x) > B.cur) || list[0]);
      battleTurn();
    }, p);
  }

  function examResult(B) {
    const keys = Object.keys(PART).filter(k => B.parts[k] && B.parts[k].n);
    const ok = keys.reduce((a, k) => a + B.parts[k].ok, 0), n = keys.reduce((a, k) => a + B.parts[k].n, 0);
    const total = n ? Math.round(ok / n * 100) : 0;
    const rows = keys.map(k => ({ k, pct: Math.round(B.parts[k].ok / B.parts[k].n * 100), ok: B.parts[k].ok, n: B.parts[k].n }));
    const pass = n > 0 && total >= 85 && rows.every(r => r.pct >= 70);
    return { total, rows, pass };
  }

  function endBattle(kind) {
    const B = battle; if (!B) return go("game");
    cancelAnimationFrame(B.raf);
    battle = null;
    const p = $app.querySelector("#bq");
    const tb = $app.querySelector("#tbar"); if (tb) tb.hidden = true;
    $app.querySelector("#flee").hidden = true;
    if (B.exam) {
      const n = B.exam, X = STORY.exam[n], E = EPS[n - 1], r = examRec(n);
      if (kind === "flee") return go("game");
      const res = examResult(B), today = todayKey();
      r.tries++; r.best = Math.max(r.best || 0, res.total);
      let story = X.fail, badge = false;
      if (res.pass) {
        if (!r.days.includes(today)) r.days.push(today);
        if (r.days.length >= 2) { badge = true; V().badges[E.badge.id] = today; story = X.win; }
        else story = X.flee;
      }
      save();
      addXp(res.pass ? (badge ? 100 : 40) : 10, res.pass ? "Zkouška složena!" : "Zkouška");
      buzz(res.pass ? "win" : "bad");
      p.innerHTML = `<div class="b-result">
        <div class="glyph">${badge ? E.badge.icon : res.pass ? "✦" : "☾"}</div>
        <h2>${badge ? "Odznak získán!" : res.pass ? "Zkouška složena!" : "Tentokrát ne"}</h2>
        <div class="exam-rows">${res.rows.map(x => `<div class="exam-row ${x.pct >= 70 ? "ok" : "no"}"><span>${PART[x.k]}</span><span>${x.ok}/${x.n}</span><b>${x.pct} %</b></div>`).join("")}
          <div class="exam-row total ${res.total >= 85 ? "ok" : "no"}"><span>Celkem</span><span></span><b>${res.total} %</b></div></div>
        <p class="soft small">${badge ? `${esc(E.badge.name)} je tvůj. Příběh pokračuje.` : res.pass ? (r.days.length === 1 ? "Teď ji slož ještě jednou, jiný den. Pak dostaneš odznak." : "") : "Potřebuješ 85 % celkem a aspoň 70 % v každé části. Nic jsi neztratil. Potrénuj slabší části a zkus to znovu."}</p>
        <button class="primary big" id="backRoom">Pokračovat</button></div>`;
      on("#backRoom", "click", () => { go("game"); setTimeout(() => dialog(story, () => { refreshQuest(); refreshHud(); }), 250); }, p);
      return;
    }
    const win = kind === "win", dead = kind === "dead";
    const rn = B.run && RUNX ? RUNX.afterBattle(kind, B) : null;
    if (win) B.xp += 5;
    if (win && !practice && !B.loot.length) B.loot.push(randomItem());
    if (dead) { if (!practice) { st().deaths = (st().deaths || 0) + 1; if (!rn) V().pos = curMap().start; save(); } }
    else { B.loot.forEach(it => giveItem(it)); if (B.xp) addXp(B.xp); }
    const deathLine = pick([["You fall into the dark...", "Padáš do tmy..."], ["The monsters are strong today.", "Příšery jsou dnes silné."], ["Rest. Then try again.", "Odpočiň si. Pak to zkus znovu."]]);
    p.innerHTML = `<div class="b-result ${dead ? "dead" : ""}">
      <div class="glyph">${win ? "✦" : dead ? "☠" : "☾"}</div>
      <h2>${win ? "Vítězství!" : dead ? "Padl jsi" : "Ustoupil jsi"}</h2>
      ${dead ? `<div class="taunt-line">„${esc(deathLine[0])}“ <span class="soft">${esc(deathLine[1])}</span></div>
        <p class="soft small">${practice ? "Byl to jen trénink, nic jsi neztratil." : rn ? "Vánice tě odnese zpátky na náměstí. Slova, hvězdy a krystaly ti zůstanou, jiskry, požehnání a předměty z výpravy se rozplynou." : `Probudíš se u vstupu. ${B.xp ? `Kořist a ${B.xp} XP z tohoto souboje se rozplynuly.` : "Kořist z tohoto souboje se rozplynula."} Slova ti zůstávají.`}</p>`
        : `<p class="soft small">${win ? (practice ? "Trénink hotový." : "Všechny příšery jsou poražené.") : "Příšery, které zůstaly, se vrátí."}</p>`}
      <div class="stats-row"><div><b>${dead ? 0 : "+" + B.xp}</b><small>XP</small></div><div><b>${B.won}/${B.foes.length}</b><small>poražených</small></div><div><b>×${B.best}</b><small>combo</small></div></div>
      ${B.loot.length && !dead ? `<div class="loot">${B.loot.map(itemLine).join("")}</div>` : ""}${rn && rn.html ? rn.html : ""}
      ${freePoints() && !dead ? `<button class="ghost" id="toSkills">🌳 Máš volný bod schopností</button>` : ""}
      <button class="primary big" id="backRoom">${dead ? "Probudit se" : rn && rn.label ? rn.label : B.topic ? "Zpět do Knihy kouzel" : B.train ? "Zpět ke stromu" : "Zpět na mapu"}</button></div>`;
    if (win) buzz("win"); else if (dead) buzz("bad");
    bindSpeak(p);
    on("#backRoom", "click", () => {
      if (rn && rn.dead) return RUNX.endRun("fall");
      go(B.topic ? "gram" : B.train ? "tree" : "game", B.topic || undefined);
      if (rn && rn.next) setTimeout(rn.next, 200);
    }, p);
    on("#toSkills", "click", () => go("skills"), p);
  }

  // ---------- Bestiář ----------
  screens.bestiary = () => {
    const seen = S.bestiary || {};
    h(`<section class="screen">${back("menu", "Menu")}<h1>Bestiář</h1>
      <p class="soft">Příšery z kraje kolem Oakvale. Místo kostek rozhoduje tvoje angličtina. Popisy jsou anglicky, překlad pod nimi.</p>
      <div class="bestiary">${D.bestiary.map(m => {
        const known = seen[m.id] || m.id === "rat";
        return `<div class="beast ${known ? "" : "unknown"}">
          <canvas class="beast-img" data-spr="${m.spr}" data-tint="${m.tint || ""}"></canvas>
          <div class="beast-body">
            <div><b>${known ? esc(m.cs) : "???"}</b> ${known ? `<i class="soft">${esc(m.en)}</i>` : ""} <span class="small soft">· epizoda ${m.ep}${m.boss ? " · boss" : ` · ${"♥".repeat(m.hp)}`}</span></div>
            ${known ? `<div class="beast-en">${esc(m.lore)} ${speakBtn(m.lore, false)}</div><div class="ex-cs">${esc(m.loreCs)}</div>
              <div class="small gold">⚔️ ${esc(m.tip)}</div>${m.boss ? "" : `<div class="small soft">Poraženo: ${seen[m.id] || 0}</div>`}` : `<div class="small soft">Ještě jsi ho nepotkal.</div>`}
          </div></div>`;
      }).join("")}</div>
      <p class="small soft">Typy příšer jsou z dokumentu System Reference Document 5.1 (Wizards of the Coast, licence CC BY 4.0). Popisy a příběh jsou vlastní.</p>
    </section>`);
    bindBack(); bindSpeak($app);
    $app.querySelectorAll(".beast-img").forEach(c => {
      const img = sprImg(c.dataset.spr, c.dataset.tint || null);
      const q = window.INK ? 2 : 1;
      c.width = 48 * q; c.height = 48 * q; const x = c.getContext("2d"); x.imageSmoothingEnabled = !!window.INK;
      const put = () => { x.clearRect(0, 0, c.width, c.height); if (c.closest(".unknown")) { x.filter = "brightness(0)"; x.globalAlpha = window.INK ? 0.3 : 1; } x.drawImage(img, 0, 0, c.width, c.height); };
      put(); if (img.inkReady) img.inkReady.then(put);
    });
  };

  // ---------- Dialogy příběhu (portréty postav) ----------
  function dialog(lines, done) {
    const box = document.getElementById("dialog"); if (!box || !lines || !lines.length) return done && done();
    let i = 0;
    function face(who) {
      const look = (STORY.faces || {})[who];
      if (look) return window.ART.charSprite(look, "down", 0);
      const spr = { rat: "ratking", goblin: "goblin" }[who];
      return spr ? window.spriteCanvas(spr) : null;
    }
    function show() {
      const l = lines[i], img = face(l.who), name = (STORY.names || {})[l.who] || "";
      box.hidden = false;
      box.innerHTML = `<div class="dlg">
        ${img ? `<canvas class="dlg-face" id="face"></canvas>` : ""}
        <div class="dlg-body">
          ${name ? `<div class="kicker">${esc(name)}</div>` : ""}
          ${l.en ? `<div class="dlg-en">${esc(l.en)} ${speakBtn(l.en, false)}</div><div class="dlg-cs">${esc(l.cs)}</div>` : `<div class="dlg-narr${l.brief ? " brief" : ""}">${esc(l.cs)}</div>`}
          <button class="primary" id="dlgNext">${i < lines.length - 1 ? "Dál ▸" : "Pokračovat"}</button>
        </div></div>`;
      if (img) {
        const c = box.querySelector("#face"), tall = img.height > img.width;
        const q = window.INK ? 2 : 1;
        c.width = 48 * q; c.height = (tall ? 72 : 48) * q;
        const x = c.getContext("2d"); x.imageSmoothingEnabled = !!window.INK;
        const put = () => { x.clearRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); };
        put(); if (img.inkReady) img.inkReady.then(put);
        if (tall) c.classList.add("tall");
      }
      bindSpeak(box);
      if (l.en) speak(l.en);
      box.querySelector("#dlgNext").onclick = () => { i++; if (i < lines.length) show(); else { box.hidden = true; done && done(); } };
    }
    show();
  }

  // ---------- Slovíčka (tarotová sbírka karet, otáčecí karta, FSRS dril) ----------
  let vocabFilter = "all";
  const DECK_LIST = () => window.WORD_DECKS || [];
  function masteryStars(c) {
    if (!c || !c.s) return 0;
    if (c.s < 1) return 1;
    if (c.s < 3) return 2;
    if (c.s < 7) return 3;
    if (c.s < 21) return 4;
    return 5;
  }
  function masteryLabel(c) {
    return ["Nové", "Učím se", "Rozpoznávám", "Znám docela", "Už to znáš", "Osvojeno"][masteryStars(c)];
  }
  function starsHtml(n) {
    return `<span class="stars">${"★".repeat(n)}<span class="off" style="opacity:.24;color:var(--ink)">${"★".repeat(5 - n)}</span></span>`;
  }
  function formatDue(c) {
    if (!c) return "neuloženo";
    const ms = c.due - Date.now();
    if (ms <= 0) return "teď";
    if (ms < 60 * 60000) return "za " + Math.max(1, Math.round(ms / 60000)) + " min";
    if (ms < DAY) return "za " + Math.round(ms / (60 * 60000)) + " hod";
    return "za " + Math.round(ms / DAY) + " d";
  }
  function fmtMnemo(txt) {
    return esc(txt).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
  }
  function cardArtHtml(w) {
    if (w.spr) return `<img src="sprites/animal_${esc(w.spr)}.png" alt="${esc(w.en)}">`;
    if (w.icon) return esc(w.icon);
    if (w.topic === "time") return "🕰️";
    if (w.layer === 1) return "🏮";
    if (w.layer === 2) return "🏛️";
    return "✦";
  }
  function deckBadgeName(w) {
    const dk = DECK_LIST().find(d => d.id === w.deck);
    if (dk) return dk.icon + " " + dk.name;
    if (w.topic === "time") return "🕰️ Čas";
    if (w.layer === 1) return "🏮 Hostinec";
    if (w.layer === 2) return "🏛️ Radnice";
    return "📘 Slovník";
  }
  function ensureCardSaved(w) {
    if (!w || S.cards[w.id]) return false;
    S.cards[w.id] = { first: Date.now(), due: Date.now() + 2 * 60000 };
    act(); save(); addXp(5, "Karta uložena!"); buzz("ok");
    return true;
  }
  function showAnimal(o) {
    const w = wordById(o.wordId);
    if (!w) return showObject(o);
    const isNew = ensureCardSaved(w);
    if (game) game.sync();
    refreshHud();
    speak(w.en);
    sheetMode = "card";
    openCardModal(w, {
      isNew,
      line: o.line,
      backTo: "game",
      onClose: () => { if (game) idleSheet(); }
    });
  }
  function openCardModal(w, opts) {
    opts = opts || {};
    document.querySelectorAll(".card-overlay").forEach(el => el.remove());
    let flipped = !!opts.startBack;
    const overlay = document.createElement("div");
    overlay.className = "card-overlay";
    document.body.appendChild(overlay);

    const close = () => {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      if (opts.onClose) opts.onClose();
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === " " && document.body.contains(overlay)) { e.preventDefault(); flipped = !flipped; render(); }
    };
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

    function render() {
      const c = S.cards[w.id];
      const st = masteryStars(c);
      const badge = opts.isNew ? "✦ Nová karta uložena!" : deckBadgeName(w);
      overlay.innerHTML = `<div class="flip-wrap">
        <div class="flip-card" id="modalCard" role="button" tabindex="0" aria-label="Otočit kartu">
          <div class="fc-badge">${esc(badge)}</div>
          ${!flipped ? `
            <div class="fc-art">${cardArtHtml(w)}</div>
            <div class="fc-en">${esc(w.en)}</div>
            ${w.sound ? `<div class="fc-sound">„${esc(w.sound)}“</div>` : ""}
            <div class="play-row">${speakBtn(w.en)}</div>
            ${opts.line ? `<div class="small soft">${esc(opts.line)}</div>` : ""}
            <div class="fc-mastery">${c ? `${starsHtml(st)} · ${masteryLabel(c)}` : "Karta ještě není ve Slovíčkách"}</div>
          ` : `
            <div class="fc-cs">${esc(w.cs)}</div>
            <div class="small soft">${esc(w.en)} ${speakBtn(w.en, false)}</div>
            ${(w.ipa || w.pron) ? `<div class="fc-pron">${w.ipa ? `<span>${esc(w.ipa)}</span>` : ""}${w.pron ? `<span>čte se: <b>${esc(w.pron)}</b></span>` : ""}</div>` : ""}
            <div class="fc-ex"><div>${esc(w.ex)} ${speakBtn(w.ex, false)}</div><small>${esc(w.exCs)}</small></div>
            ${w.mnemo ? `<div class="fc-mnemo">💡 ${fmtMnemo(w.mnemo)}</div>` : ""}
            <div class="fc-mastery">${c ? `${starsHtml(st)} · ${masteryLabel(c)} · další: ${formatDue(c)}` : "Ulož si kartu a procvičuj ji v drilu."}</div>
          `}
        </div>
      </div>
      <div class="flip-hint">Klepni na kartu a otoč ji (${flipped ? "přední strana" : "zadní strana"})</div>
      <div class="flip-actions">
        <button class="ghost" id="mcFlip">🔄 ${flipped ? "Přední strana" : "Otočit kartu"}</button>
        ${!c ? `<button class="primary" id="mcSave">+ Uložit do Slovíček</button>` : `<button class="primary" id="mcDrill">🎯 Procvičit hned</button>`}
        <button class="ghost small" id="mcClose">Zavřít</button>
      </div>`;
      bindSpeak(overlay);
      const cardEl = overlay.querySelector("#modalCard");
      cardEl.onclick = () => { flipped = !flipped; render(); };
      overlay.querySelector("#mcFlip").onclick = () => { flipped = !flipped; render(); };
      overlay.querySelector("#mcClose").onclick = close;
      const saveBtn = overlay.querySelector("#mcSave");
      if (saveBtn) saveBtn.onclick = () => { ensureCardSaved(w); opts.isNew = true; if (opts.onChange) opts.onChange(); render(); };
      const drillBtn = overlay.querySelector("#mcDrill");
      if (drillBtn) drillBtn.onclick = () => {
        const backTo = opts.backTo || (game ? "game" : "vocab");
        close();
        go("vocabDrill", { ids: [w.id], title: w.en, backTo });
      };
    }
    render();
  }

  function vocabWordsFor(filter) {
    const all = allWords();
    if (filter === "all") return all;
    if (filter === "due") return dueIds().map(wordById).filter(Boolean);
    if (filter === "l1") return all.filter(w => w.layer === 1);
    if (filter === "l2") return all.filter(w => w.layer === 2);
    if (filter === "time") return all.filter(w => w.topic === "time");
    return all.filter(w => w.deck === filter);
  }
  screens.vocab = (filterArg) => {
    if (typeof filterArg === "string") vocabFilter = filterArg;
    const all = allWords();
    const savedCount = all.filter(w => S.cards[w.id]).length;
    const masteredCount = all.filter(w => masteryStars(S.cards[w.id]) >= 4).length;
    const dueList = dueIds();
    const now = Date.now();
    const list = vocabWordsFor(vocabFilter);
    const dkObj = DECK_LIST().find(d => d.id === vocabFilter);

    const chips = [
      { id: "all", label: "Vše" },
      { id: "due", label: "K opakování", due: dueList.length }
    ].concat(DECK_LIST().map(d => ({ id: d.id, label: `${d.icon} ${d.name}` }))).concat([
      { id: "l1", label: "🏮 Hostinec" },
      { id: "l2", label: "🏛️ Radnice" },
      { id: "time", label: "🕰️ Čas" }
    ]);

    const dueInList = list.filter(w => S.cards[w.id] && S.cards[w.id].due <= now);
    const savedInList = list.filter(w => S.cards[w.id]);
    const collectibleInList = list.filter(w => w.layer === 0 && w.deck);
    const drillIds = (dueInList.length ? dueInList : savedInList.length ? savedInList : collectibleInList)
      .slice(0, 12).map(w => w.id);

    h(`<section class="screen vocab">
      ${back("menu", "Menu")}
      <h1>Slovíčka</h1>
      <div class="panel vocab-stats">
        <div><b>Objeveno ${savedCount} / ${all.length}</b><div class="small soft">Osvojeno (4–5★): ${masteredCount} · K opakování: ${dueList.length}</div></div>
        <button class="primary" id="startDrill" ${drillIds.length ? "" : "disabled"}>🎯 Drilovat (${drillIds.length})</button>
      </div>
      <div class="vocab-filters">${chips.map(ch => `<button class="vocab-chip ${vocabFilter === ch.id ? "on" : ""}" data-f="${ch.id}">${ch.label}${ch.due ? `<span class="due-dot">${ch.due}</span>` : ""}</button>`).join("")}</div>
      ${dkObj ? `<p class="small soft">${esc(dkObj.desc)}</p>` : ""}
      ${!list.length ? `<div class="panel"><p class="soft">Tady zatím žádná slovíčka nejsou.</p></div>` : `
        <div class="tarot-grid">${list.map((w, i) => {
          const c = S.cards[w.id];
          const isCollectible = w.layer === 0 && !!w.deck;
          const isDue = !!(c && c.due <= now);
          if (!c && !isCollectible) {
            return `<button class="tcard locked" data-wid="${esc(w.id)}" data-locked="1">
              <span class="tcard-num">${i + 1}</span>
              <div class="tcard-art">?</div>
              <div class="tcard-en">objev ve světě</div>
            </button>`;
          }
          if (!c && isCollectible) {
            return `<button class="tcard locked" data-wid="${esc(w.id)}">
              <span class="tcard-num">${i + 1}</span>
              <div class="tcard-art">${cardArtHtml(w)}</div>
              <div class="tcard-en">${esc(w.en)}</div>
              <div class="small" style="font-size:.7rem;color:#c9bda5">klepni a ulož</div>
            </button>`;
          }
          const st = masteryStars(c);
          return `<button class="tcard" data-wid="${esc(w.id)}">
            <span class="tcard-num">${i + 1}</span>
            ${isDue ? `<span class="tcard-due" title="K opakování">!</span>` : ""}
            <div class="tcard-art">${cardArtHtml(w)}</div>
            <div class="tcard-en">${esc(w.en)}</div>
            <div class="tcard-stars">${"★".repeat(st)}<span class="off">${"★".repeat(5 - st)}</span></div>
          </button>`;
        }).join("")}</div>
      `}
    </section>`);
    bindBack();
    on(".vocab-chip", "click", e => screens.vocab(e.currentTarget.dataset.f));
    on("#startDrill", "click", () => {
      if (!drillIds.length) return;
      const chip = chips.find(ch => ch.id === vocabFilter);
      go("vocabDrill", { ids: shuffle(drillIds), title: chip ? chip.label : "Slovíčka", backTo: "vocab", filter: vocabFilter });
    });
    on(".tcard", "click", e => {
      const btn = e.currentTarget;
      if (btn.dataset.locked) return toast("Tohle slovíčko najdeš při průzkumu světa.");
      const w = wordById(btn.dataset.wid);
      if (!w) return;
      speak(w.en);
      openCardModal(w, { backTo: "vocab", onChange: () => screens.vocab(vocabFilter) });
    });
  };

  screens.vocabDrill = (cfg) => {
    cfg = cfg || {};
    const initIds = (cfg.ids || []).filter(wordById);
    const backTo = cfg.backTo || "vocab";
    if (!initIds.length) { toast("Žádné karty k procvičení."); return go(backTo); }
    let queue = initIds.slice(), done = 0, again = 0, flipped = false;

    function render() {
      if (!queue.length) {
        buzz("win");
        h(`<section class="screen">
          ${back(backTo, backTo === "game" ? "Zpět do hry" : "Slovíčka")}
          <h1>Dril hotový!</h1>
          <div class="panel" style="text-align:center">
            <div style="font-size:3rem">🃏</div>
            <h2>${esc(cfg.title || "Slovíčka")}</h2>
            <p>Zvládnuto karet: <b>${done}</b>${again ? ` · K dalšímu zopakování: <b>${again}</b>` : ""}</p>
            <div class="two" style="margin-top:14px">
              <button class="primary" id="drillAgain">🔄 Drilovat znovu</button>
              <button class="ghost" id="drillDone">← Hotovo</button>
            </div>
          </div>
        </section>`);
        bindBack();
        on("#drillAgain", "click", () => { queue = shuffle(initIds); done = 0; again = 0; flipped = false; render(); });
        on("#drillDone", "click", () => go(backTo, cfg.filter));
        return;
      }
      const w = wordById(queue[0]);
      const c = S.cards[w.id];
      const st = masteryStars(c);
      h(`<section class="screen" style="display:flex;flex-direction:column;align-items:center">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          ${back(backTo, backTo === "game" ? "Zpět do hry" : "Slovíčka")}
          <span class="soft small">${esc(cfg.title || "Dril")} · zbývá ${queue.length}</span>
        </div>
        <div class="flip-wrap" style="margin-top:14px">
          <div class="flip-card" id="drillCard" role="button" tabindex="0">
            <div class="fc-badge">${done + 1} / ${done + queue.length}</div>
            ${!flipped ? `
              <div class="fc-art">${cardArtHtml(w)}</div>
              <div class="fc-en">${esc(w.en)}</div>
              ${w.sound ? `<div class="fc-sound">„${esc(w.sound)}“</div>` : ""}
              <div class="play-row">${speakBtn(w.en)}</div>
              <div class="fc-mastery">${c ? `${starsHtml(st)} · ${masteryLabel(c)}` : "Nová karta"}</div>
            ` : `
              <div class="fc-cs">${esc(w.cs)}</div>
              <div class="small soft">${esc(w.en)} ${speakBtn(w.en, false)}</div>
              ${(w.ipa || w.pron) ? `<div class="fc-pron">${w.ipa ? `<span>${esc(w.ipa)}</span>` : ""}${w.pron ? `<span>čte se: <b>${esc(w.pron)}</b></span>` : ""}</div>` : ""}
              <div class="fc-ex"><div>${esc(w.ex)} ${speakBtn(w.ex, false)}</div><small>${esc(w.exCs)}</small></div>
              ${w.mnemo ? `<div class="fc-mnemo">💡 ${fmtMnemo(w.mnemo)}</div>` : ""}
              <div class="fc-mastery">${c ? `${starsHtml(st)} · ${masteryLabel(c)}` : "Nová karta"}</div>
            `}
          </div>
        </div>
        <div class="flip-hint" style="margin-top:10px">${flipped ? "Jak dobře jsi to věděl?" : "Klepni na kartu a odhal význam"}</div>
        <div class="flip-actions" style="margin-top:10px">
          ${!flipped
            ? `<button class="primary" id="showAns">Ukázat odpověď</button>`
            : `<button class="ghost" id="btnAgain">✗ Ještě ne</button><button class="primary" id="btnGood">✓ Věděl jsem</button>`}
        </div>
      </section>`);
      bindBack();
      bindSpeak($app);
      if (!flipped) speak(w.en);
      on("#drillCard", "click", () => { if (!flipped) { flipped = true; render(); } else { flipped = false; render(); } });
      on("#showAns", "click", () => { flipped = true; render(); });
      on("#btnAgain", "click", () => {
        grade(w.id, 1); act(); buzz("bad");
        again++;
        const id = queue.shift();
        queue.push(id);
        flipped = false; render();
      });
      on("#btnGood", "click", () => {
        grade(w.id, 3); act(); buzz("ok"); addXp(3);
        done++;
        queue.shift();
        flipped = false; render();
      });
    }
    render();
  };

  // ---------- Menu ----------
  screens.menu = () => {
    const lv = level(), ep = EPS[epNow() - 1];
    const allW = allWords(), savedW = allW.filter(w => S.cards[w.id]).length, dueW = dueIds().length;
    h(`<section class="screen menu">
      ${back("game", "Zpět do hry")}
      <h1>Menu</h1>
      <div class="panel"><b>Úroveň ${lv.lvl} · ${lv.title}</b><span class="soft">${S.xp} XP${S.meta ? ` · ${S.meta.crystals} 💎` : ""} · epizoda ${ep.n}: ${esc(ep.title)}</span></div>
      <div class="list">
        <button class="list-item" data-go="vocab"><b>🃏 Slovíčka</b><small>Sbírka karet (${savedW}/${allW.length})${dueW ? ` · K opakování: ${dueW}` : " · zvířata, kuchyně, zahrada, dílna, byt"}</small></button>
        <button class="list-item" data-go="tree"><b>🌳 Strom dovedností</b><small>Epizody, uzly, zkoušky a odznaky</small></button>
        <button class="list-item" data-go="book"><b>📘 Kniha kouzel</b><small>Gramatika jako myšlenkové mapy</small></button>
        <button class="list-item" data-go="puzzles"><b>🧩 Sbírka hádanek</b><small>Všechny jazykové hádanky na trénink</small></button>
        <button class="list-item" data-go="skills"><b>⚔️ Schopnosti hrdiny</b><small>${freePoints() ? "Volné body: " + freePoints() : "Empatie, Vhled, Odvaha…"}</small></button>
        <button class="list-item" data-go="bag"><b>🎒 Batoh</b><small>Předměty a odznaky</small></button>
        <button class="list-item" data-go="bestiary"><b>👹 Bestiář</b><small>Příšery a jak je porazit</small></button>
        <button class="list-item" data-go="board"><b>📜 Vývěska</b><small>Prosby lidí z Oakvale</small></button>
        <button class="list-item" data-go="read"><b>📖 Svitky</b><small>Texty s překladem (${S.textsRead.length}/${D.texts.length})</small></button>
        <button class="list-item" data-go="stats"><b>📈 Pokrok</b><small>Slova, dny, graf</small></button>
        <button class="list-item" data-go="settings"><b>⚙️ Nastavení</b><small>Vibrace, zvuk, čas v boji, záloha</small></button>
      </div>
    </section>`);
    bindBack();
    on("[data-go]", "click", e => go(e.currentTarget.dataset.go));
  };

  // ---------- Svitky (čtení s překladem) ----------
  screens.read = () => {
    h(`<section class="screen">${back("menu", "Menu")}<h1>Svitky</h1>
      <p class="soft">Svitky najdeš ve světě. Tady si je můžeš přečíst znovu.</p>
      <div class="list">${D.texts.map(t => {
        const open = t.layer <= epNow() || S.textsRead.includes(t.id), done = S.textsRead.includes(t.id);
        return `<button class="list-item" data-text="${t.id}" ${open ? "" : "disabled"}><b>${esc(t.titleEn)}</b><small>${esc(t.title)}${done ? " · přečteno ✓" : ""}${open ? "" : " · zatím neobjeveno"}</small></button>`;
      }).join("")}</div>
    </section>`);
    bindBack();
    on("[data-text]", "click", e => go("text", e.currentTarget.dataset.text));
  };

  function wordSpans(sentence) {
    return sentence.split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const clean = tok.replace(/[^A-Za-z'’-]/g, "");
      return clean ? `<span class="w" data-w="${esc(clean.toLowerCase())}">${esc(tok)}</span>` : esc(tok);
    }).join("");
  }
  function lookup(t, word) {
    if ((t.glossary || {})[word]) return t.glossary[word];
    const hit = allWords().find(w => { const b = w.en.toLowerCase().replace(/^to /, "").replace(/[.?!]$/, ""); return [b, b + "s", b + "ed", b + "ing"].includes(word); });
    return hit ? hit.cs : null;
  }
  screens.text = (id) => {
    const t = D.texts.find(x => x.id === id);
    if (!t) return go("game");
    const mode = S.settings.reading;
    const body = mode === "side"
      ? `<div class="side">${t.sentences.map(([en, cs]) => `<div class="en">${wordSpans(en)}</div><div class="cs">${esc(cs)}</div>`).join("")}</div>`
      : `<div class="under ${mode === "after" ? "hide-cs" : ""}">${t.sentences.map(([en, cs], i) => `<p class="pair" data-i="${i}"><span class="en">${wordSpans(en)}</span><span class="cs">${esc(cs)}</span></p>`).join("")}</div>`;
    h(`<section class="screen text">
      ${back("game", "Zpět do hry")}
      <div class="kicker">📜 Svitek</div>
      <h1>${esc(t.titleEn)}</h1><div class="soft">${esc(t.title)}</div>
      <div class="seg" role="group" aria-label="Zobrazení překladu">
        ${[["under", "Pod sebou"], ["side", "Vedle sebe"], ["after", "Až potom"]].map(([k, l]) => `<button data-mode="${k}" class="${k === mode ? "on" : ""}">${l}</button>`).join("")}
      </div>
      <div class="play-row">${speakBtn(t.sentences.map(s => s[0]).join(" "))}<span class="soft">celý text</span></div>
      ${mode === "after" ? `<p class="hint">Klepni na větu a odkryješ překlad.</p>` : ""}
      ${body}
      <div id="pop" class="pop" hidden></div>
      <button class="primary big" id="doneRead">${S.textsRead.includes(t.id) ? "Přečteno znovu" : "Přečteno (+15 XP)"}</button>
    </section>`);
    bindSpeak(); bindBack();
    on("[data-mode]", "click", e => { S.settings.reading = e.currentTarget.dataset.mode; save(); screens.text(id); });
    on(".hide-cs .pair", "click", e => e.currentTarget.classList.toggle("reveal"));
    on(".w", "click", e => {
      e.stopPropagation();
      const word = e.currentTarget.dataset.w, cs = lookup(t, word), pop = $app.querySelector("#pop");
      pop.hidden = false;
      pop.innerHTML = `<b>${esc(word)}</b> ${speakBtn(word)}<div>${cs ? esc(cs) : "Tohle slovo zatím ve slovníku nemám."}</div>
        ${cs && !allWords().some(w => w.en.toLowerCase().replace(/^to /, "") === word) ? `<button class="ghost small" id="addw">+ přidat do opakování</button>` : ""}
        <button class="icon-btn close" id="popx" aria-label="Zavřít">✕</button>`;
      bindSpeak(pop); speak(word);
      on("#popx", "click", () => { pop.hidden = true; });
      on("#addw", "click", () => {
        const sent = t.sentences.find(s => s[0].toLowerCase().includes(word)) || t.sentences[0];
        const nid = "c_" + word + "_" + Date.now();
        S.custom.push({ id: nid, layer: t.layer, en: word, cs, ex: sent[0], exCs: sent[1] });
        S.cards[nid] = { first: Date.now(), due: Date.now() + 2 * 60000 };
        save(); toast("Přidáno. Vrátí se jako příšera."); pop.hidden = true;
      });
    });
    on("#doneRead", "click", () => {
      act();
      if (!S.textsRead.includes(t.id)) { S.textsRead.push(t.id); save(); buzz("win"); addXp(15, "Svitek přečten!"); }
      else addXp(3);
      go("game");
    });
  };

  // ---------- Pokrok ----------
  screens.stats = () => {
    let fresh = 0, learning = 0, known = 0;
    allWords().forEach(w => { const c = S.cards[w.id]; if (!c || !c.s) fresh++; else if (c.s >= 7) known++; else learning++; });
    const days = [];
    for (let i = 29; i >= 0; i--) { const k = todayKey(Date.now() - i * DAY); days.push({ k, xp: (S.days[k] && S.days[k].xp) || 0 }); }
    const max = Math.max(20, ...days.map(d => d.xp));
    const activeTotal = Object.keys(S.days).filter(k => S.days[k].n > 0).length;
    const wk = weekDays();
    h(`<section class="screen stats">${back("menu", "Menu")}<h1>Pokrok</h1>
      <div class="stats-row"><div><b>${known}</b><small>umím</small></div><div><b>${learning}</b><small>učím se</small></div><div><b>${fresh}</b><small>neobjeveno</small></div></div>
      <div class="week"><div class="week-head"><span>Tento týden</span><span>${wk.filter(d => d.done).length} / ${WEEK_GOAL} dní</span></div>
        <div class="dots">${wk.map(d => `<div class="dot ${d.done ? "done" : ""} ${d.today ? "today" : ""}"><b>${d.done ? "●" : "○"}</b><small>${d.label}</small></div>`).join("")}</div></div>
      <div class="panel"><div class="kicker">XP za posledních 30 dní</div>
        <div class="chart">${days.map(d => `<i title="${d.k}: ${d.xp} XP" style="height:${Math.round(d.xp / max * 100)}%"></i>`).join("")}</div>
        <div class="chart-axis"><span>před 30 dny</span><span>dnes</span></div></div>
      <div class="panel">
        <p><b>${activeTotal}</b> dní celkem s angličtinou (nemusí jít po sobě).</p>
        <p>Přečtené svitky: <b>${S.textsRead.length} / ${D.texts.length}</b></p>
        <p>„Umím“ znamená, že si slovo pamatuješ aspoň týden.</p>
      </div>
    </section>`);
    bindBack();
  };

  // ---------- Nastavení ----------
  screens.settings = () => {
    const st = S.settings, paused = S.pausedUntil > Date.now();
    h(`<section class="screen settings">${back("menu", "Menu")}<h1>Nastavení</h1>
      <div class="panel">
        <label>Vibrace: <b id="vibName">${VIB_NAMES[st.vib]}</b></label>
        <input type="range" min="0" max="5" step="1" value="${st.vib}" id="vib" aria-label="Síla vibrací">
        <label class="row"><span>Zvuky</span><input type="checkbox" id="snd" ${st.sound ? "checked" : ""}></label>
      </div>
      <div class="panel">
        <label>Čas na odpověď v boji</label>
        <div class="seg">${TIMER.map((t, i) => `<button data-timer="${i}" class="${i === timerLevel() ? "on" : ""}">${t.n}</button>`).join("")}</div>
        <p class="soft small">Klidně = o 60 % víc času. Vypnuto = bez časovače, příšery útočí jen při chybě.</p>
      </div>
      <div class="panel">
        <label>Nových slov denně (doporučení)</label>
        <div class="seg">${[3, 4, 5].map(n => `<button data-new="${n}" class="${n === st.newPerDay ? "on" : ""}">${n}</button>`).join("")}</div>
        <label class="row"><span>Připomínka</span><input type="time" id="rem" value="${st.reminder}"></label>
        <p class="soft small">Denní připomínky zapneme v další verzi.</p>
      </div>
      <div class="panel">
        <label>🗣️ Hlas</label>
        <div class="seg">${[["rec", "Nahraný britský (lepší)"], ["tts", "Hlas telefonu"]].map(([k, l]) => `<button data-voice="${k}" class="${(S.settings.voice || "rec") === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <p class="soft small">Nahraný hlas zní přirozeně u slov, vět, dialogů a svitků. Ostatní věty čte hlas telefonu.</p>
      </div>
      <div class="panel">
        <label>🔇 Tichý režim (teď nemůžu poslouchat)</label>
        <div class="seg">${[["0", "Vypnuto"], ["2", "2 hodiny"], ["24", "Do zítra"]].map(([k, l]) => `<button data-quiet="${k}" class="${(k === "0") === !quiet() && (k === "0" || ((S.settings.quietUntil - Date.now()) > 3 * 3600000) === (k === "24")) ? "on" : ""}">${l}</button>`).join("")}</div>
        <p class="soft small">V tichém režimu nehraje zvuk, příšery nedávají diktát a zkouška počká. Uzel Poslech potrénuješ, až budeš moct poslouchat.</p>
      </div>
      <div class="panel">
        <label>Pauza</label>
        <p class="soft small">${paused ? "Pauza běží do " + new Date(S.pausedUntil).toLocaleDateString("cs-CZ") + "." : "Ztlumí připomínky. Progres zůstane."}</p>
        ${paused ? `<button class="ghost" id="unpause">Zrušit pauzu</button>` : `<div class="seg"><button data-pause="3">3 dny</button><button data-pause="7">7 dní</button></div>`}
      </div>
      <div class="panel">
        <label>Záloha</label>
        <p class="soft small">Progres je uložený jen v tomhle telefonu. Občas si stáhni zálohu.</p>
        <div class="two"><button class="ghost" id="exp">Stáhnout zálohu</button><button class="ghost" id="imp">Nahrát zálohu</button></div>
        <input type="file" id="impFile" accept="application/json" hidden>
      </div>
      <button class="link-danger" id="reset">Smazat všechen progres</button>
      <p class="soft small center">Do hloubi duše · verze 3.3 (nahraný hlas)</p>
    </section>`);
    bindBack();
    on("#vib", "input", e => { st.vib = +e.target.value; $app.querySelector("#vibName").textContent = VIB_NAMES[st.vib]; save(); buzz("ok"); });
    on("#snd", "change", e => { st.sound = e.target.checked; save(); });
    on("[data-quiet]", "click", e => { const hh = +e.currentTarget.dataset.quiet; S.settings.quietUntil = hh ? Date.now() + hh * 3600000 : 0; save(); screens.settings(); });
    on("[data-voice]", "click", e => { S.settings.voice = e.currentTarget.dataset.voice; save(); speak("Breathe slowly and stay calm."); screens.settings(); });
    on("[data-timer]", "click", e => { st.timer = +e.currentTarget.dataset.timer; save(); screens.settings(); });
    on("[data-new]", "click", e => { st.newPerDay = +e.currentTarget.dataset.new; save(); screens.settings(); });
    on("#rem", "change", e => { st.reminder = e.target.value; save(); });
    on("[data-pause]", "click", e => { S.pausedUntil = Date.now() + (+e.currentTarget.dataset.pause) * DAY; save(); screens.settings(); });
    on("#unpause", "click", () => { S.pausedUntil = 0; save(); screens.settings(); });
    on("#exp", "click", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
      a.download = "duse-zaloha-" + todayKey() + ".json"; a.click();
    });
    on("#imp", "click", () => $app.querySelector("#impFile").click());
    on("#impFile", "change", e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(txt => { const d = JSON.parse(txt); if (!d || typeof d.xp !== "number") throw new Error(); localStorage.setItem(KEY, txt); S = load(); toast("Záloha nahrána"); go("game"); })
        .catch(() => toast("Tohle není platná záloha"));
    });
    on("#reset", "click", () => { if (confirm("Opravdu smazat všechen progres? Nejde to vrátit.")) { localStorage.removeItem(KEY); S = load(); go("game"); } });
  };

  // ---------- Offline ----------
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  // ---------- Roguelite výpravy (run.js) ----------
  if (window.RUN) {
    RUNX = window.RUN.install({
      S: () => S, save, V, M, EPS, go, screens, h, on, esc, back, bindBack, bindSpeak, speakBtn, speak, toast, buzz, dialog, refreshQuest, refreshHud, curMap,
      wordById, dueIds, epNow, epWords, grade, learnWord, shuffle, skill, randomItem, giveItem, itemLine, checkTyped, coreEn, examReady, examRec, hasBadge, todayKey, bossAt,
      battle: (cfg) => { act(); practice = false; go("battle", cfg); }, quiet, addXp,
      sheet: (html) => { const p = document.getElementById("sheet"); sheetMode = "object"; p.innerHTML = html; return p; },
      idle: () => idleSheet(),
      ambush: (msg) => { buzz("bad"); toast(msg); const el = document.getElementById("stage"); if (el) el.classList.add("ambush"); }
    });
    RUNX.boot();
  }

  window.__duse = { get RUNX() { return RUNX; }, get state() { return S; }, go, get game() { return game; }, nextStep, riddleState, get battle() { return battle; }, makeError, checkTyped, V, travel, nodes, epNow, examPlan, examReady, monsterType, speechScore, makeGrid, puzzleDone, drillWords, resolve: (r, g) => resolve(r, g) };
  go("game");
})();
