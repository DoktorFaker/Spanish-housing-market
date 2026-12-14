// Parser tests on small HTML samples shaped like the portals' result cards (December 2026).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const S = require("../lib/regions.js");
const L = require("../lib/listing-es.js");
const P = require("../lib/portals.js");
const F = require("../lib/finance.js");
const H = require("../lib/scan.js");
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

t("price/area/rooms (es)", () => {
  const d = L.parse("<div>Piso en calle Martínez de la Rosa, Málaga</div><span>286.000 €</span><span>121 m²</span><span>3 habitaciones</span><span>2 baños</span> Ascensor, terraza", "venta piso inmueble");
  assert.equal(d.price, 286000); assert.equal(d.area, 121); assert.equal(d.rooms, 3); assert.equal(d.baths, 2);
  assert.equal(d.lift, true); assert.equal(d.terrace, true); assert.equal(d.city, "malaga"); assert.equal(d.type, "flat");
});
t("price not inside size", () => { const d = L.parse("82 m2 169 000 € 2 hab."); assert.equal(d.price, 169000); assert.equal(d.area, 82); });
t("english €159,000", () => { const d = L.parse("Bungalow in Torrevieja, Alicante province €159,000 3 beds 1 bath 56 m² built", "villa for sale torrevieja"); assert.equal(d.price, 159000); assert.equal(d.rooms, 3); assert.equal(d.area, 56); assert.equal(d.city, "alicante"); assert.equal(d.type, "house"); });
t("rent monthly", () => { const d = L.parse("Piso con ascensor 900 €/mes 70 m² 1 hab. Amueblado. Fianza 2 meses", "alquiler vivienda sevilla capital"); assert.equal(d.price, 900); assert.ok(d.monthly && d.rental); assert.deepEqual(d.deposit, { months: 2 }); assert.equal(d.furnished, true); });
t("hectares", () => { const d = L.parse("Finca rústica de 22,457 ha en venta 168.500 EUR agua pozo", "propiedades finca"); assert.equal(d.plotM2, 224570); assert.equal(d.price, 168500); });
t("city detection longest", () => { assert.equal(S.detectCity("Apartamento en Santa Cruz de Tenerife"), "tenerife"); assert.equal(S.detectCity("palma de mallorca centro"), "palma"); assert.equal(S.detectCity("Torrevieja"), null); });
t("ITP bands", () => { assert.equal(S.purchaseTax(200000, "madrid").amount, 12000); assert.equal(Math.round(S.purchaseTax(1500000, "barcelona").amount), 155000); assert.equal(Math.round(S.purchaseTax(300000, "malaga", true).amount), 33600); });

