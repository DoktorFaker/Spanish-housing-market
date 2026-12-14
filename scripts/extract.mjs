// Shared by "Read saved pages" (raw_html/) and "Read alert e-mails": find the offers in an HTML
// page or e-mail and keep them in data/saved.json (30 days), which the website merges into the feed.
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = require("../lib/portals.js");
const S = require("../lib/regions.js");
export const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });

// MHTML: take the text/html part and undo quoted-printable / base64
export function fromMhtml(raw) {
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

function guessMode(text) {
  const s = text.toLowerCase();
  if (/alquiler|alquilar|for-rent|to-rent|\/room|habitaci/.test(s)) return "rent";
  if (/terreno|solar|finca|parcela|plot/.test(s)) return "land";
  return "invest";
}

// Alert e-mails often wrap listing links in click-tracking addresses that carry the real
// address encoded inside (…?url=https%3A%2F%2Fwww.idealista.com%2Finmueble%2F123%2F). Write
// those real addresses next to the wrapped link so they can be found.
export function unwrapLinks(html) {
  return html.replace(/https?%3A%2F%2F[^"'&\s<>]+/gi, m => {
    let u = m;
    for (let i = 0; i < 2 && /%2F/i.test(u); i++) { try { u = decodeURIComponent(u); } catch { break; } }
    return `${m}" data-real="" href="${u}`;
  });
}

const DEFS = [
  ...Object.entries(P.SAVED_LINKS).map(([name, d]) => [name, { name, base: d.base, link: d.link }]),
  ...Object.entries(P.PORTALS).map(([k, d]) => [k, d]),
];
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

// opts: { canon: page address if known, from: e-mail sender, source: "saved" | "alert" }
export function extractOffers(html, opts = {}) {
  const canon = opts.canon || "";
  const city = S.detectCity(canon.replace(/[-_/]/g, " ")) || S.detectCity(html.replace(/<[^>]+>/g, " ").slice(0, 30000));
  const c = { mode: guessMode(canon + " " + html.slice(0, 6000)), city: city || "madrid", scope: "province", type: "both" };
  // relative links ("/inmueble/123/") count only for the portal the page or e-mail came from
  let pageHost = hostOf(canon) || (opts.from ? (opts.from.match(/@([\w.-]+)/) || [])[1] || "" : "");
  if (!pageHost) {
    const counts = DEFS.map(([, d]) => { const h = hostOf(d.base); return [h, html.split(h).length - 1]; });
    const best = counts.sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] > 0) pageHost = best[0];
  }
  const out = [];
  const seen = new Set();
  for (const [key, def0] of DEFS) {
    const defHost = hostOf(def0.base);
    const def = { ...def0, absoluteOnly: !pageHost || !(pageHost === defHost || pageHost.endsWith("." + defHost)) };
    for (const x of P.parseResults(html, key, c, def)) {
      const k = P.listingKey(x.url);
      if (seen.has(k)) continue;
      seen.add(k);
      x.source = opts.source || "saved";
      x.portal = def.name;
      if (!x.city && city) x.city = city;
      out.push(x);
    }
  }
  return { offers: out, city, mode: c.mode };
}

export async function saveOffers(offers) {
  const file = path.join(ROOT, "data", "saved.json");
  const prev = existsSync(file) ? JSON.parse(await readFile(file, "utf8")).items || [] : [];
  const byKey = new Map(prev.map(x => [P.listingKey(x.url), x]));
  for (const x of offers) {
    const k = P.listingKey(x.url);
    const old = byKey.get(k);
    byKey.set(k, { ...old, ...x, firstSeen: old ? old.firstSeen : TODAY });
  }
  const cutoff = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const items = [...byKey.values()].filter(x => x.firstSeen >= cutoff);
  await writeFile(file, JSON.stringify({ date: TODAY, items }, null, 1) + "\n");
  return items.length;
}
