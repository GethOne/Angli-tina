// Sebere všechny pevné anglické texty hry pro předgenerované nahrávky (node tools/collect-audio.js > /tmp/texts.json)
const fs = require("fs"), vm = require("vm");
const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
for (const f of ["data.js", "art.js", "maps.js", "grammar.js", "puzzles.js"]) { try { vm.runInContext(fs.readFileSync(f, "utf8"), ctx); } catch (e) { console.error(f, e.message); } }
const W = ctx.window, out = new Map();
const MALE = new Set(["tom", "guard", "bren", "goblin", "rat", "rats"]);
const norm = s => String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
const add = (t, voice) => { if (!t || typeof t !== "string") return; t = t.replace(/\(.*?\)/g, "").replace(/^[✗✓]\s*/, "").trim(); const k = norm(t); if (!k || k.length > 220 || /[ěščřžýáíéůúťďň]/i.test(t)) return; if (!out.has(k)) out.set(k, { text: t, voice: voice || "bf_emma" }); };
const CZ = /[ěščřžýáíéůúťďňó]/i;
function walk(o, voice) {
  if (Array.isArray(o)) {
    if (o.length >= 2 && typeof o[0] === "string" && typeof o[1] === "string" && (CZ.test(o[1]) || /[.?!,]$/.test(o[0]))) add(o[0], voice);
    o.forEach(x => walk(x, voice)); return;
  }
  if (o && typeof o === "object") {
    const v = o.who && MALE.has(o.who) ? "bm_george" : voice;
    for (const key of ["en", "ex", "titleEn", "say"]) if (typeof o[key] === "string") add(o[key], v);
    if (typeof o.en === "string") add(o.en.replace(/^to /, "").replace(/[.?!]$/, ""), v);
    for (const k of Object.keys(o)) if (typeof o[k] === "object") walk(o[k], v);
  }
}
walk(W.DATA); walk(W.MAPS); walk(W.STORY); walk(W.EPISODES);
(W.GRAMMAR || []).forEach(t => { walk(t.branches); (t.drills || []).forEach(d => add(d[0].replace("___", d[1]).replace(/\s*\([^)]*\)\s*$/, ""))); });
const B = W.PUZZLE_BANKS || {};
(B.CATS || []).forEach(c => c.ok.forEach(w => add(w)));
(B.PAIRS || []).forEach(p => { add(p.a[0]); add(p.b[0]); });
(B.DIALOGS || []).forEach(d => { add(d.line[0], "bm_george"); d.opts.forEach(o => add(o[0])); });
(B.CLIENTS || []).forEach(c => { add(c.line[0], "bm_george"); add(`You feel ${c.word}.`); add(c.word); c.bad.forEach(b => add(b[0])); });
(B.CASES || []).forEach(c => { add(c.fact[0]); c.who.forEach(w => add(w[1], ["Tom", "Bard"].includes(w[0]) ? "bm_george" : "bf_emma")); });
process.stdout.write(JSON.stringify([...out.entries()].map(([k, v]) => ({ k, ...v }))));
console.error("texts:", out.size);
