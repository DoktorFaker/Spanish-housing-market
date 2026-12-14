// Scan the portals with the user's criteria, open the most promising listings, and rank them.
// Modes: invest (net return), holiday (holiday-let return), live (score), rent (tenant score), land.
// Shared by the website (window.HomeScan) and the scans in GitHub Actions (require).
(function (root) {
  "use strict";

  const req = n => (typeof require !== "undefined" ? require(n) : null);
  const S = () => root.SpainData || req("./regions.js");
  const P = () => root.Portals || req("./portals.js");
  const L = () => root.ListingES || req("./listing-es.js");
  const F = () => root.Finance || req("./finance.js");

  const DEFAULT = {
    mode: "invest", // invest | holiday | live | rent | land
    city: "malaga",
    scope: "province", // "city" = only the city itself, "province" = towns around it too
    type: "both", // sale: flat | house | both; rent: flat | room | both
    priceMin: 50000,
    priceMax: 400000,
    rentMax: 1500, // rent mode: € per month
    areaMin: 30,
    areaMax: 200,
    roomsMin: 1,
    plotMin: null, // land: m²
    plotMax: null,
    newBuild: "any", // any | only | exclude
    needLift: false,
    needTerrace: false,
    needPool: false,
    taxProfile: "eu_nonresident", // eu_nonresident | non_eu | resident
    villages: false, // land: add villages & rural houses anywhere in Spain
    pages: 1,
    detailLimit: 20,
  };

  function withDefaults(c) {
    const out = { ...DEFAULT };
    for (const k in c || {}) if (c[k] !== undefined && c[k] !== "" && !(typeof c[k] === "number" && isNaN(c[k]))) out[k] = c[k];
    return out;
  }

  function sameProvince(p, c) {
    const want = S().CITIES[c.city];
    if (!want) return true;
    if (p.city) return p.city === c.city || (c.scope === "province" && S().CITIES[p.city] && S().CITIES[p.city].prov === want.prov);
    return c.scope === "province" ? !p.province || p.province === want.prov : !p.province; // city scope: unknown towns from province pages drop out
  }

  function check(p, c) {
    const why = [];
    if (!p.price) return { ok: false };
    if (c.mode === "rent") {
      if (!p.rental) return { ok: false };
      if (p.price > c.rentMax) return { ok: false };
      if (c.type === "room" && p.type !== "room") return { ok: false };
      if (c.type === "flat" && p.type === "room") return { ok: false };
    } else {
      if (p.rental || p.monthly) return { ok: false };
      if (p.price < c.priceMin || p.price > c.priceMax) return { ok: false };
    }
    if (c.mode === "land") {
      if (p.type !== "land" && !(p.type === "house" && p.plotM2 && p.plotM2 >= 2000)) return { ok: false };
      if (p.plotM2 && ((c.plotMin && p.plotM2 < c.plotMin) || (c.plotMax && p.plotM2 > c.plotMax))) return { ok: false };
      if (!p.plotM2 && (c.plotMin || c.plotMax)) why.push("plot");
    } else {
      if (p.type === "land") return { ok: false };
      if (c.mode !== "rent" && c.type !== "both" && p.type && p.type !== c.type) return { ok: false };
      if (c.mode !== "rent" || p.type !== "room") {
        if (p.area && ((c.areaMin && p.area < c.areaMin) || (c.areaMax && p.area > c.areaMax))) return { ok: false };
        if (!p.area) why.push("area");
        if (p.rooms != null && c.roomsMin && p.rooms < c.roomsMin) return { ok: false };
      }
      if (c.newBuild === "only" && !p.newBuild) return { ok: false };
      if (c.newBuild === "exclude" && p.newBuild) return { ok: false };
      if (c.needLift && p.lift === false) return { ok: false };
      if (c.needLift && p.lift == null && p.type !== "house") why.push("lift");
      if (c.needTerrace && p.terrace === false) return { ok: false };
      if (c.needTerrace && p.terrace == null) why.push("terrace");
      if (c.needPool && p.pool === false) return { ok: false };
      if (c.needPool && p.pool == null) why.push("pool");
    }
    if (!p.anywhere && !sameProvince(p, c)) return { ok: false };
    if (!p.city && !p.anywhere) why.push("place");
    return { ok: true, unknown: why };
  }

  function evaluate(p, c, ctx = {}) {
    p.invest = p.holiday = p.live = p.tenant = p.land = null;
    if (c.mode === "land") {
      p.land = F().land(p, ctx);
      p.rankValue = p.land.score.total;
    } else if (c.mode === "rent") {
      p.tenant = F().tenant(p, ctx);
      p.rankValue = p.tenant.total;
    } else {
      p.invest = F().invest(p, { taxProfile: c.taxProfile });
      p.live = F().live(p, { rooms: c.roomsMin > 1 ? c.roomsMin : 3 });
      if (c.mode === "holiday") {
        p.holiday = F().holiday(p, { taxProfile: c.taxProfile, usdToEur: ctx.usdToEur });
        p.rankValue = p.holiday.unknown ? p.invest.netRoi - 100 : p.holiday.netRoi;
      } else p.rankValue = c.mode === "live" ? p.live.total : p.invest.netRoi;
    }
    return p;
  }

  async function pool(items, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) { const k = i++; await fn(items[k], k); }
    }));
  }

  const atLeast = (n, xs) => (xs.length >= n ? F().median(xs) : null);
  function context(found, c, extra = {}) {
    const rentals = found.filter(p => p.rental);
    return {
      ...extra,
      landMedian: F().median(found.filter(p => p.plotM2).map(p => p.price / p.plotM2)),
      // compare with offers found in the same scan only when there are enough of them
      medianM2: atLeast(3, rentals.filter(p => p.type !== "room" && p.area).map(p => p.price / p.area)),
      medianRoom: atLeast(3, rentals.filter(p => p.type === "room").map(p => p.price)),
    };
  }

  // fetchText(url) → { ok, status, text }; onProgress({ phase, done, total })
  async function run(criteria, fetchText, onProgress, opts = {}) {
    const c = withDefaults(criteria);
    const progress = onProgress || (() => {});
    const jobs = [];
    for (const key of Object.keys(P().PORTALS)) for (const url of P().PORTALS[key].pages(c)) jobs.push({ key, url });
    let usdToEur = opts.usdToEur || null;

    // holiday mode: Airbnb's city page for nightly prices
    if (c.mode === "holiday" && S().CITIES[c.city] && S().CITIES[c.city].ab && !S().HOLIDAY[c.city]) {
      const r = await fetchText(`https://www.airbnb.com/s/${S().CITIES[c.city].ab}--Spain`);
      const m = r && r.ok ? P().parseAirbnbMarket(r.text) : null;
      if (m) S().setHoliday(c.city, m);
    }

    const byKey = new Map();
    const portalStatus = {};
    let done = 0;
    await pool(jobs, 2, async j => {
      const res = await fetchText(j.url);
      done++;
      progress({ phase: "search", done, total: jobs.length });
      const name = P().PORTALS[j.key].name;
      const st = (portalStatus[name] = portalStatus[name] || { pages: 0, read: 0, listings: 0 });
      st.pages++;
      if (!res || !res.ok) { st.error = res && res.status ? `HTTP ${res.status}` : "unreachable"; return; }
      st.read++;
      for (const x of P().parseResults(res.text, j.key, c)) {
        if (P().PORTALS[j.key].anywhere) x.anywhere = true;
        const k = P().listingKey(x.url);
        if (byKey.has(k)) continue;
        byKey.set(k, x);
        st.listings++;
      }
    });

    // other sources that return listings directly (idealista's official API when a key is set up)
    for (const src of opts.extraSources || []) {
      let r;
      try { r = await src(c); } catch (e) { r = { name: "?", error: String(e.message || e) }; }
      if (!r || r.skipped) continue;
      const st = (portalStatus[r.name] = { pages: 1, read: r.error ? 0 : 1, listings: 0, api: true });
      if (r.error) { st.error = r.error; continue; }
      for (const x of r.listings || []) {
        const k = P().listingKey(x.url);
        if (byKey.has(k)) continue;
        byKey.set(k, x);
        st.listings++;
      }
    }

    const found = [...byKey.values()];
    const ctx = context(found, c, { usdToEur });
    const first = found.filter(p => check(p, c).ok).map(p => evaluate(p, c, ctx)).sort((a, b) => b.rankValue - a.rankValue);
    const toRead = first.slice(0, c.detailLimit);

    done = 0;
    await pool(toRead, 3, async p => {
      const res = await fetchText(p.url);
      done++;
      progress({ phase: "details", done, total: toRead.length });
      if (res && (res.status === 404 || res.status === 410)) { p.gone = true; return; }
      if (!res || !res.ok) return;
      const full = L().parse(res.text, `${p.type === "land" ? "terreno " : ""}${p.rental ? "alquiler " : ""}${p.title} ${p.url}`);
      for (const k of ["price", "area", "rooms", "plotM2"]) if (p[k] == null && full[k] != null) p[k] = full[k];
      for (const k of ["baths", "year", "floor", "lift", "terrace", "pool", "parking", "ac", "heating", "storage", "garden", "furnished", "energyClass", "communityFee", "ibi", "finish", "newBuild", "deposit", "bills", "pets", "minMonths", "agencyFee", "landClass", "utilities", "hasBuilding", "penthouse"])
        if (full[k] != null) p[k] = full[k];
      if (full.city && !p.city) p.city = full.city;
      // the listing page's own preview photo: used when the card had none, and as a backup
      const og = res.text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || res.text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (og) {
        const photo = og[1].replace(/&amp;/g, "&");
        if (!/logo|th_main|default|placeholder/i.test(photo)) { if (!p.thumbnail) p.thumbnail = photo; else if (photo !== p.thumbnail) p.photo = photo; }
      }
      p.detailsRead = true;
    });

    const items = [];
    for (const p of toRead) {
      if (p.gone) continue;
      const r = check(p, c);
      if (!r.ok) continue;
      evaluate(p, c, ctx);
      p.unknown = r.unknown;
      items.push(p);
    }
    items.sort((a, b) => b.rankValue - a.rankValue);
    return {
      date: new Date().toISOString().slice(0, 10),
      criteria: c,
      stats: { found: found.length, matched: first.length, read: toRead.length, shown: items.length, removed: toRead.filter(p => p.gone).length },
      portals: portalStatus,
      ctx: { landMedian: ctx.landMedian, medianM2: ctx.medianM2, medianRoom: ctx.medianRoom },
      holiday: S().HOLIDAY[c.city] || null,
      items,
    };
  }

  // Listings from pages you saved (source "saved") arrive with raw facts; keep them in the feed
  // for keepDays and keep the day each listing was first seen ("new today").
  const keyOf = p => P().listingKey(p.url || "");
  function carryOver(report, previous, today, keepDays = 30) {
    const prev = (previous && previous.items) || [];
    const firstSeen = new Map(prev.filter(x => x.firstSeen).map(x => [keyOf(x), x.firstSeen]));
    for (const p of report.items) p.firstSeen = firstSeen.get(keyOf(p)) || today;
    const cutoff = new Date(new Date(today + "T12:00:00Z").getTime() - keepDays * 864e5).toISOString().slice(0, 10);
    report.items = report.items.filter(p => !p.firstSeen || p.firstSeen >= cutoff);
    return report;
  }

  function mergeSaved(report, saved, c) {
    if (!saved || !saved.length) return report;
    const have = new Set(report.items.map(keyOf));
    const cc = withDefaults(c || report.criteria);
    const ctx = { ...(report.ctx || {}) };
    let n = 0;
    for (const x of saved) {
      if (have.has(keyOf(x))) continue;
      const p = { ...x };
      if (!check(p, cc).ok) continue;
      evaluate(p, cc, ctx);
      p.unknown = check(p, cc).unknown;
      report.items.push(p);
      have.add(keyOf(x));
      n++;
    }
    report.items.sort((a, b) => b.rankValue - a.rankValue);
    if (n) report.portals["saved pages"] = { pages: 0, read: 0, listings: n, external: true };
    return report;
  }

  const api = { DEFAULT, withDefaults, check, evaluate, run, carryOver, mergeSaved, context };
  root.HomeScan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
