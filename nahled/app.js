/* Do hloubi duše: celá hra se odehrává v místnostech duše (Cesta hrdiny). */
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

  // ---------- Příběh ----------
  const roomWords = (r) => r.objects.reduce((a, o) => a.concat(o.words), []).filter(wordById);
  const roomNew = (r) => roomWords(r).filter(w => !S.cards[w]).length;
  const RIDDLES_NEEDED = 3;
  function riddleState(id) {
    const r = R[id];
    if (!S.story.order[id]) { S.story.order[id] = shuffle(r.riddles.map((_, i) => i)); save(); }
    const solved = S.story.solved[id] || 0;
    const found = roomWords(r).length - roomNew(r);
    const unlockedCount = Math.min(RIDDLES_NEEDED, Math.floor(found / 6));
    const active = solved < unlockedCount ? r.riddles[S.story.order[id][solved]] : null;
    return { solved, active, nextAt: (solved + 1) * 6, found };
  }
  const doorReady = (id) => roomNew(R[id]) === 0 && (S.story.solved[id] || 0) >= RIDDLES_NEEDED;
  const setStage = (n) => { if (n > S.story.stage) { S.story.stage = n; save(); const s = document.querySelector(".stage"); if (s) s.textContent = window.JOURNEY[n]; } };

  /* Jeden jasný další krok */
  function nextStep() {
    const id = S.story.view, r = R[id];
    const sh = shadowIds();
    const rs = riddleState(id);
    if (sh.length) return { icon: "👻", text: `Rozpusť stíny: ${sh.length}`, hl: { shadow: sh[0] } };
    if (r.objects.some(o => o.board) && !S.story.seen.board) return { icon: "📜", text: "Přečti si vývěsku s prosbami o pomoc", hl: { obj: "board" } };
    if (rs.active) return { icon: "🗝️", text: "Hádanka: " + rs.active.en, riddle: true, hl: null };
    if (roomNew(r)) {
      const o = r.objects.find(x => x.words.some(w => wordById(w) && !S.cards[w]));
      const extra = newToday() >= S.settings.newPerDay ? " (dnešní dávku už máš, dál jen když chceš)" : "";
      return { icon: "✦", text: `Objev slova v předmětech: zbývá ${roomNew(r)}${extra}`, hl: { obj: o.id } };
    }
    const door = r.objects.find(o => o.door);
    if (doorReady(id) && !S.story.passed[id]) return { icon: "🚪", text: "Dveře se otevřely. Projdi jimi.", hl: { obj: door.id } };
    if (S.story.passed[id] && r.next) return { icon: "🚪", text: "Cesta vede dveřmi dál.", hl: { obj: door.id } };
    if (chestFull(id)) return { icon: "🎁", text: "V místnosti čeká plná truhla.", hl: { obj: "chest" } };
    return { icon: "✓", text: "Tady je hotovo. Stíny se vrátí, až budou slova potřebovat zopakovat.", hl: null };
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

  // ---------- Herní obrazovka ----------
  let game = null, panelMode = "idle";
  function refreshHud() {
    const hud = document.getElementById("hud"); if (!hud) return;
    const lv = level(), wk = weekDays().filter(d => d.done).length;
    hud.querySelector(".hud-lvl").textContent = `Úr. ${lv.lvl} · ${lv.title}`;
    hud.querySelector(".hud-xp").textContent = S.xp + " XP";
    hud.querySelector(".bar i").style.width = lv.inLvl + "%";
    hud.querySelector(".hud-week").textContent = `${wk}/${WEEK_GOAL} dní v týdnu`;
    hud.querySelector("#ptsDot").hidden = !freePoints();
  }
  function refreshQuest() {
    const q = document.getElementById("quest"); if (!q) return;
    const st = nextStep();
    q.innerHTML = `<span class="q-icon">${st.icon}</span><span class="q-text">${esc(st.text)}</span>`;
    const easy = document.getElementById("easy");
    if (easy) easy.hidden = !!dayRec().n;
    if (panelMode === "idle") idlePanel();
    questLine();
  }

  screens.game = () => {
    const id = S.story.view = Math.min(S.story.view || 1, S.story.layer);
    const r = R[id], L = layerById(id);
    panelMode = "idle";
    h(`<section class="screen game">
      <header id="hud" class="hud">
        <canvas class="hud-avatar" id="avatar" aria-hidden="true"></canvas>
        <div class="hud-mid">
          <div class="hud-row"><b>${esc(r.title)}</b><span class="hud-xp"></span></div>
          <div class="bar"><i></i></div>
          <div class="hud-row small"><span class="hud-lvl"></span><span class="hud-week"></span></div>
        </div>
        <button class="icon-btn" id="worldBtn" aria-label="Krajina duše">🗺️</button>
        <button class="icon-btn menu-btn" id="menuBtn" aria-label="Menu">☰<i class="dot-new" id="ptsDot" hidden></i></button>
      </header>
      <div class="layer-line">Vrstva ${L.id} · ${esc(L.sub)} · <span class="stage">${esc(window.JOURNEY[S.story.stage])}</span></div>
      <button id="quest" class="quest"></button>
      <button id="qline" class="qline" hidden></button>
      <div class="room-wrap"><canvas id="roomCanvas" aria-label="Místnost. Klepni a postava tam dojde."></canvas></div>
      <p id="easy" class="easy soft small">Těžký den? Stačí jeden stín nebo jedno slovo.</p>
      <div id="panel" class="obj-panel"></div>
    </section>
    <div id="dialog" class="dialog" hidden></div>`);
    window.drawSprite($app.querySelector("#avatar"), "player", 3);
    on("#menuBtn", "click", () => go("menu"));
    on("#worldBtn", "click", () => go("world"));
    on("#qline", "click", () => go("quests"));
    on("#quest", "click", () => { panelMode = "idle"; idlePanel(); });
    refreshHud();
    game = window.createRoom($app.querySelector("#roomCanvas"), roomWithChest(id), {
      isNew: (w) => !!wordById(w) && !S.cards[w],
      shadows: shadowIds,
      highlight: () => nextStep().hl,
      doorOpen: () => doorReady(id),
      onObject: (o) => onObject(id, o),
      onShadow: (sid) => startBattle(sid)
    });
    refreshQuest();
    if (!S.story.seen["intro" + id]) {
      S.story.seen["intro" + id] = 1; save();
      dialog(r.story.intro, () => { setStage(id === 1 ? 1 : r.stages[0]); refreshQuest(); });
    }
  };
  // stíny se objevují i během hraní
  setInterval(() => { if (game && panelMode !== "fight") { game.sync(); refreshQuest(); } }, 15000);

  function idlePanel() {
    const p = document.getElementById("panel"); if (!p) return;
    const rs = riddleState(S.story.view);
    const r = R[S.story.view];
    if (rs.active) {
      const giver = r.objects.find(o => o.id === r.riddleGiver);
      p.innerHTML = `<div class="kicker">🗝️ Hádanka ${rs.solved + 1} / ${RIDDLES_NEEDED} · ${esc(giver ? giver.cs : "")}</div>
        <div class="riddle">${esc(rs.active.en)} ${speakBtn(rs.active.en)}</div>
        ${skill("vhled") ? `<div class="ex-cs">👁️ ${esc(rs.active.cs)}</div>` : `<button class="ghost small" id="hint">Nápověda: překlad</button><div id="hintText" class="ex-cs" hidden>${esc(rs.active.cs)}</div>`}
        <p class="soft small">Dojdi k předmětu, který je odpovědí.</p>`;
      bindSpeak(p);
      on("#hint", "click", () => { p.querySelector("#hintText").hidden = false; p.querySelector("#hint").hidden = true; }, p);
      if (!S.story.seen["riddles" + S.story.view] && document.getElementById("dialog").hidden) {
        S.story.seen["riddles" + S.story.view] = 1; save(); dialog(r.story.riddleStart);
      }
    } else {
      const left = rs.solved < RIDDLES_NEEDED ? `Další hádanka se objeví, až objevíš ${rs.nextAt} slov (máš ${rs.found}).` : "Všechny hádanky této místnosti jsou rozluštěné.";
      p.innerHTML = `<p class="soft">Klepni na předmět, stín nebo kamkoli na podlahu. Jiskra ✦ znamená nové slovo.</p><p class="soft small">${left}</p>${r.lessons ? `<p class="small lessons">📖 V učebnici k této vrstvě: lekce ${esc(r.lessons)}</p>` : ""}
        ${Object.keys(S.cards).length ? `<button class="ghost" id="practice">⚔️ Cvičný souboj (stíny teď nejsou, tohle je trénink)</button>` : ""}`;
      on("#practice", "click", practiceBattle, p);
    }
  }

  // Strážce prahu (Campbell: Překročení prvního prahu). Angličtina roste s vrstvou.
  const GUARD = {
    1: [
      { who: "narrator", cs: "Když se dotkneš dveří, místnost potemní. Z temného kouta se zvedne vysoká postava v kápi." },
      { who: "guardian", en: "Stop. I am the Guardian of the door.", cs: "Stůj. Jsem Strážce dveří." },
      { who: "guardian", en: "You are new here. Are you strong? Show me your words.", cs: "Jsi tu nový. Jsi silný? Ukaž mi svá slova." },
      { who: "mirror", en: "Do not be afraid. You know these words.", cs: "Neboj se. Tahle slova znáš." }
    ],
    2: [
      { who: "narrator", cs: "U dveří Vstupní haly zhasnou svíčky. Strážce je tu znovu, větší než minule." },
      { who: "guardian", en: "We meet again. You listen well, but can you answer quickly?", cs: "Zase se potkáváme. Posloucháš dobře, ale umíš odpovědět rychle?" },
      { who: "guardian", en: "The way down is not easy. Only the words of this room can open it.", cs: "Cesta dolů není snadná. Otevřou ji jen slova této místnosti." },
      { who: "mentor", en: "I am with you. Take a breath, then begin.", cs: "Jsem s tebou. Nadechni se a začni." }
    ]
  };
  const GUARD_WIN = [
    { who: "guardian", en: "Good. You are ready. The door is open for you.", cs: "Dobře. Jsi připraven. Dveře jsou pro tebe otevřené." }
  ];

  // ---------- Předměty ----------
  function onObject(roomId, o) {
    const r = R[roomId];
    act();
    if (o.text) return go("text", o.text);
    if (o.board) return go("board");
    if (o.chest) return openChest(roomId, o);
    if (o.door) {
      if (S.story.passed[roomId] && r.next) return enterRoom(r.next);
      if (doorReady(roomId) && !S.story.passed[roomId] && !(S.story.guard || {})[roomId]) {
        return dialog(GUARD[roomId] || GUARD[1], () => guardianBattle(roomId, () => {
          S.story.guard = S.story.guard || {}; S.story.guard[roomId] = 1; save();
          enterRoom(roomId);
          setTimeout(() => dialog(GUARD_WIN, () => onObject(roomId, o)), 300);
        }));
      }
      if (doorReady(roomId) && !S.story.passed[roomId]) {
        return dialog(r.story.doorOpen, () => {
          S.story.passed[roomId] = 1; save();
          addXp(25, "Práh překročen!"); buzz("win");
          setStage(Math.min(4, r.stages[r.stages.length - 1] + 1));
          if (r.next) { S.story.layer = Math.max(S.story.layer, r.next); save(); enterRoom(r.next); }
          else refreshQuest();
        });
      }
      if (!S.story.passed[roomId] && !S.story.seen["locked" + roomId]) {
        S.story.seen["locked" + roomId] = 1; save();
        setStage(r.stages[r.stages.length - 1]);
        dialog(r.story.doorLocked);
      }
    }
    if ((o.id === "mirror" || o.npc) && giverTalk(o.id)) return showObject(roomId, o);
    if (o.npc && !riddleState(roomId).active) {
      dialog([{ who: "mentor", en: shuffle(["I am here. I am listening.", "Take your time.", "Tell me more.", "How do you feel today?"])[0], cs: "Průvodkyně tě povzbuzuje." }]);
    }
    showObject(roomId, o);
  }
  function enterRoom(id) { S.story.view = id; save(); go("game"); }

  function showObject(roomId, o) {
    panelMode = "object";
    const p = document.getElementById("panel");
    const ws = o.words.map(wordById).filter(Boolean);
    const rs = riddleState(roomId);
    p.innerHTML = `${rs.active ? `<button class="primary riddle-btn" id="answer">🗝️ Tohle je odpověď na hádanku</button>` : ""}
      <div class="obj-title"><b>${esc(o.en)}</b> ${speakBtn(o.en, false)} <span class="soft">${esc(o.cs)}</span></div>
      <p class="soft small">${esc(o.line)}</p>
      ${o.door && !doorReady(roomId) && !S.story.passed[roomId] ? `<p class="small lock">🔒 Zbývá objevit ${roomNew(R[roomId])} slov a rozluštit ${Math.max(0, RIDDLES_NEEDED - rs.solved)} hádanky.</p>` : ""}
      ${ws.length ? `<div class="obj-words">${ws.map(w => `<button class="obj-word ${S.cards[w.id] ? "known" : "new"}" data-wid="${esc(w.id)}">
        <span class="en">${S.cards[w.id] ? "" : "✦ "}${esc(w.en)}</span><span class="cs">${S.cards[w.id] ? esc(w.cs) : "klepni a objev"}</span></button>`).join("")}</div>` : ""}
      <div id="wordDetail"></div>
      <button class="ghost small" id="closeObj">Zavřít</button>`;
    bindSpeak(p); speak(o.en);
    on("#closeObj", "click", () => { panelMode = "idle"; idlePanel(); }, p);
    on("#answer", "click", () => {
      if (rs.active.answer === o.id) {
        S.story.solved[roomId] = rs.solved + 1; save();
        buzz("win"); addXp(10, "Hádanka rozluštěna!");
        panelMode = "idle"; refreshQuest();
        if (doorReady(roomId)) setTimeout(() => toast("Dveře se otevřely!"), 1200);
      } else {
        buzz("bad");
        p.querySelector("#answer").outerHTML = `<div class="feedback no">To není ono. Zkus jiný předmět.</div>`;
      }
    }, p);
    on(".obj-word", "click", e => {
      const btn = e.currentTarget, w = wordById(btn.dataset.wid);
      const fresh = learnWord(w.id);
      p.querySelector("#wordDetail").innerHTML = `<div class="card mini-card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="meaning">${esc(w.cs)}</div>
        <div class="ex">${esc(w.ex)} ${speakBtn(w.ex)}</div><div class="ex-cs">${esc(w.exCs)}</div>
        ${fresh ? `<div class="kicker">Objeveno · brzy se vrátí jako stín</div>` : ""}</div>`;
      bindSpeak(p.querySelector("#wordDetail")); speak(w.en);
      btn.classList.remove("new"); btn.classList.add("known");
      btn.querySelector(".en").textContent = w.en; btn.querySelector(".cs").textContent = w.cs;
      refreshQuest();
    }, p);
    p.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ---------- Předměty ----------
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

  function roomWithChest(id) {
    const base = R[id];
    if (!base.chestAt) return base;
    const daily = S.chestDay !== todayKey();
    const relicReady = base.relic && (S.story.solved[id] || 0) >= 1 && !(S.relics || []).includes(base.relic.id);
    const full = daily || relicReady;
    const chest = { id: "chest", spr: full ? "chest" : "chestOpen", glint: full, chest: true, x: base.chestAt[0], y: base.chestAt[1], words: [],
      en: "the chest", cs: "truhla", line: full ? "Stará truhla. Něco v ní cinká." : "Truhla je prázdná. Zítra bude zase plná." };
    return Object.assign({}, base, { objects: base.objects.concat([chest]) });
  }
  const chestFull = (id) => { const r = R[id]; return !!r.chestAt && (S.chestDay !== todayKey() || (r.relic && (S.story.solved[id] || 0) >= 1 && !(S.relics || []).includes(r.relic.id))); };

  function openChest(roomId, o) {
    panelMode = "object";
    const r = R[roomId], p = document.getElementById("panel");
    const got = []; let relic = null;
    if (S.chestDay !== todayKey()) { S.chestDay = todayKey(); got.push(randomItem(), randomItem()); }
    if (r.relic && (S.story.solved[roomId] || 0) >= 1 && !(S.relics || []).includes(r.relic.id)) {
      S.relics = (S.relics || []).concat([r.relic.id]); relic = r.relic; got.push(randomItem());
    }
    got.forEach(id => giveItem(id));
    save();
    o.spr = "chestOpen"; o.glint = false; o.line = "Truhla je prázdná. Zítra bude zase plná.";
    if (!got.length) {
      p.innerHTML = `<div class="obj-title"><b>the chest</b> <span class="soft">truhla</span></div><p class="soft">Truhla je prázdná. Zítra bude zase plná.</p><button class="ghost small" id="closeObj">Zavřít</button>`;
    } else {
      buzz("win"); addXp(relic ? 15 : 5, relic ? "Relikvie!" : "Truhla!");
      p.innerHTML = `<div class="kicker">🎁 Otevřel jsi truhlu</div>
        ${relic ? `<div class="relic"><div class="li-icon big">${relic.icon}</div><div><b>${esc(relic.en)}</b> ${speakBtn(relic.en, false)}<br><small class="soft">${esc(relic.cs)} · relikvie</small></div></div>
          <div class="lore">${relic.lore.map((l, i) => `<p><span class="en">${esc(l)}</span> ${speakBtn(l, false)}<br><small class="soft">${esc(relic.loreCs[i])}</small></p>`).join("")}</div>` : ""}
        <div class="loot">${got.map(itemLine).join("")}</div>
        <p class="soft small">Předměty najdeš v batohu a použiješ je v boji.</p>
        <button class="ghost small" id="closeObj">Zavřít</button>`;
      if (relic) speak(relic.lore.join(" "));
    }
    bindSpeak(p);
    on("#closeObj", "click", () => { panelMode = "idle"; refreshQuest(); }, p);
    refreshQuest();
  }

  screens.bag = () => {
    const items = Object.keys(ITEMS).filter(k => inv()[k]);
    const relics = Object.values(R).map(r => r.relic).filter(x => x && (S.relics || []).includes(x.id));
    h(`<section class="screen">${back("menu", "Menu")}<h1>Batoh</h1>
      <div class="kicker">Předměty do boje</div>
      ${items.length ? `<div class="loot">${items.map(k => itemLine(k).replace("</b>", `</b> <span class="gold">×${inv()[k]}</span>`)).join("")}</div>` : `<p class="soft">Zatím prázdno. Předměty padají ze stínů a z truhel.</p>`}
      <div class="kicker">Relikvie</div>
      ${relics.length ? relics.map(r => `<div class="panel"><div class="relic"><div class="li-icon big">${r.icon}</div><div><b>${esc(r.en)}</b> ${speakBtn(r.en, false)}<br><small class="soft">${esc(r.cs)}</small></div></div>
        <div class="lore">${r.lore.map((l, i) => `<p><span class="en">${esc(l)}</span> ${speakBtn(l, false)}<br><small class="soft">${esc(r.loreCs[i])}</small></p>`).join("")}</div></div>`).join("")
        : `<p class="soft">Relikvie najdeš v truhlách, když rozluštíš první hádanku místnosti.</p>`}
    </section>`);
    bindBack(); bindSpeak();
  };

  // ---------- Úkoly od postav ----------
  const st = () => (S.stats = S.stats || { kills: 0, bestCombo: 0 });
  const weekCount = () => weekDays().filter(d => d.done).length;
  const QUESTS = [
    { id: "q1", giver: "mirror", room: 1, title: "Pojmenuj pocity", en: "Find three feelings: sad, angry, afraid.", check: () => ["sad", "angry", "afraid"].filter(w => S.cards[w]).length, goal: 3, reward: { items: ["candle"], xp: 10 } },
    { id: "q2", giver: "mirror", room: 1, title: "Světlo proti stínům", en: "Defeat five shadows.", check: () => st().kills, goal: 5, reward: { items: ["tea", "tea"], xp: 15 } },
    { id: "q3", giver: "mentor", room: 2, title: "Bezpečné místo", en: "Read the scroll about a safe place.", check: () => S.textsRead.includes("t2") ? 1 : 0, goal: 1, reward: { items: ["feather"], xp: 10 } },
    { id: "q4", giver: "mentor", room: 2, title: "Soustředění", en: "Hit three shadows in a row.", check: () => st().bestCombo, goal: 3, reward: { items: ["shard"], xp: 20 } },
    { id: "q5", giver: "mentor", room: 2, title: "Návrat", en: "Come back on three days this week.", check: () => weekCount(), goal: 3, reward: { items: ["tea", "candle"], xp: 25 } }
  ];
  const GIVER = { mirror: "Zrcadlo", mentor: "Průvodkyně" };
  const questGiven = (q) => !!S.story.seen["intro" + q.room];
  const questDone = (q) => !!(S.quests || {})[q.id];
  const questReady = (q) => questGiven(q) && !questDone(q) && q.check() >= q.goal;
  const activeQuests = () => QUESTS.filter(q => questGiven(q) && !questDone(q));
  function claimQuest(q) {
    S.quests = S.quests || {}; S.quests[q.id] = 1;
    q.reward.items.forEach(i => giveItem(i)); save();
    buzz("win"); addXp(q.reward.xp, "Úkol splněn!");
  }
  function checkQuestToasts() {
    S.qNote = S.qNote || {};
    QUESTS.forEach(q => { if (questReady(q) && !S.qNote[q.id]) { S.qNote[q.id] = 1; save(); setTimeout(() => toast(`❗ Úkol „${q.title}“ splněn. Vrať se za: ${GIVER[q.giver]}`), 1200); } });
  }
  function questLine() {
    const el = document.getElementById("qline"); if (!el) return;
    checkQuestToasts();
    const ready = activeQuests().find(questReady), act = activeQuests()[0];
    el.hidden = !act;
    if (ready) el.innerHTML = `❗ <b>${esc(ready.title)}</b> splněno. Vyzvedni odměnu u: ${GIVER[ready.giver]}`;
    else if (act) el.innerHTML = `❗ Úkol: <b>${esc(act.title)}</b> · ${Math.min(act.check(), act.goal)}/${act.goal}`;
  }
  function giverTalk(id) {
    const ready = activeQuests().filter(q => q.giver === id && questReady(q));
    if (!ready.length) return false;
    dialog(ready.map(q => ({ who: id, en: "Well done. Thank you.", cs: `Úkol „${q.title}“ je splněný. Tady je tvoje odměna.` })), () => {
      ready.forEach(claimQuest); questLine(); refreshQuest();
      const p = document.getElementById("panel");
      if (p) { panelMode = "object"; p.innerHTML = `<div class="kicker">🎁 Odměna</div><div class="loot">${ready.flatMap(q => q.reward.items).map(itemLine).join("")}</div><button class="ghost small" id="closeObj">Zavřít</button>`; bindSpeak(p); on("#closeObj", "click", () => { panelMode = "idle"; refreshQuest(); }, p); }
    });
    return true;
  }
  screens.quests = () => {
    const list = (arr, cls) => arr.map(q => `<div class="panel quest-item ${cls}">
      <div class="hud-row"><b>${esc(q.title)}</b><span class="soft small">${GIVER[q.giver]}</span></div>
      <div class="en">${esc(q.en)} ${speakBtn(q.en, false)}</div>
      ${cls === "done" ? `<small class="soft">Hotovo ✓</small>` : `<div class="bar thin"><i style="width:${Math.min(100, Math.round(q.check() / q.goal * 100))}%"></i></div>
      <small class="soft">${Math.min(q.check(), q.goal)}/${q.goal} · odměna: ${q.reward.items.map(i => ITEMS[i].icon).join(" ")} +${q.reward.xp} XP</small>`}
      ${cls === "ready" ? `<button class="primary small-btn" data-claim="${q.id}">Vyzvednout odměnu</button>` : ""}
    </div>`).join("");
    const act = activeQuests();
    h(`<section class="screen">${back("menu", "Menu")}<h1>Úkoly</h1>
      ${act.length ? list(act.filter(questReady), "ready") + list(act.filter(q => !questReady(q)), "open") : `<p class="soft">Teď nemáš žádný úkol. Další dostaneš od postav v nových místech.</p>`}
      ${QUESTS.some(questDone) ? `<div class="kicker">Splněné</div>` + list(QUESTS.filter(questDone), "done") : ""}
    </section>`);
    bindBack(); bindSpeak();
    on("[data-claim]", "click", e => { const q = QUESTS.find(x => x.id === e.currentTarget.dataset.claim); claimQuest(q); screens.quests(); });
  };

  // ---------- Krajina duše (mapa světa shora) ----------
  // t strom, g tráva, p cesta, w voda, b most, m hora, s sníh, q vyšlapaný sníh; písmena = místa
  const WORLD = [
    "ttgggggtt",
    "tIpppppHt",
    "tgpggggpt",
    "ttptttgpg",
    "tOpgggppC",
    "wwbwwwwbw",
    "ggpggggpg",
    "mMppppppg",
    "mmmmqmTmm",
    "msssqsssm",
    "mmmmPmmmm"
  ];
  const SPOTS = { 1: [1, 1, "house"], 2: [7, 1, "hall"], 3: [1, 4, "oldhouse"], 4: [1, 7, "cave"], 5: [8, 4, "tent"], 6: [6, 8, "tower"], 7: [4, 10, "peak"] };
  const tileAt = (x, y) => { const c = WORLD[y][x]; return { I: "g", H: "g", O: "g", C: "g", M: "g", T: "s", P: "s" }[c] || c; };
  let worldBg = null;
  function paintWorld() {
    const T = 16, c = document.createElement("canvas"); c.width = 144; c.height = 176;
    const b = c.getContext("2d"); let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const px = (x, y, col) => { b.fillStyle = col; b.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 11; y++) for (let x = 0; x < 9; x++) {
      const t = tileAt(x, y), X = x * T, Y = y * T, cold = Math.max(0, y - 5) / 5;
      const grass = () => {
        b.fillStyle = cold > 0.3 ? "#5a9a6a" : "#4a9a42"; b.fillRect(X, Y, T, T);
        for (let i = 0; i < 14; i++) px(X + Math.floor(rnd() * 16), Y + Math.floor(rnd() * 16), rnd() < 0.5 ? "#3a7a34" : "#62b452");
        if (rnd() < 0.25) { px(X + 4 + Math.floor(rnd() * 8), Y + 4 + Math.floor(rnd() * 8), rnd() < 0.5 ? "#ffe892" : "#ff9ab0"); }
        for (let i = 0; i < cold * 20; i++) px(X + Math.floor(rnd() * 16), Y + Math.floor(rnd() * 16), "#eef4ff");
      };
      if (t === "g") grass();
      else if (t === "t") {
        grass();
        b.fillStyle = "#5a3a20"; b.fillRect(X + 7, Y + 10, 3, 5);
        b.fillStyle = "#1e5a28"; b.beginPath(); b.arc(X + 8, Y + 7, 7, 0, 7); b.fill();
        b.fillStyle = "#2f7a38"; b.beginPath(); b.arc(X + 7, Y + 6, 5, 0, 7); b.fill();
        b.fillStyle = "#4a9a4a"; b.fillRect(X + 4, Y + 3, 3, 2); b.fillRect(X + 9, Y + 5, 2, 1);
        b.fillStyle = "#0e2a14"; b.fillRect(X + 2, Y + 12, 12, 1);
      } else if (t === "p") {
        grass();
        b.fillStyle = "#b8925a"; b.fillRect(X + 2, Y, 12, T);
        const n = (dx, dy) => { const yy = y + dy, xx = x + dx; return yy >= 0 && yy < 11 && xx >= 0 && xx < 9 && "pbqIHOCMTP".includes(WORLD[yy][xx]); };
        if (n(-1, 0)) b.fillRect(X, Y + 2, 3, 12);
        if (n(1, 0)) b.fillRect(X + 13, Y + 2, 3, 12);
        b.fillRect(X, Y + 2, T, 12);
        if (!n(0, -1)) b.fillRect(X + 2, Y, 12, 0); 
        for (let i = 0; i < 6; i++) px(X + 2 + Math.floor(rnd() * 12), Y + 2 + Math.floor(rnd() * 12), rnd() < 0.5 ? "#9a7440" : "#d4b07a");
      } else if (t === "w" || t === "b") {
        b.fillStyle = "#2a5fc0"; b.fillRect(X, Y, T, T);
        b.fillStyle = "#1e4a9a"; b.fillRect(X, Y + T - 2, T, 2);
        b.fillStyle = "#3f78d8"; b.fillRect(X, Y, T, 2);
        if (t === "b") {
          b.fillStyle = "#7a4e28"; b.fillRect(X + 1, Y, 14, T);
          b.fillStyle = "#9a6a38"; for (let i = 0; i < 16; i += 3) b.fillRect(X + 1, Y + i, 14, 2);
          b.fillStyle = "#3a2410"; b.fillRect(X, Y, 2, T); b.fillRect(X + 14, Y, 2, T);
        }
      } else if (t === "m") {
        b.fillStyle = "#c8d4e6"; b.fillRect(X, Y, T, T);
        b.fillStyle = "#6a6a7a"; b.beginPath(); b.moveTo(X - 2, Y + 16); b.lineTo(X + 8, Y + 1); b.lineTo(X + 18, Y + 16); b.fill();
        b.fillStyle = "#8a8a9e"; b.beginPath(); b.moveTo(X + 8, Y + 1); b.lineTo(X + 18, Y + 16); b.lineTo(X + 10, Y + 16); b.fill();
        b.fillStyle = "#f4f8ff"; b.beginPath(); b.moveTo(X + 4, Y + 7); b.lineTo(X + 8, Y + 1); b.lineTo(X + 12, Y + 7); b.lineTo(X + 10, Y + 6); b.lineTo(X + 8, Y + 8); b.lineTo(X + 6, Y + 6); b.fill();
      } else if (t === "s" || t === "q") {
        b.fillStyle = t === "q" ? "#c6d2e8" : "#e4ecf8"; b.fillRect(X, Y, T, T);
        for (let i = 0; i < 8; i++) px(X + Math.floor(rnd() * 16), Y + Math.floor(rnd() * 16), rnd() < 0.5 ? "#b8c6e0" : "#ffffff");
        if (t === "q") for (let i = 2; i < 16; i += 5) { px(X + 6, Y + i, "#a8b6d0"); px(X + 9, Y + i + 2, "#a8b6d0"); }
      }
    }
    return c;
  }
  function worldStart(view) {
    const [x, y] = SPOTS[view];
    const free = (a, c) => a >= 0 && c >= 0 && a < 9 && c < 11 && !"twm".includes(tileAt(a, c)) && !Object.values(SPOTS).some(s => s[0] === a && s[1] === c);
    return [[x, y + 1], [x + 1, y], [x - 1, y], [x, y - 1]].find(([a, c]) => free(a, c)) || [4, 6];
  }
  screens.world = () => {
    worldBg = worldBg || paintWorld();
    const flakes = Array.from({ length: 40 }, () => [Math.random() * 144, Math.random() * 176, 0.5 + Math.random()]);
    const objects = D.layers.map(L => {
      const [x, y, spr] = SPOTS[L.id];
      const open = !!R[L.id] && L.id <= S.story.layer;
      return { id: "loc" + L.id, layer: L.id, spr, x, y, words: [], dim: !open, glint: open && L.id === S.story.layer && !S.story.passed[L.id],
        en: L.name, cs: L.sub, line: L.desc };
    });
    const view = S.story.view || 1;
    let dragonT = performance.now() + 2500;
    const world = { title: "Krajina duše", start: worldStart(view), startDir: "down", minY: 0, noShadows: true, objects, vignette: "#00000060",
      blocked: (x, y) => "twm".includes(tileAt(x, y)),
      drawBg(b, now) {
        b.drawImage(worldBg, 0, 0);
        b.fillStyle = "#8fb8ff";
        for (let y = 0; y < 11; y++) for (let x = 0; x < 9; x++) if (WORLD[y][x] === "w") {
          for (let i = 0; i < 2; i++) { const ox = (Math.floor(now / 90) + i * 7 + x * 5) % 16; b.fillRect(x * 16 + ox, y * 16 + 5 + i * 6, 3, 1); }
        }
      },
      drawFg(b, now) {
        flakes.forEach(f => {
          f[1] += f[2] * 0.35; f[0] += Math.sin(now / 900 + f[1] / 20) * 0.15;
          if (f[1] > 176) { f[1] = -2; f[0] = Math.random() * 144; }
          const dens = f[1] / 176;
          if (Math.random() < 0.15 + dens) { b.fillStyle = "#ffffff"; b.fillRect(Math.round(f[0]), Math.round(f[1]), 1, 1); }
        });
        const k = (now - dragonT) / 6000;
        if (k > 0 && k < 1) {
          const dx = 170 - k * 210, dy = 70 + Math.sin(k * 6) * 8;
          b.fillStyle = "#00000040"; b.beginPath(); b.ellipse(dx + 4, dy + 26, 10, 4, 0, 0, 7); b.fill();
          b.save(); b.translate(dx, dy); b.rotate(-Math.PI / 2); b.drawImage(window.spriteCanvas("dragon"), -12, -12, 24, 24); b.restore();
        } else if (k >= 1) dragonT = now + 15000 + Math.random() * 10000;
      } };
    h(`<section class="screen game">
      <div class="room-head">${back("game", "Zpět")}<b>Údolí duše</b><span></span></div>
      <p class="soft small center">Nahoře je Útočiště, dole Ledový vrch s drakem. Čím níž, tím hlouběji do duše a tím víc angličtiny.</p>
      <div class="room-wrap"><canvas id="roomCanvas" aria-label="Mapa světa"></canvas></div>
      <div id="panel" class="obj-panel"><p class="soft">Klepni na místo a dojdi tam. Zatím jsou otevřená místa v Útočišti, další cesty se otevírají s příběhem.</p></div>
    </section>`);
    bindBack();
    game = window.createRoom($app.querySelector("#roomCanvas"), world, {
      isNew: () => false, shadows: () => [], highlight: () => ({ obj: "loc" + S.story.layer }), doorOpen: () => false,
      onShadow: () => {},
      onObject: (o) => {
        const p = document.getElementById("panel"), open = !!R[o.layer] && o.layer <= S.story.layer;
        const n = (D.notices || []).find(x => x.layer === o.layer);
        p.innerHTML = `<div class="obj-title"><b>${esc(o.en)}</b></div><p class="soft small">${esc(o.cs)}</p><p>${esc(o.line)}</p>
          ${n ? `<p class="small">📜 Na vývěsce: <i>${esc(n.title)}</i></p>` : ""}
          ${open ? `<button class="primary" id="enter">Vstoupit</button>` : `<p class="small lock">${R[o.layer] ? "🔒 Otevře se, až projdeš dveřmi předchozího místa." : "🌫️ Cesta sem se teprve otevírá (další verze)."}</p>`}`;
        on("#enter", "click", () => enterRoom(o.layer), p);
      }
    });
  };

  // ---------- Vývěska (hlavní příběh) ----------
  function noticeDone(n) { return !!S.story.passed[n.layer]; }
  function noticeTiers() {
    const N = D.notices || [], done = (t) => N.filter(n => n.tier === t && noticeDone(n)).length;
    return { 1: true, 2: done(1) >= 2, 3: done(2) >= 2 };
  }
  screens.board = () => {
    S.story.seen.board = 1; S.story.notices = S.story.notices || {}; save();
    const tiers = noticeTiers(), tilt = ["-1.2deg", "0.8deg", "-0.4deg", "1.1deg", "-0.9deg", "0.5deg"];
    const shown = (D.notices || []).filter(n => tiers[n.tier]);
    h(`<section class="screen">${back("game", "Zpět do radnice")}<h1>Vývěska</h1>
      <p class="soft">Prosby lidí z Útočiště. Přečti si je anglicky, překlad je pod nimi.</p>
      <div class="notices">${shown.map((n, i) => {
        const done = noticeDone(n), claimed = S.story.notices[n.id], built = !!R[n.layer];
        return `<div class="notice ${claimed ? "done" : ""}" style="--tilt:${tilt[i % tilt.length]}">
          <h3>${esc(n.title)}</h3>
          <div class="n-en">${esc(n.en)} ${speakBtn(n.en, true)}</div>
          <div class="n-cs">${esc(n.cs)}</div>
          <div class="n-foot"><span>Odměna: ${esc(n.reward)}</span>
            ${claimed ? `<span class="stamp">✓ Splněno</span>` : done ? `<button class="primary" data-claim="${n.id}">Vyzvednout odměnu</button>`
              : built ? `<span>📍 ${esc(layerById(n.layer).name)}</span>` : `<span>🌫️ Cesta se teprve otevírá</span>`}</div>
        </div>`;
      }).join("")}</div>
      ${!tiers[3] ? `<p class="soft small center">Další prosby se objeví, až splníš dvě z těchto.</p>` : ""}
      <button class="ghost" id="toWorld">🗺️ Údolí duše</button>
    </section>`);
    bindBack(); bindSpeak($app);
    on("#toWorld", "click", () => go("world"));
    on("[data-claim]", "click", e => {
      const n = D.notices.find(x => x.id === e.currentTarget.dataset.claim);
      S.story.notices[n.id] = 1; save();
      const xp = parseInt((n.reward.match(/\+(\d+)/) || [0, 0])[1], 10);
      if (n.reward.includes("🍵")) giveItem("tea");
      if (xp) addXp(xp, n.title);
      buzz("win"); screens.board();
    });
  };

  // ---------- Schopnosti ----------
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

  screens.skills = () => {
    S.skills = S.skills || {};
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
    h(`<section class="screen">${back("menu", "Menu")}<h1>Strom schopností</h1>
      <p class="soft">Za každou novou úroveň dostaneš 1 bod. Volné body: <b class="gold">${pts}</b></p>
      <div class="tree">
        <div class="branch">${card(SKILLS[0])}<div class="link"></div>${card(SKILLS[1])}</div>
        <div class="branch">${card(SKILLS[2])}<div class="link"></div>${card(SKILLS[3])}</div>
        <div class="branch">${card(SKILLS[4])}</div>
      </div>
    </section>`);
    bindBack();
    on("[data-learn]", "click", e => {
      const id = e.currentTarget.dataset.learn;
      if (!freePoints()) return;
      S.skills[id] = skill(id) + 1; save(); buzz("win");
      toast(SKILLS.find(x => x.id === id).name + " " + S.skills[id]);
      screens.skills();
    });
  };

  // ---------- Boj na tahy (vybavování, čas, smrt) ----------
  const monster = (id) => D.bestiary.find(m => m.id === id);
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

  // Chyba do věty pro Dvojníka: gramatika z prvních lekcí (am/is/are, a/an, do/does, have/has)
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
    fix: w => !!makeError(w.ex)
  };
  const MODE_SECS = { type: 20, dict: 22, fill: 20, anagram: 24, build: 24, fix: 28 };
  const TIMER = [{ n: "Vypnuto", k: 0 }, { n: "Klidně", k: 1.6 }, { n: "Normálně", k: 1 }, { n: "Ostře", k: 0.7 }];
  const timerLevel = () => (S.settings.timer == null ? 2 : S.settings.timer);

  function rollMonster(wid) {
    const w = wordById(wid), layer = Math.max(S.story.layer, w.layer || 1);
    const pool = D.bestiary.filter(m => !m.boss && m.layer <= layer && m.modes.some(md => MODE_OK[md](w)));
    const bag = [];
    pool.forEach(m => { for (let i = 0; i < (m.id === "shadow" ? 3 : 2); i++) bag.push(m.id); });
    return bag.length ? pick(bag) : "shadow";
  }
  function chunksOf(sentence) {
    const t = sentence.trim().split(/\s+/);
    while (t.length > 6) { const i = Math.floor(Math.random() * (t.length - 1)); t.splice(i, 2, t[i] + " " + t[i + 1]); }
    return t;
  }

  function makeQuestion(w, m, avoid) {
    let ok = m.modes.filter(md => MODE_OK[md](w));
    if (!ok.length) ok = ["type", "dict", "build"].filter(md => MODE_OK[md](w));
    const fresh = ok.filter(md => md !== avoid);
    const mode = pick(fresh.length ? fresh : ok);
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
      q.prompt = `<div class="sentence">${esc(w.ex.replace(fillRe(w), "_____"))}</div><div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Doplň chybějící slovo</div>`;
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
      const err = S.story.layer >= 2 && q.seq.length === nWords(target) ? makeError(target) : null;
      if (err) tiles.push(err.tokens[err.i]);
      let n = 0; do { tiles = shuffle(tiles); n++; } while (tiles.slice(0, q.seq.length).join(" ") === q.seq.join(" ") && n < 20);
      q.tiles = tiles; q.joiner = " "; q.answers = [target]; q.secs += q.seq.length * 2; q.say = target;
      q.prompt = `<div class="ex-cs big-cs">${esc(w.exCs)}</div><div class="hint">Slož větu ve správném pořadí${err ? " (jeden kousek je navíc a špatně)" : ""}</div>`;
    } else if (mode === "fix") {
      const e = makeError(w.ex);
      Object.assign(q, { tokens: e.tokens, badI: e.i, rest: e.rest, answers: [e.good], step: 1, say: w.ex });
      q.prompt = `<div class="ex-cs">${esc(w.exCs)}</div><div class="hint">Dvojník udělal jednu chybu. Klepni na chybné slovo.</div>`;
    }
    return q;
  }

  let battle = null;
  let practice = false;
  function startBattle(sid) {
    const others = shadowIds().filter(x => x !== sid).slice(0, 2);
    act(); practice = false;
    go("battle", { ids: [sid].concat(others) });
  }
  function practiceBattle() {
    const known = shuffle(Object.keys(S.cards).filter(wordById)).slice(0, 3);
    if (!known.length) return toast("Nejdřív objev pár slov v předmětech.");
    act(); practice = true;
    go("battle", { ids: known });
  }
  function guardianBattle(roomId, onWin) {
    const ws = shuffle(roomWords(R[roomId]).filter(id => S.cards[id]));
    if (!ws.length) return onWin();
    act(); practice = false;
    go("battle", { boss: roomId, words: ws.slice(0, 6), onWin });
  }

  const sprCache = {};
  function sprImg(name, tint) {
    const k = name + (tint || "");
    if (sprCache[k]) return sprCache[k];
    const c = document.createElement("canvas"); window.drawSprite(c, name, 1);
    if (tint) { const x = c.getContext("2d"); x.globalCompositeOperation = "source-atop"; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); }
    return (sprCache[k] = c);
  }

  screens.battle = (cfg) => {
    if (Array.isArray(cfg)) cfg = { ids: cfg };
    if (!cfg || (!cfg.ids && !cfg.words)) return go("game");
    let foes;
    if (cfg.boss) {
      const m = monster("wraith");
      foes = [{ type: "wraith", wid: cfg.words[0], words: cfg.words, wi: 0, hp: m.hp, max: m.hp }];
    } else {
      foes = cfg.ids.map(id => { const type = rollMonster(id), m = monster(type); return { type, wid: id, hp: m.hp, max: m.hp }; });
    }
    foes.forEach(f => Object.assign(f, { state: "alive", x: 0, hit: 0, retried: false, q: null, prevMode: null }));
    battle = {
      foes, boss: cfg.boss || 0, onWin: cfg.onWin, cur: 0, hearts: maxHearts(), max: maxHearts(), streak: 0, best: 0, xp: 0, won: 0,
      uses: { empatie: skill("empatie") + (cfg.boss ? 1 : 0), odvaha: skill("odvaha") }, shake: 0, raf: 0, fx: [], loot: [],
      missed: {}, graded: {}, deadline: 0, tlen: 1, lock: true, met: {}
    };
    const first = !S.story.seen.battle2;
    const title = cfg.boss ? "⚔️ Strážce prahu" : practice ? "⚔️ Cvičný souboj" : "⚔️ Souboj";
    h(`<section class="screen battle ${cfg.boss ? "boss" : ""}">
      <div class="b-top"><b>${title}</b><button class="ghost small" id="flee">Ustoupit</button></div>
      ${first ? `<p class="note small">Odpověď teď píšeš sám. Spleteš se, nebo nestihneš čas? Příšera tě zasáhne. Když ti dojdou srdce, padneš a probudíš se u vstupu do místnosti. Přijdeš jen o kořist a XP z tohoto souboje. Délku času změníš v Nastavení.</p>` : ""}
      <div class="b-scene" id="scene"><canvas id="bcv"></canvas></div>
      <div class="tbar" id="tbar" ${timerLevel() ? "" : "hidden"}><i id="tfill"></i></div>
      <div class="b-stats"><span id="hearts"></span><span id="combo"></span></div>
      <div id="bq" class="obj-panel"></div>
    </section>`);
    if (first) { S.story.seen.battle2 = 1; save(); }
    on("#flee", "click", () => endBattle("flee"));
    const cv = $app.querySelector("#bcv");
    cv.width = 144 * 3; cv.height = 72 * 3;
    const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
    const n = battle.foes.length;
    battle.foes.forEach((f, i) => { f.x = n === 1 ? 48 : 22 + i * (56 / Math.max(1, n - 1)); f.base = 50 + (n > 1 && i % 2 ? 4 : 0); });
    const PL = sprImg("playerS");
    // pozadí boje podle místa (zeď a podlaha místnosti)
    const room = R[S.story.view] || R[1];
    const bg = document.createElement("canvas"); bg.width = 144; bg.height = 72;
    { const g = bg.getContext("2d");
      window.paintWall(g, room.wall, 0, 0, 144, 30, 5);
      window.paintFloor(g, room.floor, room.floorStyle || "wood", 0, 30, 144, 42, 9);
      const sh = g.createLinearGradient(0, 30, 0, 40); sh.addColorStop(0, "#00000080"); sh.addColorStop(1, "#00000000"); g.fillStyle = sh; g.fillRect(0, 30, 144, 10);
      const vg = g.createRadialGradient(72, 40, 20, 72, 40, 90); vg.addColorStop(0, "#00000000"); vg.addColorStop(1, cfg.boss ? "#3a0010d0" : "#000000a0"); g.fillStyle = vg; g.fillRect(0, 0, 144, 72); }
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
      ctx.fillStyle = "#000"; ctx.fillRect(-4, 0, 152, 72);
      ctx.drawImage(bg, 0, 0);
      B.foes.forEach((f, i) => {
        if (f.state === "gone") return;
        const m = monster(f.type), img = sprImg(m.spr, m.tint);
        const bob = Math.sin(now / 300 + i) * 1.5;
        ctx.globalAlpha = f.state === "alive" ? 1 : Math.max(0, 1 - (now - f.t) / 600);
        if (f.state !== "alive" && ctx.globalAlpha <= 0) { f.state = "gone"; ctx.globalAlpha = 1; return; }
        const base = f.base || 50;
        ctx.fillStyle = "#00000066"; ctx.beginPath(); ctx.ellipse(f.x, base, m.boss ? 16 : 9, 3, 0, 0, 7); ctx.fill();
        const scale = (m.boss ? 2.6 : 1.5) * (i === B.cur && f.state === "alive" ? 1.12 : 1);
        const w = 16 * scale;
        ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w);
        if (f.hit > now) { ctx.globalCompositeOperation = "lighter"; ctx.drawImage(img, f.x - w / 2, base - w + bob, w, w); ctx.globalCompositeOperation = "source-over"; }
        ctx.globalAlpha = 1;
        if (f.state === "alive") {
          if (f.max > 1) for (let j = 0; j < f.max; j++) { ctx.fillStyle = "#000"; ctx.fillRect(f.x - f.max * 2 + j * 4 - 1, base + 3, 5, 4); ctx.fillStyle = j < f.hp ? "#ff7a7a" : "#40304a"; ctx.fillRect(f.x - f.max * 2 + j * 4, base + 4, 3, 2); }
          if (i === B.cur) { const ay = Math.max(1, base - w - 6) + Math.sin(now / 200) * 1.5; ctx.fillStyle = "#000"; ctx.fillRect(f.x - 4, ay - 1, 8, 4); ctx.fillStyle = "#ffd75e"; ctx.fillRect(f.x - 3, ay, 6, 2); ctx.fillRect(f.x - 1, ay + 2, 2, 2); }
        }
      });
      ctx.fillStyle = "#00000066"; ctx.beginPath(); ctx.ellipse(122, 57, 7, 2.5, 0, 0, 7); ctx.fill();
      const lunge = B.lunge > now ? -6 : 0;
      ctx.save(); ctx.translate(133 + lunge, 0); ctx.scale(-1, 1); ctx.drawImage(PL, 0, 36 + (Math.floor(now / 500) % 2), 22, 22); ctx.restore();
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
    battleTurn();
  };

  // Když odejdeš z aplikace, čas se zastaví
  document.addEventListener("visibilitychange", () => {
    const B = battle; if (!B || !B.deadline || B.lock) return;
    if (document.hidden) B.pausedLeft = B.deadline - performance.now();
    else if (B.pausedLeft != null) { B.deadline = performance.now() + B.pausedLeft; B.pausedLeft = null; }
  });
  function battleStats() {
    const B = battle, hv = Math.max(0, B.hearts);
    $app.querySelector("#hearts").innerHTML = "❤️".repeat(hv) + "🖤".repeat(Math.max(0, B.max - hv));
    $app.querySelector("#combo").textContent = B.streak >= 2 ? `Combo ×${B.streak}` : "";
  }
  const alive = () => battle.foes.filter(f => f.state === "alive");
  function startTimer(extra) {
    const B = battle, k = TIMER[timerLevel()].k;
    if (!k) { B.deadline = 0; return; }
    const m = monster(B.foes[B.cur].type);
    B.tlen = (B.foes[B.cur].q.secs * k * (m.tf || 1) + (extra || 0)) * 1000;
    B.deadline = performance.now() + B.tlen;
  }

  function battleTurn(keepTime) {
    const B = battle;
    battleStats();
    if (B.hearts <= 0) return endBattle("dead");
    if (!alive().length) return endBattle("win");
    if (B.foes[B.cur].state !== "alive") B.cur = B.foes.indexOf(alive()[0]);
    const f = B.foes[B.cur], w = wordById(f.wid), m = monster(f.type);
    const q = f.q || (f.q = makeQuestion(w, m, f.prevMode));
    const p = $app.querySelector("#bq");
    const taunt = !B.met[B.cur] ? pick(m.taunts) : null; B.met[B.cur] = 1;
    const typed = ["type", "dict", "fill"].includes(q.mode) || (q.mode === "fix" && q.step === 2);
    const tiles = q.mode === "anagram" || q.mode === "build";
    q.placed = [];
    p.innerHTML = `<div class="kicker">${esc(m.cs)} · <i>${esc(m.en)}</i>${f.max > 1 ? ` · ${"♥".repeat(f.hp)}` : ""}${B.foes.length > 1 ? ` · ${B.cur + 1}/${B.foes.length}` : ""}</div>
      ${taunt ? `<div class="taunt">„${esc(taunt[0])}“ ${speakBtn(taunt[0], false)} <span class="soft small">${esc(taunt[1])}</span></div>` : ""}
      <div class="card shadow-card">${q.prompt}
        ${q.mode === "fix" ? `<div class="fixline">${q.tokens.map((t, i) => `<button class="tok ${q.step === 2 && i === q.badI ? "marked" : ""}" data-i="${i}" ${q.step === 2 ? "disabled" : ""}>${esc(t)}</button>`).join(" ")}</div>` : ""}
      </div>
      ${typed ? `<form id="ansF" class="ans"><input id="ans" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="${q.mode === "fix" ? "Napiš správné slovo" : "Napiš anglicky…"}" aria-label="Odpověď"><button class="primary" aria-label="Odeslat">⚔️</button></form>` : ""}
      ${tiles ? `<div class="slots" id="slots"></div><div class="tiles" id="tiles">${q.tiles.map((t, i) => `<button class="tile" data-t="${i}">${esc(t)}</button>`).join("")}</div>
        <button class="ghost small" id="undo">⌫ Vrátit</button>` : ""}
      <div class="sk-bar">
        ${skill("empatie") || B.uses.empatie ? `<button class="ghost small" id="useEmp" ${B.uses.empatie ? "" : "disabled"}>💗 Odhalit (${B.uses.empatie})</button>` : ""}
        ${skill("vhled") ? `<button class="ghost small" id="useVhl">👁️ Vhled</button>` : ""}
        ${skill("naslouchani") && (typed || tiles) ? `<button class="ghost small" id="useNas">👂 První písmeno</button>` : ""}
        ${skill("odvaha") || B.uses.odvaha ? `<span class="small soft">🛡️ Odvaha: ${B.uses.odvaha}</span>` : ""}
      </div>
      ${Object.keys(ITEMS).some(k => inv()[k]) ? `<div class="sk-bar items">${Object.keys(ITEMS).filter(k => inv()[k]).map(k => `<button class="ghost small" data-item="${k}" title="${esc(ITEMS[k].cs)}">${ITEMS[k].icon} ${inv()[k]}</button>`).join("")}</div>` : ""}
      <div id="skHint" class="ex-cs"></div><div id="after"></div>`;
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
    const clue = () => {
      const blank = w.ex.replace(fillRe(w), "…");
      return { type: blank, dict: w.cs, fill: w.cs, anagram: blank, build: "Začíná: " + (q.seq ? q.seq[0] : ""), fix: q.step === 2 ? "Správně: " + q.answers[0][0] + "…" : "Chyba bývá ve slovese (am/is/are, do/does) nebo ve členu (a/an)." }[q.mode];
    };
    const hintEl = p.querySelector("#skHint");
    on("#useEmp", "click", e => {
      if (!B.uses.empatie || B.lock) return;
      if (!reveal(p, q)) return;
      B.uses.empatie--;
      e.currentTarget.textContent = `💗 Odhalit (${B.uses.empatie})`; if (!B.uses.empatie) e.currentTarget.disabled = true;
    }, p);
    on("#useVhl", "click", () => { hintEl.textContent = clue(); }, p);
    on("#useNas", "click", () => { hintEl.textContent = "Začíná na: " + (tiles ? q.seq[0] : q.answers[0])[0].toUpperCase(); }, p);
    on("[data-item]", "click", e => {
      const k = e.currentTarget.dataset.item; if (!inv()[k] || B.lock) return;
      if (k === "tea" && B.hearts >= B.max) return toast("Srdce máš plná.");
      if (k === "shard" && !B.deadline) return toast("Čas je vypnutý, střep teď nepotřebuješ.");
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

  function gradeOnce(id, g) { const B = battle; if (B.graded[id]) return; B.graded[id] = 1; grade(id, g); }

  function resolve(res, given) {
    const B = battle; if (!B || B.lock) return;
    const f = B.foes[B.cur], m = monster(f.type), q = f.q, w = wordById(f.wid);
    const p = $app.querySelector("#bq"), now = performance.now();
    const ok = res === "ok" || res === "close";
    if (!ok && res !== "timeout" && B.uses.odvaha > 0 && !f.retried) {
      B.uses.odvaha--; f.retried = true; B.missed[f.wid] = 1; buzz("bad");
      p.querySelector("#after").innerHTML = `<div class="feedback no">🛡️ Odvaha tě chrání. Zkus to znovu.</div>`;
      const input = p.querySelector("#ans"); if (input) { input.value = ""; input.focus(); }
      if (q.seq) { q.placed = []; q.render(); }
      return;
    }
    B.lock = true; B.deadline = 0;
    p.querySelectorAll("#ans, #ansF button, .tile, .tok, #undo, [data-item], #useEmp").forEach(b => { b.disabled = true; });
    const answerText = q.mode === "fix" ? q.tokens.map((t, i) => i === q.badI ? `<b>${esc(q.answers[0] + q.rest)}</b>` : esc(t)).join(" ")
      : q.mode === "build" ? esc(q.answers[0]) : `<b>${esc(q.answers[0])}</b>`;
    let msg;
    if (ok) {
      B.streak++; B.best = Math.max(B.best, B.streak);
      const crit = B.streak >= 3 && res === "ok";
      f.hp = Math.max(0, f.hp - (crit ? 2 : 1)); f.hit = now + 150; B.lunge = now + 200;
      gradeOnce(f.wid, B.missed[f.wid] ? 1 : 3);
      B.xp += 3 + (crit ? 2 : 0);
      B.fx.push({ x: f.x, y: 26, t: now, c: "#f2c46d", txt: crit ? "KRIT!" : "-1" });
      buzz(crit ? "win" : "ok");
      if (f.hp <= 0) {
        f.state = "dead"; f.t = now; B.won++;
        if (!practice) {
          st().kills++; st().bestCombo = Math.max(st().bestCombo, B.streak);
          S.bestiary = S.bestiary || {}; S.bestiary[f.type] = (S.bestiary[f.type] || 0) + 1; save();
          if (Math.random() < 0.3 || m.boss) { const it = randomItem(); B.loot.push(it); B.fx.push({ x: f.x, y: 40, t: now + 200, c: "#5fd3a0", txt: ITEMS[it].icon }); }
        }
        msg = `${crit ? "Kritický zásah!" : "Zásah!"} ${m.cs} se rozplynul.`;
      } else {
        msg = crit ? "Kritický zásah!" : "Zásah!";
        if (f.words) { f.wi = (f.wi + 1) % f.words.length; f.wid = f.words[f.wi]; msg += " Strážce mění podobu."; }
        f.prevMode = q.mode; f.q = null;
      }
      if (res === "close") msg += " Skoro přesně, správně se píše:";
    } else {
      B.streak = 0;
      const dmg = res === "timeout" ? (m.tdmg || m.dmg) : m.dmg;
      B.hearts -= dmg; B.shake = now + 350;
      B.missed[f.wid] = 1; gradeOnce(f.wid, 1);
      B.fx.push({ x: 118, y: 46, t: now, c: "#f08a8a", txt: dmg > 1 ? "-❤❤" : "-❤" });
      buzz("bad");
      msg = res === "timeout" ? `Čas vypršel. ${m.cs} útočí!` : `${m.cs} tě zasáhl.`;
      if (given && q.mode !== "build" && q.mode !== "anagram") msg += ` Napsal jsi: „${esc(given)}“.`;
      f.prevMode = q.mode; f.q = null; f.retried = false;
    }
    speak(q.say || w.en);
    battleStats();
    const dead = B.hearts <= 0;
    p.querySelector("#after").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${msg}
      <div class="fb-word">${answerText} ${speakBtn(q.say || w.en, false)}</div><div class="soft small">${esc(w.en)} = ${esc(w.cs)}</div></div>
      <button class="primary" id="cont">${dead ? "☠ Dál" : "Dál"}</button>`;
    bindSpeak(p.querySelector("#after"));
    const cont = p.querySelector("#cont"); if (cont.scrollIntoView) cont.scrollIntoView({ behavior: "smooth", block: "nearest" });
    on("#cont", "click", () => {
      if (!battle) return;
      const list = alive();
      if (list.length) B.cur = B.foes.indexOf(list.find(x => B.foes.indexOf(x) > B.cur) || list[0]);
      battleTurn();
    }, p);
  }

  function endBattle(kind) {
    const B = battle; if (!B) return go("game");
    cancelAnimationFrame(B.raf);
    battle = null;
    const win = kind === "win", dead = kind === "dead";
    if (win) B.xp += B.boss ? 25 : 5;
    if (win && !practice && !B.loot.length) B.loot.push(randomItem());
    if (dead) { if (!practice) { st().deaths = (st().deaths || 0) + 1; save(); } }
    else { B.loot.forEach(it => giveItem(it)); if (B.xp) addXp(B.xp); }
    const p = $app.querySelector("#bq");
    const tb = $app.querySelector("#tbar"); if (tb) tb.hidden = true;
    const deathLine = pick([["You fall into the dark...", "Padáš do tmy..."], ["The shadows are strong today.", "Stíny jsou dnes silné."], ["Rest. Then try again.", "Odpočiň si. Pak to zkus znovu."]]);
    p.innerHTML = `<div class="b-result ${dead ? "dead" : ""}">
      <div class="glyph">${win ? "✦" : dead ? "☠" : "☾"}</div>
      <h2>${win ? (B.boss ? "Strážce poražen!" : "Vítězství!") : dead ? "Padl jsi" : "Ustoupil jsi"}</h2>
      ${dead ? `<div class="taunt">„${esc(deathLine[0])}“ ${speakBtn(deathLine[0], false)} <span class="soft small">${esc(deathLine[1])}</span></div>
        <p class="soft">${practice ? "Byl to jen trénink, nic jsi neztratil." : `Probudíš se u vstupu do místnosti. ${B.xp ? `Kořist a ${B.xp} XP z tohoto souboje se rozplynuly.` : "Kořist z tohoto souboje se rozplynula."} Slova ti zůstávají a příšery se vrátí.`}</p>`
        : `<p class="soft">${win ? (B.boss ? "Práh je volný. Můžeš projít dál." : "Všechny příšery se rozplynuly ve světle.") : "Příšery, které zůstaly, se vrátí a dostaneš další šanci."}</p>`}
      <div class="stats-row"><div><b>${dead ? 0 : "+" + B.xp}</b><small>XP</small></div><div><b>${B.won}/${B.foes.length}</b><small>poražených</small></div><div><b>×${B.best}</b><small>nejlepší combo</small></div></div>
      ${B.loot.length && !dead ? `<div class="kicker">Kořist</div><div class="loot">${B.loot.map(itemLine).join("")}</div>` : ""}
      ${freePoints() && !dead ? `<button class="ghost" id="toSkills">🌳 Máš volný bod schopností</button>` : ""}
      <button class="primary big" id="backRoom">${dead ? "Probudit se" : win && B.boss ? "Projít prahem" : "Zpět do místnosti"}</button></div>`;
    $app.querySelector("#flee").hidden = true;
    if (win) buzz("win"); else if (dead) buzz("bad");
    bindSpeak(p);
    on("#backRoom", "click", () => { if (win && B.onWin) B.onWin(); else go("game"); }, p);
    on("#toSkills", "click", () => go("skills"), p);
  }

  // ---------- Bestiář ----------
  screens.bestiary = () => {
    const seen = S.bestiary || {};
    h(`<section class="screen">${back("menu", "Menu")}<h1>Bestiář duše</h1>
      <p class="soft">Příšery, které v duši žijí. Místo kostek rozhoduje tvoje angličtina. Popisy jsou anglicky, překlad pod nimi.</p>
      <div class="bestiary">${D.bestiary.map(m => {
        const known = seen[m.id] || m.id === "shadow";
        return `<div class="beast ${known ? "" : "unknown"}">
          <canvas class="beast-img" data-spr="${m.spr}" data-tint="${m.tint || ""}"></canvas>
          <div class="beast-body">
            <div><b>${known ? esc(m.cs) : "???"}</b> ${known ? `<i class="soft">${esc(m.en)}</i>` : ""} <span class="small soft">· vrstva ${m.layer}${m.boss ? " · boss" : ""} · ${"♥".repeat(m.hp)}</span></div>
            ${known ? `<div class="beast-en">${esc(m.lore)} ${speakBtn(m.lore, false)}</div><div class="ex-cs">${esc(m.loreCs)}</div>
              <div class="small gold">⚔️ ${esc(m.tip)}</div><div class="small soft">Poraženo: ${seen[m.id] || 0}</div>` : `<div class="small soft">Ještě jsi ho nepotkal.</div>`}
          </div></div>`;
      }).join("")}</div>
      <p class="small soft">Typy příšer jsou inspirované dokumentem System Reference Document 5.1 (Wizards of the Coast, licence CC BY 4.0). Popisy a příběh jsou vlastní.</p>
    </section>`);
    bindBack(); bindSpeak($app);
    $app.querySelectorAll(".beast-img").forEach(c => {
      const img = sprImg(c.dataset.spr, c.dataset.tint || null);
      c.width = 48; c.height = 48; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
      if (c.closest(".unknown")) x.filter = "brightness(0)";
      x.drawImage(img, 0, 0, 48, 48);
    });
  };

  // ---------- Dialogy příběhu ----------
  function dialog(lines, done) {
    const box = document.getElementById("dialog"); if (!box) return done && done();
    let i = 0;
    const portrait = { mirror: "mirror", mentor: "mentor", guardian: "wraith", narrator: null };
    const name = { mirror: "Zrcadlo", mentor: "Průvodkyně", guardian: "Strážce prahu", narrator: "" };
    function show() {
      const l = lines[i];
      box.hidden = false;
      box.innerHTML = `<div class="dlg">
        ${portrait[l.who] ? `<canvas class="dlg-face" id="face"></canvas>` : ""}
        <div class="dlg-body">
          ${name[l.who] ? `<div class="kicker">${name[l.who]}</div>` : ""}
          ${l.en ? `<div class="dlg-en">${esc(l.en)} ${speakBtn(l.en, false)}</div><div class="dlg-cs">${esc(l.cs)}</div>` : `<div class="dlg-narr">${esc(l.cs)}</div>`}
          <button class="primary" id="dlgNext">${i < lines.length - 1 ? "Dál" : "Pokračovat"}</button>
        </div></div>`;
      if (portrait[l.who]) window.drawSprite(box.querySelector("#face"), portrait[l.who], 4);
      bindSpeak(box);
      if (l.en) speak(l.en);
      box.querySelector("#dlgNext").onclick = () => { i++; if (i < lines.length) show(); else { box.hidden = true; done && done(); } };
    }
    show();
  }

  // ---------- Menu ----------
  screens.menu = () => {
    const lv = level();
    h(`<section class="screen menu">
      ${back("game", "Zpět do hry")}
      <h1>Menu</h1>
      <div class="panel"><b>Úroveň ${lv.lvl} · ${lv.title}</b><span class="soft">${S.xp} XP</span></div>
      <div class="list">
        <button class="list-item" data-go="world"><b>🗺️ Krajina duše</b><small>Mapa světa, chůze mezi místy</small></button>
        ${S.story.layer >= 2 ? `<button class="list-item" data-go="board"><b>📜 Vývěska</b><small>Hlavní příběh: prosby lidí z Útočiště</small></button>` : ""}
        <button class="list-item" data-go="quests"><b>❗ Úkoly</b><small>${activeQuests().length} rozpracovaných</small></button>
        <button class="list-item" data-go="bag"><b>🎒 Batoh</b><small>Předměty a relikvie</small></button>
        <button class="list-item" data-go="bestiary"><b>👹 Bestiář</b><small>Příšery duše a jak je porazit</small></button>
        <button class="list-item" data-go="skills"><b>🌳 Strom schopností</b><small>${freePoints() ? "Volné body: " + freePoints() : "Empatie, Vhled, Odvaha…"}</small></button>
        <button class="list-item" data-go="journey"><b>🧭 Cesta hrdiny</b><small>${esc(window.JOURNEY[S.story.stage])}</small></button>
        <button class="list-item" data-go="map"><b>🧩 Přehled vrstev</b><small>Slova a hádanky v každé vrstvě</small></button>
        <button class="list-item" data-go="read"><b>📜 Svitky</b><small>Texty s překladem (${S.textsRead.length}/${D.texts.length})</small></button>
        <button class="list-item" data-go="stats"><b>📈 Pokrok</b><small>Slova, dny, graf</small></button>
        <button class="list-item" data-go="settings"><b>⚙️ Nastavení</b><small>Vibrace, zvuk, záloha</small></button>
      </div>
    </section>`);
    bindBack();
    on("[data-go]", "click", e => go(e.currentTarget.dataset.go));
  };

  screens.journey = () => {
    h(`<section class="screen">
      ${back("menu", "Menu")}<h1>Cesta hrdiny</h1>
      <p class="soft">Příběh sleduje cestu hrdiny podle Josepha Campbella. Každá vrstva duše je jedna nebo více etap.</p>
      <ol class="journey">${window.JOURNEY.map((s, i) => `<li class="${i < S.story.stage ? "past" : i === S.story.stage ? "here" : ""}"><span>${i + 1}</span>${esc(s)}${i === S.story.stage ? " <em>jsi tady</em>" : ""}</li>`).join("")}</ol>
    </section>`);
    bindBack();
  };

  screens.map = () => {
    h(`<section class="screen map">${back("menu", "Menu")}<h1>Mapa duše</h1>
      <p class="soft">Každá vrstva je o kus hlouběji. Další se otevře, když projdeš dveřmi té současné.</p>
      <ol class="layers">${D.layers.map(L => {
        const has = !!R[L.id], open = has && L.id <= S.story.layer;
        const state = !has ? "soon" : L.id === S.story.view ? "here" : open ? "past" : "locked";
        const total = has ? roomWords(R[L.id]).length : 0, found = has ? total - roomNew(R[L.id]) : 0;
        return `<li class="layer ${state}" style="--depth:${L.id}" ${open ? `data-room="${L.id}" role="button" tabindex="0"` : ""}>
          <div class="l-head"><b>${L.id}. ${esc(L.name)}</b><span>${state === "soon" ? "brzy" : state === "here" ? "jsi tady" : open ? "jít sem ›" : "zamčeno"}</span></div>
          <div class="l-sub">${esc(has ? R[L.id].title + " · " + L.sub : L.sub)}</div>
          ${has ? `<div class="bar thin"><i style="width:${Math.round(found / total * 100)}%"></i></div><small>${found} / ${total} slov · ${S.story.solved[L.id] || 0}/${RIDDLES_NEEDED} hádanek</small>` : ""}
        </li>`;
      }).join("")}</ol>
    </section>`);
    bindBack();
    on("[data-room]", "click", e => enterRoom(+e.currentTarget.dataset.room));
  };

  // ---------- Svitky (čtení s překladem) ----------
  screens.read = () => {
    h(`<section class="screen">${back("menu", "Menu")}<h1>Svitky</h1>
      <p class="soft">Svitky najdeš v místnostech. Tady si je můžeš přečíst znovu.</p>
      <div class="list">${D.texts.map(t => {
        const open = t.layer <= S.story.layer, done = S.textsRead.includes(t.id);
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
      ${back("game", "Zpět do místnosti")}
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
        save(); toast("Přidáno. Vrátí se jako stín."); pop.hidden = true;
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
      <p class="soft small center">Do hloubi duše · verze 2.4 (boj psaním)</p>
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

  window.__duse = { get state() { return S; }, go, get game() { return game; }, nextStep, riddleState, get battle() { return battle; }, makeError, checkTyped };
  go("game");
})();
