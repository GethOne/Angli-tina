/* Svět hry v3: městečko Oakvale, hostinec U Ospalé lišky, sklep, Cech léčitelů, mapa kraje.
   Vlastní příběh ve stylu fantasy dobrodružství. */
(function () {
  "use strict";
  const T = 16;
  function grid(w, h, c) { return Array.from({ length: h }, () => Array(w).fill(c)); }
  function tools(g) {
    const H = g.length, W = g[0].length;
    const set = (x, y, c) => { if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c; };
    const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c); };
    const blob = (cx, cy, r, c, keep) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.5 && !(keep && keep.includes((g[cy + j] || [])[cx + i]))) set(cx + i, cy + j, c); };
    return { set, rect, blob, out: () => g.map(r => r.join("")) };
  }

  // ---------- Kreslené předměty ----------
  function drawFountain(g, X, Y, now) {
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 16, Y + 28, 15, 4, 0, 0, 7); g.fill();
    g.fillStyle = "#4a4652"; g.beginPath(); g.ellipse(X + 16, Y + 20, 15, 9, 0, 0, 7); g.fill();
    g.fillStyle = "#b8b4c0"; g.beginPath(); g.ellipse(X + 16, Y + 19, 14, 8, 0, 0, 7); g.fill();
    g.fillStyle = "#3a78d8"; g.beginPath(); g.ellipse(X + 16, Y + 19, 11, 5.5, 0, 0, 7); g.fill();
    g.fillStyle = "#7fb2ff"; for (let i = 0; i < 4; i++) { const k = (now / 200 + i * 5) % 18; g.fillRect(X + 7 + k, Y + 17 + (i % 2) * 3, 3, 1); }
    g.fillStyle = "#8a8696"; g.fillRect(X + 14, Y + 6, 4, 12); g.fillStyle = "#c8c4d0"; g.fillRect(X + 14, Y + 6, 1, 12);
    g.fillStyle = "#b8b4c0"; g.fillRect(X + 11, Y + 5, 10, 3);
    const j = Math.floor(now / 120) % 3; g.fillStyle = "#cfe4ff";
    g.fillRect(X + 15, Y + 1 + j, 2, 4); g.fillRect(X + 12 - j, Y + 7 + j, 1, 2); g.fillRect(X + 19 + j, Y + 7 + j, 1, 2);
  }
  function drawTorch(g, X, Y, now) {
    g.fillStyle = "#3a2410"; g.fillRect(X + 7, Y + 6, 2, 7);
    const f = Math.floor(now / 110) % 3;
    g.fillStyle = "#ff8a3d"; g.fillRect(X + 6, Y + 2 + (f === 1 ? 1 : 0), 4, 5);
    g.fillStyle = "#ffd36b"; g.fillRect(X + 7, Y + 3 + (f === 2 ? 1 : 0), 2, 3);
  }
  function drawSign(g, X, Y) {
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 8, Y + 14, 6, 2, 0, 0, 7); g.fill();
    g.fillStyle = "#3a2410"; g.fillRect(X + 7, Y + 6, 2, 9);
    g.fillStyle = "#3a2410"; g.fillRect(X + 1, Y + 1, 14, 8); g.fillStyle = "#c89a5a"; g.fillRect(X + 2, Y + 2, 12, 6);
    g.fillStyle = "#6a4020"; g.fillRect(X + 4, Y + 4, 8, 1); g.fillRect(X + 4, Y + 6, 6, 1);
  }
  function drawLadder(g, X, Y) {
    g.fillStyle = "#3a2410"; g.fillRect(X + 3, Y - 6, 2, 22); g.fillRect(X + 11, Y - 6, 2, 22);
    g.fillStyle = "#9a6a38"; for (let i = -4; i < 16; i += 4) g.fillRect(X + 4, Y + i, 8, 2);
  }
  function drawHole(g, X, Y, now) {
    g.fillStyle = "#0a0610"; g.beginPath(); g.ellipse(X + 8, Y + 10, 7, 5, 0, 0, 7); g.fill();
    g.fillStyle = "#2a2430"; g.beginPath(); g.ellipse(X + 8, Y + 8, 7, 3, 0, 0, 3.14, true); g.fill();
    if (Math.floor(now / 900) % 3 === 0) { g.fillStyle = "#ffd75e"; g.fillRect(X + 5, Y + 9, 1, 1); g.fillRect(X + 9, Y + 9, 1, 1); }
  }
  function drawCrackedMirror(g, X, Y) {
    g.fillStyle = "#2a1a0e"; g.fillRect(X + 3, Y + 1, 10, 14);
    g.fillStyle = "#8a6a3a"; g.fillRect(X + 4, Y + 2, 8, 12);
    g.fillStyle = "#6a7a9a"; g.fillRect(X + 5, Y + 3, 6, 10);
    g.fillStyle = "#a8b8d8"; g.fillRect(X + 5, Y + 3, 2, 3);
    g.fillStyle = "#e8f0ff"; g.fillRect(X + 8, Y + 4, 1, 3); g.fillRect(X + 7, Y + 7, 1, 2); g.fillRect(X + 9, Y + 7, 1, 3); g.fillRect(X + 6, Y + 9, 1, 2); g.fillRect(X + 8, Y + 10, 1, 2);
  }
  function drawCobweb(g, X, Y) {
    g.fillStyle = "#c8c8d8";
    for (let a = 0; a < 5; a++) { const ang = Math.PI / 2 + a / 4 * Math.PI / 2; for (let r = 0; r < 15; r++) g.fillRect(X + 15 + Math.round(Math.cos(ang) * r), Y + Math.round(Math.sin(ang) * r), 1, 1); }
    for (let r = 4; r < 15; r += 4) for (let a = 0; a <= 12; a++) { const ang = Math.PI / 2 + a / 12 * Math.PI / 2; g.fillRect(X + 15 + Math.round(Math.cos(ang) * r), Y + Math.round(Math.sin(ang) * r), 1, 1); }
    g.fillStyle = "#1a1020"; g.fillRect(X + 8, Y + 6, 3, 3); g.fillStyle = "#ff4a4a"; g.fillRect(X + 8, Y + 6, 1, 1); g.fillRect(X + 10, Y + 6, 1, 1);
  }
  function drawScratches(g, X, Y) {
    g.fillStyle = "#d8c8a8";
    const t = "WHY?"; window.ART.pixText(g, t, X + 1, Y + 3, "#e8dcc0"); window.ART.pixText(g, "BC", X + 4, Y + 9, "#c8b890");
    g.fillRect(X + 2, Y + 15, 12, 1);
  }
  function drawChains(g, X, Y) {
    for (let k = 0; k < 2; k++) { const x = X + 4 + k * 7; for (let y = 0; y < 14; y += 3) { g.fillStyle = "#3a3a44"; g.fillRect(x - 1, Y + y, 4, 3); g.fillStyle = "#9a9aa8"; g.fillRect(x, Y + y, 2, 2); } }
    g.fillStyle = "#6a6a78"; g.fillRect(X + 2, Y + 13, 12, 2);
  }
  function drawCards(g, X, Y, now) {
    g.fillStyle = "#00000045"; g.beginPath(); g.ellipse(X + 8, Y + 14, 7, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = "#3a2410"; g.fillRect(X + 2, Y + 4, 12, 11); g.fillStyle = "#8a5a30"; g.fillRect(X + 3, Y + 5, 10, 9); g.fillStyle = "#5a3418"; g.fillRect(X + 3, Y + 8, 10, 1); g.fillRect(X + 3, Y + 11, 10, 1);
    const card = (x, y, c) => { g.fillStyle = "#140f22"; g.fillRect(x - 1, y - 1, 6, 8); g.fillStyle = c; g.fillRect(x, y, 4, 6); };
    card(X + 3, Y + 1, "#efe4c8"); card(X + 8, Y + 2, "#c84a4a"); card(X + 6, Y - 1, "#5a7ad8");
  }
  function drawLetterGrid(g, X, Y, now) {
    g.fillStyle = "#2a2430"; g.fillRect(X + 1, Y + 1, 14, 14);
    g.fillStyle = "#c8b890";
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i * 7 + j * 3) % 5 !== 0) g.fillRect(X + 3 + i * 3, Y + 3 + j * 3, 2, 2);
    if (Math.floor(now / 600) % 2) { g.fillStyle = "#ffd75e"; g.fillRect(X + 3, Y + 6, 8, 2); }
  }
  function drawStones(g, X, Y, now) {
    g.fillStyle = "#00000050"; g.fillRect(X + 1, Y + 13, 14, 3);
    const st = (x, y, c) => { g.fillStyle = "#3a3440"; g.fillRect(x, y, 6, 5); g.fillStyle = "#6a6270"; g.fillRect(x, y, 6, 1); g.fillStyle = c; g.fillRect(x + 2, y + 2, 2, 1); };
    st(X + 1, Y + 9, "#c8b890"); st(X + 8, Y + 9, "#c8b890"); st(X + 4, Y + 4, "#ffd75e");
    const f = Math.floor(now / 120) % 10; g.fillStyle = "#8a8090"; g.fillRect(X + 12, Y - 2 + f, 2, 2);
  }
  function drawNotes(g, X, Y, now) {
    g.fillStyle = "#00000045"; g.fillRect(X + 2, Y + 12, 13, 3);
    g.fillStyle = "#4e2e14"; g.fillRect(X + 2, Y + 4, 12, 9);
    g.fillStyle = "#f2e8cc"; g.fillRect(X + 3, Y + 3, 10, 8); g.fillStyle = "#8a7a60"; for (let i = 0; i < 3; i++) g.fillRect(X + 4, Y + 5 + i * 2, 8, 1);
    g.fillStyle = "#3b4aa8"; g.fillRect(X + 11, Y + 1, 1, 7);
    if (Math.floor(now / 700) % 2) { g.fillStyle = "#ffd75e"; g.fillRect(X + 12, Y + 1, 1, 1); }
  }
  function drawCounter(g, X, Y) {
    g.fillStyle = "#00000045"; g.fillRect(X + 2, Y + 14, 46, 3);
    g.fillStyle = "#2a1608"; g.fillRect(X, Y + 1, 48, 15);
    g.fillStyle = "#a8743e"; g.fillRect(X + 1, Y + 2, 46, 4); g.fillStyle = "#c8945a"; g.fillRect(X + 1, Y + 2, 46, 1);
    g.fillStyle = "#6a4020"; g.fillRect(X + 1, Y + 6, 46, 9);
    g.fillStyle = "#4e2e14"; for (let i = 4; i < 46; i += 9) g.fillRect(X + i, Y + 7, 6, 7);
    g.fillStyle = "#7a4c26"; for (let i = 4; i < 46; i += 9) g.fillRect(X + i, Y + 7, 6, 1);
    const mug = (x) => { g.fillStyle = "#2a1608"; g.fillRect(x - 1, Y - 3, 6, 6); g.fillStyle = "#d8c8a0"; g.fillRect(x, Y - 2, 4, 4); g.fillStyle = "#fff4d0"; g.fillRect(x, Y - 2, 4, 1); g.fillStyle = "#2a1608"; g.fillRect(x + 4, Y - 1, 2, 2); };
    mug(X + 30); mug(X + 38);
    g.fillStyle = "#3a5a8a"; g.fillRect(X + 8, Y - 4, 3, 6); g.fillStyle = "#8ab0e0"; g.fillRect(X + 8, Y - 4, 1, 5);
  }
  function drawStairs(g, X, Y) {
    g.fillStyle = "#1a0e06"; g.fillRect(X, Y, 32, 32);
    for (let i = 0; i < 6; i++) { const y = Y + i * 5; g.fillStyle = "#8a5a30"; g.fillRect(X + 2, y + 1, 28, 3); g.fillStyle = "#b07a44"; g.fillRect(X + 2, y + 1, 28, 1); g.fillStyle = "#3a2410"; g.fillRect(X + 2, y + 4, 28, 1); }
    g.fillStyle = "#5a3418"; g.fillRect(X, Y, 2, 32); g.fillRect(X + 30, Y, 2, 32);
    g.fillStyle = "#00000060"; g.fillRect(X + 2, Y, 28, 6);
  }
  function drawRug(g, X, Y) {
    g.fillStyle = "#5a1a1a"; g.fillRect(X + 2, Y + 3, 44, 26);
    g.fillStyle = "#9a3a2a"; g.fillRect(X + 4, Y + 5, 40, 22);
    g.fillStyle = "#e0a848"; g.fillRect(X + 6, Y + 7, 36, 1); g.fillRect(X + 6, Y + 24, 36, 1); g.fillRect(X + 6, Y + 7, 1, 18); g.fillRect(X + 41, Y + 7, 1, 18);
    // liška
    g.fillStyle = "#e07a2a"; g.fillRect(X + 19, Y + 13, 10, 6); g.fillRect(X + 17, Y + 11, 3, 3); g.fillRect(X + 28, Y + 11, 3, 3);
    g.fillStyle = "#fff0d8"; g.fillRect(X + 22, Y + 17, 4, 2);
    g.fillStyle = "#1a0e06"; g.fillRect(X + 21, Y + 15, 1, 1); g.fillRect(X + 26, Y + 15, 1, 1);
    g.fillStyle = "#c8a050"; for (let i = 4; i < 46; i += 3) { g.fillRect(X + i, Y + 1, 1, 2); g.fillRect(X + i, Y + 29, 1, 2); }
  }
  function drawTown(g, X, Y) {
    const house = (x, y, roof) => { g.fillStyle = "#140f22"; g.fillRect(x - 1, y - 1, 9, 9); g.fillStyle = roof; g.fillRect(x, y, 7, 3); g.fillStyle = "#efe2c0"; g.fillRect(x, y + 3, 7, 4); g.fillStyle = "#6b4a2e"; g.fillRect(x + 3, y + 5, 2, 2); };
    g.fillStyle = "#00000030"; g.fillRect(X + 1, Y + 13, 15, 3);
    house(X + 1, Y + 1, "#b8432f"); house(X + 8, Y + 3, "#3a5aa8"); house(X + 3, Y + 8, "#8a5a3a");
  }
  function drawCaveMouth(g, X, Y) {
    g.fillStyle = "#3a2a1a"; g.beginPath(); g.moveTo(X, Y + 16); g.lineTo(X + 8, Y + 1); g.lineTo(X + 16, Y + 16); g.fill();
    g.fillStyle = "#a8783a"; g.beginPath(); g.moveTo(X + 1, Y + 16); g.lineTo(X + 8, Y + 2); g.lineTo(X + 15, Y + 16); g.fill();
    g.fillStyle = "#0a0610"; g.beginPath(); g.ellipse(X + 8, Y + 14, 4, 4, 0, 3.14, 0); g.fill(); g.fillRect(X + 4, Y + 14, 8, 2);
  }

  // ---------- Oakvale (venku, vzdušnější uspořádání 34×34) ----------
  function townTiles() {
    const W = 34, H = 34;
    const t = tools(grid(W, H, "."));
    // Lesní okraj dokola
    for (let x = 0; x < W; x++) { t.set(x, 0, x % 5 === 2 ? "P" : "T"); t.set(x, H - 1, x % 4 === 1 ? "P" : "T"); }
    for (let y = 0; y < H; y++) { t.set(0, y, y % 4 === 1 ? "P" : "T"); t.set(W - 1, y, y % 4 === 3 ? "P" : "T"); }
    // Severní cesta do lesa
    t.rect(16, 0, 2, 8, "p");
    // Prostorné centrální náměstí kolem kašny
    t.rect(11, 8, 12, 8, "c");
    // Cesty k budovám (velkorysé odstupy!)
    t.rect(5, 7, 1, 2, "c"); t.rect(5, 8, 6, 1, "c"); // k hostinci
    t.rect(26, 7, 1, 2, "c"); t.rect(23, 8, 4, 1, "c"); // k cechu
    t.rect(16, 16, 2, 10, "c"); // hlavní cesta na jih k mostu
    t.rect(5, 24, 11, 1, "p"); // k Hodinové věži
    t.rect(18, 23, 10, 1, "p"); // ke kovárně
    // Pastvina vlevo s dřevěným plotem (ovce, kravička, oslík)
    t.rect(2, 9, 8, 1, "f"); t.rect(2, 17, 6, 1, "f"); t.rect(9, 10, 1, 7, "f");
    t.set(8, 17, "."); t.set(9, 14, "."); // otevřená vrátka na pastvinu
    // Řeka na jihu a dřevěný most
    t.rect(1, 26, W - 2, 2, "w");
    t.rect(16, 26, 2, 2, "b");
    t.rect(16, 28, 2, 6, "p");
    // Rozptýlené květiny, keře, stromy a kameny pro přírodní rytmus
    [[3, 11], [6, 13], [4, 15], [11, 4], [20, 4], [22, 11], [30, 9], [31, 14], [12, 19], [21, 19], [11, 22], [22, 21],
     [5, 30], [10, 31], [23, 30], [28, 31], [14, 29], [20, 29]].forEach(([x, y]) => t.set(x, y, ","));
    [[1, 7], [32, 7], [1, 18], [32, 18], [10, 2], [21, 2], [11, 25], [22, 25], [3, 29], [30, 29], [13, 32], [21, 32]].forEach(([x, y]) => t.set(x, y, "o"));
    [[1, 2], [1, 24], [32, 2], [32, 13], [32, 24], [8, 30], [26, 30], [12, 2], [13, 5], [20, 17]].forEach(([x, y]) => t.set(x, y, "T"));
    [[31, 4], [2, 31], [29, 25]].forEach(([x, y]) => t.set(x, y, "r"));
    return t.out();
  }

  const MAPS = {
    town: {
      id: "town", name: "Oakvale", sub: "Městečko u řeky", safe: true, tiles: townTiles(), start: [16, 30], water: true, snow: true, seed: 3,
      buildings: [
        { x: 3, y: 2, w: 6, h: 5, roof: "red", sign: "INN", door: 2, lit: true },
        { x: 23, y: 2, w: 7, h: 5, roof: "blue", wall: "stone", sign: "GUILD", door: 3 },
        { x: 3, y: 19, w: 5, h: 5, roof: "brown", door: 2 },
        { x: 24, y: 19, w: 6, h: 4, roof: "red", wall: "stone", door: 3 }
      ],
      objects: [
        { id: "innDoor", x: 5, y: 6, en: "the Sleepy Fox", cs: "hostinec U Ospalé lišky", door: { to: "inn", x: 4, y: 8, dir: "up" }, line: "Teplé světlo a vůně polévky." },
        { id: "guildDoor", x: 26, y: 6, en: "the Guild of Healers", cs: "Cech léčitelů", door: { to: "guild", x: 4, y: 7, dir: "up", need: "b1" }, line: "Kamenný dům s modrou střechou." },
        { id: "houseDoor", x: 5, y: 23, en: "a house", cs: "dům", locked: "Nobody is at home.", lockedCs: "Nikdo není doma.", line: "Zamčené dveře." },
        { id: "smithDoor", x: 27, y: 22, en: "the smithy", cs: "kovárna", locked: "The smith is in the mountains.", lockedCs: "Kovář je v horách.", line: "Kovárna je zavřená." },
        { id: "fountain", x: 16, y: 11, w: 2, h: 2, draw: drawFountain, en: "the fountain", cs: "kašna", words: [], line: "Voda v kašně je ledová. Kolem ní je jinovatka." },
        { id: "board", x: 20, y: 7, spr: "board", board: true, en: "the notice board", cs: "vývěska", words: [], line: "Vývěska s prosbami o pomoc." },
        { id: "sign", x: 18, y: 29, draw: drawSign, en: "a sign", cs: "ukazatel", say: [{ who: "narrator", en: "South: the King's Road. North: the forest.", cs: "Na jih: Královská cesta. Na sever: les." }], line: "Dřevěný ukazatel." },
        { id: "guard", x: 17, y: 2, npc: "guard", en: "the guard", cs: "strážný", talk: "guard", line: "Strážný hlídá cestu do lesa." },
        { id: "crates1", x: 15, y: 1, spr: "crate", en: "crates", cs: "bedny", line: "Bedny zatarasily cestu." },
        { id: "tom", x: 13, y: 13, npc: "tom", en: "Tom", cs: "Tom, kluk z města", talk: "tom", line: "Kluk se dívá do kašny." },
        { id: "bren", x: 20, y: 12, npc: "oldman", en: "old Bren", cs: "starý Bren", talk: "bren", line: "Starý muž se opírá o hůl." },
        { id: "smith", x: 29, y: 23, npc: "smith", en: "Hilda", cs: "Hilda, kovářka", talk: "hilda", line: "Kovářka zamyšleně hledí na hory." },
        { id: "barrels", x: 9, y: 5, spr: "barrel", en: "barrels", cs: "sudy", line: "Sudy hostince." },
        { id: "crates2", x: 30, y: 21, spr: "crate", en: "crates", cs: "bedny", line: "Bedny s železem." },
        // Volně pobíhající zvířátka v Oakvale (klepnutí uloží kartu do Slovíček!)
        { id: "an_hen", spr: "hen", animal: true, wordId: "an-hen", roam: true, range: 3, x: 7, y: 8, en: "a hen", cs: "slepička", line: "Cupitá kolem cesty a zobe zrníčka." },
        { id: "an_rooster", spr: "rooster", animal: true, wordId: "an-rooster", roam: true, range: 3, x: 11, y: 16, en: "a rooster", cs: "kohout", line: "Pyšně kráčí kolem plotu." },
        { id: "an_sheep", spr: "sheep", animal: true, wordId: "an-sheep", roam: true, range: 3, x: 4, y: 12, en: "a sheep", cs: "ovce", line: "Klidně se pase na louce." },
        { id: "an_cow", spr: "cow", animal: true, wordId: "an-cow", roam: true, range: 2, x: 6, y: 15, en: "a cow", cs: "kravička", line: "Líně přežvykuje trávu." },
        { id: "an_donkey", spr: "donkey", animal: true, wordId: "an-donkey", roam: true, range: 3, x: 3, y: 15, en: "a donkey", cs: "oslík", line: "Stojí s dlouhýma ušima a mile se dívá." },
        { id: "an_horse", spr: "horse", animal: true, wordId: "an-horse", roam: true, range: 3, x: 26, y: 14, en: "a horse", cs: "koníček", line: "Volně kluše po východní louce." },
        { id: "an_frog", spr: "frog", animal: true, wordId: "an-frog", roam: true, range: 2, hop: true, x: 14, y: 25, en: "a frog", cs: "žabička", line: "Poskakuje u břehu řeky." },
        { id: "an_duck", spr: "duck", animal: true, wordId: "an-duck", roam: true, range: 4, swim: true, block: false, x: 21, y: 26, en: "a duck", cs: "kachnička", line: "Plave po klidné vodě u mostu." },
        { id: "an_dog", spr: "dog", animal: true, wordId: "an-dog", roam: true, range: 3, x: 14, y: 10, en: "a dog", cs: "pejsek", line: "Radostně vrtí ocasem na náměstí." },
        { id: "an_cat", spr: "cat", animal: true, wordId: "an-cat", roam: true, range: 2, x: 4, y: 7, en: "a cat", cs: "kočička", line: "Vyhřívá se před hostincem." },
        { id: "an_fox", spr: "fox", animal: true, wordId: "an-fox", roam: true, range: 3, x: 19, y: 4, en: "a fox", cs: "liška", line: "Tichá liška zvědavě nakukuje z kraje lesa." },
        { id: "an_hedgehog", spr: "hedgehog", animal: true, wordId: "an-hedgehog", roam: true, range: 3, x: 12, y: 30, en: "a hedgehog", cs: "ježek", line: "Šourá se trávou u jižní cesty." },
        { id: "an_owl", spr: "owl", animal: true, wordId: "an-owl", roam: true, still: true, x: 9, y: 20, en: "an owl", cs: "sova", line: "Klidně sedí poblíž Hodinové věže a mrká." }
      ],
      exits: [{ x: 16, y: 33, to: "world", tx: 9, ty: 6 }, { x: 17, y: 33, to: "world", tx: 9, ty: 6 }]
    },

    inn: {
      id: "inn", name: "U Ospalé lišky", sub: "Hostinec", episode: 1, bg: "#07060c", seed: 5, wallPal: ["#4a2f3a", "#7a5060", "#6a4428"],
      tiles: ["=========", "========="].concat(Array(8).fill("_________")),
      start: [4, 8],
      decor: [{ k: "herbs", x: 0, y: 1 }, { k: "shelf", x: 2, y: 1 }, { k: "pots", x: 3, y: 1 }, { k: "lantern", x: 5, y: 1 }, { k: "frame", x: 8, y: 1 },
        { k: "cat", x: 3, y: 2 }, { k: "logs", x: 6, y: 2 }, { k: "stool", x: 3, y: 4 }, { k: "stool", x: 5, y: 4 }, { k: "sacks", x: 1, y: 6 }, { k: "basket", x: 2, y: 4 }, { k: "stool", x: 6, y: 5 }],
      objects: [
        { id: "window", spr: "window", x: 1, y: 1, wall: true, en: "the window", cs: "okno", words: ["sad", "lonely", "sometimes"], line: "Za oknem padá sníh." },
        { id: "fireplace", spr: "fireplace", x: 4, y: 1, wall: true, light: true, en: "the fireplace", cs: "krb", words: ["angry", "stressed"], line: "Oheň praská jako vztek." },
        { id: "mirror", spr: "mirror", x: 6, y: 1, wall: true, en: "the mirror", cs: "zrcadlo", line: "Zrcadlo. Vidíš v něm unavenou tvář po dlouhé cestě." },
        { id: "stairs", x: 7, y: 2, w: 2, h: 2, draw: drawStairs, en: "the stairs", cs: "schody", say: [{ who: "mara", en: "Your room is upstairs. Sleep well!", cs: "Tvůj pokoj je nahoře. Dobře se vyspi!" }], line: "Schody nahoru k pokojům pro hosty." },
        { id: "plant", spr: "plant", x: 0, y: 2, en: "the plant", cs: "květina", words: ["calm", "breathe"], line: "Květina roste pomalu a klidně." },
        { id: "mara", x: 1, y: 3, npc: "mara", en: "Mara", cs: "Mara, hostinská", talk: "mara", line: "Hostinská utírá korbel." },
        { id: "counter", x: 0, y: 4, w: 3, draw: drawCounter, en: "the counter", cs: "výčep", talk: "mara", line: "Za výčepem stojí Mara." },
        { id: "elin", x: 5, y: 2, npc: "elin", en: "Elin", cs: "Elin, léčitelka", talk: "elin", line: "Léčitelka se hřeje u krbu." },
        { id: "bench", spr: "bench", x: 8, y: 5, en: "the bench", cs: "lavice", words: ["tired", "need", "want"], line: "Lavice u zdi. Pocestní tu odpočívají." },
        { id: "table", spr: "table", x: 4, y: 4, en: "the table", cs: "stůl", words: ["happy", "feel", "feeling"], line: "Stůl s korbely. Někdo se tu smál." },
        { id: "candle", spr: "candle", x: 8, y: 7, light: true, en: "the candle", cs: "svíčka", words: ["safe", "always"], line: "Malé světlo v rohu." },
        { id: "rug", x: 3, y: 6, w: 3, h: 2, under: true, block: false, draw: drawRug, en: "the rug", cs: "koberec", line: "Starý koberec s liškou." },
        { id: "barrel1", spr: "barrel", x: 0, y: 6, en: "a barrel", cs: "sud", line: "Sud piva." },
        { id: "barrel2", spr: "barrel", x: 0, y: 7, en: "a barrel", cs: "sud", line: "Sud vody." },
        { id: "scroll1", spr: "scroll", x: 1, y: 8, under: true, block: false, text: "s1", en: "a letter", cs: "dopis", line: "Na zemi leží dopis od Mary." },
        { id: "table2", spr: "table", x: 6, y: 6, text: "t1", glint: true, en: "a book on the table", cs: "kniha na stole", line: "Kniha, kterou tu nechal pocestný léčitel." },
        { id: "trapdoor", spr: "trapdoor", x: 7, y: 9, under: true, block: false, en: "the trapdoor", cs: "padací dveře do sklepa", cellar: true, line: "Ze sklepa je slyšet škrábání." },
        { id: "chest", spr: "chest", x: 8, y: 9, chest: true, en: "a chest", cs: "truhla", line: "Truhla pro hosty." }
      ],
      exits: [{ x: 4, y: 9, to: "town", tx: 5, ty: 7, dir: "down" }, { x: 5, y: 9, to: "town", tx: 5, ty: 7, dir: "down" }],
      safe: true
    },

    cellar: {
      id: "cellar", name: "Sklep", sub: "Pod hostincem", episode: 1, cave: true, dark: true, bg: "#030206", seed: 9,
      tiles: [
        "=============",
        "=============",
        "=dddd=ddddd==",
        "=dddd=ddddd==",
        "=ddddddddddd=",
        "=dddd===d====",
        "==d=====d====",
        "=ddddd==ddd==",
        "=ddddd==dddd=",
        "=dddddddddd==",
        "=ddddd==dddd=",
        "============="
      ],
      start: [2, 3], mission: true, explore: true, riddleGiver: "rats",
      decor: [{ k: "sacks", x: 4, y: 2 }, { k: "puddle", x: 8, y: 3 }, { k: "bones", x: 3, y: 8 }, { k: "skull", x: 10, y: 9 }, { k: "rubble", x: 2, y: 10 }, { k: "rubble", x: 8, y: 6 }, { k: "bones", x: 9, y: 2 }, { k: "puddle", x: 2, y: 5 }],
      objects: [
        { id: "ladder", x: 2, y: 2, draw: drawLadder, block: false, under: true, en: "the ladder", cs: "žebřík", door: { to: "inn", x: 7, y: 8, dir: "down" }, line: "Žebřík nahoru do hostince." },
        { id: "grid", x: 1, y: 1, draw: drawLetterGrid, wall: true, puzzle: "words", en: "letters on the wall", cs: "písmena na zdi", line: "Na zdi je mřížka písmen. Jsou v ní schovaná slova." },
        { id: "torch1", x: 3, y: 1, draw: drawTorch, light: true, wall: true, en: "a torch", cs: "pochodeň", line: "Pochodeň slabě hoří." },
        { id: "cmirror", x: 7, y: 1, draw: drawCrackedMirror, wall: true, en: "a broken mirror", cs: "rozbité zrcadlo", words: ["body", "confused", "ashamed"], line: "Rozbité zrcadlo. Tvoje tvář je v něm na kousky." },
        { id: "cobweb", x: 9, y: 1, draw: drawCobweb, wall: true, en: "a cobweb", cs: "pavučina", words: ["afraid", "worried"], line: "Velká pavučina v rohu. Něco se v ní hýbe." },
        { id: "torch2", x: 10, y: 1, draw: drawTorch, light: true, wall: true, en: "a torch", cs: "pochodeň", line: "Pochodeň slabě hoří." },
        { id: "message", x: 8, y: 1, draw: drawScratches, wall: true, en: "a message on the wall", cs: "vzkaz na zdi", words: ["why", "because"], line: "Někdo vyškrábal do zdi slova. Ptá se proč." },
        { id: "cbar3", spr: "crate", x: 11, y: 4, en: "a crate", cs: "bedna", line: "Bedna plná slámy." },
        { id: "stones", x: 10, y: 3, draw: drawStones, puzzle: "tetris", en: "falling stones", cs: "padající kameny", line: "Ze stropu se sypou kameny s písmeny." },
        { id: "chains", x: 3, y: 6, draw: drawChains, wall: true, en: "old chains", cs: "staré řetězy", words: ["never", "guilty"], line: "Staré řetězy na zdi. Kdo tu byl zavřený?" },
        { id: "page", spr: "scroll", x: 9, y: 8, under: true, block: false, text: "s2", en: "an old page", cs: "stará stránka", line: "Stará stránka z knihy. Je na ní drak." },
        { id: "torch3", x: 6, y: 8, draw: drawTorch, light: true, wall: true, en: "a torch", cs: "pochodeň", line: "Pochodeň slabě hoří." },
        { id: "cbar1", spr: "barrel", x: 1, y: 10, en: "a barrel", cs: "sud", line: "Prokousaný sud." },
        { id: "cbar2", spr: "crate", x: 5, y: 8, en: "a broken crate", cs: "rozbitá bedna", words: ["hurt"], line: "Rozbitá bedna. Krysy ji prokousaly." },
        { id: "hole", x: 11, y: 10, draw: drawHole, boss: 1, en: "a big hole", cs: "velká díra", line: "Z díry svítí dvě žluté oči." }
      ],
      riddles: [
        { en: "You look at your body here. But it is broken.", cs: "Díváš se tady na své tělo. Ale je to rozbité.", answer: "cmirror" },
        { en: "It is grey and thin. Spiders make it. Many people are afraid of it.", cs: "Je šedá a tenká. Dělají ji pavouci. Hodně lidí se jí bojí.", answer: "cobweb" },
        { en: "Somebody asks here: Why? And somebody answers: Because...", cs: "Někdo se tady ptá: Proč? A někdo odpovídá: Protože...", answer: "message" },
        { en: "It is broken. It is hurt, like a person.", cs: "Je rozbitá. Je zraněná, jako člověk.", answer: "cbar2" },
        { en: "Heavy and cold. With them, a person is never free.", cs: "Těžké a studené. S nimi člověk nikdy není volný.", answer: "chains" }
      ]
    },

    guild: {
      id: "guild", name: "Cech léčitelů", sub: "Síň, kde lidé mluví a léčitelé naslouchají", episode: 2, mission: true, seed: 7, wallPal: ["#2f3466", "#5a6198", "#3a3a5a"],
      tiles: ["=========", "========="].concat(Array(7).fill("sssssssss")),
      start: [4, 7],
      decor: [{ k: "banner", x: 2, y: 1 }, { k: "frame", x: 3, y: 1 }, { k: "herbs", x: 5, y: 1 }, { k: "shelf", x: 7, y: 1 }, { k: "lantern", x: 8, y: 1 }, { k: "books", x: 7, y: 2 }, { k: "candles", x: 0, y: 8 }, { k: "basket", x: 8, y: 7 }],
      objects: [
        { id: "innerdoor", spr: "door", x: 1, y: 1, wall: true, en: "the session room", cs: "místnost pro sezení", words: ["boundary", "relationship"], line: "Dveře do místnosti, kde probíhají sezení." },
        { id: "clock", spr: "clock", x: 4, y: 1, wall: true, en: "the clock", cs: "hodiny", words: ["session", "appointment", "progress"], line: "Hodiny tiše tikají." },
        { id: "gwindow", spr: "window", x: 6, y: 1, wall: true, en: "the window", cs: "okno", words: [], line: "Venku je klidný den." },
        { id: "bookshelf", spr: "bookshelf", x: 8, y: 2, en: "the bookshelf", cs: "knihovna", words: ["story", "memory", "remember"], line: "Každá kniha je něčí příběh." },
        { id: "lamp", spr: "lamp", x: 0, y: 2, light: true, en: "the lamp", cs: "lampa", words: [], line: "Lampa dává teplé světlo." },
        { id: "elin2", x: 6, y: 3, npc: "elin", en: "Elin", cs: "Elin, léčitelka", talk: "elin", line: "Elin se na tebe vlídně dívá." },
        { id: "chair", spr: "armchair", x: 2, y: 4, en: "the client's chair", cs: "křeslo klienta", words: ["client", "trust", "share"], line: "Tady sedí ten, kdo přišel pro pomoc." },
        { id: "tissues", spr: "tissues", x: 3, y: 4, en: "the tissues", cs: "kapesníky", words: ["talk", "understand", "silence"], line: "Kapesníky jsou vždy po ruce." },
        { id: "chair2", spr: "armchair", x: 4, y: 4, en: "the healer's chair", cs: "křeslo léčitele", words: ["therapist", "listen", "empathy"], line: "Tady sedí léčitel." },
        { id: "rug", spr: "rug", x: 3, y: 5, under: true, block: false, en: "the rug", cs: "koberec", words: ["tellmore", "howfeel"], line: "Na koberci zní nejčastější věty." },
        { id: "desk", spr: "desk", x: 0, y: 7, en: "the desk", cs: "stůl", words: ["goal", "question", "problem"], line: "Zápisník s poznámkami ze sezení." },
        { id: "plant2", spr: "plant", x: 8, y: 6, en: "the plant", cs: "květina", words: ["change", "support", "notice"], line: "I květina potřebuje péči." },
        { id: "scroll2", spr: "scroll", x: 1, y: 6, under: true, block: false, text: "t2", en: "a scroll", cs: "svitek", line: "Svitek o bezpečném místě." },
        { id: "scroll3", spr: "scroll", x: 6, y: 7, under: true, block: false, text: "t3", en: "a scroll", cs: "svitek", line: "Svitek o dospívající dívce." },
        { id: "gbook", spr: "scroll", x: 7, y: 5, under: true, block: false, text: "s3", en: "the guild book", cs: "kniha cechu", line: "Kronika Cechu léčitelů." },
        { id: "gpuzzle", spr: "chest", x: 8, y: 8, puzzle: "crossword", en: "a puzzle box", cs: "skříňka s křížovkou", line: "Na víku skříňky je křížovka. Otevře se, když ji vyplníš." },
        { id: "gclient", draw: drawNotes, x: 8, y: 4, puzzle: "client", en: "session notes", cs: "zápisky ze sezení", line: "Elin tu nechala zápisky. „Zkus, jak bys odpověděl klientům ty.“" }
      ],
      exits: [{ x: 4, y: 8, to: "town", tx: 26, ty: 7, dir: "down" }, { x: 5, y: 8, to: "town", tx: 26, ty: 7, dir: "down" }],
      riddleGiver: "elin2",
      riddles: [
        { en: "Here the client sits. Trust starts here.", cs: "Tady sedí klient. Tady začíná důvěra.", answer: "chair" },
        { en: "Tick, tock. The session is fifty minutes.", cs: "Tik, tak. Sezení trvá padesát minut.", answer: "clock" },
        { en: "Many stories. Many memories. Many books.", cs: "Mnoho příběhů. Mnoho vzpomínek. Mnoho knih.", answer: "bookshelf" },
        { en: "When the client cries, he needs these.", cs: "Když klient pláče, potřebuje tohle.", answer: "tissues" },
        { en: "Write your goal and your questions here.", cs: "Sem si napiš svůj cíl a své otázky.", answer: "desk" },
        { en: "It grows slowly. Change needs time and support.", cs: "Roste pomalu. Změna potřebuje čas a podporu.", answer: "plant2" }
      ]
    }
  };

  // ---------- Mapa kraje ----------
  function worldTiles() {
    const W = 20, H = 24, t = tools(grid(W, H, "."));
    t.blob(2, 2, 4, "F"); t.blob(6, 1, 2, "F"); t.blob(1, 9, 3, "F"); t.blob(3, 12, 2, "F"); t.blob(17, 1, 1, "F");
    for (let y = 0; y < H; y++) for (let x = 15 + Math.round(Math.sin(y / 3) * 1.5); x < W; x++) t.set(x, y, "w");
    t.rect(0, 15, 16, 1, "w"); // řeka do moře
    for (let x = 0; x < W; x++) { t.set(x, 23, "N"); t.set(x, 22, x % 3 ? "N" : "M"); }
    t.rect(0, 19, 8, 3, "M"); t.rect(12, 18, 4, 4, "M"); t.rect(0, 20, 5, 2, "N"); t.rect(12, 20, 4, 2, "N"); t.rect(16, 19, 4, 3, "N");
    t.rect(8, 19, 4, 3, "n"); t.rect(9, 22, 2, 1, "n");
    const road = (pts) => { for (let i = 1; i < pts.length; i++) { let [x, y] = pts[i - 1]; const [x2, y2] = pts[i]; while (x !== x2) { t.set(x, y, "p"); x += Math.sign(x2 - x); } while (y !== y2) { t.set(x, y, "p"); y += Math.sign(y2 - y); } t.set(x, y, "p"); } };
    road([[9, 6], [9, 10], [10, 10], [10, 18]]);
    road([[9, 9], [4, 9]]); t.set(3, 9, ".");
    road([[10, 10], [13, 10]]);
    road([[10, 17], [12, 17]]);
    road([[10, 13], [6, 13], [6, 16]]);
    t.set(10, 15, "b"); t.set(6, 15, "b");
    [[6, 6], [12, 8], [7, 11], [13, 13], [4, 17], [11, 3], [14, 6], [8, 3]].forEach(([x, y]) => { if (t.out()[y][x] === ".") t.set(x, y, ","); });
    [[12, 4], [13, 7], [7, 8], [12, 12], [3, 17], [8, 17], [14, 14], [11, 1], [5, 6]].forEach(([x, y]) => { if (t.out()[y][x] === ".") t.set(x, y, y % 2 ? "P" : "T"); });
    [[7, 4], [12, 14], [2, 17]].forEach(([x, y]) => { if (t.out()[y][x] === ".") t.set(x, y, "r"); });
    return t.out();
  }
  MAPS.world = {
    id: "world", name: "Kraj", sub: "Údolí pod Bílými horami", encounters: true, explore: true, tiles: worldTiles(), start: [9, 6], water: true, seed: 12, edge: "F", bg: "#123a1c",
    objects: [
      { id: "wOak", x: 9, y: 5, draw: drawTown, en: "Oakvale", cs: "městečko Oakvale", door: { to: "town", x: 11, y: 23, dir: "up" }, line: "Městečko u řeky. Tady začíná tvůj příběh." },
      { id: "wMill", x: 3, y: 9, spr: "oldhouse", en: "the Old Mill", cs: "Starý mlýn", ep: 3, line: "Opuštěný mlýn v lese. V noci tam pláče dítě." },
      { id: "wCamp", x: 7, y: 16, spr: "tent", en: "the River Camp", cs: "Tábor u řeky", ep: 5, line: "Tábor mladých poutníků." },
      { id: "wMine", x: 13, y: 17, draw: drawCaveMouth, en: "the Silent Mine", cs: "Tichý důl", ep: 4, line: "Horníci ztuhli strachy a nemluví." },
      { id: "wTower", x: 14, y: 10, spr: "tower", en: "the Tower of Books", cs: "Věž knih", ep: 6, line: "Stará věž plná knih." },
      { id: "wPeak", x: 10, y: 21, spr: "peak", en: "the Frozen Peak", cs: "Ledový vrch", ep: 7, line: "Doupě bílého draka." }
    ]
  };

  // ---------- Rozhovory ----------
  window.STORY = {
    intro: [
      { who: "narrator", cs: "Cestuješ z daleké země. Vůz tě v noci vysadí v městečku Oakvale. Je léto, ale padá sníh." },
      { who: "narrator", cs: "Lidé tady mluví jen anglicky. A v tomhle kraji mají slova moc: pravdivé slovo je kouzlo." },
      { who: "mara", en: "Hello! Welcome to the Sleepy Fox. I am Mara.", cs: "Ahoj! Vítej v hostinci U Ospalé lišky. Jsem Mara." },
      { who: "mara", en: "You are cold and tired. Sit by the fire.", cs: "Je ti zima a jsi unavený. Sedni si k ohni." },
      { who: "elin", en: "Hello. I am Elin. I am a healer.", cs: "Ahoj. Jsem Elin. Jsem léčitelka." },
      { who: "elin", en: "People here are afraid. A white dragon lives in the mountains.", cs: "Lidé tady mají strach. V horách žije bílý drak." },
      { who: "elin", en: "Words are magic here. Learn the words, and you can help people.", cs: "Slova jsou tady kouzla. Nauč se je a budeš moct lidem pomáhat." },
      { who: "narrator", cs: "Klepni na věc s jiskrou ✦ a objevíš slova. Hostinec je bezpečné místo. Příšery ze slov, která je potřeba zopakovat, žijí v místech misí a přepadají pocestné na cestách." }
    ],
    riddleStart: [
      { who: "narrator", cs: "Ve tmě někdo zašeptá anglicky. Krysy ti dávají hádanky." },
      { who: "narrator", cs: "Přečti hádanku a dojdi ke správné věci ve sklepě." }
    ],
    cellarQuest: [
      { who: "narrator", cs: "Ze sklepa se ozve rána a pištění." },
      { who: "mara", en: "Help! There are rats in the cellar. Big rats! I am afraid.", cs: "Pomoc! Ve sklepě jsou krysy. Velké krysy! Bojím se." },
      { who: "elin", en: "Go down. Use your words. I am with you.", cs: "Jdi dolů. Použij svá slova. Jsem s tebou." },
      { who: "narrator", cs: "Nová mise: Krysy ve sklepě. Padací dveře jsou vpravo dole v hostinci." }
    ],
    cellarLocked: [
      { who: "mara", en: "No, no! The cellar is not safe. Stay here.", cs: "Ne, ne! Sklep není bezpečný. Zůstaň tady." },
      { who: "narrator", cs: "Nejdřív objev aspoň 8 slov v hostinci." }
    ],
    guildIntro: [
      { who: "elin", en: "Welcome to the Guild of Healers. Here, people talk and we listen.", cs: "Vítej v Cechu léčitelů. Tady lidé mluví a my nasloucháme." },
      { who: "elin", en: "Many people in Oakvale are sad and afraid. The dragon is near.", cs: "Hodně lidí v Oakvale je smutných a vystrašených. Drak je blízko." },
      { who: "elin", en: "Learn the words of this room. Then you can help them.", cs: "Nauč se slova této místnosti. Pak jim budeš moct pomáhat." }
    ],
    talk: {
      mara: [
        [{ who: "mara", en: "Are you hungry? The soup is hot.", cs: "Máš hlad? Polévka je horká." }],
        [{ who: "mara", en: "The snow is strange. It is summer!", cs: "Ten sníh je divný. Je přece léto!" }],
        [{ who: "mara", en: "I am tired, but I am happy. You are here.", cs: "Jsem unavená, ale šťastná. Jsi tady." }]
      ],
      elin: [
        [{ who: "elin", en: "Breathe slowly. You are safe here.", cs: "Dýchej pomalu. Tady jsi v bezpečí." }],
        [{ who: "elin", en: "How do you feel today?", cs: "Jak se dnes cítíš?" }],
        [{ who: "elin", en: "A true word is a spell. Say it well.", cs: "Pravdivé slovo je kouzlo. Řekni ho dobře." }]
      ],
      guard: [
        [{ who: "guard", en: "Stop. The forest road is closed. There are wolves.", cs: "Stůj. Cesta do lesa je zavřená. Jsou tam vlci." }],
        [{ who: "guard", en: "I am not afraid. Well... sometimes.", cs: "Nebojím se. No... někdy." }]
      ],
      tom: [
        [{ who: "tom", en: "Hi! I am Tom. Are you a mage?", cs: "Ahoj! Jsem Tom. Jsi kouzelník?" }],
        [{ who: "tom", en: "My mother is sad. She never smiles now.", cs: "Moje máma je smutná. Teď se nikdy neusmívá." }]
      ],
      bren: [
        [{ who: "bren", en: "I am old. I remember the last dragon.", cs: "Jsem starý. Pamatuju si posledního draka." }],
        [{ who: "bren", en: "People are angry and afraid. They do not talk.", cs: "Lidé jsou naštvaní a vystrašení. Nemluví spolu." }]
      ],
      hilda: [
        [{ who: "hilda", en: "My brother is in the mountains. I am worried.", cs: "Můj bratr je v horách. Mám o něj strach." }],
        [{ who: "hilda", en: "When I am stressed, I work. Bang, bang!", cs: "Když jsem ve stresu, pracuju. Buch, buch!" }]
      ]
    },
    exam: {
      1: { boss: "ratking", where: "Krysí král ve sklepě pod hostincem",
        weak: [
          { who: "rat", en: "Squeak! I am the Rat King! Your words are weak.", cs: "Píí! Jsem Krysí král! Tvoje slova jsou slabá." },
          { who: "narrator", cs: "Krysí král se schoval do díry. Na finální zkoušku potřebuješ upevnit všech 5 uzlů stromu dovedností." }
        ],
        intro: [
          { who: "rat", en: "Squeak! I am the Rat King! This cellar is mine!", cs: "Píí! Jsem Krysí král! Tenhle sklep je můj!" },
          { who: "narrator", cs: "Finální zkouška epizody 1. Prověří slova, gramatiku, poslech, čtení i mluvení." }
        ],
        today: [
          { who: "rat", en: "Not today! Come back tomorrow.", cs: "Dnes ne! Přijď zítra." },
          { who: "narrator", cs: "Dnes už máš zkoušku složenou. Druhé složení se počítá jen jiný den." }
        ],
        flee: [
          { who: "rat", en: "You are strong... But I come back tomorrow!", cs: "Jsi silný... Ale zítra se vrátím!" },
          { who: "narrator", cs: "Zkoušku jsi složil poprvé. Odznak dostaneš, až ji složíš ještě jednou, jiný den." }
        ],
        win: [
          { who: "rat", en: "Squeak... You win. I go away. Forever.", cs: "Píí... Vyhrál jsi. Odcházím. Navždy." },
          { who: "mara", en: "The cellar is safe! Thank you! You are a hero!", cs: "Sklep je bezpečný! Děkuju! Jsi hrdina!" },
          { who: "elin", en: "You are a true word-mage now. Come to the Guild of Healers.", cs: "Teď jsi skutečný mág slov. Přijď do Cechu léčitelů." },
          { who: "narrator", cs: "Získal jsi Odznak prvního slova 🪶. Cech léčitelů v Oakvale je otevřený." }
        ],
        fail: [
          { who: "rat", en: "Ha! Your words are weak today!", cs: "Cha! Tvoje slova jsou dnes slabá!" },
          { who: "narrator", cs: "Nic jsi neztratil. Potrénuj části pod 70 % a zkus to znovu, klidně ještě dnes." }
        ],
        gone: [{ who: "narrator", cs: "Díra je prázdná. Krysí král je pryč." }]
      },
      2: { boss: "goblinboss", where: "u Elin v Cechu léčitelů",
        weak: [
          { who: "elin", en: "You learn well. But you are not ready yet.", cs: "Učíš se dobře. Ale ještě nejsi připravený." },
          { who: "narrator", cs: "Upevni všech 5 uzlů stromu dovedností epizody 2. Pak tě Elin pošle na zkoušku." }
        ],
        intro: [
          { who: "elin", en: "Help! A goblin is in the guild. He steals our books!", cs: "Pomoc! V cechu je goblin. Krade naše knihy!" },
          { who: "goblin", en: "Your stories are mine now!", cs: "Vaše příběhy jsou teď moje!" },
          { who: "narrator", cs: "Finální zkouška epizody 2." }
        ],
        today: [{ who: "elin", en: "Rest now. Come back tomorrow.", cs: "Teď si odpočiň. Přijď zítra." }],
        flee: [
          { who: "goblin", en: "Ouch! I come back tomorrow!", cs: "Au! Zítra se vrátím!" },
          { who: "narrator", cs: "Zkoušku jsi složil poprvé. Odznak dostaneš po druhém složení, jiný den." }
        ],
        win: [
          { who: "goblin", en: "Here are your books. I go!", cs: "Tady máte knihy. Mizím!" },
          { who: "elin", en: "You listen like a true healer. Thank you.", cs: "Nasloucháš jako skutečný léčitel. Děkuju." },
          { who: "narrator", cs: "Získal jsi Odznak naslouchání 👂. Další epizoda se teprve píše." }
        ],
        fail: [
          { who: "goblin", en: "Ha! I keep the books!", cs: "Cha! Knihy si nechám!" },
          { who: "narrator", cs: "Nic jsi neztratil. Potrénuj slabší části a zkus to znovu." }
        ],
        gone: [{ who: "elin", en: "The books are safe. Thank you.", cs: "Knihy jsou v bezpečí. Děkuju." }]
      }
    },
    names: { rats: "Hlas ze tmy", mara: "Mara", elin: "Elin", guard: "Strážný", tom: "Tom", bren: "Bren", hilda: "Hilda", rat: "Krysí král", goblin: "Goblin", narrator: "" },
    faces: { mara: "mara", elin: "elin", guard: "guard", tom: "tom", bren: "oldman", hilda: "smith" }
  };

  // ---------- Epizody a strom dovedností ----------
  window.EPISODES = [
    { n: 1, level: "A1.1", title: "Příjezd do Oakvale", map: "inn", wordsLayer: 1, badge: { id: "b1", name: "Odznak prvního slova", icon: "🪶" }, boss: "ratking", texts: ["s1", "t1", "s2"],
      grammar: [{ name: "be: am / is / are", lessons: "1–2" }, { name: "my / your / his / her", lessons: "59–60" }, { name: "a / an, množné číslo", lessons: "65–66" }], text: "t1" },
    { n: 2, level: "A1.2", title: "Cech léčitelů", map: "guild", wordsLayer: 2, badge: { id: "b2", name: "Odznak naslouchání", icon: "👂" }, boss: "goblin", texts: ["s3", "t2", "t3"],
      grammar: [{ name: "přítomný čas prostý a průběhový", lessons: "3–8" }, { name: "there is / there are", lessons: "37" }, { name: "předložky místa", lessons: "44–45" }], text: "t2" },
    { n: 3, level: "A2.1", title: "Starý mlýn", wordsLayer: 3, badge: { id: "b3", name: "Odznak paměti", icon: "🕯️" }, grammar: [{ name: "have got", lessons: "9–10" }, { name: "was / were, minulý čas", lessons: "11–12" }] },
    { n: 4, level: "A2.2", title: "Tichý důl", wordsLayer: 4, badge: { id: "b4", name: "Odznak hojení", icon: "💗" }, grammar: [{ name: "nepravidelná slovesa", lessons: "13–14" }, { name: "předpřítomný čas", lessons: "15–18" }, { name: "can / could / must", lessons: "29–31" }] },
    { n: 5, level: "A2.3", title: "Tábor u řeky", wordsLayer: 5, badge: { id: "b5", name: "Odznak mostu", icon: "🌉" }, grammar: [{ name: "going to / will", lessons: "25–28" }, { name: "slovesa s -ing a to", lessons: "51–54" }] },
    { n: 6, level: "B1.1", title: "Věž knih", wordsLayer: 6, badge: { id: "b6", name: "Odznak archiváře", icon: "📚" }, grammar: [{ name: "trpný rod", lessons: "21–22" }, { name: "přídavná jména a 2. stupeň", lessons: "85–92" }, { name: "who / which", lessons: "97–102" }] },
    { n: 7, level: "B1", title: "Bílý drak", wordsLayer: 7, badge: { id: "b7", name: "Odznak dračího slova", icon: "🐉" }, grammar: [{ name: "should / might / would like", lessons: "32–36" }] }
  ];

  window.NOTICES = [
    { ep: 1, title: "Rats in the cellar!", en: "Big rats in the cellar of the Sleepy Fox. Please help! Mara", cs: "Velké krysy ve sklepě hostince U Ospalé lišky. Prosím, pomozte! Mara" },
    { ep: 2, title: "Helper wanted", en: "The Guild of Healers needs a helper. Can you listen? Come to the Guild. Elin", cs: "Cech léčitelů hledá pomocníka. Umíš naslouchat? Přijď do cechu. Elin" },
    { ep: 3, title: "The Old Mill", en: "At night, a child cries in the Old Mill. Nobody lives there. Who is it?", cs: "V noci ve Starém mlýně pláče dítě. Nikdo tam nebydlí. Kdo to je?" },
    { ep: 4, title: "The Silent Mine", en: "The miners do not talk. They are frozen with fear. Help them.", cs: "Horníci nemluví. Ztuhli strachy. Pomozte jim." },
    { ep: 5, title: "The River Camp", en: "The young people at the river camp do not talk to adults. Can you listen?", cs: "Mladí v táboře u řeky nemluví s dospělými. Dokážeš je vyslechnout?" },
    { ep: 6, title: "The Tower of Books", en: "Old books in the tower can help us with the dragon. Find them.", cs: "Staré knihy ve věži nám můžou s drakem pomoct. Najdi je." },
    { ep: 7, title: "The white dragon", en: "Frost, the white dragon, lives on the Frozen Peak. Who can go there?", cs: "Mráz, bílý drak, žije na Ledovém vrchu. Kdo tam dokáže jít?" }
  ];

  window.MAPS = MAPS;
})();
