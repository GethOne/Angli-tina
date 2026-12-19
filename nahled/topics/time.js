/* Téma Čas: Hodinová věž a Pán času (zkušební level roguelite výprav).
   Slova po patrech (poznat / napsat / použít ve větě), generátor časů a dat s přijímanými variantami
   (half past six = six thirty), britské datum (the third of May), hádanky patra, zamrzlí lidé, boss a kouzlo at / on / in. */
(function () {
  "use strict";
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const DAYS_CS = ["pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota", "neděle"];
  const DAYS_CS_ACC = ["v pondělí", "v úterý", "ve středu", "ve čtvrtek", "v pátek", "v sobotu", "v neděli"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MONTHS_CS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
  const MONTHS_GEN = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];
  const MONTHS_LOC = ["v lednu", "v únoru", "v březnu", "v dubnu", "v květnu", "v červnu", "v červenci", "v srpnu", "v září", "v říjnu", "v listopadu", "v prosinci"];
  const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const TENS = ["", "", "twenty", "thirty", "forty", "fifty"];
  const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
  const num = (n) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  const ord = (n) => n <= 20 ? ORD[n] : n === 30 ? "thirtieth" : TENS[Math.floor(n / 10)] + "-" + ORD[n % 10];
  const sfx = (n) => (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const uniq = (a) => [...new Set(a)];
  // pomlčky v číslech: přijmi i "twenty five"
  const dehyph = (list) => uniq(list.concat(list.map(s => s.replace(/-/g, " "))));

  // ---------- Hodiny ----------
  function clock(h, m) {
    const h12 = ((h - 1) % 12) + 1, next = (h12 % 12) + 1;
    let en;
    if (m === 0) en = `${num(h12)} o'clock`;
    else if (m === 15) en = `quarter past ${num(h12)}`;
    else if (m === 30) en = `half past ${num(h12)}`;
    else if (m === 45) en = `quarter to ${num(next)}`;
    else if (m < 30) en = `${num(m)} past ${num(h12)}`;
    else en = `${num(60 - m)} to ${num(next)}`;
    const digital = m === 0 ? [`${num(h12)}`, `${num(h12)} o'clock`] : [`${num(h12)} ${m < 10 ? "oh " + num(m) : num(m)}`];
    const extra = [];
    if (m === 15) extra.push(`a quarter past ${num(h12)}`);
    if (m === 45) extra.push(`a quarter to ${num(next)}`);
    if (m % 5 === 0 && m && m !== 15 && m !== 30 && m !== 45) extra.push(m < 30 ? `${num(m)} minutes past ${num(h12)}` : `${num(60 - m)} minutes to ${num(next)}`);
    const pad = String(m).padStart(2, "0");
    const base = dehyph([en].concat(digital, extra));
    const alts = uniq(base.concat(base.map(s => "it's " + s), base.map(s => "it is " + s), [`${h12}:${pad}`, `${h12}.${pad}`]));
    return { en, alts, h: h12, m, digits: `${h12}:${pad}` };
  }
  function clockSvg(h, m, size) {
    const s = size || 84, c = s / 2, r = s / 2 - 4;
    const ang = (v, max) => (v / max) * Math.PI * 2 - Math.PI / 2;
    const ha = ang((h % 12) + m / 60, 12), ma = ang(m, 60);
    let ticks = "";
    for (let i = 0; i < 12; i++) { const a = ang(i, 12), r1 = i % 3 ? r - 4 : r - 8; ticks += `<line x1="${c + Math.cos(a) * r1}" y1="${c + Math.sin(a) * r1}" x2="${c + Math.cos(a) * (r - 1)}" y2="${c + Math.sin(a) * (r - 1)}" stroke="#1d1b20" stroke-width="${i % 3 ? 1.4 : 2.6}"/>`; }
    return `<svg class="clock" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" aria-label="hodiny ${h}:${String(m).padStart(2, "0")}">
      <circle cx="${c}" cy="${c}" r="${r}" fill="#f6efe0" stroke="#1d1b20" stroke-width="3"/>${ticks}
      <line x1="${c}" y1="${c}" x2="${c + Math.cos(ha) * r * 0.5}" y2="${c + Math.sin(ha) * r * 0.5}" stroke="#1d1b20" stroke-width="4" stroke-linecap="round"/>
      <line x1="${c}" y1="${c}" x2="${c + Math.cos(ma) * r * 0.8}" y2="${c + Math.sin(ma) * r * 0.8}" stroke="#d9503f" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="${c}" cy="${c}" r="3" fill="#1d1b20"/></svg>`;
  }
  const randClock = () => clock(1 + Math.floor(Math.random() * 12), pick([0, 0, 15, 30, 30, 45, 5, 10, 20, 25, 35, 40, 50, 55]));

  // ---------- Datum po britsku ----------
  function date(d, mo) {
    const M = MONTHS[mo], o = ord(d), n = d + sfx(d);
    const en = `the ${o} of ${M}`;
    const alts = dehyph([en, `${o} of ${M}`, `the ${n} of ${M}`, `${n} of ${M}`, `${n} ${M}`, `${d} ${M}`, `${M} the ${o}`, `${M} ${o}`, `${M} ${n}`, `${M} ${d}`]);
    return { en, alts, cs: `${d}. ${MONTHS_GEN[mo]}`, d, mo };
  }
  const randDate = () => { const mo = Math.floor(Math.random() * 12); return date(1 + Math.floor(Math.random() * 28), mo); };
  function dayDate() {
    const di = Math.floor(Math.random() * 7), dt = randDate(), D = DAYS[di];
    const en = `${D}, ${dt.en}`;
    const alts = uniq(dt.alts.flatMap(a => [`${D}, ${a}`, `${D} ${a}`]));
    return { en, alts, cs: `${DAYS_CS[di]} ${dt.cs}` };
  }

  // ---------- Slova po patrech ----------
  const W = [];
  const add = (floor, id, en, cs, ex, exCs) => W.push({ id: "tm-" + id, layer: 0, topic: "time", floor, en, cs, ex, exCs });
  // 1. patro: dny a části dne (poznat)
  [["I see my client on Monday.", "Klienta mám v pondělí."], ["On Tuesday I work late.", "V úterý pracuju dlouho."], ["We meet every Wednesday.", "Scházíme se každou středu."], ["Thursday is a busy day.", "Čtvrtek je rušný den."],
    ["On Friday I am tired.", "V pátek jsem unavený."], ["On Saturday we sleep long.", "V sobotu dlouho spíme."], ["Sunday is a quiet day.", "Neděle je klidný den."]]
    .forEach(([ex, exCs], i) => add(1, DAYS[i].toLowerCase(), DAYS[i], DAYS_CS[i], ex, exCs));
  add(1, "morning", "morning", "ráno, dopoledne", "I feel calm in the morning.", "Ráno se cítím klidně.");
  add(1, "afternoon", "afternoon", "odpoledne", "The session is in the afternoon.", "Sezení je odpoledne.");
  add(1, "evening", "evening", "večer", "In the evening I read.", "Večer čtu.");
  add(1, "night", "night", "noc", "He can't sleep at night.", "V noci nemůže spát.");
  add(1, "today", "today", "dnes", "How do you feel today?", "Jak se dnes cítíš?");
  add(1, "tomorrow", "tomorrow", "zítra", "See you tomorrow.", "Uvidíme se zítra.");
  add(1, "yesterday", "yesterday", "včera", "Yesterday was a hard day.", "Včera byl těžký den.");
  add(1, "week", "week", "týden", "I have three sessions this week.", "Tento týden mám tři sezení.");
  add(1, "weekend", "weekend", "víkend", "Have a nice weekend!", "Hezký víkend!");
  add(1, "day", "day", "den", "What day is it today?", "Jaký je dnes den?");
  // 2. patro: měsíce, roční období, data (napsat)
  [["It snows in January.", "V lednu sněží."], ["February is a short month.", "Únor je krátký měsíc."], ["In March the snow melts.", "V březnu sníh taje."], ["April is a rainy month.", "Duben je deštivý měsíc."],
    ["My birthday is in May.", "Narozeniny mám v květnu."], ["June is warm.", "Červen je teplý."], ["In July we go to the sea.", "V červenci jezdíme k moři."], ["August is hot.", "Srpen je horký."],
    ["School starts in September.", "Škola začíná v září."], ["October is a golden month.", "Říjen je zlatý měsíc."], ["November is grey and dark.", "Listopad je šedý a tmavý."], ["December is cold.", "Prosinec je studený."]]
    .forEach(([ex, exCs], i) => add(2, MONTHS[i].toLowerCase(), MONTHS[i], MONTHS_CS[i], ex, exCs));
  add(2, "spring", "spring", "jaro", "In spring everything grows.", "Na jaře všechno roste.");
  add(2, "summer", "summer", "léto", "It snows in summer here!", "Tady sněží v létě!");
  add(2, "autumn", "autumn", "podzim", "Autumn is my favourite season.", "Podzim je moje oblíbené roční období.");
  add(2, "winter", "winter", "zima", "Winter is long in the mountains.", "V horách je zima dlouhá.");
  add(2, "month", "month", "měsíc", "I see her once a month.", "Vídám ji jednou za měsíc.");
  add(2, "year", "year", "rok", "Happy New Year!", "Šťastný nový rok!");
  add(2, "birthday", "birthday", "narozeniny", "When is your birthday?", "Kdy máš narozeniny?");
  add(2, "date", "date", "datum", "What is the date today?", "Kolikátého je dnes?");
  add(2, "season", "season", "roční období", "Which season do you like?", "Které roční období máš rád?");
  // 3. patro: hodiny (použít ve větě)
  add(3, "oclock", "o'clock", "hodin (celá hodina)", "The session starts at ten o'clock.", "Sezení začíná v deset hodin.");
  add(3, "halfpast", "half past", "půl (po celé hodině)", "We meet at half past six.", "Sejdeme se v půl sedmé.");
  add(3, "quarterpast", "quarter past", "čtvrt (po celé hodině)", "The coach leaves at quarter past nine.", "Dostavník odjíždí ve čtvrt na deset.");
  add(3, "quarterto", "quarter to", "tři čtvrtě (před celou hodinou)", "It's quarter to five.", "Jsou tři čtvrtě na pět.");
  add(3, "minute", "minute", "minuta", "Wait a minute, please.", "Počkej chvilku, prosím.");
  add(3, "hour", "hour", "hodina", "The session is one hour long.", "Sezení trvá jednu hodinu.");
  add(3, "early", "early", "brzy", "I get up early.", "Vstávám brzy.");
  add(3, "late", "late", "pozdě", "Sorry, I am late.", "Promiň, jdu pozdě.");
  add(3, "now", "now", "teď", "How do you feel now?", "Jak se cítíš teď?");
  add(3, "whattime", "What time is it?", "Kolik je hodin?", "Excuse me, what time is it?", "Promiňte, kolik je hodin?");
  add(3, "clock", "clock", "hodiny (na zdi, věži)", "The clock in the tower is broken.", "Hodiny ve věži jsou rozbité.");
  add(3, "watch", "watch", "hodinky", "I look at my watch.", "Dívám se na hodinky.");
  if (window.DATA) window.DATA.words.push(...W);

  // ---------- Generované otázky (nejsou karty, opakují se donekonečna) ----------
  const G = {
    // 1. patro: který den je po…
    dayAfter() { const i = Math.floor(Math.random() * 7), j = (i + 1) % 7; return { id: "g:after:" + i, en: DAYS[j], cs: `Který den je po: ${DAYS_CS[i]}? (What day is after ${DAYS[i]}?)`, ex: `${DAYS[j]} is after ${DAYS[i]}.`, exCs: `${DAYS_CS[j][0].toUpperCase() + DAYS_CS[j].slice(1)} je po ${DAYS_CS[i]}.`, opts: DAYS.filter(d => d !== DAYS[j]) }; },
    // 2. patro: datum napiš anglicky
    date() { const d = randDate(); return { id: "g:date:" + d.d + "-" + d.mo, en: d.en, alts: d.alts, cs: d.cs + " (napiš po britsku)", ex: `My birthday is on ${d.en}.`, exCs: `Narozeniny mám ${d.cs}.` }; },
    // 3. patro: hodiny na ciferníku
    clock() { const c = randClock(); return { id: "g:clock:" + c.digits, en: c.en, alts: c.alts, cs: c.digits, html: `${clockSvg(c.h, c.m)}<div class="hint">Kolik je hodin? Napiš anglicky.</div>`, ex: `It's ${c.en}.`, exCs: `Je ${c.digits}.` }; },
    // 3. patro: věta s kouzlem at / on / in
    sentence() {
      const di = Math.floor(Math.random() * 7), c = clock(7 + Math.floor(Math.random() * 6), pick([0, 30, 15, 45])), mo = Math.floor(Math.random() * 12);
      return pick([
        { en: `I see my client on ${DAYS[di]} at ${c.en}.`, cs: `Klienta mám ${DAYS_CS_ACC[di]} v ${c.digits}.` },
        { en: `The coach leaves at ${c.en}.`, cs: `Dostavník odjíždí v ${c.digits}.` },
        { en: `My birthday is in ${MONTHS[mo]}.`, cs: `Narozeniny mám ${MONTHS_LOC[mo]}.` },
        { en: `We have a session on ${DAYS[di]} morning.`, cs: `Sezení máme ${DAYS_CS_ACC[di]} ráno.` },
        { en: `I sleep badly at night.`, cs: `V noci špatně spím.` },
        { en: `The clock stopped in summer.`, cs: `Hodiny se zastavily v létě.` }
      ]);
    },
    build() { const s = G.sentence(); return { id: "g:build:" + s.en, en: s.en, cs: s.cs, ex: s.en, exCs: s.cs }; },
    gap() {
      const items = [["I see my client ___ Monday.", "on"], ["The session starts ___ ten o'clock.", "at"], ["My birthday is ___ May.", "in"], ["We go to the sea ___ summer.", "in"], ["I can't sleep ___ night.", "at"],
        ["I read ___ the evening.", "in"], ["See you ___ Friday!", "on"], ["The coach leaves ___ half past nine.", "at"], ["Tom was born ___ the fifth of June.", "on"], ["It's cold ___ winter.", "in"]];
      const [gap, en] = pick(items);
      return { id: "g:gap:" + gap, en, gap, cs: "", ex: gap.replace("___", en), exCs: "Doplň kouzlo: at, on, nebo in.", topic: "kouzlo at / on / in", alts: [] };
    }
  };

  // ---------- Hádanky patra (registrují se do Sbírky hádanek) ----------
  const P = window.PUZZLES || (window.PUZZLES = {});
  P.daychain = {
    icon: "🔗", name: "Řetěz dnů", trains: "pořadí dnů", how: "Klepej na dny v týdnu popořadě. Začni dnem, který je zadaný.",
    run(ctx) {
      const s = Math.floor(Math.random() * 7), want = DAYS.slice(s).concat(DAYS.slice(0, s)); let k = 0;
      const render = (bad) => {
        ctx.root.innerHTML = `<p>Začni: <b>${want[0]}</b> · ${k}/7</p>
          <div class="chain-done">${want.slice(0, k).map(d => `<span class="tile placed">${d}</span>`).join(" ") || "&nbsp;"}</div>
          <div class="tiles">${ctx.shuffle(DAYS).filter(d => !want.slice(0, k).includes(d)).map(d => `<button class="tile" data-d="${d}">${d}</button>`).join("")}</div>${bad ? `<div class="feedback no">To není ${k === 0 ? "první" : "další"} den.</div>` : ""}`;
        ctx.root.querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
          if (b.dataset.d !== want[k]) { ctx.buzz("bad"); return render(true); }
          ctx.speak(want[k]); ctx.buzz("ok"); k++;
          if (k === 7) { render(); return ctx.win("Celý týden je v řetězu!"); }
          render();
        });
      };
      render();
    }
  };
  P.seasons = {
    icon: "🍂", name: "Roční období", trains: "měsíce a roční období", how: "Klepni na měsíc a pak na roční období, kam patří (v Oakvale jako v Británii: jaro = březen až květen).",
    run(ctx) {
      const SE = [["winter", [11, 0, 1]], ["spring", [2, 3, 4]], ["summer", [5, 6, 7]], ["autumn", [8, 9, 10]]];
      const months = ctx.shuffle(MONTHS.map((m, i) => i)).slice(0, 8); let sel = null; const done = {};
      const render = (msg) => {
        ctx.root.innerHTML = `<div class="tiles">${months.map(i => `<button class="tile ${sel === i ? "placed" : ""}" data-m="${i}" ${done[i] ? "disabled" : ""}>${MONTHS[i]}</button>`).join("")}</div>
          <div class="seasons">${SE.map(([n]) => `<button class="list-item" data-s="${n}"><b>${n}</b><small>${months.filter(i => done[i] === n).map(i => MONTHS[i]).join(", ") || "&nbsp;"}</small></button>`).join("")}</div>${msg || ""}`;
        ctx.root.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { sel = +b.dataset.m; ctx.speak(MONTHS[sel]); render(); });
        ctx.root.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
          if (sel == null) return;
          const s = SE.find(x => x[0] === b.dataset.s);
          if (!s[1].includes(sel)) { ctx.buzz("bad"); sel = null; return render(`<div class="feedback no">Tam ne.</div>`); }
          done[sel] = s[0]; ctx.buzz("ok"); ctx.speak(`${MONTHS[sel]} is in ${s[0]}.`); sel = null;
          if (Object.keys(done).length === months.length) { render(); return ctx.win("Všechny měsíce mají své roční období!"); }
          render();
        });
      };
      render();
    }
  };
  P.clockset = {
    icon: "🕰️", name: "Nastav ručičky", trains: "hodiny", how: "Najdi ciferník, který ukazuje zadaný čas. 4 kola.",
    run(ctx) {
      let k = 0;
      const round = () => {
        const c = randClock(), others = [];
        while (others.length < 3) { const o = randClock(); if (o.digits !== c.digits && !others.some(x => x.digits === o.digits)) others.push(o); }
        const opts = ctx.shuffle([c].concat(others));
        ctx.root.innerHTML = `<p>Kolo ${k + 1}/4: <b>${c.en}</b></p><div class="clocks">${opts.map((o, i) => `<button class="clock-btn" data-i="${i}">${clockSvg(o.h, o.m, 72)}</button>`).join("")}</div><div id="ckOut"></div>`;
        ctx.speak("It's " + c.en);
        ctx.root.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
          if (opts[+b.dataset.i] !== c) { ctx.buzz("bad"); b.disabled = true; return; }
          ctx.buzz("ok"); k++;
          if (k === 4) return ctx.win("Ručičky sedí!");
          round();
        });
      };
      round();
    }
  };

  // ---------- Kouzlo at / on / in (Kniha kouzel) ----------
  if (window.GRAMMAR) window.GRAMMAR.push({
    id: "atonin", ep: 1, spell: "time", title: "Kouzlo at / on / in (kdy?)", lessons: "předložky času", center: "AT ON IN", centerCs: "kdy?",
    intro: "Kouzlo Hodinové věže. Česky říkáš „v“ skoro všude, anglicky záleží na tom, jak velký kus času to je.",
    branches: [
      { label: "AT", title: "AT: přesný bod", color: "#5fd3a0", items: [["at seven o'clock", "v sedm hodin"], ["at half past six", "v půl sedmé"], ["at night", "v noci"], ["at the weekend", "o víkendu (britsky)"]], note: "Hodiny a přesné okamžiky: at." },
      { label: "ON", title: "ON: den", color: "#ff8f8f", items: [["on Monday", "v pondělí"], ["on the third of May", "třetího května"], ["on my birthday", "na moje narozeniny"], ["on Friday morning", "v pátek ráno"]], note: "Dny a data: on." },
      { label: "IN", title: "IN: delší čas", color: "#8fb8ff", items: [["in January", "v lednu"], ["in summer", "v létě"], ["in 2026", "v roce 2026"], ["in the morning", "ráno, dopoledne"]], note: "Měsíce, roční období, roky a části dne: in." },
      { label: "Bez", title: "Bez předložky", color: "#ffd75e", items: [["today, tomorrow, yesterday", "dnes, zítra, včera"], ["next week, last year", "příští týden, loni"], ["every day", "každý den"]], note: "✗ on today, ✗ in next week. Tady kouzlo mlčí." },
      { label: "Pozor!", title: "Časté chyby", color: "#c89aff", items: [["✗ in Monday → ✓ on Monday", ""], ["✗ at the morning → ✓ in the morning", ""], ["✗ in night → ✓ at night", "Noc je výjimka."]], note: "Morning, afternoon, evening: in the… Ale night: at night." }
    ],
    drills: [["I see my client ___ Monday.", "on", "Klienta mám v pondělí."], ["The session starts ___ ten o'clock.", "at", "Sezení začíná v deset."], ["My birthday is ___ May.", "in", "Narozeniny mám v květnu."],
      ["I can't sleep ___ night.", "at", "V noci nemůžu spát."], ["We go to the sea ___ summer.", "in", "V létě jezdíme k moři."], ["I read ___ the evening.", "in", "Večer čtu."],
      ["See you ___ Friday!", "on", "Uvidíme se v pátek!"], ["Tom was born ___ the fifth of June.", "on", "Tom se narodil pátého června."], ["The coach leaves ___ half past nine.", "at", "Dostavník odjíždí v půl desáté."], ["It's cold ___ winter.", "in", "V zimě je zima."]]
  });

  // ---------- Pán času do bestiáře ----------
  if (window.DATA && window.DATA.bestiary) window.DATA.bestiary.push({
    id: "timelord", en: "Lord of Time", cs: "Pán času", spr: "timelord", ep: 1, hp: 3, dmg: 1, tf: 0.75, boss: true, modes: ["type"],
    lore: "He stole the hands of the tower clock. He makes time run fast, and he laughs when you are late.",
    loreCs: "Ukradl ručičky věžních hodin. Zrychluje čas a směje se, když nestíháš.",
    tip: "Zrychluje plamínek. Hodiny, data a věty s at / on / in.",
    taunts: [["Tick, tock! You are too slow!", "Tik, tak! Jsi moc pomalý!"], ["Time is my servant.", "Čas je můj sluha."]]
  });

  // ---------- Hodinová věž na náměstí (prázdný dům u kašny) ----------
  const town = window.MAPS && window.MAPS.town;
  if (town) {
    const b = town.buildings.find(x => (x.x === 3 && x.y === 19) || (x.x === 3 && x.y === 13)); if (b) Object.assign(b, { sign: "CLOCK", roof: "blue", wall: "stone" });
    const o = town.objects.find(x => x.id === "houseDoor");
    if (o) { delete o.locked; delete o.lockedCs; Object.assign(o, { id: "clockDoor", en: "the Clock Tower", cs: "Hodinová věž", runTopic: "time", line: "Věžní hodiny stojí. Ručičky chybí." }); }
  }

  // ---------- Téma pro výpravu ----------
  window.TOPICS = window.TOPICS || {};
  window.TOPICS.time = {
    id: "time", place: "Hodinová věž", boss: "Pán času", bossType: "timelord", trophy: { icon: "⏳", name: "Přesýpací hodiny" },
    intro: [
      { who: "narrator", cs: "Věžní hodiny v Oakvale stojí. Pip křičí přes náměstí: “The clock is broken!”" },
      { who: "elin", en: "The Lord of Time stole the hands. Go up and learn the words of time.", cs: "Pán času ukradl ručičky. Jdi nahoru a nauč se slova času." },
      { who: "narrator", cs: "Tři síně: dny, měsíce, hodiny. Nahoře čeká Pán času. Když padneš, slova i krystaly ti zůstanou." }
    ],
    floors: [
      { n: 1, name: "Síň dnů", stage: "poznat", stageCs: "poznáš slovo: výběr a poslech", modes: ["choose", "listen"], gen: ["dayAfter"], mon: "clockspider", puzzles: ["daychain", "pairs"] },
      { n: 2, name: "Síň měsíců", stage: "napsat", stageCs: "slovo napíšeš", modes: ["type", "dict", "anagram"], gen: ["date"], mon: "hourglass", puzzles: ["seasons", "words"] },
      { n: 3, name: "Síň hodin", stage: "použít", stageCs: "použiješ ho ve větě s kouzlem at / on / in", modes: ["build", "fill", "type"], gen: ["clock", "build", "gap"], mon: "pendulum", puzzles: ["clockset"], spell: "atonin" }
    ],
    words: (floor) => W.filter(w => w.floor === floor).map(w => w.id),
    gen: (name) => G[name](),
    frozen: [
      { name: "Hilda", npc: "smith", en: "My watch is the day after Tuesday. But what day is that?", cs: "Hlídku mám den po úterý. Ale který den to je?",
        q: "Který den je po úterý?", options: ["Wednesday", "Thursday", "Monday"], answer: "Wednesday", say: "Your watch is on Wednesday.", sayCs: "Hlídku máš ve středu.", extra: "in" },
      { name: "Mara", npc: "mara", en: "Tom's birthday is in June. The fifth day... I forget! What is the date?", cs: "Tom má narozeniny v červnu. Pátý den... Zapomínám! Jaké je to datum?",
        q: "Jaké je datum?", options: ["the fifth of June", "the fifteenth of June", "the fifth of July"], answer: "the fifth of June", say: "His birthday is on the fifth of June.", sayCs: "Narozeniny má pátého června.", extra: "at" },
      { name: "Elin", npc: "elin", en: "My client comes at 10:00 on Monday. Please, write it in my book.", cs: "Klient přijde v pondělí v 10:00. Prosím, zapiš mi to do knihy.",
        q: "V kolik přijde klient?", options: ["at ten o'clock", "at half past ten", "at ten to ten"], answer: "at ten o'clock", say: "I see my client on Monday at ten o'clock.", sayCs: "Klienta mám v pondělí v deset hodin.", extra: "in" }
    ],
    fragments: [
      { en: "The clock stopped seven years ago, on the night of the snow.", cs: "Hodiny se zastavily před sedmi lety, v noci, kdy začal sníh." },
      { en: "The Lord of Time is afraid of the future.", cs: "Pán času se bojí budoucnosti." },
      { en: "Every hour, the old clock sang a little song.", cs: "Každou hodinu staré hodiny zazpívaly krátkou písničku." },
      { en: "People in Oakvale stopped counting the days.", cs: "Lidé v Oakvale přestali počítat dny." }
    ],
    bossIntro: [{ who: "narrator", cs: "Na vrcholu věže stojí postava v plášti z ciferníků. V ruce drží ukradené ručičky." }],
    bossPhases: [
      { title: "Fáze 1: ciferníky", items: () => [G.clock(), G.clock(), G.clock()], modes: ["type"] },
      { title: "Fáze 2: diktát dne a data", items: () => [dayDate(), dayDate()].map((d, i) => ({ id: "g:dd" + i, en: d.en, alts: d.alts, cs: d.cs, ex: d.en, exCs: d.cs })), modes: ["dict"] },
      { title: "Fáze 3: věta z rozvrhu", items: () => [{ id: "g:b1", en: "I see my client on Monday at ten o'clock.", cs: "Klienta mám v pondělí v deset hodin.", ex: "I see my client on Monday at ten o'clock.", exCs: "Klienta mám v pondělí v deset hodin." },
        { id: "g:b2", en: "Time is not your enemy.", cs: "Čas není tvůj nepřítel.", ex: "Time is not your enemy.", exCs: "Čas není tvůj nepřítel." }], modes: ["build"] }
    ],
    bossWin: [
      { who: "narrator", en: "Time is not your enemy.", cs: "Čas není tvůj nepřítel. Pán času pustí ručičky. Hodiny se s cvaknutím rozběhnou." },
      { who: "narrator", cs: "Trofej ⏳ Přesýpací hodiny je tvoje. Věžní hodiny v Oakvale zase jdou a ukazují skutečný čas. Zeptej se jich kdykoli: What time is it?" }
    ],
    // věžní hodiny po trofeji: skutečný čas jako rychlé opakování
    now() { const d = new Date(); const m = Math.round(d.getMinutes() / 5) * 5; const h = d.getHours() + (m === 60 ? 1 : 0); const c = clock(((h + 11) % 12) + 1, m % 60); return c; },
    clockSvg
  };
  window.TOPICS.time.helpers = { clock, date, dayDate, clockSvg, ord, num };
})();
