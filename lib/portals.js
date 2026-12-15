// Spanish listing portals: which pages are read, and how listings are found in them.
// Only pages each portal's robots.txt allows (checked December 2026) are read:
//  - fotocasa.es: plain city list, first page only (filters, sort, /l/2…/l/39 and /madrid/,
//    /barcelona/, /valencia/ path segments are disallowed – "<city>-capital" pages are fine).
//  - habitaclia.com: plain "viviendas-<city>.htm" / "alquiler-<city>.htm" (no pag=, ordenar=, filtro…).
//  - yaencontre.com, thinkspain.com (?numpag allowed, ?order not), kyero.com (no filter parameters),
//    spainpropertyportal.com (Crawl-delay 180 s → one page per scan), spotahome.com (/s/<city>),
//    housinganywhere.com (/s/<City>--Spain without query), terrenos.es, cocampo.com (/es/es/…),
//    afinca.es (first page), aldeasabandonadas.com, airbnb.com (plain /s/<City>--Spain, market
//    figures only – it shows no listing prices without JavaScript).
//  - Not read automatically (ready-made search links + saved pages instead):
//    idealista.com, milanuncios.com (they refuse automated readers), pisos.com (its rules
//    could not be checked), badi.com (search only inside its app), vrbo.com (robots.txt
//    disallows search pages), fincasrusticas.org (robots.txt could not be read).
(function (root) {
  "use strict";

  const S = () => root.SpainData || require("./regions.js");
  const L = () => root.ListingES || require("./listing-es.js");

  const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const cityOf = k => S().CITIES[k] || {};

  // pages(c): c = { mode, city, type, pages }; mode: invest | holiday | live | rent | land
  const sale = c => ["invest", "holiday", "live"].includes(c.mode);
  const PORTALS = {
    fotocasa: {
      name: "fotocasa.es", base: "https://www.fotocasa.es", modes: ["sale", "rent"],
      pages: c => {
        const x = cityOf(c.city);
        if (!x.fc) return [];
        if (sale(c)) return [`https://www.fotocasa.es/es/comprar/viviendas/${x.fc}-capital/todas-las-zonas/l`];
        if (c.mode === "rent") return [`https://www.fotocasa.es/es/alquiler/viviendas/${x.fc}-capital/todas-las-zonas/l`];
        return [];
      },
      link: /(?:https?:\/\/www\.fotocasa\.es)?\/es\/(?:comprar|alquiler)\/vivienda\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?\d{6,10}\/d/gi,
    },
    habitaclia: {
      name: "habitaclia.com", base: "https://www.habitaclia.com", modes: ["sale", "rent"],
      pages: c => {
        const x = cityOf(c.city);
        if (!x.hab) return [];
        if (sale(c)) return [`https://www.habitaclia.com/viviendas-${x.hab}.htm`];
        if (c.mode === "rent") return [`https://www.habitaclia.com/alquiler-${x.hab}.htm`];
        return [];
      },
      link: new RegExp(`(?:https?:\\/\\/www\\.habitaclia\\.com)?\\/(?:comprar|alquiler)\\/[a-z0-9\\/_-]+?\\/${UUID}\\/d|(?:https?:\\/\\/www\\.habitaclia\\.com)?\\/(?:comprar|alquiler)-[a-z0-9_-]+-i\\d{9,}\\.htm`, "gi"),
    },
    yaencontre: {
      name: "yaencontre.com", base: "https://www.yaencontre.com", modes: ["sale", "rent"],
      pages: c => {
        const x = cityOf(c.city);
        if (!x.ya) return [];
        if (sale(c)) {
          const kinds = c.type === "house" ? ["casas"] : c.type === "flat" ? ["pisos"] : ["pisos", "casas"];
          return kinds.map(k => `https://www.yaencontre.com/venta/${k}/${x.ya}`);
        }
        if (c.mode === "rent") return [`https://www.yaencontre.com/alquiler/pisos/${x.ya}`];
        return [];
      },
      link: /(?:https?:\/\/www\.yaencontre\.com)?\/(?:venta|alquiler)\/[a-z-]+\/inmueble-\d{3,7}-\d{6,10}/gi,
    },
    thinkspain: {
      name: "thinkspain.com", base: "https://www.thinkspain.com", modes: ["sale"], province: true,
      pages: c => {
        const x = cityOf(c.city);
        if (!x.ts || !sale(c)) return [];
        return Array.from({ length: Math.max(1, c.pages || 1) }, (_, i) => `https://www.thinkspain.com/property-for-sale/${x.ts}${i ? `?numpag=${i + 1}` : ""}`);
      },
      link: /(?:https?:\/\/www\.thinkspain\.com)?\/property-for-sale\/\d{6,9}(?![\d/])/gi,
    },
    kyero: {
      name: "kyero.com", base: "https://www.kyero.com", modes: ["sale"], province: true,
      pages: c => {
        const x = cityOf(c.city);
        return x.ky && sale(c) ? [`https://www.kyero.com/en/${x.ky}`] : [];
      },
      link: /(?:https?:\/\/www\.kyero\.com)?\/en\/property\/\d{6,9}-[a-z-]+-for-sale-[a-z0-9-]+/gi,
    },
    spainpropertyportal: {
      name: "spainpropertyportal.com", base: "https://www.spainpropertyportal.com", modes: ["sale"], province: true,
      crawlDelaySec: 180, // its robots.txt: one request every 3 minutes → one page per scan
      pages: c => {
        const x = cityOf(c.city);
        return x.spp && sale(c) ? [`https://www.spainpropertyportal.com/${x.spp}`] : [];
      },
      link: /(?:https?:\/\/www\.spainpropertyportal\.com)?\/view-property\/\d{4,8}-[a-z-]+-for-sale-in-[a-z0-9-]+\.html/gi,
    },
    spotahome: {
      name: "spotahome.com", base: "https://www.spotahome.com", modes: ["rent"],
      pages: c => {
        const x = cityOf(c.city);
        return x.sah && c.mode === "rent" ? [`https://www.spotahome.com/s/${x.sah}`] : [];
      },
      link: /(?:https?:\/\/www\.spotahome\.com)?\/[a-z-]+\/for-rent:(?:rooms|apartments|studios|residences)\/\d{4,9}/gi,
    },
    housinganywhere: {
      name: "housinganywhere.com", base: "https://housinganywhere.com", modes: ["rent"],
      pages: c => {
        const x = cityOf(c.city);
        return x.ha && c.mode === "rent" ? [`https://housinganywhere.com/s/${x.ha}--Spain`] : [];
      },
      link: /(?:https?:\/\/housinganywhere\.com)?\/room\/ut\d{5,9}\/es\/[A-Za-z0-9%-]+\/[a-z0-9%-]+/gi,
    },
    terrenos: {
      name: "terrenos.es", base: "https://terrenos.es", modes: ["land"], province: true,
      pages: c => {
        const x = cityOf(c.city);
        if (c.mode !== "land" || !x.prov) return [];
        return ["suelo-urbano", "suelo-urbanizable", "suelo-no-urbanizable"].map(k => `https://${x.prov}.terrenos.es/venta/${k}`);
      },
      link: /https?:\/\/[a-z-]+\.terrenos\.es\/venta\/[a-z0-9-]+\/[a-z-]+\/\d{5,8}/gi,
    },
    cocampo: {
      name: "cocampo.com", base: "https://www.cocampo.com", modes: ["land"], province: true,
      pages: c => {
        const x = cityOf(c.city);
        return c.mode === "land" && x.cc ? [`https://www.cocampo.com/es/es/explorar/comprar/fincas-rusticas/espana/${x.cc}/`] : [];
      },
      link: new RegExp(`(?:https?:\\/\\/www\\.cocampo\\.com)?\\/es\\/es\\/propiedades\\/${UUID}\\/?`, "gi"),
    },
    afinca: {
      name: "afinca.es", base: "https://afinca.es", modes: ["land"], province: true,
      pages: c => {
        const x = cityOf(c.city);
        return c.mode === "land" && x.prov ? [`https://afinca.es/provincia/${x.prov}`] : [];
      },
      link: /(?:https?:\/\/(?:www\.)?afinca\.es)?\/finca\/[a-z0-9-]{6,}/gi,
    },
    aldeasabandonadas: {
      name: "aldeasabandonadas.com", base: "https://www.aldeasabandonadas.com", modes: ["land"], anywhere: true,
      // villages and rural houses all over Spain (mostly the north-west): read only when
      // "include villages & rural houses anywhere in Spain" is ticked
      pages: c => (c.mode === "land" && c.villages ? S().RURAL_PAGES : []),
      link: /(?:https?:\/\/www\.aldeasabandonadas\.com)?\/venta\/venta-[a-z-]+\/[a-z0-9-]+\/[a-z0-9-]+\.html/gi,
    },
  };

  // Ready-made searches for portals that are not read automatically (open in your browser)
  function manualLinks(c) {
    const x = cityOf(c.city);
    const slug = S().fold(x.name || "").replace(/\s+/g, "-");
    const rent = c.mode === "rent", land = c.mode === "land";
    const out = [];
    if (x.id) out.push({ name: "idealista.com", url: `https://www.idealista.com/${land ? "venta-terrenos" : rent ? (c.type === "room" ? "alquiler-habitacion" : "alquiler-viviendas") : "venta-viviendas"}/${x.id}/` });
    out.push({ name: "pisos.com", url: `https://www.pisos.com/${rent ? "alquiler" : "venta"}/${land ? "terrenos" : "pisos"}-${slug}/` });
    out.push({ name: "milanuncios.com", url: `https://www.milanuncios.com/${land ? "venta-de-terrenos" : rent ? (c.type === "room" ? "alquiler-de-habitaciones" : "alquiler-de-pisos") : "venta-de-pisos"}-en-${slug}/` });
    if (rent) out.push({ name: "badi.com", url: "https://badi.com/" });
    if (c.mode === "holiday") {
      out.push({ name: "airbnb.com", url: `https://www.airbnb.com/s/${x.ab || slug}--Spain` });
      out.push({ name: "vrbo.com", url: `https://www.vrbo.com/search?destination=${encodeURIComponent((x.name || "") + ", Spain")}` });
    }
    if (land) out.push({ name: "fincasrusticas.org", url: "https://www.fincasrusticas.org/" });
    return out;
  }

  // Link patterns for pages you save yourself (raw_html/) from portals that aren't read automatically
  const SAVED_LINKS = {
    "idealista.com": { base: "https://www.idealista.com", link: /(?:https?:\/\/www\.idealista\.com)?\/inmueble\/\d{6,10}\/?/gi },
    // pisos.com offers live under /comprar/… or /alquilar/… and carry a long numeric id
    "pisos.com": { base: "https://www.pisos.com", link: /(?:https?:\/\/www\.pisos\.com)?\/(?:comprar|alquilar)\/[a-z0-9_-]*\d{6,}[a-z0-9_-]*\/?/gi },
    "milanuncios.com": { base: "https://www.milanuncios.com", link: /(?:https?:\/\/www\.milanuncios\.com)?\/[a-z0-9-]+-en-[a-z0-9-]+\/[a-z0-9-]+-\d{6,12}\.htm/gi },
    "badi.com": { base: "https://badi.com", link: /(?:https?:\/\/badi\.com)?\/(?:[a-z]{2}\/)?room\/\d{3,9}/gi },
    "vrbo.com": { base: "https://www.vrbo.com", link: /(?:https?:\/\/www\.vrbo\.com)?\/(?:[a-z]{2}-[a-z]{2}\/)?\d{6,9}(?:ha)?(?=["'?#\s<)])/gi },
    "fincasrusticas.org": { base: "https://www.fincasrusticas.org", link: /(?:https?:\/\/www\.fincasrusticas\.org)?\/(?:anuncio|finca|inmueble)[a-z0-9\/_-]*\d{3,9}[a-z0-9\/_.-]*/gi },
  };

  function absolute(href, base) {
    try { return new URL(href, base).toString().replace(/[?#].*$/, ""); } catch (e) { return href; }
  }

  // Photos on a results page, with their positions: <img> (also lazy-loaded), <source srcset>,
  // CSS background-image and markdown images (pages read through a reader come as markdown).
  const NOT_PHOTO = /\.svg|\.gif|^data:|logo|icon|avatar|agent|placeholder|blank|sprite|flag|star|badge|pixel|tracking|spinner|loader|1x1|transparent/i;
  const IMG_ATTRS = ["data-src", "data-lazy-src", "data-original", "data-lazy", "data-srcset", "src", "srcset"];
  function cleanImg(raw, base) {
    const url = String(raw || "").trim().split(/\s*,\s*/)[0].split(/\s+/)[0].replace(/&amp;/g, "&");
    if (!url || NOT_PHOTO.test(url)) return null;
    try { const u = new URL(url, base); return /^https?:$/.test(u.protocol) ? u.href : null; } catch (e) { return null; }
  }
  // an image address in any attribute (data-lazy, data-flickity-lazyload, data-img…)
  const IMG_URL = /(?:https?:)?\/\/[^"'\s,()]+?\.(?:jpe?g|png|webp|avif)(?:\?[^"'\s,()]*)?(?=["'\s,)]|$)|(?:https?:)?\/\/[^"'\s,()]*\/(?:img|image|images|photo|photos|fotos?)\/[^"'\s,()]+/i;
  function photosIn(html, base) {
    const out = [];
    const re = /<img\b[^>]*>|<source\b[^>]*>|background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)|!\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/gi;
    let m;
    while ((m = re.exec(html))) {
      let url = null;
      if (m[1] || m[2]) url = cleanImg(m[1] || m[2], base);
      else {
        for (const attr of IMG_ATTRS) {
          const a = m[0].match(new RegExp(`\\s${attr}\\s*=\\s*["']([^"']+)["']`, "i"));
          if (a && (url = cleanImg(a[1], base))) break;
        }
        if (!url) { const any = m[0].match(IMG_URL); if (any) url = cleanImg(any[0], base); }
      }
      if (url) out.push({ at: m.index, url });
    }
    return out;
  }
  function imageIn(chunk, base) {
    const p = photosIn(chunk, base)[0];
    return p ? p.url : null;
  }

  // Where each listing's card begins: the last card-like opening tag (<article>, <li>, a <div>
  // whose class says card/item/listing…, or a markdown list item) between the previous
  // listing's link and this one. Null when the page has no such wrappers.
  // Strong card wrappers (<article>, a <div> whose class says card/item/listing…) win over
  // <li>, which photo sliders also use for every picture.
  const CARD_STRONG = /<article\b|<div\b[^>]*class=["'][^"']*\b(?:card|item|listing|property|result|ad|tile|re-Card|ad-preview)[\w-]*\b[^"']*["']|<div\b[^>]*class=["'][^"']*[A-Za-z]*(?:Tile|Card|Item|Listing)\b[^"']*["']/gi;
  const CARD_WEAK = /<li\b|(?:^|\n)\s*[-*]\s+(?=\[|!\[)|(?:^|\n)\s*\n(?=\s*(?:!\[|\[!\[))/gi;
  function lastMatch(re, seg) {
    let m, last = null;
    re.lastIndex = 0;
    while ((m = re.exec(seg))) { last = m.index; if (m[0].length === 0) re.lastIndex++; }
    return last;
  }
  function cardStarts(html, hits) {
    const segs = hits.map((h, i) => { const from = i ? hits[i - 1].at + 1 : Math.max(0, h.start - 3000); return [from, html.slice(from, h.start)]; });
    // use strong wrappers when most cards have one, else <li>/markdown items
    const strong = segs.map(([from, seg]) => { const x = lastMatch(CARD_STRONG, seg); return x == null ? null : from + x; });
    if (strong.filter(x => x != null).length >= Math.ceil(hits.length * 0.6)) return strong;
    return segs.map(([from, seg]) => { const x = lastMatch(CARD_WEAK, seg); return x == null ? null : from + x; });
  }

  // Pick each card's photo. Cards found → the first photo inside the card. No cards → decide
  // for the whole page whether photos come before or after the link (most portals put them
  // first, so taking the photo after a link would show the NEXT listing's picture).
  function cardPhotos(html, hits, base) {
    const photos = photosIn(html, base);
    const starts = cardStarts(html, hits);
    const found = starts.filter(x => x != null).length;
    const useCards = hits.length && found >= Math.max(1, Math.ceil(hits.length * 0.6));
    const between = (a, b) => photos.find(p => p.at >= a && p.at < b);
    const lastBetween = (a, b) => { let r = null; for (const p of photos) if (p.at >= a && p.at < b) r = p; return r; };
    if (useCards) {
      return hits.map((h, i) => {
        const a = starts[i] != null ? starts[i] : h.start;
        const b = i + 1 < hits.length ? (starts[i + 1] != null ? starts[i + 1] : hits[i + 1].start) : Math.min(html.length, h.at + 4000);
        const p = between(a, b);
        return p ? p.url : null;
      });
    }
    // no wrappers: is there a photo just before the first link (and none between the last link and +1500)?
    let before = 0, after = 0;
    hits.forEach((h, i) => {
      const prevEnd = i ? hits[i - 1].at + 1 : Math.max(0, h.start - 1500);
      if (lastBetween(Math.max(prevEnd, h.start - 1500), h.start)) before++;
      const nextStart = i + 1 < hits.length ? hits[i + 1].start : Math.min(html.length, h.at + 1500);
      if (between(h.at, Math.min(nextStart, h.at + 1500))) after++;
    });
    const firstBefore = hits.length && lastBetween(Math.max(0, hits[0].start - 1500), hits[0].start);
    const lastAfter = hits.length && between(hits[hits.length - 1].at, Math.min(html.length, hits[hits.length - 1].at + 1500));
    const photoFirst = firstBefore && !lastAfter ? true : !firstBefore && lastAfter ? false : before >= after;
    return hits.map((h, i) => {
      const p = photoFirst
        ? lastBetween(Math.max(i ? hits[i - 1].at + 1 : 0, h.start - 2500), h.at + 1) || between(h.at, i + 1 < hits.length ? hits[i + 1].start : h.at + 1500)
        : between(h.at, Math.min(i + 1 < hits.length ? hits[i + 1].start : html.length, h.at + 2500));
      return p ? p.url : null;
    });
  }

  // With a real HTML parser (the browser's DOMParser; linkedom in the GitHub Actions scan):
  // a listing's card is the largest element around its link that holds no other listing,
  // and its photo is the first picture inside it – whatever attribute the site lazy-loads into.
  function photoOfElement(el, base) {
    const nodes = [el, ...el.querySelectorAll("img, source, [style*='background'], [data-src], [data-bg], [data-background]")];
    for (const n of nodes) {
      if (!n.getAttribute) continue;
      const tag = (n.tagName || "").toLowerCase();
      if (n !== el || tag === "img") {
        for (const attr of IMG_ATTRS.concat(["data-bg", "data-background", "data-image"])) {
          const v = n.getAttribute(attr);
          const u = v && cleanImg(v, base);
          if (u && (tag === "img" || tag === "source" || attr !== "src")) return u;
        }
        const st = n.getAttribute("style") || "";
        const bg = st.match(/url\(\s*['"]?([^'")]+)/i);
        if (bg) { const u = cleanImg(bg[1], base); if (u) return u; }
        if (tag === "img" || tag === "source") {
          for (const a of n.attributes || []) { const m = String(a.value).match(IMG_URL); if (m) { const u = cleanImg(m[0], base); if (u) return u; } }
        }
      }
    }
    return null;
  }
  function domPhotos(html, link, base) {
    const DP = root.DOMParser;
    if (typeof DP !== "function" || !/<a\b/i.test(html)) return null;
    let doc;
    try { doc = new DP().parseFromString(html, "text/html"); } catch (e) { return null; }
    const re = new RegExp(link.source, "i");
    const keyOf = a => { const h = a.getAttribute("href") || ""; return re.test(h) ? absolute(h, base) : null; };
    const anchors = [...doc.querySelectorAll("a[href]")].map(a => [a, keyOf(a)]).filter(x => x[1]);
    const other = (el, k) => [...el.querySelectorAll("a[href]")].some(a => { const x = keyOf(a); return x && x !== k; });
    const out = new Map();
    for (const [a, k] of anchors) {
      if (out.has(k)) continue;
      let c = a;
      while (c.parentElement && !/^(body|html)$/i.test(c.parentElement.tagName) && !other(c.parentElement, k)) c = c.parentElement;
      out.set(k, photoOfElement(c, base));
    }
    return out;
  }

  // A relative link counts only right after href=" or ]( so a path quoted in a script isn't read twice
  function findLinks(html, re, base, absoluteOnly) {
    const hits = [];
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(html))) {
      const abs = /^https?:/i.test(m[0]);
      if (!abs && absoluteOnly) continue;
      if (!abs) {
        const before = html.slice(Math.max(0, m.index - 7), m.index);
        if (!/href=["']?$|\]\($|^\s*$/i.test(before) && !/(?:href=["']|\]\()$/.test(before)) continue;
      }
      // markdown "[title](url)": the card's text starts at "[" before the link
      let start = m.index;
      if (html.slice(m.index - 2, m.index) === "](") {
        const open = html.lastIndexOf("[", m.index - 2);
        if (open >= 0 && m.index - open < 300) start = open;
      }
      hits.push({ url: absolute(m[0], base), at: m.index, start });
    }
    const seen = new Set();
    return hits.filter(h => (seen.has(h.url) ? false : (seen.add(h.url), true)));
  }

  // Find listings in a results page: each listing link plus the text after it (to the next listing)
  function parseResults(html, portalKey, c, def) {
    const p = def || PORTALS[portalKey];
    const firsts = findLinks(html, p.link, p.base, p.absoluteOnly);
    const pics = cardPhotos(html, firsts, p.base);
    const dom = domPhotos(html, p.link, p.base);
    const out = [];
    for (let i = 0; i < firsts.length; i++) {
      const end = Math.min(html.length, firsts[i].at + 2500, i + 1 < firsts.length ? firsts[i + 1].start : Infinity);
      const md = firsts[i].start < firsts[i].at;
      // drop the rest of this link's tag at the start and the next link's unfinished tag at the end
      const chunk = (md ? html.slice(firsts[i].start, end) : html.slice(firsts[i].at, end).replace(/^[^<>]*>/, "")).replace(/<[^>]*$/, "");
      // some cards put the price/photo BEFORE the link: look back a little when nothing follows
      const back = html.slice(Math.max(0, firsts[i].start - 1200, i ? firsts[i - 1].at + 1 : 0), firsts[i].start);
      const slugText = firsts[i].url.replace(/[-_/]/g, " ");
      let d = L().parse(chunk, slugText);
      if (d.price == null) { const d2 = L().parse(back + chunk, slugText); if (d2.price != null) d = d2; }
      const text = L().plain(chunk).replace(/\s+/g, " ").replace(/^\[|\[|\]/g, " ").replace(/\s+/g, " ").trim();
      const titleM = text.match(/^(.{12,140}?)(?=\s(?:\d[\d.,\s]*(?:€|eur\b)|€\s?\d)|$)/i);
      const x = {
        ...d,
        url: firsts[i].url,
        portal: p.name,
        source: portalKey,
        title: titleM && /[a-z]{3}/i.test(titleM[1]) && !/^[\d.,\s]+(?:€|eur)/i.test(titleM[1]) ? titleM[1].trim() : L().slugTitle(firsts[i].url),
        thumbnail: (dom && dom.get(firsts[i].url)) || pics[i] || null,
      };
      if (!x.type && c) x.type = c.mode === "land" ? "land" : c.mode === "rent" ? "flat" : c.type === "house" ? "house" : "flat";
      if (c && c.mode === "rent") x.rental = true;
      // place: the city named in the address or card, else the searched city for city-only pages
      if (!x.city && c && !p.province && !p.anywhere) x.city = c.city;
      if (c && !p.anywhere) x.province = S().CITIES[c.city] ? S().CITIES[c.city].prov : null;
      out.push(x);
    }
    // drop junk, garages/offices and prices that clearly aren't the property's
    return out.filter(x => x.price && x.type !== "other" && (x.rental ? x.price >= 150 && x.price <= 20000 : x.price >= (x.type === "land" ? 1000 : 15000)));
  }

  // Airbnb's own city page shows "average price per night" by month as plain text – used for the
  // holiday-let estimate (no listings are read from Airbnb).
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function parseAirbnbMarket(html) {
    const t = L().plain(html).replace(/\s+/g, " ");
    const out = {};
    const names = { jan: "january|enero", feb: "february|febrero", mar: "march|marzo", apr: "april|abril", may: "may|mayo", jun: "june|junio", jul: "july|julio", aug: "august|agosto", sep: "september|septiembre", oct: "october|octubre", nov: "november|noviembre", dec: "december|diciembre" };
    let cur = null;
    for (const m of MONTHS) {
      const re = new RegExp(`\\b(?:${names[m]})\\b\\D{0,40}?([$€£])\\s?(\\d{2,4})`, "i");
      const x = re.exec(t);
      if (x) { out[m] = +x[2]; cur = cur || x[1]; }
    }
    const n = Object.keys(out).length;
    if (n < 6) return null;
    const avg = Object.values(out).reduce((a, b) => a + b, 0) / n;
    return { nightly: out, avg, currency: cur === "€" ? "EUR" : cur === "£" ? "GBP" : "USD" };
  }

  function listingKey(url) {
    const s = String(url);
    try {
      const u = new URL(s);
      const host = u.hostname.replace(/^www\.|^[a-z-]+\.(?=terrenos\.es)/, "");
      const id = (u.pathname.match(new RegExp(UUID, "i")) || u.pathname.match(/(\d{6,12})(?!.*\d{6,})/) || [])[0];
      return id ? `${host}:${id}` : host + u.pathname.replace(/\/$/, "");
    } catch (e) { return s; }
  }

  const api = { PORTALS, SAVED_LINKS, manualLinks, parseResults, parseAirbnbMarket, listingKey, imageIn, photosIn, cardPhotos, domPhotos, findLinks, absolute };
  root.Portals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
