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
    if (S.settings.sound) tone(kind);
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
  function speak(text, slow) {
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
    const per = Math.max(4, Math.floor(total / 4));
    const unlocked = Math.min(RIDDLES_NEEDED, Math.floor(found / per));
    const active = solved < unlocked ? m.riddles[v.order[mid][solved]] : null;
    return { solved, active, nextAt: (solved + 1) * per, found };
  }
  const mapDone = (mid) => mapNew(M[mid]) === 0 && (V().solved[mid] || 0) >= RIDDLES_NEEDED;

  // Strom dovedností: 5 uzlů v každé epizodě
  const NODES = [
    { id: "words", name: "Slova", icon: "🔤", how: "Objev všechna slova epizody a každé aspoň jednou poraz jako příšeru." },
    { id: "grammar", name: "Gramatika", icon: "🧩", how: "Slož větu (Kostlivec) nebo oprav chybu ve větě (Mimik). 10 správných odpovědí." },
    { id: "listen", name: "Poslech", icon: "👂", how: "Napiš správně, co slyšíš (Bludička). 10 správných diktátů." },
    { id: "read", name: "Čtení", icon: "📜", how: "Přečti si svitek epizody." },
    { id: "speak", name: "Mluvení", icon: "🎤", how: "Přečti nahlas do mikrofonu 5 vět." }
  ];
  const GOALS = { grammar: 10, listen: 10, speak: 5 };
  const prac = (n) => (V().prac[n] = Object.assign({ grammar: 0, listen: 0, speak: 0 }, V().prac[n] || {}));
  const canSpeak = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const okReps = (id) => { const c = S.cards[id]; return c ? (c.reps || 0) - (c.lapses || 0) : 0; };
  function nodes(n) {
    const e = EPS[n - 1], ws = epWords(n), p = prac(n);
    const learned = ws.filter(id => okReps(id) >= 1).length, read = !!(e.text && S.textsRead.includes(e.text));
    const cnt = (k) => ({ have: Math.min(p[k], GOALS[k]), goal: GOALS[k], txt: `${Math.min(p[k], GOALS[k])}/${GOALS[k]}` });
    return {
      words: { have: learned, goal: ws.length, txt: `${learned}/${ws.length}` },
      grammar: cnt("grammar"), listen: cnt("listen"),
      read: { have: read ? 1 : 0, goal: 1, txt: read ? "přečteno" : "nepřečteno" },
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
    const pool = D.bestiary.filter(m => !m.boss && m.ep <= ep && m.modes.some(md => MODE_OK[md](w)));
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
  function examStep(n, objId) {
    const r = examRec(n);
    if (!examReady(n)) return { icon: "🌳", text: "Upevni všech 5 uzlů stromu dovedností (🌳 nahoře). Pak tě čeká finální zkouška.", hl: null };
    if (r.days.includes(todayKey())) return { icon: "🌙", text: "Dnes máš zkoušku složenou. Podruhé ji slož jiný den, pak dostaneš odznak.", hl: null };
    return { icon: "👑", text: r.days.length ? "Finální zkouška podruhé. Dojdi k bossovi." : "Jsi připravený na finální zkoušku epizody. Dojdi k bossovi.", hl: { obj: objId } };
  }
  function nextStep() {
    const v = V(), m = curMap(), ep = epNow();
    const mons = shadowIds();
    if (mons.length) return { icon: "⚔️", text: `Příšery ze slov k opakování: ${mons.length}. Klepni na ně.`, hl: { mon: mons[0] } };
    const rs = riddleState(m.id);
    if (rs.active) return { icon: "🗝️", text: "Hádanka: " + rs.active.en, riddle: rs.active, hl: null };
    if (mapNew(m)) {
      const o = m.objects.find(x => (x.words || []).some(w => wordById(w) && !S.cards[w]));
      const extra = newToday() >= S.settings.newPerDay ? " (dnešní dávku máš, dál jen když chceš)" : "";
      return { icon: "✦", text: `Objev slova ve věcech s jiskrou: zbývá ${mapNew(m)}${extra}`, hl: { obj: o.id } };
    }
    const chest = (m.objects || []).find(o => o.chest);
    if (chest && S.chestDay !== todayKey()) return { icon: "🎁", text: "V truhle na tebe něco čeká.", hl: { obj: chest.id } };
    if (ep === 1 && !hasBadge("b1")) {
      if (m.id === "inn") {
        if (v.flags.cellarOpen) return { icon: "🕳️", text: "Sejdi padacími dveřmi do sklepa za Krysím králem.", hl: { obj: "trapdoor" } };
        if (mapDone("inn")) return { icon: "🕳️", text: "Ze sklepa se ozývá škrábání. Klepni na padací dveře.", hl: { obj: "trapdoor" } };
        return { icon: "🗝️", text: `Další hádanka od Elin se objeví po ${rs.nextAt} objevených slovech (máš ${rs.found}).`, hl: null };
      }
      if (m.id === "cellar") return examStep(1, "hole");
      return { icon: "🍺", text: "Tvůj příběh teď pokračuje v hostinci U Ospalé lišky.", hl: { obj: m.id === "town" ? "innDoor" : m.id === "world" ? "wOak" : null } };
    }
    if (ep === 2 && !hasBadge("b2")) {
      if (m.id === "guild") {
        if (!mapDone("guild")) return { icon: "🗝️", text: `Další hádanka od Elin se objeví po ${rs.nextAt} objevených slovech (máš ${rs.found}).`, hl: null };
        return examStep(2, "elin2");
      }
      if (m.id === "town") return { icon: "🏛️", text: "Elin tě čeká v Cechu léčitelů (modrá střecha).", hl: { obj: "guildDoor" } };
      if (m.id === "world") return { icon: "🏘️", text: "Vrať se do Oakvale, do Cechu léčitelů.", hl: { obj: "wOak" } };
      return { icon: "🚪", text: "Elin tě čeká v Cechu léčitelů. Vyjdi ven do města.", hl: null };
    }
    return { icon: "✓", text: epDoneAll() ? "Další epizoda se teprve píše. Zatím opakuj slova, čti svitky a mluv." : "Tady je hotovo. Příšery se vrátí, až budou slova potřebovat zopakovat.", hl: null };
  }

  // ---------- Pomocné UI ----------
  function h(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  function on(sel, ev, fn, root) { (root || $app).querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  const speakBtn = (text, slow = true) => `<button class="icon-btn speak" data-say="${esc(text)}" aria-label="Přehrát výslovnost">🔊</button>${slow ? `<button class="icon-btn speak slow" data-say="${esc(text)}" data-slow="1" aria-label="Přehrát pomalu">🐢</button>` : ""}`;
  function bindSpeak(root) { on("[data-say]", "click", e => { e.stopPropagation(); speak(e.currentTarget.dataset.say, !!e.currentTarget.dataset.slow); }, root); }
  const back = (to, label) => `<button class="back" data-back="${to}">← ${label}</button>`;
  function bindBack() { on("[data-back]", "click", e => go(e.currentTarget.dataset.back)); }

  const screens = {};
  function go(name, arg) { if (game) { game.destroy(); game = null; } (screens[name] || screens.game)(arg); }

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
    h(`<section class="screen fit play">
      <header id="hud" class="hud2">
        <div class="hud-place"><b>${esc(m.name)}</b><small>${esc(m.sub || "")}</small></div>
        <div class="hud-lv"><span class="hud-lvl"></span><div class="bar"><i></i></div></div>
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
    refreshHud();
    const stage = $app.querySelector("#stage"), sheet = $app.querySelector("#sheet"), dlg = $app.querySelector("#dialog");
    const measure = () => { const H = stage.offsetHeight || 1; coverK = Math.min(0.62, Math.max(dlg.hidden ? 0 : dlg.offsetHeight, sheet.offsetHeight) / H); };
    if (window.ResizeObserver) { const ro = new ResizeObserver(measure); [stage, sheet, dlg].forEach(x => ro.observe(x)); }
    new MutationObserver(measure).observe(dlg, { attributes: true, attributeFilter: ["hidden"] });
    const start = v.pos && v.posMap === m.id ? v.pos : m.start;
    game = window.createWorld($app.querySelector("#worldCanvas"), m, {
      start, dir: v.dir || "up", hero: "hero",
      monsters: shadowIds,
      monsterSprite: (wid) => monster(monsterType(wid)).spr,
      isNew: (w) => !!wordById(w) && !S.cards[w],
      highlight: () => nextStep().hl,
      cover: () => coverK,
      onObject: (o) => onObject(o),
      onMonster: (wid) => startBattle(wid),
      onStep: (x, y) => onStep(x, y)
    });
    idleSheet();
    measure();
    storyOnEnter(m);
  };
  // příšery se objevují i během hraní
  setInterval(() => { if (game && !battle) { game.sync(); refreshQuest(); refreshHud(); } }, 15000);

  function storyOnEnter(m) {
    const v = V();
    if (!v.seen.intro) {
      v.seen.intro = 1; save();
      const lines = (S.story && S.story.seen && Object.keys(S.story.seen).length ? [{ who: "narrator", cs: "Verze 3: nový příběh a nový svět. Tvoje objevená slova, XP, předměty a schopnosti zůstaly." }] : []).concat(STORY.intro);
      return dialog(lines, refreshQuest);
    }
    if (m.id === "guild" && !v.seen.guild) { v.seen.guild = 1; save(); return dialog(STORY.guildIntro, refreshQuest); }
    if (m.id === "cellar" && !v.seen.cellar) { v.seen.cellar = 1; save(); return dialog([{ who: "narrator", cs: "Ve sklepě je tma. Slyšíš pištění. Někde vzadu svítí dvě žluté oči." }], refreshQuest); }
  }

  function idleSheet() {
    const p = document.getElementById("sheet"); if (!p) return;
    sheetMode = "idle";
    const st = nextStep(), m = curMap();
    let extra = "";
    if (st.riddle) {
      const giver = (m.objects || []).find(o => o.id === m.riddleGiver);
      extra = `<div class="riddle"><span>${esc(st.riddle.en)}</span> ${speakBtn(st.riddle.en)}</div>
        ${skill("vhled") ? `<div class="ex-cs">👁️ ${esc(st.riddle.cs)}</div>` : `<button class="ghost small" id="hint">Překlad</button><div id="hintText" class="ex-cs" hidden>${esc(st.riddle.cs)}</div>`}
        <div class="soft small">Hádanka ${riddleState(m.id).solved + 1}/${RIDDLES_NEEDED}${giver ? " od " + esc(giver.en) : ""}: dojdi k věci, která je odpovědí.</div>`;
    }
    p.innerHTML = `<div class="q2"><span class="q-icon">${st.icon}</span><span class="q-text">${esc(st.riddle ? "Hádanka" : st.text)}</span>
      ${dayRec().n ? "" : `<span class="easy-tag" title="Těžký den? Stačí jedna příšera nebo jedno slovo.">1 min stačí</span>`}</div>${extra}`;
    bindSpeak(p);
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
    if (o.text) return go("text", o.text);
    if (o.board) return go("board");
    if (o.chest) return openChest(o);
    if (o.door) return useDoor(o);
    if (o.locked) return dialog([{ who: "narrator", en: o.locked, cs: o.lockedCs }]);
    if (o.boss) return bossAt(o.boss);
    if (o.ep) return worldSpot(o);
    if (o.cellar) return trapdoor(o);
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
    if (!v.flags.cellarOpen && mapDone("inn")) {
      return dialog(STORY.cellarQuest, () => { v.flags.cellarOpen = 1; save(); travel("cellar", 2, 3, "down"); });
    }
    showObject(o);
  }
  function talkTo(o) {
    const v = V(), m = curMap(), rs = riddleState(m.id);
    if (o.id === m.riddleGiver && rs.active) return dialog([{ who: o.talk, en: rs.active.en, cs: rs.active.cs }, { who: "narrator", cs: "Dojdi k věci, která je odpovědí, a klepni na „Tohle je odpověď“." }]);
    if (o.id === "elin2" && epNow() === 2 && !hasBadge("b2") && mapDone("guild")) return bossAt(2);
    const sets = STORY.talk[o.talk] || [[{ who: o.talk, en: "Hello!", cs: "Ahoj!" }]];
    const i = (v.talk[o.talk] || 0) % sets.length; v.talk[o.talk] = i + 1; save();
    dialog(sets[i]);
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
    const cellarLock = o.cellar && !v.flags.cellarOpen ? `<p class="small lock">🔒 Mara tě zatím do sklepa nepustí. Objev všechna slova hostince a rozlušti 3 hádanky Elin.</p>` : "";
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
        if (m.id === "inn" && mapDone("inn") && !v.flags.cellarOpen) setTimeout(() => dialog(STORY.cellarQuest, () => { v.flags.cellarOpen = 1; save(); refreshQuest(); }), 700);
      } else {
        buzz("bad");
        p.querySelector("#answer").outerHTML = `<div class="feedback no">To není ono. Zkus jinou věc.</div>`;
      }
    }, p);
    on(".obj-word", "click", e => {
      const btn = e.currentTarget, w = wordById(btn.dataset.wid);
      const fresh = learnWord(w.id);
      p.querySelector("#wordDetail").innerHTML = `<div class="mini-card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="meaning">${esc(w.cs)}</div>
        <div class="ex">${esc(w.ex)} ${speakBtn(w.ex, false)}</div><div class="ex-cs">${esc(w.exCs)}</div>
        ${fresh ? `<div class="kicker">Objeveno · brzy se vrátí jako příšera</div>` : ""}</div>`;
      bindSpeak(p.querySelector("#wordDetail")); speak(w.en);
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
  const inv = () => (S.inv = S.inv || {});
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
          const btn = k.id === "grammar" || k.id === "listen" ? `<button class="ghost small" data-train="${k.id}">⚔️ Trénink</button>`
            : k.id === "read" && e.text ? `<button class="ghost small" data-read="${e.text}">📜 Číst</button>`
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
    on("[data-speak]", "click", e => go("speak", +e.currentTarget.dataset.speak));
    on("[data-learn]", "click", e => {
      const id = e.currentTarget.dataset.learn;
      if (!freePoints()) return;
      S.skills = S.skills || {}; S.skills[id] = skill(id) + 1; save(); buzz("win");
      toast(SKILLS.find(x => x.id === id).name + " " + S.skills[id]);
      screens.tree();
    });
  };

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
    type: w => nWords(coreEn(w)) <= 2,
    dict: w => nWords(w.en) <= 6,
    fill: w => nWords(coreEn(w)) <= 2 && fillRe(w).test(w.ex),
    anagram: w => /^[a-z]{3,10}$/i.test(coreEn(w)),
    build: w => nWords(w.ex) >= 3,
    fix: w => !!makeError(w.ex),
    speak: w => nWords(w.ex) <= 8
  };
  const MODE_SECS = { type: 20, dict: 22, fill: 20, anagram: 24, build: 24, fix: 28, speak: 0 };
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
      let ok = m.modes.filter(md => MODE_OK[md](w));
      if (!ok.length) ok = ["type", "dict", "build"].filter(md => MODE_OK[md](w));
      const fresh = ok.filter(md => md !== avoid);
      mode = pick(fresh.length ? fresh : ok);
    }
    const q = { mode, secs: MODE_SECS[mode] };
    if (mode === "type") {
      q.answers = [coreEn(w), w.en];
      q.prompt = `<div class="word">${esc(w.cs)}</div><div class="hint">Napiš anglicky</div>`;
    } else if (mode === "dict") {
      q.answers = [w.en, coreEn(w)];
      q.say = w.en;
      q.prompt = `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Diktát: napiš, co slyšíš</div>`;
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
  // Trénink uzlu stromu: počítá se do uzlu, ale neposouvá opakování slov
  function trainBattle(kind) {
    const n = epNow();
    const known = shuffle(epWords(n).filter(id => S.cards[id]).map(wordById).filter(Boolean));
    const want = kind === "listen" ? ["dict"] : ["build", "fix"];
    const ok = known.filter(w => want.some(md => MODE_OK[md](w))).slice(0, 3);
    if (!ok.length) return toast("Nejdřív objev pár slov ve věcech s jiskrou.");
    act(); practice = true;
    go("battle", { ids: ok.map(w => w.id), train: kind });
  }
  function startExam(n) { act(); practice = false; go("battle", { exam: n }); }

  // Plán zkoušky: slova 8, gramatika 4+3, poslech 5, čtení 3, mluvení 3
  function readingItems(n, k) {
    const t = D.texts.find(x => x.id === EPS[n - 1].text); if (!t) return [];
    const ew = epWords(n).map(id => coreEn(wordById(id)).toLowerCase());
    const out = [];
    shuffle(t.sentences.map((s, i) => i)).forEach(i => {
      if (out.length >= k) return;
      const [en, cs] = t.sentences[i];
      const toks = en.split(/\s+/).map(x => x.replace(/[^A-Za-z']/g, "")).filter(x => x.length >= 3 && !/^[A-Z]/.test(x) && !x.includes("'"));
      if (!toks.length) return;
      const tok = toks.find(x => ew.includes(x.toLowerCase())) || toks.sort((a, b) => b.length - a.length)[0];
      out.push({ part: "read", mode: "fill", w: { id: "read:" + i, en: tok, cs: "", ex: en, exCs: cs, ctx: i ? t.sentences[i - 1][0] : "" } });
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
    take("grammar", "fix", 4); take("grammar", "build", 3);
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
    if (tint) { const x = c.getContext("2d"); x.globalCompositeOperation = "source-atop"; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); }
    return (sprCache[k] = c);
  }
  // Pozadí boje: výřez mapy kolem hrdiny
  function battleBg(boss, H) {
    H = H || 72;
    const bg = document.createElement("canvas"); bg.width = 144; bg.height = H;
    const g = bg.getContext("2d"), m = curMap(), v = V();
    const ground = window.createWorld.paint(m).ground;
    const pos = (v.posMap === m.id && v.pos) || m.start;
    const cw = Math.min(144, ground.width), ch = Math.min(H, ground.height);
    const sx = Math.max(0, Math.min(ground.width - cw, pos[0] * 16 + 8 - 72)), sy = Math.max(0, Math.min(ground.height - ch, pos[1] * 16 + 8 - Math.round(H * 0.62)));
    g.fillStyle = "#000"; g.fillRect(0, 0, 144, H);
    g.drawImage(ground, sx, sy, cw, ch, Math.round((144 - cw) / 2), H - ch, cw, ch);
    g.fillStyle = m.dark ? "#000000a0" : "#00000038"; g.fillRect(0, 0, 144, H);
    const vg = g.createRadialGradient(72, H * 0.55, 20, 72, H * 0.55, Math.max(90, H)); vg.addColorStop(0, "#00000000"); vg.addColorStop(1, boss ? "#3a0010d0" : "#000000a0"); g.fillStyle = vg; g.fillRect(0, 0, 144, H);
    return bg;
  }

  screens.battle = (cfg) => {
    if (Array.isArray(cfg)) cfg = { ids: cfg };
    if (!cfg || (!cfg.ids && !cfg.exam)) return go("game");
    let foes, plan = null;
    if (cfg.exam) {
      const X = STORY.exam[cfg.exam], mb = monster(X.boss);
      plan = examPlan(cfg.exam);
      if (!plan.length) return go("game");
      foes = [{ type: mb.id, wid: null, hp: plan.length, max: plan.length }];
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
      foes, exam: cfg.exam || 0, plan, qi: 0, parts: {}, train: cfg.train || null, cur: 0, hearts: maxHearts(), max: maxHearts(), streak: 0, best: 0, xp: 0, won: 0,
      uses: { empatie: cfg.exam ? 0 : skill("empatie"), odvaha: cfg.exam ? 0 : skill("odvaha") }, shake: 0, raf: 0, fx: [], loot: [],
      missed: {}, graded: {}, deadline: 0, tlen: 1, lock: true, met: {}
    };
    const title = cfg.exam ? `👑 Zkouška epizody ${cfg.exam}` : cfg.train ? `⚔️ Trénink: ${cfg.train === "listen" ? "poslech" : "gramatika"}` : "⚔️ Souboj";
    h(`<section class="screen fit battle ${cfg.exam ? "boss" : ""}">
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
    const fit = () => {
      const r = scene.getBoundingClientRect();
      const nh = r.width ? Math.max(56, Math.min(220, Math.round(144 * r.height / r.width))) : 72;
      if (bg && nh === VH) return;
      VH = nh; cv.width = 144 * 3; cv.height = VH * 3; ctx.imageSmoothingEnabled = false;
      bg = battleBg(!!cfg.exam, VH);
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
      ctx.setTransform(3, 0, 0, 3, B.shake > now ? (Math.random() - 0.5) * 6 : 0, 0);
      ctx.fillStyle = "#000"; ctx.fillRect(-4, 0, 152, VH);
      ctx.drawImage(bg, 0, 0);
      ctx.translate(0, Math.round((VH - 72) * 0.85));
      B.foes.forEach((f, i) => {
        if (f.state === "gone") return;
        const m = monster(f.type), img = sprImg(m.spr, m.tint);
        const bob = Math.sin(now / 300 + i) * 1.5;
        ctx.globalAlpha = f.state === "alive" ? 1 : Math.max(0, 1 - (now - f.t) / 600);
        if (f.state !== "alive" && ctx.globalAlpha <= 0) { f.state = "gone"; ctx.globalAlpha = 1; return; }
        const base = f.base || 56;
        ctx.fillStyle = "#00000066"; ctx.beginPath(); ctx.ellipse(f.x, base, m.boss ? 18 : 9, 3, 0, 0, 7); ctx.fill();
        const scale = (m.boss ? 2.8 : 1.6) * (i === B.cur && f.state === "alive" && !m.boss ? 1.1 : 1);
        const w = 16 * scale;
        ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w);
        if (f.hit > now) { ctx.globalCompositeOperation = "lighter"; ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w); ctx.globalCompositeOperation = "source-over"; }
        ctx.globalAlpha = 1;
        if (f.state === "alive") {
          if (f.max > 6) { ctx.fillStyle = "#000"; ctx.fillRect(f.x - 21, base + 3, 42, 5); ctx.fillStyle = "#40304a"; ctx.fillRect(f.x - 20, base + 4, 40, 3); ctx.fillStyle = "#ff7a7a"; ctx.fillRect(f.x - 20, base + 4, Math.round(40 * f.hp / f.max), 3); }
          else if (f.max > 1) for (let j = 0; j < f.max; j++) { ctx.fillStyle = "#000"; ctx.fillRect(f.x - f.max * 2 + j * 4 - 1, base + 3, 5, 4); ctx.fillStyle = j < f.hp ? "#ff7a7a" : "#40304a"; ctx.fillRect(f.x - f.max * 2 + j * 4, base + 4, 3, 2); }
          if (i === B.cur && B.foes.length > 1) { const ay = Math.max(1, base - w - 6) + Math.sin(now / 200) * 1.5; ctx.fillStyle = "#000"; ctx.fillRect(f.x - 4, ay - 1, 8, 4); ctx.fillStyle = "#ffd75e"; ctx.fillRect(f.x - 3, ay, 6, 2); ctx.fillRect(f.x - 1, ay + 2, 2, 2); }
        }
      });
      ctx.fillStyle = "#00000066"; ctx.beginPath(); ctx.ellipse(122, 60, 8, 2.5, 0, 0, 7); ctx.fill();
      const lunge = B.lunge > now ? -6 : 0, walk = B.lunge > now ? 1 : 0;
      ctx.drawImage(window.ART.charSprite("hero", "left", walk), 110 + lunge, 24 + (Math.floor(now / 500) % 2), 24, 36);
      for (let i = B.fx.length - 1; i >= 0; i--) {
        const p = B.fx[i], k = (now - p.t) / 700;
        if (k < 0) continue;
        if (k >= 1) { B.fx.splice(i, 1); continue; }
        ctx.fillStyle = p.c;
        for (let j = 0; j < 12; j++) { const a = j / 12 * 6.28; ctx.fillRect(p.x + Math.cos(a) * k * 18, p.y + Math.sin(a) * k * 18, 2, 2); }
        if (p.txt) { ctx.font = "bold 8px monospace"; ctx.fillStyle = p.c; ctx.fillText(p.txt, p.x - 6, p.y - 10 - k * 10); }
      }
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
    B.tlen = (q.secs * k * (B.exam ? 1 : (m.tf || 1)) + (extra || 0)) * 1000;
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
    else { w = wordById(f.wid); if (!f.q) f.q = makeQuestion(w, m, f.prevMode); }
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
    if (q.mode === "dict") speak(q.say);
    if (!keepTime) startTimer(q.mode === "dict" ? 1.5 : 0);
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
    const clue = () => {
      const blank = w.ex.replace(fillRe(w), "…");
      return { type: blank, dict: w.cs, fill: w.cs, anagram: blank, build: "Začíná: " + (q.seq ? q.seq[0] : ""), fix: q.step === 2 ? "Správně: " + q.answers[0][0] + "…" : "Chyba bývá ve slovese (am/is/are, do/does) nebo ve členu (a/an)." }[q.mode];
    };
    const hintEl = p.querySelector("#skHint");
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
    const w = B.exam ? B.plan[B.qi].w : wordById(f.wid);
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
      else { gradeOnce(f.wid, 1); B.shake = now + 300; B.fx.push({ x: 120, y: 40, t: now, c: "#f08a8a", txt: "✗" }); buzz("bad"); msg = res === "timeout" ? "Čas vypršel." : "Tohle není ono."; if (given && q.mode !== "build" && q.mode !== "anagram") msg += ` Napsal jsi: „${esc(given)}“.`; }
      f.hp = Math.max(0, B.plan.length - B.qi - 1);
    } else if (ok) {
      B.streak++; B.best = Math.max(B.best, B.streak);
      const crit = B.streak >= 3 && res === "ok";
      f.hp = Math.max(0, f.hp - (crit ? 2 : 1)); f.hit = now + 150; B.lunge = now + 200;
      if (!practice) gradeOnce(f.wid, B.missed[f.wid] ? 1 : 3);
      if (!q.counted) { q.counted = 1; if (q.mode === "fix" || q.mode === "build") nodeBump("grammar"); if (q.mode === "dict") nodeBump("listen"); }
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
      if (given && q.mode !== "build" && q.mode !== "anagram") msg += ` Napsal jsi: „${esc(given)}“.`;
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
    if (win) B.xp += 5;
    if (win && !practice && !B.loot.length) B.loot.push(randomItem());
    if (dead) { if (!practice) { st().deaths = (st().deaths || 0) + 1; V().pos = curMap().start; save(); } }
    else { B.loot.forEach(it => giveItem(it)); if (B.xp) addXp(B.xp); }
    const deathLine = pick([["You fall into the dark...", "Padáš do tmy..."], ["The monsters are strong today.", "Příšery jsou dnes silné."], ["Rest. Then try again.", "Odpočiň si. Pak to zkus znovu."]]);
    p.innerHTML = `<div class="b-result ${dead ? "dead" : ""}">
      <div class="glyph">${win ? "✦" : dead ? "☠" : "☾"}</div>
      <h2>${win ? "Vítězství!" : dead ? "Padl jsi" : "Ustoupil jsi"}</h2>
      ${dead ? `<div class="taunt-line">„${esc(deathLine[0])}“ <span class="soft">${esc(deathLine[1])}</span></div>
        <p class="soft small">${practice ? "Byl to jen trénink, nic jsi neztratil." : `Probudíš se u vstupu. ${B.xp ? `Kořist a ${B.xp} XP z tohoto souboje se rozplynuly.` : "Kořist z tohoto souboje se rozplynula."} Slova ti zůstávají.`}</p>`
        : `<p class="soft small">${win ? (practice ? "Trénink hotový." : "Všechny příšery jsou poražené.") : "Příšery, které zůstaly, se vrátí."}</p>`}
      <div class="stats-row"><div><b>${dead ? 0 : "+" + B.xp}</b><small>XP</small></div><div><b>${B.won}/${B.foes.length}</b><small>poražených</small></div><div><b>×${B.best}</b><small>combo</small></div></div>
      ${B.loot.length && !dead ? `<div class="loot">${B.loot.map(itemLine).join("")}</div>` : ""}
      ${freePoints() && !dead ? `<button class="ghost" id="toSkills">🌳 Máš volný bod schopností</button>` : ""}
      <button class="primary big" id="backRoom">${dead ? "Probudit se" : B.train ? "Zpět ke stromu" : "Zpět na mapu"}</button></div>`;
    if (win) buzz("win"); else if (dead) buzz("bad");
    bindSpeak(p);
    on("#backRoom", "click", () => go(B.train ? "tree" : "game"), p);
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
      c.width = 48; c.height = 48; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
      if (c.closest(".unknown")) x.filter = "brightness(0)";
      x.drawImage(img, 0, 0, 48, 48);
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
          ${l.en ? `<div class="dlg-en">${esc(l.en)} ${speakBtn(l.en, false)}</div><div class="dlg-cs">${esc(l.cs)}</div>` : `<div class="dlg-narr">${esc(l.cs)}</div>`}
          <button class="primary" id="dlgNext">${i < lines.length - 1 ? "Dál ▸" : "Pokračovat"}</button>
        </div></div>`;
      if (img) {
        const c = box.querySelector("#face"), tall = img.height > img.width;
        c.width = tall ? 48 : 48; c.height = tall ? 72 : 48;
        const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
        x.drawImage(img, 0, 0, c.width, c.height);
        if (tall) c.classList.add("tall");
      }
      bindSpeak(box);
      if (l.en) speak(l.en);
      box.querySelector("#dlgNext").onclick = () => { i++; if (i < lines.length) show(); else { box.hidden = true; done && done(); } };
    }
    show();
  }

  // ---------- Menu ----------
  screens.menu = () => {
    const lv = level(), ep = EPS[epNow() - 1];
    h(`<section class="screen menu">
      ${back("game", "Zpět do hry")}
      <h1>Menu</h1>
      <div class="panel"><b>Úroveň ${lv.lvl} · ${lv.title}</b><span class="soft">${S.xp} XP · epizoda ${ep.n}: ${esc(ep.title)}</span></div>
      <div class="list">
        <button class="list-item" data-go="tree"><b>🌳 Strom dovedností</b><small>Epizody, uzly, zkoušky a odznaky</small></button>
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
      <p class="soft small center">Do hloubi duše · verze 3.0 (Oakvale)</p>
    </section>`);
    bindBack();
    on("#vib", "input", e => { st.vib = +e.target.value; $app.querySelector("#vibName").textContent = VIB_NAMES[st.vib]; save(); buzz("ok"); });
    on("#snd", "change", e => { st.sound = e.target.checked; save(); });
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

  window.__duse = { get state() { return S; }, go, get game() { return game; }, nextStep, riddleState, get battle() { return battle; }, makeError, checkTyped, V, travel, nodes, epNow, examPlan, examReady, monsterType, speechScore, resolve: (r, g) => resolve(r, g) };
  go("game");
})();