const habitaclia = `<article><a href="https://www.habitaclia.com/comprar/planta-intermedia/obra-nueva/jose-ortega-y-gasset-cruz-del-humilladero-malaga/cruz-de-humilladero/malaga-capital/b55a2fe7-597b-4762-a6ab-54c669eba1f6/d"><img data-src="https://images.habimg.com/a.jpg"><h3>Piso de obra nueva en venta en José Ortega y Gasset, Málaga</h3></a><span>405.000 €</span><span>115m2</span><span>3 habitaciones</span></article>
<article><a href="https://www.habitaclia.com/comprar/planta-intermedia/obra-nueva/ortega-y-gasset/campanillas/malaga-capital/6102e717-026b-4d33-a730-a965102f0a58/d"><h3>Piso de obra nueva en venta en Ortega y Gasset</h3></a><span>285.000 €</span><span>62m2</span><span>1 habitación</span></article>`;
t("habitaclia results", () => {
  const r = P.parseResults(habitaclia, "habitaclia", H.withDefaults({ city: "malaga" }));
  assert.equal(r.length, 2); assert.equal(r[0].price, 405000); assert.equal(r[0].area, 115); assert.equal(r[0].rooms, 3);
  assert.equal(r[0].city, "malaga"); assert.ok(r[0].newBuild); assert.equal(r[0].thumbnail, "https://images.habimg.com/a.jpg");
});
const yaen = `<a href="/venta/piso/inmueble-79399-113286006">Piso en calle Martínez de la Rosa, Gamarra - La Trinidad, Málaga</a><p>286.000 € 121 m² 3 habs</p><a href="/venta/piso/inmueble-79799-113292783">Piso en Olletas - Sierra Blanquilla, Málaga</a><p>279.000 € 76 m² 3 habs</p><script>"/venta/piso/inmueble-1-1"</script>`;
t("yaencontre relative links", () => { const r = P.parseResults(yaen, "yaencontre", H.withDefaults({ city: "malaga" })); assert.equal(r.length, 2); assert.equal(r[1].area, 76); assert.equal(r[0].url, "https://www.yaencontre.com/venta/piso/inmueble-79399-113286006"); });
const ts = `[Flat for sale in Málaga city](https://www.thinkspain.com/property-for-sale/10138843) €488,000 4 beds 130 m² built
[Apartment for sale in Zona Calvario, Estepona](https://www.thinkspain.com/property-for-sale/10268359) €690,000 2 beds 99 m² built`;
t("thinkspain markdown (jina)", () => {
  const c = H.withDefaults({ city: "malaga", scope: "province", priceMax: 800000 });
  const r = P.parseResults(ts, "thinkspain", c);
  assert.equal(r.length, 2); assert.equal(r[0].city, "malaga"); assert.equal(r[1].city, undefined); assert.equal(r[1].province, "malaga");
  assert.ok(H.check(r[1], c).ok); assert.ok(!H.check(r[1], { ...c, scope: "city" }).ok);
});
const sah = `<a href="https://www.spotahome.com/madrid/for-rent:rooms/1729886">Room in a shared flat in Calle de San Marcos, Madrid</a> <b>1290 €/month</b>
<a href="https://www.spotahome.com/madrid/for-rent:apartments/342338">1-bedroom apartment Calle de Bravo Murillo 45 m²</a> <b>2695 €/month</b>`;
t("spotahome rentals", () => {
  const c = H.withDefaults({ city: "madrid", mode: "rent", type: "both", rentMax: 3000 });
  const r = P.parseResults(sah, "spotahome", c);
  assert.equal(r.length, 2); assert.equal(r[0].type, "room"); assert.equal(r[0].price, 1290); assert.ok(r[0].rental);
  const ctx = H.context(r, c); assert.ok(H.check(r[1], c).ok);
  const e = H.evaluate(r[1], c, ctx); assert.ok(e.tenant.total > 0);
});
const terr = `<a href="https://malaga.terrenos.es/venta/coin/urbano/438308">Terreno urbano en Coín</a> 233 000 € 321 m²
<a href="https://malaga.terrenos.es/venta/yunquera/no-urbanizable/438339">Finca no urbanizable Yunquera</a> 280 000 € 33 556 m²`;
t("terrenos land", () => {
  const c = H.withDefaults({ city: "malaga", mode: "land", priceMin: 1000 });
  const r = P.parseResults(terr, "terrenos", c);
  assert.equal(r.length, 2); assert.equal(r[0].type, "land"); assert.equal(r[0].landClass, "urban"); assert.equal(r[1].landClass, "rustic");
  const ctx = H.context(r, c); const e = H.evaluate(r[0], c, ctx); assert.ok(e.land.score.total > 0 && e.land.ppm2 > 700);
});
t("airbnb market text", () => {
  const html = "<table><tr><td>January</td><td>$99</td></tr><tr><td>February</td><td>$101</td></tr><tr><td>March</td><td>$120</td></tr><tr><td>April</td><td>$140</td></tr><tr><td>May</td><td>$150</td></tr><tr><td>June</td><td>$165</td></tr><tr><td>July</td><td>$175</td></tr><tr><td>August</td><td>$179</td></tr></table>";
  const m = P.parseAirbnbMarket(html); assert.equal(m.nightly.aug, 179); assert.equal(m.currency, "USD");
  S.setHoliday("malaga", m);
  const h = F.holiday({ price: 250000, area: 70, rooms: 2, city: "malaga" }, { usdToEur: 0.9 }); assert.ok(h.night > 100 && h.netRoi);
});
t("invest numbers", () => {
  const i = F.invest({ price: 200000, area: 70, city: "malaga", type: "flat" });
  assert.equal(i.purchaseTax, 14000); assert.equal(i.rent, Math.round(70 * 16.9)); assert.ok(i.netRoi > 0 && i.netRoi < 8, String(i.netRoi));
});
t("listingKey", () => {
  assert.equal(P.listingKey("https://malaga.terrenos.es/venta/coin/urbano/438308"), "terrenos.es:438308");
  assert.equal(P.listingKey("https://www.yaencontre.com/venta/piso/inmueble-79399-113286006"), "yaencontre.com:113286006");
  assert.equal(P.listingKey("https://www.habitaclia.com/comprar/x/malaga-capital/b55a2fe7-597b-4762-a6ab-54c669eba1f6/d"), "habitaclia.com:b55a2fe7-597b-4762-a6ab-54c669eba1f6");
});

