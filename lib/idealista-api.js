// idealista's official Search API (https://developers.idealista.com): the approved way to read
// idealista automatically. idealista's site refuses automated readers and its terms forbid
// getting around that, so its pages are never scraped here. You need your own API key and
// secret (request access on the developer site), stored as Cloudflare/GitHub secrets
// IDEALISTA_API_KEY and IDEALISTA_API_SECRET. Quotas are small, so a scan uses one request per search.
(function (root) {
  "use strict";

  const S = () => root.SpainData || require("./regions.js");
  const TOKEN_URL = "https://api.idealista.com/oauth/token";
  const SEARCH_URL = "https://api.idealista.com/3.5/es/search";

  // The scan's criteria → the API's form fields (search in a circle around the city centre)
  function searchParams(c) {
    const city = S().CITIES[c.city];
    if (!city || c.mode === "land") return null; // the Search API covers homes, rooms, offices, premises, garages
    const rent = c.mode === "rent";
    const f = {
      country: "es",
      locale: "es",
      operation: rent ? "rent" : "sale",
      propertyType: rent && c.type === "room" ? "bedrooms" : "homes",
      center: `${city.lat},${city.lon}`,
      distance: String(c.scope === "province" ? 35000 : 7000),
      maxItems: "50",
      numPage: "1",
      order: "publicationDate",
      sort: "desc",
    };
    if (rent) { if (c.rentMax) f.maxPrice = String(c.rentMax); }
    else { if (c.priceMin) f.minPrice = String(c.priceMin); if (c.priceMax) f.maxPrice = String(c.priceMax); }
    if (c.areaMin && f.propertyType === "homes") f.minSize = String(c.areaMin);
    if (c.areaMax && f.propertyType === "homes") f.maxSize = String(c.areaMax);
    if (c.newBuild === "only") f.newDevelopment = "true";
    if (c.needLift) f.elevator = "true";
    if (c.needTerrace) f.terrace = "true";
    if (c.needPool) f.swimmingPool = "true";
    if (!rent && c.type === "house") f.chalet = "true";
    if (!rent && c.type === "flat") f.flat = "true";
    return f;
  }

  const TYPES = { flat: "flat", studio: "flat", penthouse: "flat", duplex: "flat", chalet: "house", countryHouse: "house", room: "room", bedroom: "room" };

  // One API result → a listing in the shape the rest of the site uses
  function toListing(e, c) {
    const rent = e.operation === "rent" || (c && c.mode === "rent");
    const town = [e.address, e.district, e.municipality].filter(Boolean).join(", ");
    const x = {
      url: e.url || `https://www.idealista.com/inmueble/${e.propertyCode}/`,
      portal: "idealista.com",
      source: "idealista-api",
      title: (e.suggestedTexts && e.suggestedTexts.title) || town || `idealista ${e.propertyCode}`,
      price: e.price,
      area: e.size || undefined,
      rooms: e.rooms != null ? e.rooms : undefined,
      baths: e.bathrooms || undefined,
      floor: e.floor != null && /^\d+$/.test(String(e.floor)) ? +e.floor : e.floor === "bj" ? 0 : undefined,
      lift: e.hasLift != null ? !!e.hasLift : undefined,
      parking: e.parkingSpace ? !!e.parkingSpace.hasParkingSpace : undefined,
      newBuild: e.newDevelopment || e.status === "newdevelopment" || undefined,
      finish: e.status === "renew" ? "reform" : e.status === "good" ? "good" : e.newDevelopment ? "new" : undefined,
      type: TYPES[e.propertyType] || (e.detailedType && TYPES[e.detailedType.typology]) || "flat",
      thumbnail: e.thumbnail || undefined,
      lat: e.latitude, lon: e.longitude,
      city: S().detectCity(`${e.municipality || ""}`) || undefined,
      province: c && S().CITIES[c.city] ? S().CITIES[c.city].prov : undefined,
    };
    if (rent) { x.rental = true; x.monthly = true; }
    for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k];
    return x;
  }

  // fetchImpl: fetch (browser-free: used by the Worker and the GitHub Actions scan)
  async function search(c, key, secret, fetchImpl) {
    const f = searchParams(c);
    if (!f) return { listings: [], skipped: true };
    const basic = typeof btoa === "function" ? btoa(`${key}:${secret}`) : Buffer.from(`${key}:${secret}`).toString("base64");
    const tr = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: "grant_type=client_credentials&scope=read",
    });
    if (!tr.ok) return { error: `token HTTP ${tr.status}` };
    const token = (await tr.json()).access_token;
    const sr = await fetchImpl(SEARCH_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: new URLSearchParams(f).toString(),
    });
    if (!sr.ok) return { error: `search HTTP ${sr.status}` };
    const j = await sr.json();
    return { listings: (j.elementList || []).map(e => toListing(e, c)), total: j.total };
  }

  const api = { searchParams, toListing, search };
  root.IdealistaAPI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
