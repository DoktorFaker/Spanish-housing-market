// Photos on yaencontre-like cards: a photo carousel (<li> per photo), lazy-loaded pictures
// with the address in unusual attributes, a video link above the photos, and the photo
// BEFORE the listing link. Every card must get its own first photo – with the browser's
// HTML parser (linkedom here) and with the plain-text fallback.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../lib/portals.js");
const H = require("../lib/scan.js");
const c = H.withDefaults({ city: "malaga", priceMax: 900000 });
const card = n => `<article class="ThinPropertyTile"><div class="media"><a href="https://st3v.idealista.com/v/${n}.mp4">Vídeo</a>
<ul class="slider"><li class="slide"><img class="lazy" src="data:image/gif;base64,R0lGOD" data-flickity-lazyload="https://media.yaencontre.com/img/photo/w380/71479/71479-5799695${n}-1538329335.jpg" alt="Foto 1 de Piso ${n}"></li>
<li class="slide"><img src="data:image/gif;base64,R0lGOD" data-lazy-img="https://media.yaencontre.com/img/photo/w380/71479/71479-5799695${n}-2.jpg" alt="Foto 2"></li></ul></div>
<div class="details"><h3><a href="/venta/piso/inmueble-7939${n}-11328600${n}" class="d-ellipsis">Piso ${n} en calle Especerías, Centro Histórico, Málaga</a></h3>
<div class="price">2${n}0.000 €</div><ul class="icons"><li>3 habs</li><li>7${n} m²</li></ul></div></article>`;
const html = `<html><body><header><img src="/static/logo-yaencontre.svg"></header><main>${[1, 2, 3].map(card).join("\n")}</main><footer>©</footer></body></html>`;
const want = [1, 2, 3].map(n => `https://media.yaencontre.com/img/photo/w380/71479/71479-5799695${n}-1538329335.jpg`);

assert.deepEqual(P.parseResults(html, "yaencontre", c).map(x => x.thumbnail), want, "text fallback");
const { DOMParser } = await import("linkedom");
globalThis.DOMParser = DOMParser;
const r = P.parseResults(html, "yaencontre", c);
assert.deepEqual(r.map(x => x.thumbnail), want, "with HTML parser");
assert.deepEqual(r.map(x => x.price), [210000, 220000, 230000]);
delete globalThis.DOMParser;
console.log("ok - yaencontre-like photos (HTML parser and text fallback)");
