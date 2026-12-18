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

  // ---------- Předměty ----------
  function onObject(roomId, o) {
    const r = R[roomId];
    act();
    if (o.text) return go("text", o.text);
    if (o.chest) return openChest(roomId, o);
    if (o.door) {
      if (S.story.passed[roomId] && r.next) return enterRoom(r.next);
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
    shard: { en: "mirror shard", cs: "střep zrcadla", icon: "🪞", desc: "V boji škrtne jednu špatnou odpověď." }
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

  // ---------- Krajina duše (mapa světa) ----------
  const SPOTS = { 1: [1, 1, "house"], 2: [5, 2, "arch"], 3: [2, 4, "cave"], 4: [6, 5, "cave"], 5: [2, 7, "tower"], 6: [6, 8, "tower"], 7: [4, 10, "star"] };
  function worldPath() {
    const tiles = new Set(), ids = Object.keys(SPOTS).map(Number);
    for (let i = 0; i < ids.length - 1; i++) {
      let [x, y] = SPOTS[ids[i]], [tx, ty] = SPOTS[ids[i + 1]];
      y += 1; ty = ty - 1 >= 0 ? ty : ty;
      tiles.add(x + "," + y);
      while (y < ty) { y++; tiles.add(x + "," + y); }
      while (x !== tx) { x += Math.sign(tx - x); tiles.add(x + "," + y); }
      while (y < ty + 1 && y < 10) { y++; if (!(x === tx && y === SPOTS[ids[i + 1]][1])) tiles.add(x + "," + y); }
    }
    return tiles;
  }
  screens.world = () => {
    const path = worldPath();
    const stars = Array.from({ length: 24 }, () => [Math.random() * 144, Math.random() * 60, Math.random() * 6]);
    const objects = D.layers.map(L => {
      const [x, y, spr] = SPOTS[L.id];
      const open = !!R[L.id] && L.id <= S.story.layer;
      return { id: "loc" + L.id, layer: L.id, spr, x, y, words: [], dim: !open, glint: open && L.id === S.story.layer && !S.story.passed[L.id],
        en: L.name, cs: L.sub, line: L.desc };
    });
    const view = S.story.view || 1;
    const [sx, sy] = SPOTS[view];
    const world = { title: "Krajina duše", start: [sx, Math.min(10, sy + 1)], minY: 0, noShadows: true, objects,
      drawBg(b, now, T) {
        const g = b.createLinearGradient(0, 0, 0, 176); g.addColorStop(0, "#34406a"); g.addColorStop(0.5, "#241a46"); g.addColorStop(1, "#0d0820");
        b.fillStyle = g; b.fillRect(0, 0, 144, 176);
        stars.forEach(([x, y, ph]) => { b.fillStyle = Math.sin(now / 500 + ph) > 0.3 ? "#fff6dd" : "#8a80b0"; b.fillRect(Math.round(x), Math.round(y), 1, 1); });
        path.forEach(k => { const [x, y] = k.split(",").map(Number); b.fillStyle = "#6a5a8a66"; b.fillRect(x * T + 2, y * T + 2, T - 4, T - 4); b.fillStyle = "#f2c46d33"; b.fillRect(x * T + 7, y * T + 7, 2, 2); });
      } };
    h(`<section class="screen game">
      <div class="room-head">${back("game", "Zpět")}<b>Krajina duše</b><span></span></div>
      <p class="soft small center">Čím níž, tím hlouběji do duše. Klepni na místo a dojdi tam.</p>
      <div class="room-wrap"><canvas id="roomCanvas" aria-label="Mapa světa"></canvas></div>
      <div id="panel" class="obj-panel"><p class="soft">Světlá místa jsou otevřená. Ztmavlá místa se odkryjí, až projdeš hlouběji.</p></div>
    </section>`);
    bindBack();
    game = window.createRoom($app.querySelector("#roomCanvas"), world, {
      isNew: () => false, shadows: () => [], highlight: () => ({ obj: "loc" + S.story.layer }), doorOpen: () => false,
      onShadow: () => {},
      onObject: (o) => {
        const p = document.getElementById("panel"), open = !o.dim;
        p.innerHTML = `<div class="obj-title"><b>${o.layer}. ${esc(o.en)}</b></div><p class="soft small">${esc(o.cs)} · ${esc(o.line)}</p>
          ${open ? `<button class="primary" id="enter">Vstoupit: ${esc(R[o.layer].title)}</button>` : `<p class="small lock">${R[o.layer] ? "🔒 Otevře se, až projdeš dveřmi předchozí vrstvy." : "🌫️ Tahle část duše se teprve píše."}</p>`}`;
        on("#enter", "click", () => enterRoom(o.layer), p);
      }
    });
  };

  // ---------- Schopnosti ----------
  const SKILLS = [
    { id: "empatie", name: "Empatie", icon: "💗", max: 2, desc: "V boji odstraní jednu špatnou odpověď. Počet použití za boj = úroveň." },
    { id: "vhled", name: "Vhled", icon: "👁️", max: 1, req: "empatie", desc: "V boji ukáže příkladovou větu jako nápovědu. Hádanky mají překlad hned." },
    { id: "odvaha", name: "Odvaha", icon: "🛡️", max: 2, desc: "Když se spleteš, dostaneš druhý pokus. Počet za boj = úroveň." },
    { id: "odolnost", name: "Odolnost", icon: "❤️", max: 2, req: "odvaha", desc: "+1 srdce v každém boji za úroveň." },
    { id: "naslouchani", name: "Naslouchání", icon: "👂", max: 1, desc: "Nápověda prvního písmene, když píšeš anglické slovo." }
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

  // ---------- Boj na tahy ----------
  function distractors(w, field, n) {
    const pool = allWords().filter(x => x.id !== w.id && x[field] !== w[field]);
    return shuffle(shuffle(pool.filter(x => x.layer === w.layer)).concat(shuffle(pool)))
      .filter((x, i, a) => a.findIndex(y => y[field] === x[field]) === i).slice(0, n);
  }
  function makeQuestion(w) {
    let mode = ["listen", "en2cs", "cs2en", "fill"][Math.floor(Math.random() * 4)];
    const core = w.en.replace(/^to /, "").replace(/[.?!]$/, "");
    const re = new RegExp("\\b" + core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*", "i");
    if (mode === "fill" && (!re.test(w.ex) || core.split(" ").length > 2)) mode = "en2cs";
    if (mode === "fill") {
      const answer = w.ex.match(re)[0];
      return { mode, answer, prompt: `<div class="sentence">${esc(w.ex.replace(re, "_____"))}</div><div class="ex-cs">${esc(w.exCs)}</div>`,
        opts: shuffle([{ id: w.id, label: answer }].concat(distractors(w, "en", 2).map(x => ({ id: x.id, label: x.en.replace(/^to /, "") })))) };
    }
    const field = mode === "cs2en" ? "en" : "cs";
    return { mode, answer: w.en.replace(/^to /, ""),
      prompt: mode === "listen" ? `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Stín šeptá slovo. Co znamená?</div>`
        : mode === "cs2en" ? `<div class="word">${esc(w.cs)}</div><div class="hint">Jak se to řekne anglicky?</div>`
          : `<div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="hint">Co to znamená?</div>`,
      opts: shuffle([w].concat(distractors(w, field, 2))).map(x => ({ id: x.id, label: x[field] })) };
  }

  let battle = null;
  let practice = false;
  function startBattle(sid) {
    const others = shadowIds().filter(x => x !== sid).slice(0, 2);
    act(); practice = false;
    go("battle", [sid].concat(others));
  }
  function practiceBattle() {
    const known = shuffle(Object.keys(S.cards).filter(wordById)).slice(0, 3);
    if (!known.length) return toast("Nejdřív objev pár slov v předmětech.");
    act(); practice = true;
    go("battle", known);
  }

  screens.battle = (ids) => {
    if (!ids || !ids.length) return go("game");
    battle = {
      foes: ids.map((id, i) => ({ id, state: "alive", x: 0, hit: 0, retried: false, failed: false })),
      cur: 0, hearts: maxHearts(), max: maxHearts(), streak: 0, best: 0, xp: 0, won: 0,
      uses: { empatie: skill("empatie"), odvaha: skill("odvaha") }, shake: 0, raf: 0, fx: [], loot: []
    };
    const first = !S.story.seen.battle;
    h(`<section class="screen battle">
      <div class="b-top"><b>⚔️ ${practice ? "Cvičný souboj" : "Souboj se stíny"}</b><button class="ghost small" id="flee">Ustoupit</button></div>
      ${first ? `<p class="note small">Správná odpověď = zásah. Když se spleteš, stín tě zasáhne a uteče. Prohrát se ale nedá, nejhorší je ústup.</p>` : ""}
      <div class="b-scene" id="scene"><canvas id="bcv"></canvas></div>
      <div class="b-stats"><span id="hearts"></span><span id="combo"></span></div>
      <div id="bq" class="obj-panel"></div>
    </section>`);
    if (first) { S.story.seen.battle = 1; save(); }
    on("#flee", "click", () => endBattle(true));
    const cv = $app.querySelector("#bcv");
    cv.width = 144 * 3; cv.height = 72 * 3;
    const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
    const n = battle.foes.length;
    battle.foes.forEach((f, i) => { f.x = n === 1 ? 72 : 48 + i * (84 / Math.max(1, n - 1)); });
    const spr = (name) => { const c = document.createElement("canvas"); window.drawSprite(c, name, 1); return c; };
    const SH = spr("shadow"), PL = spr("player");
    function draw(now) {
      if (!battle || !cv.isConnected) return;
      const B = battle;
      ctx.setTransform(3, 0, 0, 3, B.shake > now ? (Math.random() - 0.5) * 6 : 0, 0);
      const g = ctx.createLinearGradient(0, 0, 0, 72); g.addColorStop(0, "#1a1235"); g.addColorStop(1, "#3a2a5a");
      ctx.fillStyle = g; ctx.fillRect(-4, 0, 152, 72);
      ctx.fillStyle = "#00000040"; ctx.fillRect(-4, 48, 152, 24);
      B.foes.forEach((f, i) => {
        if (f.state === "gone") return;
        const bob = Math.sin(now / 300 + i) * 1.5;
        ctx.globalAlpha = f.state === "alive" ? 1 : Math.max(0, 1 - (now - f.t) / 600);
        if (f.state !== "alive" && ctx.globalAlpha <= 0) f.state = "gone";
        ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(f.x, 44, 9, 3, 0, 0, 7); ctx.fill();
        const scale = i === B.cur && f.state === "alive" ? 1.6 : 1.3;
        const w = 16 * scale, dy = f.state === "fled" ? -(now - f.t) / 20 : 0;
        ctx.drawImage(SH, f.x - w / 2, 42 - w + bob + dy, w, w);
        if (f.hit > now) { ctx.globalCompositeOperation = "lighter"; ctx.drawImage(SH, f.x - w / 2, 42 - w + bob, w, w); ctx.globalCompositeOperation = "source-over"; }
        ctx.globalAlpha = 1;
        if (i === B.cur && f.state === "alive") {
          const ay = 8 + Math.sin(now / 200) * 1.5;
          ctx.fillStyle = "#f2c46d"; ctx.fillRect(f.x - 3, ay, 6, 2); ctx.fillRect(f.x - 1, ay + 2, 2, 2);
        }
      });
      ctx.drawImage(PL, 10, 46, 20, 20);
      for (let i = B.fx.length - 1; i >= 0; i--) {
        const p = B.fx[i], k = (now - p.t) / 700;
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

  function battleStats() {
    const B = battle;
    $app.querySelector("#hearts").innerHTML = "❤️".repeat(B.hearts) + "🖤".repeat(B.max - B.hearts);
    $app.querySelector("#combo").textContent = B.streak >= 2 ? `Combo ×${B.streak}` : "";
  }
  function battleTurn() {
    const B = battle;
    battleStats();
    while (B.cur < B.foes.length && B.foes[B.cur].state !== "alive") B.cur++;
    if (B.cur >= B.foes.length || B.hearts <= 0) return endBattle(false);
    const f = B.foes[B.cur], w = wordById(f.id);
    const q = f.q || (f.q = makeQuestion(w));
    const p = $app.querySelector("#bq");
    p.innerHTML = `<div class="kicker">Stín ${B.cur + 1} / ${B.foes.length}</div><div class="card shadow-card">${q.prompt}</div>
      <div class="opts">${q.opts.map(o => `<button class="opt" data-id="${esc(o.id)}">${esc(o.label)}</button>`).join("")}</div>
      <div class="sk-bar">
        ${skill("empatie") ? `<button class="ghost small" id="useEmp" ${B.uses.empatie ? "" : "disabled"}>💗 Empatie (${B.uses.empatie})</button>` : ""}
        ${skill("vhled") ? `<button class="ghost small" id="useVhl">👁️ Vhled</button>` : ""}
        ${skill("naslouchani") && (q.mode === "cs2en" || q.mode === "fill") ? `<button class="ghost small" id="useNas">👂 První písmeno</button>` : ""}
        ${skill("odvaha") || B.uses.odvaha ? `<span class="small soft">🛡️ Odvaha: ${B.uses.odvaha}</span>` : ""}
      </div>
      ${Object.keys(ITEMS).some(k => inv()[k]) ? `<div class="sk-bar items">${Object.keys(ITEMS).filter(k => inv()[k]).map(k => `<button class="ghost small" data-item="${k}" title="${esc(ITEMS[k].cs)}">${ITEMS[k].icon} ${inv()[k]}</button>`).join("")}</div>` : ""}<div id="skHint" class="ex-cs"></div><div id="after"></div>`;
    bindSpeak(p);
    if (q.mode === "listen" || q.mode === "en2cs") speak(w.en);
    on("#useEmp", "click", e => {
      const wrong = [...p.querySelectorAll(".opt")].filter(b => b.dataset.id !== w.id && !b.disabled);
      if (!wrong.length || !B.uses.empatie) return;
      B.uses.empatie--; wrong[0].disabled = true; wrong[0].classList.add("gone");
      e.currentTarget.textContent = `💗 Empatie (${B.uses.empatie})`; if (!B.uses.empatie) e.currentTarget.disabled = true;
    }, p);
    on("#useVhl", "click", () => { p.querySelector("#skHint").textContent = q.mode === "fill" ? w.cs : w.ex.replace(new RegExp(w.en.replace(/^to /, ""), "i"), "…"); }, p);
    on("#useNas", "click", () => { p.querySelector("#skHint").textContent = "Začíná na: " + q.answer[0].toUpperCase(); }, p);
    on("[data-item]", "click", e => {
      const k = e.currentTarget.dataset.item; if (!inv()[k]) return;
      if (k === "tea" && B.hearts >= B.max) return toast("Srdce máš plná.");
      if (k === "shard") { const wrong = [...p.querySelectorAll(".opt")].filter(b => b.dataset.id !== w.id && !b.disabled); if (!wrong.length) return; wrong[0].disabled = true; wrong[0].classList.add("gone"); }
      if (k === "tea") { B.hearts++; battleStats(); }
      if (k === "feather") p.querySelector("#skHint").textContent = q.mode === "fill" ? w.cs : w.ex.replace(new RegExp(w.en.replace(/^to /, ""), "i"), "…");
      if (k === "candle") { B.uses.odvaha++; }
      inv()[k]--; save(); buzz("ok"); toast(ITEMS[k].icon + " " + ITEMS[k].cs);
      e.currentTarget.textContent = ITEMS[k].icon + " " + inv()[k]; if (!inv()[k]) e.currentTarget.disabled = true;
    }, p);
    on(".opt", "click", e => answerBattle(e.currentTarget, f, w, q), p);
  }

  function answerBattle(btn, f, w, q) {
    const B = battle, p = $app.querySelector("#bq"), now = performance.now();
    const ok = btn.dataset.id === w.id;
    if (!ok && B.uses.odvaha > 0 && !f.retried) {
      B.uses.odvaha--; f.retried = true; f.failed = true;
      btn.disabled = true; btn.classList.add("wrong"); buzz("bad");
      p.querySelector("#after").innerHTML = `<div class="feedback no">🛡️ Odvaha tě chrání. Zkus to znovu.</div>`;
      return;
    }
    p.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (b.dataset.id === w.id) b.classList.add("right"); });
    if (ok) {
      B.streak++; B.best = Math.max(B.best, B.streak); B.won++;
      if (!practice) { st().kills++; st().bestCombo = Math.max(st().bestCombo, B.streak); save(); }
      const gain = 4 + (B.streak >= 3 ? 2 : 0);
      B.xp += gain;
      grade(f.id, f.failed ? 1 : 3);
      f.state = "dead"; f.t = now; f.hit = now + 150;
      B.fx.push({ x: f.x, y: 30, t: now, c: "#f2c46d", txt: B.streak >= 3 ? "KRIT!" : "-1" });
      if (!practice && Math.random() < 0.3) { const it = randomItem(); B.loot.push(it); giveItem(it); B.fx.push({ x: f.x, y: 40, t: now + 200, c: "#5fd3a0", txt: ITEMS[it].icon }); }
      buzz(B.streak >= 3 ? "win" : "ok");
    } else {
      btn.classList.add("wrong");
      B.streak = 0; B.hearts--; B.shake = now + 350;
      grade(f.id, 1);
      f.state = "fled"; f.t = now;
      B.fx.push({ x: 20, y: 52, t: now, c: "#f08a8a", txt: "-❤" });
      buzz("bad");
    }
    if (q.mode === "fill") speak(w.ex);
    battleStats();
    p.querySelector("#after").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? (B.streak >= 3 ? "Kritický zásah! Stín se rozplynul." : "Zásah! Stín se rozplynul.") : "Stín tě zasáhl a utekl. Vrátí se později."}
      <div class="fb-word"><b>${esc(w.en)}</b> = ${esc(w.cs)}</div></div><button class="primary" id="cont">Dál</button>`;
    on("#cont", "click", () => { B.cur++; battleTurn(); }, p);
  }

  function endBattle(fled) {
    const B = battle; if (!B) return go("game");
    cancelAnimationFrame(B.raf);
    const win = !fled && B.hearts > 0 && B.won === B.foes.length;
    if (win) B.xp += 5;
    if (win && !practice && !B.loot.length) { const it = randomItem(); B.loot.push(it); giveItem(it); }
    battle = null;
    if (B.xp) addXp(B.xp);
    const p = $app.querySelector("#bq");
    p.innerHTML = `<div class="b-result">
      <div class="glyph">${win ? "✦" : "☾"}</div>
      <h2>${win ? "Vítězství!" : fled ? "Ustoupil jsi" : B.hearts > 0 ? "Souboj skončil" : "Nabíráš síly"}</h2>
      <p class="soft">${win ? "Všechny stíny se rozplynuly ve světle." : "Nevadí. Stíny, které utekly, se vrátí a dostaneš další šanci."}</p>
      <div class="stats-row"><div><b>+${B.xp}</b><small>XP</small></div><div><b>${B.won}/${B.foes.length}</b><small>stínů</small></div><div><b>×${B.best}</b><small>nejlepší combo</small></div></div>
      ${B.loot.length ? `<div class="kicker">Kořist</div><div class="loot">${B.loot.map(itemLine).join("")}</div>` : ""}
      ${freePoints() ? `<button class="ghost" id="toSkills">🌳 Máš volný bod schopností</button>` : ""}
      <button class="primary big" id="backRoom">Zpět do místnosti</button></div>`;
    $app.querySelector("#flee").hidden = true;
    if (win) buzz("win");
    bindSpeak(p);
    on("#backRoom", "click", () => go("game"), p);
    on("#toSkills", "click", () => go("skills"), p);
  }

  // ---------- Dialogy příběhu ----------
  function dialog(lines, done) {
    const box = document.getElementById("dialog"); if (!box) return done && done();
    let i = 0;
    const portrait = { mirror: "mirror", mentor: "mentor", narrator: null };
    const name = { mirror: "Zrcadlo", mentor: "Průvodkyně", narrator: "" };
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
        <button class="list-item" data-go="quests"><b>❗ Úkoly</b><small>${activeQuests().length} rozpracovaných</small></button>
        <button class="list-item" data-go="bag"><b>🎒 Batoh</b><small>Předměty a relikvie</small></button>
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
      <p class="soft small center">Do hloubi duše · verze 2 (místnosti)</p>
    </section>`);
    bindBack();
    on("#vib", "input", e => { st.vib = +e.target.value; $app.querySelector("#vibName").textContent = VIB_NAMES[st.vib]; save(); buzz("ok"); });
    on("#snd", "change", e => { st.sound = e.target.checked; save(); });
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

  window.__duse = { get state() { return S; }, go, get game() { return game; }, nextStep, riddleState };
  go("game");
})();
