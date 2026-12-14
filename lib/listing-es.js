// Reads the facts of a Spanish property listing (Spanish or English text, HTML or plain):
// price, size, rooms, plot, year, floor, lift, terrace, pool, parking, energy class,
// community fee, IBI, condition, and – for rentals – deposit, bills, furnished, pets.
// Shared by the website (window.ListingES) and the scans (require).
(function (root) {
  "use strict";

  const S = () => root.SpainData || require("./regions.js");

  // HTML → text, keeping line breaks between blocks
  function plain(html) {
    return String(html || "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr|\/span)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&euro;|&#8364;/g, "€")
      .replace(/&sup2;|&#178;/g, "²")
      .replace(/&amp;/g, "&")
      .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // markdown images
      .replace(/\]\([^)]*\)/g, "] ") // markdown links → their text
      .replace(/[ \t ]+/g, " ");
  }

  // "1.250.000" / "1,250,000" / "1 250 000" / "250000" → number
  function num(s) {
    if (s == null) return null;
    const t = String(s).trim();
    if (/^\d{1,3}([.,\s  ]\d{3})+$/.test(t)) return +t.replace(/[.,\s  ]/g, "");
    const n = parseFloat(t.replace(",", "."));
    return isNaN(n) ? null : n;
  }

  const NUM = "(\\d{1,3}(?:[.,\\s\\u00a0\\u202f]\\d{3})+|\\d{3,8})";

  // Monthly rent? (shown as "/mes", "€/month", "per month", "al mes")
  const RENT_WORD = /(?:€|eur)\s*\/\s*(?:mes|month|mo\b|monat|miesi)|\/\s*mes\b|al mes\b|per month|a month|mensual|monthly/i;

  function price(text) {
    const t = text;
    // "250.000 €" – not starting inside "82 m² 250.000" (lookbehind)
    const a = new RegExp(`(?<![\\d.,m²])${NUM}\\s*(?:€|eur\\b|euros?\\b)`, "i").exec(t);
    // "€250,000" / "€ 1.250.000"
    const b = new RegExp(`(?:€|eur)\\s?${NUM}(?![\\d])`, "i").exec(t);
    const m = a && b ? (a.index <= b.index ? a : b) : a || b;
    if (!m) return null;
    const v = num(m[1]);
    const after = t.slice(m.index, m.index + m[0].length + 25);
    return { value: v, monthly: RENT_WORD.test(after), at: m.index };
  }

  function first(re, t, f = x => x) {
    const m = re.exec(t);
    return m ? f(m) : null;
  }

  function parse(html, hint) {
    const raw = plain(html);
    const t = raw.replace(/\s+/g, " ");
    const lo = S().fold(t);
    const h = S().fold(hint || "");
    const both = `${h} ${lo}`;
    const out = {};

    const pr = price(t);
    if (pr) { out.price = pr.value; if (pr.monthly) out.monthly = true; }

    // Built size: "85 m²", "85 m2 construidos", "built 85 m²" – skip plot sizes ("parcela de 500 m²")
    const areaRe = /(?<![\d.,])(\d{1,4}(?:[.,]\d{1,2})?)\s*m(?:²|2|ts?2?)(?![a-z])/gi;
    let m;
    while ((m = areaRe.exec(t))) {
      const before = S().fold(t.slice(Math.max(0, m.index - 28), m.index));
      if (/parcela|terreno|solar|plot|jardin|garden|superficie del terreno|finca de|terraza de|terrace of/.test(before)) continue;
      const v = num(m[1]);
      if (v >= 8 && v <= 2500) { out.area = v; break; }
    }
    // plot: "parcela de 1.200 m²", "plot 1,200 m²", "5,3 ha", "18 hectáreas"
    const plotM = /(?:parcela|terreno|solar|plot|superficie del terreno|finca)\D{0,25}?(\d{1,3}(?:[.,]\d{3})+|\d{2,7})\s*m(?:²|2)/i.exec(t);
    if (plotM) out.plotM2 = num(plotM[1]);
    const haM = /(\d{1,5}(?:[.,]\d{1,4})?)\s*(?:ha\b|hect[aá]reas?|hectares?)/i.exec(t);
    if (haM) { const ha = parseFloat(haM[1].replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")); if (ha > 0) out.plotM2 = Math.max(out.plotM2 || 0, Math.round(ha * 10000)); }

    out.rooms = first(/(\d{1,2})\s*(?:hab\b|hab\.|habs\b|habitaci|dormitori|bedrooms?|beds?\b|dorm\.)/i, t, x => +x[1]);
    if (out.rooms == null && /\bestudio\b|\bstudio\b/.test(both)) out.rooms = 1;
    out.baths = first(/(\d)\s*(?:baños?|aseos?|bathrooms?|baths?\b)/i, t, x => +x[1]);

    // type
    const head = `${h} ${lo.slice(0, 200)}`;
    if (/for-rent:rooms|\/room\/ut|alquiler-habitacion|private room|room in an? (?:shared )?(?:flat|apartment|house)|shared (?:flat|apartment)|piso compartido|habitacion en (?:piso|casa|alquiler|apartamento)/.test(head) || /^\s*(?:habitacion|room)\b/.test(lo)) out.type = "room";
    else if (/\b(?:terreno|solar|parcela|suelo|urbanizable|rustic|rustica|plot|land|finca rustica|fincas-rusticas|\/urbano\/|no-urbanizable)\b/.test(h) || /^\s*(?:terreno|solar|parcela)\b/.test(lo)) out.type = "land";
    else if (/\b(?:casa|chalet|adosado|pareado|villa|unifamiliar|town ?house|bungalow|cortijo|masia|caserio|finca|country house|detached|semi-detached|aldea|pazo|molino)\b/.test(both.slice(0, 400))) out.type = "house";
    else if (/\b(?:piso|apartamento|atico|duplex|estudio|loft|flat|apartment|penthouse|studio|planta)\b/.test(both.slice(0, 400))) out.type = "flat";
    if (/\b(?:local comercial|oficina|nave industrial|garaje en venta|plaza de garaje|trastero en venta|commercial premises|office for)\b/.test(both.slice(0, 200))) out.type = "other";
    if (/\b(?:aldea|pueblo abandonado|village)\b/.test(both.slice(0, 300))) out.village = true;

    out.newBuild = /obra nueva|new build|newly built|nueva construccion|a estrenar|promocion|off-plan|sobre plano/.test(both) || undefined;
    if (/a reformar|para reformar|necesita reforma|to renovate|needs renovation|needs (?:some )?work|for renovation|para rehabilitar|en ruinas|ruina/.test(lo)) out.finish = "reform";
    else if (/reformad[oa]|renovated|refurbished|rehabilitad[oa]/.test(lo)) out.finish = "renovated";
    else if (out.newBuild) out.finish = "new";
    else if (/buen estado|good condition|para entrar a vivir|ready to move/.test(lo)) out.finish = "good";

    out.year = first(/(?:construid[oa]|construcci[oó]n|a[nñ]o de construcci[oó]n|year built|built in|built)\D{0,15}((?:18|19|20)\d{2})/i, t, x => +x[1]);
    if (out.year && (out.year < 1800 || out.year > 2030)) out.year = null;

    const fl = first(/(\d{1,2})\s*[ªº°]?\s*(?:planta|floor)\b|planta\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\s+floor/i, t, x => +(x[1] || x[2] || x[3]));
    if (fl != null) out.floor = fl;
    else if (/\bbajo\b|planta baja|ground floor/.test(lo)) out.floor = 0;
    if (/\batico\b|penthouse/.test(both)) out.penthouse = true;

    const yesNo = (yes, no) => (no.test(lo) ? false : yes.test(lo) ? true : null);
    out.lift = yesNo(/ascensor|lift\b|elevator/, /sin ascensor|no lift|without lift|no elevator/);
    out.terrace = yesNo(/terraza|balc[oó]n|terrace|balcony/, /sin terraza|no terrace/);
    out.pool = yesNo(/piscina|swimming pool|\bpool\b/, /sin piscina|no pool/);
    out.parking = yesNo(/garaje|parking|plaza de aparcamiento|aparcamiento|garage/, /sin garaje|sin parking|no parking/);
    out.ac = yesNo(/aire acondicionado|air[- ]?con|a\/c\b|climatizaci/, /sin aire/);
    out.heating = yesNo(/calefacci[oó]n|heating|suelo radiante|underfloor/, /sin calefacci/);
    out.storage = yesNo(/trastero|storage room/, /sin trastero/);
    out.garden = yesNo(/jard[ií]n|garden/, /sin jard/);
    out.furnished = /sin amueblar|unfurnished|no amueblado|sin muebles/.test(lo) ? false : /amueblad|furnished|con muebles/.test(lo) ? true : null;

    out.energyClass = first(/(?:certificado|calificaci[oó]n|clase|eficiencia)\s*energ\w*\D{0,30}?\b([A-G])\b|energy (?:rating|class|certificate)\D{0,20}?\b([A-G])\b/i, t, x => (x[1] || x[2]).toUpperCase());
    if (/en tr[aá]mite|exento|in process|pending/.test(lo.slice(Math.max(0, lo.indexOf("energ")), lo.indexOf("energ") + 80)) && lo.includes("energ")) out.energyClass = out.energyClass || null;

    out.communityFee = first(/(?:gastos de comunidad|comunidad|community (?:fees?|charges))\D{0,20}?(\d{1,4})(?:[.,]\d{1,2})?\s*(?:€|eur)/i, t, x => +x[1]);
    out.ibi = first(/\bIBI\b\D{0,20}?(\d{1,3}(?:[.,]\d{3})?|\d{2,5})(?:[.,]\d{1,2})?\s*(?:€|eur)/i, t, x => num(x[1]));

    // rentals
    if (out.monthly || /\balquiler\b|for rent|to rent|\/alquiler\/|for-rent|long[- ]let|\/room\//.test(h)) out.rental = true;
    if (out.rental) {
      out.deposit = first(/(?:fianza|dep[oó]sito|deposit)\D{0,20}?(\d{1,2})\s*(?:mes|month)/i, t, x => ({ months: +x[1] }))
        || first(/(?:fianza|dep[oó]sito|deposit)\D{0,15}?(\d{3,5})\s*(?:€|eur)/i, t, x => ({ amount: +x[1] }));
      out.bills = /gastos incluidos|bills included|incl\.? utilities|utilities included|suministros incluidos|all bills/.test(lo) ? "included"
        : /gastos no incluidos|excl\.? utilities|bills not included|utilities not included|sin gastos incluidos|\+ gastos/.test(lo) ? "extra" : null;
      out.pets = /no se admiten mascotas|no pets|sin mascotas/.test(lo) ? false : /admite mascotas|mascotas permitidas|pets allowed|pet friendly|se aceptan mascotas/.test(lo) ? true : null;
      out.minMonths = first(/(?:m[ií]nimo|minimum|min\.?)\D{0,12}?(\d{1,2})\s*(?:mes|month)/i, t, x => +x[1]);
      out.agencyFee = /sin honorarios|no agency fee|sin comisi/.test(lo) ? false : /honorarios|agency fee|comisi[oó]n de agencia/.test(lo) ? true : null;
    }

    // land
    if (out.type === "land" || /suelo|terreno|parcela|plot|finca/.test(h)) {
      if (!out.plotM2 && out.type === "land") {
        const any = /(?<![\d.,])(\d{1,3}(?:[.,\s\u00a0]\d{3})+|\d{2,8})\s*m(?:²|2)(?![a-z])/i.exec(t);
        if (any) out.plotM2 = num(any[1]);
      }
      if (out.type === "land" && out.plotM2 && (out.area === out.plotM2 || out.area < 30 || String(out.plotM2).endsWith(String(out.area)))) delete out.area;
      out.landClass = /no[- ]urbanizable|rustic|rústic|rustica/.test(both) ? "rustic" : /urbanizable/.test(both) ? "developable" : /urbano|urban plot|solar|building plot|edificable/.test(both) ? "urban" : null;
      const u = [];
      if (/\bagua\b|water|pozo|well\b|manantial|spring/.test(lo)) u.push("water");
      if (/\bluz\b|electricidad|electricity|power/.test(lo)) u.push("electricity");
      if (/alcantarillado|saneamiento|sewage|fosa septica|septic/.test(lo)) u.push("sewage");
      if (/acceso asfaltado|camino asfaltado|paved|road access|acceso rodado|carretera/.test(lo)) u.push("road");
      if (u.length) out.utilities = u;
      if (/casa|vivienda|cortijo|edificaci|house|building|ruina/.test(lo)) out.hasBuilding = true;
    }

    out.city = S().detectCity(`${hint || ""} ${t.slice(0, 600)}`);
    for (const k of Object.keys(out)) if (out[k] == null || out[k] === undefined) delete out[k];
    return out;
  }

  // Title from a listing link: ".../villa-for-sale-torrevieja" → "Villa for sale torrevieja"
  function slugTitle(url) {
    try {
      const parts = new URL(url).pathname.split("/").filter(Boolean).filter(p => !/^(d|es|en|venta|comprar|alquiler|view-property|property|propiedades|finca|room)$/.test(p) && !/^for-rent:/.test(p));
      const best = parts.filter(p => /[a-z]{3}/i.test(p) && !/^[0-9a-f-]{30,}$/.test(p)).sort((a, b) => b.length - a.length)[0] || "";
      const s = decodeURIComponent(best).replace(/\.html?$/, "").replace(/^\d+-|-\d+$/g, "").replace(/[-_]+/g, " ").trim();
      return s ? s.charAt(0).toUpperCase() + s.slice(1, 110) : url;
    } catch (e) { return url; }
  }

  const api = { parse, plain, num, price, slugTitle };
  root.ListingES = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
