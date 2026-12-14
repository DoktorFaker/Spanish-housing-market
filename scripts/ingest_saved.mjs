// Reads result pages you saved yourself into raw_html/ (.html, .htm, .mhtml, .mht) – e.g. from
// idealista, pisos.com or milanuncios – and keeps their offers in data/saved.json for 30 days.
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT, fromMhtml, extractOffers, saveOffers } from "./extract.mjs";

const dir = path.join(ROOT, "raw_html");
const files = existsSync(dir) ? (await readdir(dir)).filter(f => /\.(html?|mhtml?|mht)$/i.test(f)) : [];
const all = [];
for (const f of files) {
  let html = await readFile(path.join(dir, f), "utf8");
  const loc = (html.match(/Snapshot-Content-Location:\s*(\S+)/i) || [])[1] || "";
  if (/\.mht(ml)?$/i.test(f) || /^MIME-Version/i.test(html)) html = fromMhtml(html);
  const canon = loc || (html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i) || html.match(/property=["']og:url["'][^>]+content=["']([^"']+)/i) || [])[1] || "";
  const r = extractOffers(html, { canon, source: "saved" });
  console.log(`${f}: ${r.offers.length} offers (${r.mode}, ${r.city || "city not found"})`);
  all.push(...r.offers);
}
console.log(`saved.json: ${await saveOffers(all)} offers`);
