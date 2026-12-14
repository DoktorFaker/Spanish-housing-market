// Offers in alert e-mails (links wrapped in click-tracking addresses) and saved pages
import assert from "node:assert/strict";
import { extractOffers, unwrapLinks } from "../scripts/extract.mjs";
const mail = `<p>Nuevos pisos en Valencia</p><a href="https://click.idealista.com/r?u=https%3A%2F%2Fwww.idealista.com%2Finmueble%2F108123456%2F%3Fxts%3D1"><img src="https://img3.idealista.com/x1.jpg"></a><a href="https://click.idealista.com/r?u=https%3A%2F%2Fwww.idealista.com%2Finmueble%2F108123456%2F%3Fxts%3D1">Piso en Ruzafa, Valencia</a> 245.000 € 3 hab. 85 m²`;
const r = extractOffers(unwrapLinks(mail), { from: "alertas@idealista.com", source: "alert" });
assert.equal(r.offers.length, 1);
assert.equal(r.offers[0].url, "https://www.idealista.com/inmueble/108123456/");
assert.equal(r.offers[0].price, 245000); assert.equal(r.offers[0].city, "valencia"); assert.equal(r.offers[0].thumbnail, "https://img3.idealista.com/x1.jpg");
const r2 = extractOffers(`<a href="https://www.pisos.com/comprar/piso-valencia_ciudad_benimaclet46020-38861011183_101600/">Piso en Benimaclet, Valencia</a> 199.000 € 70 m² <a href="https://www.milanuncios.com/venta-de-pisos-en-valencia-valencia/piso-en-ruzafa-512345678.htm">Piso Ruzafa</a> 180.000 € 60 m2`, { from: "x@pisos.com" });
assert.deepEqual(r2.offers.map(x => x.portal), ["pisos.com", "milanuncios.com"]);
console.log("ok - alert e-mails and saved pages");
