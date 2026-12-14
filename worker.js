// Cloudflare Worker: serves the site, /api/fetch (reads listing pages server-side for the Scan
// button), /api/idealista (idealista's official Search API, when your key is set up) and
// /api/fx (USD→EUR for Airbnb's nightly prices).
import IdealistaAPI from "./lib/idealista-api.js";
// Only portals whose robots.txt allows reading the pages we use are on the list; idealista.com,
// milanuncios.com, pisos.com, badi.com, vrbo.com and fincasrusticas.org are left out on purpose.
const ALLOWED_HOSTS = [
  "fotocasa.es", "habitaclia.com", "yaencontre.com", "thinkspain.com", "kyero.com", "spainpropertyportal.com",
  "spotahome.com", "housinganywhere.com", "terrenos.es", "cocampo.com", "afinca.es", "aldeasabandonadas.com", "airbnb.com",
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const hostIs = (h, d) => h === d || h.endsWith("." + d);
function allowed(u) {
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || !ALLOWED_HOSTS.some(d => hostIs(h, d))) return false;
  // robots.txt rules that matter for the URLs we build: no filter/sort/page parameters …
  if (u.search && !(hostIs(h, "thinkspain.com") && /^\?numpag=\d{1,2}$/.test(u.search))) return false;
  // … fotocasa: no further list pages, no /madrid/ /barcelona/ /valencia/ segments
  if (hostIs(h, "fotocasa.es") && (/\/l\/\d+/.test(u.pathname) || /\/(madrid|barcelona|valencia)\//.test(u.pathname))) return false;
  // afinca: no /l/2…/l/39 pages; airbnb: only plain /s/<place> pages (market figures)
  if (hostIs(h, "afinca.es") && /\/l\/\d+/.test(u.pathname)) return false;
  if (hostIs(h, "airbnb.com") && !/^\/s\/[^/]+$/.test(u.pathname)) return false;
  if (/\/(api|ajax|usuario|user|my|admin)\//i.test(u.pathname)) return false;
  return true;
}

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === "/api/fetch") {
      let u;
      try { u = new URL(searchParams.get("url")); } catch { return json({ error: "Missing or invalid url" }, 400); }
      if (!allowed(u)) return json({ error: "This page can't be read automatically" }, 403);
      // spainpropertyportal.com asks for 180 s between requests: cache its pages for 6 hours
      const ttl = hostIs(u.hostname, "spainpropertyportal.com") ? 21600 : 1800;
      try {
        const r = await fetch(u.toString(), {
          redirect: "follow",
          headers: { "User-Agent": UA, "Accept-Language": "es-ES,es;q=0.9,en;q=0.8", Accept: "text/html,*/*" },
          cf: { cacheTtl: ttl, cacheEverything: true },
        });
        const text = await r.text();
        return new Response(text.slice(0, 3_000_000), { status: r.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      } catch (e) {
        return json({ error: "Fetch failed", detail: String(e) }, 502);
      }
    }
    // idealista: only through its official Search API, with your own key (Cloudflare secrets
    // IDEALISTA_API_KEY and IDEALISTA_API_SECRET). Results are cached for 6 hours to save quota.
    if (pathname === "/api/idealista") {
      if (!env.IDEALISTA_API_KEY || !env.IDEALISTA_API_SECRET) return json({ error: "not set up" }, 501);
      let c;
      try { c = JSON.parse(searchParams.get("c") || "{}"); } catch { return json({ error: "bad criteria" }, 400); }
      const cache = caches.default;
      const cacheKey = new Request(`https://cache.local/idealista?${new URLSearchParams(IdealistaAPI.searchParams(c) || {}).toString()}`);
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
      try {
        const r = await IdealistaAPI.search(c, env.IDEALISTA_API_KEY, env.IDEALISTA_API_SECRET, fetch);
        const res = new Response(JSON.stringify(r), { status: r.error ? 502 : 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=21600" } });
        if (!r.error) await cache.put(cacheKey, res.clone());
        return res;
      } catch (e) {
        return json({ error: String(e) }, 502);
      }
    }
    if (pathname === "/api/fx") {
      try {
        const r = await fetch("https://api.frankfurter.app/latest?from=USD&to=EUR", { cf: { cacheTtl: 43200, cacheEverything: true } });
        const j = await r.json();
        return json({ usdToEur: j.rates.EUR, date: j.date });
      } catch (e) {
        return json({ usdToEur: 0.92, fallback: true });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
