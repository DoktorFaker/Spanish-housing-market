// Scan run by GitHub Actions (manual: Actions → "Scan portals" → Run workflow).
// Runs every search in criteria.json and writes data/report.json + reports/latest.md.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// an HTML parser like the browser's, so photos are matched to their own listing card
try { globalThis.DOMParser = globalThis.DOMParser || (await import("linkedom")).DOMParser; } catch {}
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = require("../lib/regions.js");
const P = require("../lib/portals.js");
const HomeScan = require("../lib/scan.js");
const IdealistaAPI = require("../lib/idealista-api.js");
// idealista: only through its official Search API, when the repository has the secrets
const { IDEALISTA_API_KEY, IDEALISTA_API_SECRET } = process.env;
const extraSources = IDEALISTA_API_KEY && IDEALISTA_API_SECRET
  ? [async c => ({ name: "idealista.com (API)", ...(await IdealistaAPI.search(c, IDEALISTA_API_KEY, IDEALISTA_API_SECRET, fetch)) })]
  : [];
const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The same host allowlist as the Worker: only portals whose robots.txt allows these pages
const HOSTS = Object.values(P.PORTALS).map(p => new URL(p.base).hostname.replace(/^www\./, "")).concat(["airbnb.com", "terrenos.es"]);
const allowed = u => { try { const h = new URL(u).hostname; return HOSTS.some(d => h === d || h.endsWith("." + d)); } catch { return false; } };
const lastHit = new Map(); // host → time of last request (spainpropertyportal.com: 180 s crawl-delay)

async function get(url, timeoutMs = 30000) {
  if (!allowed(url)) return { ok: false, status: 403, text: "" };
  const host = new URL(url).hostname.replace(/^www\./, "");
  const gap = host === "spainpropertyportal.com" ? 181000 : 1500 + Math.random() * 1500;
  const wait = (lastHit.get(host) || 0) + gap - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": UA, "Accept-Language": "es-ES,es;q=0.9,en;q=0.8" } });
    const text = await r.text();
    return { ok: r.ok && text.length > 600, status: r.status, text };
  } catch (e) {
    return { ok: false, status: 0, text: "" };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  await mkdir(path.join(ROOT, "data"), { recursive: true });
  await mkdir(path.join(ROOT, "reports"), { recursive: true });
  const cfg = JSON.parse(await readFile(path.join(ROOT, "criteria.json"), "utf8"));
  const file = path.join(ROOT, "data", "report.json");
  const previous = existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : { reports: [] };
  let usdToEur = 0.92;
  try { const r = await fetch("https://api.frankfurter.app/latest?from=USD&to=EUR"); usdToEur = (await r.json()).rates.EUR || usdToEur; } catch {}

  const reports = [];
  const lines = [`# Spain – scan ${TODAY}`, ""];
  for (const search of cfg.searches) {
    const c = { detailLimit: cfg.detailLimit || 30, ...search };
    console.log(`== ${c.mode} ${c.city}`);
    const rep = await HomeScan.run(c, get, p => p.done === p.total && console.log(`${p.phase} ${p.done}/${p.total}`), { usdToEur, extraSources });
    const prev = (previous.reports || []).find(x => x.criteria.mode === c.mode && x.criteria.city === c.city);
    rep.date = TODAY;
    HomeScan.carryOver(rep, prev, TODAY);
    reports.push(rep);
    const name = (S.CITIES[c.city] || {}).name || c.city;
    lines.push(`## ${c.mode} – ${name}`, "", `Found ${rep.stats.found}, shown ${rep.stats.shown}. ` +
      Object.entries(rep.portals).map(([n, s]) => `${n} ${s.read}/${s.pages}${s.error ? ` (${s.error})` : ""}, ${s.listings}`).join(" · "), "");
    for (const p of rep.items.slice(0, 10)) {
      const v = p.invest ? `${p.invest.netRoi.toFixed(2)}% net` : p.tenant ? `${p.tenant.total}/100` : p.land ? `${p.land.score.total}/100` : "";
      lines.push(`- [${(p.title || p.url).replace(/[[\]|]/g, "").slice(0, 70)}](${p.url}) – ${Math.round(p.price).toLocaleString("es-ES")} € · ${p.area ?? "?"} m² · ${v}`);
    }
    lines.push("");
  }
  await writeFile(file, JSON.stringify({ date: TODAY, reports }, null, 1) + "\n");
  await writeFile(path.join(ROOT, "reports", "latest.md"), lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
}

main().catch(e => { console.error(e); process.exit(1); });
