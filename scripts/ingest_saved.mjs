// Reads result pages you saved from portals that aren't read automatically (idealista,
// pisos.com, milanuncios, badi, vrbo, fincasrusticas – or any supported portal) from raw_html/
// (.html, .htm, .mhtml, .mht) and keeps their offers in data/saved.json for 30 days.
// The website merges them into the feed.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = require("../lib/portals.js");
const S = require("../lib/regions.js");
const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });

// MHTML: take the text/html part and undo quoted-printable / base64
function fromMhtml(raw) {
  const b = (raw.match(/boundary="?([^";\r\n]+)"?/i) || [])[1];
  const parts = b ? raw.split("--" + b) : [raw];
  const part = parts.find(p => /content-type:\s*text\/html/i.test(p)) || raw;
  const split = part.search(/\r?\n\r?\n/);
  const head = part.slice(0, split), body = part.slice(split).trim();
  if (/content-transfer-encoding:\s*base64/i.test(head)) return Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
  if (/quoted-printable/i.test(head)) {
    const bytes = body.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
    return Buffer.from(bytes, "latin1").toString("utf8");
  }
  return body;
}

function guessMode(html, url) {
  const s = (url + " " + html.slice(0, 4000)).toLowerCase();
  if (/alquiler|for-rent|to-rent|\/room|habitaci/.test(s)) return "rent";
  if (/terreno|solar|finca|parcela|plot/.test(s)) return "land";
  return "invest";
}

async function main() {
  const dir = path.join(ROOT, "raw_html");
  const out = path.join(ROOT, "data", "saved.json");
  const prev = existsSync(out) ? JSON.parse(await readFile(out, "utf8")).items || [] : [];
  const byKey = new Map(prev.map(x => [P.listingKey(x.url), x]));
  const files = existsSync(dir) ? (await readdir(dir)).filter(f => /\.(html?|mhtml?|mht)$/i.test(f)) : [];
  for (const f of files) {
    let html = await readFile(path.join(dir, f), "utf8");
    const loc = (html.match(/Snapshot-Content-Location:\s*(\S+)/i) || [])[1] || "";
    if (/\.mht(ml)?$/i.test(f) || /^MIME-Version/i.test(html)) html = fromMhtml(html);
    const canon = loc || (html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i) || html.match(/property=["']og:url["'][^>]+content=["']([^"']+)/i) || [])[1] || "";
    const city = S.detectCity(canon.replace(/[-_/]/g, " ")) || S.detectCity(html.slice(0, 20000));
    const c = { mode: guessMode(html, canon), city: city || "madrid", scope: "province", type: "both" };
    let n = 0;
    const defs = [
      ...Object.entries(P.SAVED_LINKS).map(([name, d]) => [name, { name, base: d.base, link: d.link }]),
      ...Object.entries(P.PORTALS).map(([k, d]) => [k, d]),
    ];
    // relative links ("/inmueble/123/") count only for the portal the page was saved from
    let pageHost = "";
    try { pageHost = new URL(canon).hostname.replace(/^www\./, ""); } catch {}
    if (!pageHost) {
      // no address saved with the page: the portal whose name appears most often in it
      const counts = defs.map(([, d]) => { const h = new URL(d.base).hostname.replace(/^www\./, ""); return [h, html.split(h).length - 1]; });
      const best = counts.sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) pageHost = best[0];
    }
    const seen = new Set();
    for (const [key, def0] of defs) {
      const defHost = new URL(def0.base).hostname.replace(/^www\./, "");
      const def = { ...def0, absoluteOnly: !pageHost || !(pageHost === defHost || pageHost.endsWith("." + defHost)) };
      for (const x of P.parseResults(html, key, c, def)) {
        if (seen.has(P.listingKey(x.url))) continue;
        seen.add(P.listingKey(x.url));
        const k = P.listingKey(x.url);
        const old = byKey.get(k);
        x.source = "saved";
        x.portal = def.name;
        x.firstSeen = old ? old.firstSeen : TODAY;
        if (!x.city && city) x.city = city;
        byKey.set(k, { ...old, ...x });
        n++;
      }
    }
    console.log(`${f}: ${n} offers (${c.mode}, ${city || "city not found"})`);
  }
  const cutoff = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const items = [...byKey.values()].filter(x => x.firstSeen >= cutoff);
  await writeFile(out, JSON.stringify({ date: TODAY, items }, null, 1) + "\n");
  console.log(`saved.json: ${items.length} offers`);
}

main().catch(e => { console.error(e); process.exit(1); });
