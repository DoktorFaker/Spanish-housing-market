// Spanish cities and regions: asking prices, rents, purchase tax and the names each
// portal uses for them. Shared by the website (window.SpainData) and the scans (require).
//
// Sources:
//  - priceM2: asking price of resale homes, €/m², idealista price report, November 2026
//    (city rows). Asking prices run above final sale prices.
//  - rentM2: asking rent, €/m²/month, idealista rental report, November 2026 (city rows).
//  - ITP (resale purchase tax) and AJD (stamp duty on new builds): general 2026 rates per
//    region (guiafiscal.es, Ministerio de Hacienda "Tributación autonómica 2026"). Young-buyer,
//    large-family and main-home reductions are NOT applied – check yours before buying.
//  - holiday: whether new tourist-rental licences are restricted in the city (moratoria,
//    bans in flats, licences being phased out). A summary – always check the town hall.
(function (root) {
  "use strict";

  // ITP bands: [up to €, rate]. AJD applies to new builds (with VAT 10%; Canarias IGIC).
  const REGIONS = {
    andalucia:   { name: "Andalucía", itp: [[Infinity, 0.07]], ajd: 0.012 },
    aragon:      { name: "Aragón", itp: [[400000, 0.08], [Infinity, 0.10]], ajd: 0.015 },
    baleares:    { name: "Illes Balears", itp: [[400000, 0.08], [600000, 0.09], [1000000, 0.10], [2000000, 0.12], [Infinity, 0.13]], ajd: 0.015 },
    canarias:    { name: "Canarias", itp: [[Infinity, 0.065]], ajd: 0.0075, vat: 0.065 },
    cataluna:    { name: "Catalunya", itp: [[1000000, 0.10], [2000000, 0.11], [Infinity, 0.13]], ajd: 0.015 },
    valenciana:  { name: "Comunitat Valenciana", itp: [[1000000, 0.09], [Infinity, 0.11]], ajd: 0.014 },
    madrid:      { name: "Comunidad de Madrid", itp: [[Infinity, 0.06]], ajd: 0.0075 },
    murcia:      { name: "Región de Murcia", itp: [[Infinity, 0.0775]], ajd: 0.015 },
    pais_vasco:  { name: "País Vasco", itp: [[Infinity, 0.04]], ajd: 0.005 },
    galicia:     { name: "Galicia", itp: [[Infinity, 0.08]], ajd: 0.015 },
    castilla_leon: { name: "Castilla y León", itp: [[250000, 0.08], [Infinity, 0.10]], ajd: 0.015 },
    castilla_mancha: { name: "Castilla-La Mancha", itp: [[Infinity, 0.09]], ajd: 0.015 },
    extremadura: { name: "Extremadura", itp: [[360000, 0.08], [600000, 0.10], [Infinity, 0.11]], ajd: 0.015 },
    asturias:    { name: "Asturias", itp: [[300000, 0.08], [500000, 0.09], [Infinity, 0.10]], ajd: 0.012 },
    cantabria:   { name: "Cantabria", itp: [[Infinity, 0.09]], ajd: 0.015 },
    rioja:       { name: "La Rioja", itp: [[Infinity, 0.07]], ajd: 0.01 },
    navarra:     { name: "Navarra", itp: [[Infinity, 0.06]], ajd: 0.005 },
  };

  // holiday: "banned" (no new licences / ban in flats), "restricted" (moratorium in most areas),
  // "regulated" (licence needed, generally possible).
  // Portal names: id = idealista "/venta-viviendas/<id>/", fc = fotocasa "<fc>-capital", hab = habitaclia
  // "viviendas-<hab>.htm", ya = yaencontre "/venta/pisos/<ya>", ts = thinkspain "/property-for-sale/<ts>",
  // sah = spotahome "/s/<sah>", ha = housinganywhere "/s/<ha>--Spain", ab = airbnb "/s/<ab>--Spain",
  // ky = kyero province/area page, prov = province (terrenos.es subdomain, afinca), cc = cocampo region/province path, spp = spainpropertyportal page.
  // prettier-ignore
  const C = {
    madrid:     { name: "Madrid", region: "madrid", prov: "madrid", priceM2: 6426, rentM2: 23.5, lat: 40.4168, lon: -3.7038, holiday: "banned", id: "madrid-madrid", fc: "madrid", hab: "madrid", ya: "madrid", ts: "madrid", sah: "madrid", ha: "Madrid", ab: "Madrid", cc: "comunidad-de-madrid/madrid", ky: "murcia-province-property-for-sale-0l30", stems: ["madrid"] },
    barcelona:  { name: "Barcelona", region: "cataluna", prov: "barcelona", priceM2: 5441, rentM2: 20.4, lat: 41.3874, lon: 2.1686, holiday: "banned", id: "barcelona-barcelona", fc: "barcelona", hab: "barcelona", ya: "barcelona", ts: "barcelona", sah: "barcelona", ha: "Barcelona", ab: "Barcelona", cc: "cataluna/barcelona", stems: ["barcelona"] },
    valencia:   { name: "Valencia", region: "valenciana", prov: "valencia", priceM2: 3500, rentM2: 16.6, lat: 39.4699, lon: -0.3763, holiday: "restricted", id: "valencia-valencia", fc: "valencia", hab: "valencia", ya: "valencia", ts: "valencia", sah: "valencia", ha: "Valencia", ab: "Valencia", cc: "comunidad-valenciana/valencia", stems: ["valencia", "valència"] },
    malaga:     { name: "Málaga", region: "andalucia", prov: "malaga", priceM2: 3945, rentM2: 16.9, lat: 36.7213, lon: -4.4214, holiday: "restricted", id: "malaga-malaga", fc: "malaga", hab: "malaga", ya: "malaga", ts: "malaga", sah: "malaga", ha: "Malaga", ab: "Malaga", cc: "andalucia/malaga", spp: "properties-for-sale-in-malaga-province.html", ky: "malaga-property-for-sale-0l29", stems: ["malaga"] },
    alicante:   { name: "Alicante", region: "valenciana", prov: "alicante", priceM2: 2740, rentM2: 13.9, lat: 38.3452, lon: -0.481, holiday: "restricted", id: "alicante-alacant-alicante", fc: "alicante-alacant", hab: "alicante", ya: "alicante", ts: "alicante", sah: "alicante", ha: "Alicante", ab: "Alicante", cc: "comunidad-valenciana/alicante", spp: "properties-for-sale-in-alicante-province.html", ky: "alicante-province-property-for-sale-0l3", stems: ["alicante", "alacant"] },
    sevilla:    { name: "Sevilla", region: "andalucia", prov: "sevilla", priceM2: 2945, rentM2: 13.6, lat: 37.3891, lon: -5.9845, holiday: "restricted", id: "sevilla-sevilla", fc: "sevilla", hab: "sevilla", ya: "sevilla", ts: "sevilla", sah: "seville", ha: "Sevilla", ab: "Seville", cc: "andalucia/sevilla", stems: ["sevilla", "seville"] },
    palma:      { name: "Palma", region: "baleares", prov: "baleares", priceM2: 5515, rentM2: 19.5, lat: 39.5696, lon: 2.6502, holiday: "banned", id: "palma-de-mallorca-balears-illes", fc: "palma-de-mallorca", hab: "palma_de_mallorca", ya: "palma-de-mallorca", ts: "palma-de-mallorca", sah: "palma-de-mallorca", ha: "Palma", ab: "Palma", cc: "islas-baleares/islas-baleares", ky: "mallorca-property-for-sale-0l55563", stems: ["palma de mallorca", "palma"] },
    bilbao:     { name: "Bilbao", region: "pais_vasco", prov: "vizcaya", priceM2: 4217, rentM2: 15.9, lat: 43.263, lon: -2.935, holiday: "restricted", id: "bilbao-vizcaya", fc: "bilbao", hab: "bilbao", ya: "bilbao", ts: "bilbao", sah: "bilbao", ha: "Bilbao", ab: "Bilbao", cc: "pais-vasco/vizcaya", stems: ["bilbao", "bilbo"] },
    zaragoza:   { name: "Zaragoza", region: "aragon", prov: "zaragoza", priceM2: 2391, rentM2: 12.5, lat: 41.6488, lon: -0.8891, holiday: "regulated", id: "zaragoza-zaragoza", fc: "zaragoza", hab: "zaragoza", ya: "zaragoza", ts: "zaragoza", sah: "zaragoza", ha: "Zaragoza", ab: "Zaragoza", cc: "aragon/zaragoza", stems: ["zaragoza"] },
    murcia:     { name: "Murcia", region: "murcia", prov: "murcia", priceM2: 1758, rentM2: 9.9, lat: 37.9922, lon: -1.1307, holiday: "regulated", id: "murcia-murcia", fc: "murcia", hab: "murcia", ya: "murcia", ts: "murcia", sah: "murcia", ha: "Murcia", ab: "Murcia", cc: "region-de-murcia/murcia", spp: "properties-for-sale-in-murcia-province.html", stems: ["murcia"] },
    granada:    { name: "Granada", region: "andalucia", prov: "granada", priceM2: 2753, rentM2: 10.7, lat: 37.1773, lon: -3.5986, holiday: "restricted", id: "granada-granada", fc: "granada", hab: "granada", ya: "granada", ts: "granada", sah: "granada", ha: "Granada", ab: "Granada", cc: "andalucia/granada", stems: ["granada"] },
    las_palmas: { name: "Las Palmas de Gran Canaria", region: "canarias", prov: "las-palmas", priceM2: 2917, rentM2: 14.9, lat: 28.1235, lon: -15.4363, holiday: "restricted", id: "las-palmas-de-gran-canaria-las-palmas", fc: "las-palmas-de-gran-canaria", hab: "las_palmas_de_gran_canaria", ya: "las-palmas-de-gran-canaria", ts: "las-palmas-de-gran-canaria", sah: "las-palmas", ha: "Las-Palmas-de-Gran-Canaria", ab: "Las-Palmas-de-Gran-Canaria", cc: "canarias/las-palmas", stems: ["las palmas"] },
    tenerife:   { name: "Santa Cruz de Tenerife", region: "canarias", prov: "santa-cruz-de-tenerife", priceM2: 2914, rentM2: 14.2, lat: 28.4636, lon: -16.2518, holiday: "restricted", id: "santa-cruz-de-tenerife-santa-cruz-de-tenerife", fc: "santa-cruz-de-tenerife", hab: "santa_cruz_de_tenerife", ya: "santa-cruz-de-tenerife", ts: "santa-cruz-de-tenerife", sah: "tenerife", ha: "Santa-Cruz-de-Tenerife", ab: "Santa-Cruz-de-Tenerife", cc: "canarias/santa-cruz-de-tenerife", ky: "tenerife-property-for-sale-0l55570", stems: ["santa cruz de tenerife", "tenerife"] },
    cadiz:      { name: "Cádiz", region: "andalucia", prov: "cadiz", priceM2: 3421, rentM2: 12.5, lat: 36.5271, lon: -6.2886, holiday: "restricted", id: "cadiz-cadiz", fc: "cadiz", hab: "cadiz", ya: "cadiz", ts: "cadiz", sah: "cadiz", ha: "Cadiz", ab: "Cadiz", cc: "andalucia/cadiz", stems: ["cadiz"] },
    san_sebastian: { name: "San Sebastián", region: "pais_vasco", prov: "guipuzcoa", priceM2: 6645, rentM2: 18.9, lat: 43.3183, lon: -1.9812, holiday: "banned", id: "donostia-san-sebastian-guipuzcoa", fc: "donostia-san-sebastian", hab: "donostia_san_sebastian", ya: "donostia-san-sebastian", ts: "san-sebastian", sah: "san-sebastian", ha: "San-Sebastian", ab: "San-Sebastian", cc: "pais-vasco/guipuzcoa", stems: ["san sebastian", "donostia"] },
    a_coruna:   { name: "A Coruña", region: "galicia", prov: "a-coruna", priceM2: 3295, rentM2: 11.6, lat: 43.3623, lon: -8.4115, holiday: "regulated", id: "a-coruna-a-coruna", fc: "a-coruna", hab: "a_coruna", ya: "a-coruna", ts: "a-coruna", sah: "a-coruna", ha: "A-Coruna", ab: "A-Coruna", cc: "galicia/a-coruna", stems: ["coruna", "coruña"] },
    valladolid: { name: "Valladolid", region: "castilla_leon", prov: "valladolid", priceM2: 2240, rentM2: 10.3, lat: 41.6523, lon: -4.7245, holiday: "regulated", id: "valladolid-valladolid", fc: "valladolid", hab: "valladolid", ya: "valladolid", ts: "valladolid", sah: "valladolid", ha: "Valladolid", ab: "Valladolid", cc: "castilla-y-leon/valladolid", stems: ["valladolid"] },
    castellon:  { name: "Castellón de la Plana", region: "valenciana", prov: "castellon", priceM2: 1674, rentM2: 10.0, lat: 39.986, lon: -0.0513, holiday: "regulated", id: "castellon-de-la-plana-castello-de-la-plana-castellon", fc: "castellon-de-la-plana-castello-de-la-plana", hab: "castellon_de_la_plana", ya: "castellon-de-la-plana", ts: "castellon", sah: "castellon", ha: "Castellon-de-la-Plana", ab: "Castellon-de-la-Plana", cc: "comunidad-valenciana/castellon", stems: ["castellon", "castello"] },
    girona:     { name: "Girona", region: "cataluna", prov: "girona", priceM2: 2936, rentM2: 12.7, lat: 41.9794, lon: 2.8214, holiday: "restricted", id: "girona-girona", fc: "girona", hab: "girona", ya: "girona", ts: "girona", sah: "girona", ha: "Girona", ab: "Girona", cc: "cataluna/girona", stems: ["girona", "gerona"] },
    almeria:    { name: "Almería", region: "andalucia", prov: "almeria", priceM2: 1797, rentM2: 9.4, lat: 36.834, lon: -2.4637, holiday: "regulated", id: "almeria-almeria", fc: "almeria", hab: "almeria", ya: "almeria", ts: "almeria", sah: "almeria", ha: "Almeria", ab: "Almeria", cc: "andalucia/almeria", spp: "properties-for-sale-in-almeria-province.html", ky: "almeria-province-property-for-sale-0l4", stems: ["almeria"] },
    cordoba:    { name: "Córdoba", region: "andalucia", prov: "cordoba", priceM2: 1884, rentM2: 9.7, lat: 37.8882, lon: -4.7794, holiday: "regulated", id: "cordoba-cordoba", fc: "cordoba", hab: "cordoba", ya: "cordoba", ts: "cordoba", sah: "cordoba", ha: "Cordoba", ab: "Cordoba", cc: "andalucia/cordoba", stems: ["cordoba"] },
    tarragona:  { name: "Tarragona", region: "cataluna", prov: "tarragona", priceM2: 2170, rentM2: 10.7, lat: 41.1189, lon: 1.2445, holiday: "restricted", id: "tarragona-tarragona", fc: "tarragona", hab: "tarragona", ya: "tarragona", ts: "tarragona", sah: "tarragona", ha: "Tarragona", ab: "Tarragona", cc: "cataluna/tarragona", stems: ["tarragona"] },
  };
  for (const k in C) C[k].key = k;

  // Rural regions for land / village search (aldeasabandonadas.com region pages)
  const RURAL_PAGES = [
    "https://www.aldeasabandonadas.com/venta/venta-de-casas-rurales/venta-de-casas-rurales-lugo.html",
    "https://www.aldeasabandonadas.com/venta/venta-de-casas-rurales/venta-de-casas-rurales-a-coruna.html",
    "https://www.aldeasabandonadas.com/venta/venta-de-casas-rurales/venta-de-casas-rurales-asturias.html",
    "https://www.aldeasabandonadas.com/venta/venta-de-casas-rurales/venta-casa-castilla-leon-la-mancha.html",
    "https://www.aldeasabandonadas.com/venta/venta-de-casas-rurales/venta-de-casas-rurales-catalunya.html",
    "https://www.aldeasabandonadas.com/venta/venta-de-aldeas.html",
    "https://www.aldeasabandonadas.com/venta/venta-fincas-parcelas.html",
  ];

  const NATIONAL = { name: "Spain", priceM2: 2605, rentM2: 15.2 }; // idealista Nov 2026 national averages

  function fold(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  // Longest stems first so "santa cruz de tenerife" wins over "tenerife", "palma de mallorca" over "palma".
  const STEMS = Object.values(C).flatMap(c => c.stems.map(s => [fold(s), c.key])).sort((a, b) => b[0].length - a[0].length);
  function detectCity(text) {
    const t = " " + fold(text).replace(/[-_/]+/g, " ") + " ";
    let best = null, at = Infinity;
    for (const [stem, key] of STEMS) {
      // skip street names: "calle Granada", "avenida de Madrid", "c/ Valencia"…
      const re = new RegExp(`(?<!(?:calle|c|avenida|avda|av|plaza|pza|paseo|carrer|camino|ronda|via|gran via|travesia|pasaje|urbanizacion|urb)(?: de| del| la)? )(?<=[^a-z])${stem}(?![a-z])`);
      const m = t.match(re);
      if (m && m.index < at) { best = key; at = m.index; }
    }
    return best;
  }

  function city(key) { return C[key] || null; }
  function region(cityKey) { const c = C[cityKey]; return c ? REGIONS[c.region] : null; }

  function bandTax(value, bands) {
    let tax = 0, prev = 0;
    for (const [top, rate] of bands) {
      if (value > prev) tax += (Math.min(value, top) - prev) * rate;
      prev = top;
    }
    return tax;
  }

  // Purchase tax for a home: resale → ITP by band; new build → VAT 10% (IGIC 6.5% Canarias) + AJD.
  function purchaseTax(price, cityKey, newBuild) {
    const r = region(cityKey) || REGIONS.madrid;
    if (newBuild) return { kind: "vat", amount: price * (r.vat || 0.10) + price * r.ajd, rate: (r.vat || 0.10) + r.ajd };
    const amount = bandTax(price, r.itp);
    return { kind: "itp", amount, rate: price ? amount / price : r.itp[0][1] };
  }

  // Holiday-rent nightly averages (Airbnb's own city page, by month) are added at runtime.
  const HOLIDAY = {};
  function setHoliday(key, data) { if (C[key]) HOLIDAY[key] = data; }

  const api = { REGIONS, CITIES: C, RURAL_PAGES, NATIONAL, HOLIDAY, fold, detectCity, city, region, bandTax, purchaseTax, setHoliday };
  root.SpainData = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