// Photos: most portals put the photo BEFORE the listing link – each card must get its own photo
const cM = H.withDefaults({ city: "malaga", priceMax: 900000 });
t("photo before link, <article> cards", () => {
  const html = `<header><img src="/logo.svg"></header>` + [1, 2, 3].map(n => `<article class="list-item"><div class="gallery"><img data-src="https://static.fotocasa.es/images/ads/p${n}?rule=web_370x277_ar" src="data:image/gif;base64,R0"></div><h3><a href="https://www.habitaclia.com/comprar/piso/centro/malaga-capital/0000000${n}-597b-4762-a6ab-54c669eba1f6/d">Piso ${n} en Málaga</a></h3><span>2${n}0.000 €</span><span>7${n} m2</span></article>`).join("");
  const r = P.parseResults(html, "habitaclia", cM);
  assert.deepEqual(r.map(x => x.thumbnail), [1, 2, 3].map(n => `https://static.fotocasa.es/images/ads/p${n}?rule=web_370x277_ar`));
});
t("photo before link, no wrappers", () => {
  const html = `<p>intro</p>` + [1, 2, 3].map(n => `<span><img src="https://media.yaencontre.com/img/photo/w380/${n}.jpg"></span><a href="/venta/piso/inmueble-7939${n}-11328600${n}">Piso ${n}, Málaga</a><p>2${n}0.000 € 7${n} m² 3 habs</p>`).join("") + `<footer>contact</footer>`;
  const r = P.parseResults(html, "yaencontre", cM);
  assert.deepEqual(r.map(x => x.thumbnail), [1, 2, 3].map(n => `https://media.yaencontre.com/img/photo/w380/${n}.jpg`));
});
t("photo after link (card starts with the link)", () => {
  const html = [1, 2, 3].map(n => `<a href="https://www.spotahome.com/malaga/for-rent:apartments/34233${n}">Apartment ${n} in Málaga</a><img src="https://photos.spotahome.com/${n}.jpg"><b>1${n}00 €/month</b>`).join("<hr>") + "<footer>©</footer>";
  const r = P.parseResults(html, "spotahome", H.withDefaults({ city: "malaga", mode: "rent" }));
  assert.deepEqual(r.map(x => x.thumbnail), [1, 2, 3].map(n => `https://photos.spotahome.com/${n}.jpg`));
});
t("markdown cards (reader): image inside link / image line with title", () => {
  const ts = [1, 2].map(n => `- [![${n} bedroom Flat for sale in Málaga city - € 4${n}8,000](https://cdn.thinkwebcontent.com/property/x/${n}.jpg)](https://www.thinkspain.com/property-for-sale/1013884${n})\n  € 4${n}8,000 ${n} beds 1${n}0 m² built`).join("\n");
  assert.deepEqual(P.parseResults(ts, "thinkspain", cM).map(x => x.thumbnail), [1, 2].map(n => `https://cdn.thinkwebcontent.com/property/x/${n}.jpg`));
  const hab = [1, 2].map(n => `- ![Piso ${n}](https://static.fotocasa.es/images/ads/q${n}?rule=web_370x277_ar "Piso ${n}")\n  ### [Piso ${n} en venta, Málaga](https://www.habitaclia.com/comprar/piso/x/malaga-capital/0000000${n}-597b-4762-a6ab-54c669eba1f6/d)\n  2${n}5.000 € 7${n} m² 2 hab.`).join("\n\n");
  assert.deepEqual(P.parseResults(hab, "habitaclia", cM).map(x => x.thumbnail), [1, 2].map(n => `https://static.fotocasa.es/images/ads/q${n}?rule=web_370x277_ar`));
});

const IA = require("../lib/idealista-api.js");
t("idealista API: criteria → form, result → listing", () => {
  const f = IA.searchParams(H.withDefaults({ city: "valencia", scope: "city", priceMax: 300000, needLift: true }));
  assert.equal(f.operation, "sale"); assert.equal(f.center, "39.4699,-0.3763"); assert.equal(f.maxPrice, "300000"); assert.equal(f.elevator, "true");
  assert.equal(IA.searchParams(H.withDefaults({ city: "valencia", mode: "rent", type: "room" })).propertyType, "bedrooms");
  assert.equal(IA.searchParams(H.withDefaults({ city: "valencia", mode: "land" })), null);
  const x = IA.toListing({ propertyCode: "108123456", price: 245000, size: 85, rooms: 3, bathrooms: 2, floor: "3", hasLift: true, municipality: "València", address: "Ruzafa", operation: "sale", propertyType: "flat", status: "good", thumbnail: "https://img3.idealista.com/t.jpg", url: "https://www.idealista.com/inmueble/108123456/" }, H.withDefaults({ city: "valencia" }));
  assert.equal(x.city, "valencia"); assert.equal(x.floor, 3); assert.equal(x.type, "flat"); assert.equal(x.lift, true);
  assert.ok(H.check(x, H.withDefaults({ city: "valencia" })).ok);
});
t("run with mocked fetch", async () => {});
const rep = await H.run({ city: "malaga", priceMax: 500000 }, async url => {
  if (url.includes("habitaclia")) return { ok: true, status: 200, text: habitaclia };
  if (url.includes("yaencontre.com/venta/pisos")) return { ok: true, status: 200, text: yaen };
  if (url.includes("thinkspain.com/property-for-sale/malaga")) return { ok: true, status: 200, text: ts };
  return { ok: false, status: 403, text: "" };
});
assert.ok(rep.items.length >= 3, JSON.stringify(rep.stats)); console.log("ok - run", JSON.stringify(rep.stats), Object.keys(rep.portals).join(","));
console.log(`${n} tests passed`);
