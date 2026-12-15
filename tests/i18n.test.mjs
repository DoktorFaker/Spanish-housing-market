// Every text key used in index.html exists in all four languages.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const I = require("../lib/i18n.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const used = new Set();
for (const m of html.matchAll(/(?:\bt\(|data-t=)"([a-zA-Z0-9_.]+)"/g)) if (!m[1].endsWith(".")) used.add(m[1]);
for (const m of html.matchAll(/"((?:fact|inv|src)\.[a-zA-Z_]+)"/g)) used.add(m[1]);
const dyn = {
  "mode.": ["invest", "holiday", "live", "rent", "land"].flatMap(x => [x, x + ".sub"]),
  "tab.": ["scan", "check", "saved", "market", "sources"], "crit.": ["needLift", "needTerrace", "needPool"],
  "tax.": ["eu_nonresident", "non_eu", "resident"], "sort.": ["rank", "price", "ppm2", "newest"],
  "part.": ["value", "plotValue", "space", "costs", "comfort", "price", "clarity", "equipment", "location", "planning", "utilities", "extras"],
  "finish.": ["reform", "renovated", "new", "good"], "land.": ["urban", "developable", "rustic"], "util.": ["water", "electricity", "sewage", "road"],
  "holiday.rules.": ["banned", "restricted", "regulated"], "hol.short.": ["banned", "restricted", "regulated"],
  "pro.": ["cheaper", "billsIncluded", "furnished"], "con.": ["pricier", "noPets", "agencyFee"], "ask.": ["bills", "deposit", "agency", "minTerm"],
  "imp.": ["title","hint","button","copy","copied","dragHint","pcTitle","pc","phoneTitle","phone","count","done","status"], "badge.": ["imported"],
  "unk.": ["area", "plot", "lift", "terrace", "pool", "place"],
};
for (const [p, xs] of Object.entries(dyn)) for (const x of xs) used.add(p + x);
const bad = [...used].filter(k => !I.T[k] || I.T[k].length !== 4 || I.T[k].some(s => !s));
const unusedKeys = Object.keys(I.T).filter(k => !used.has(k));
if (bad.length) { console.error("missing/incomplete:", bad); process.exit(1); }
console.log(`ok - ${used.size} keys in 4 languages; unused: ${unusedKeys.join(", ") || "none"}`);
