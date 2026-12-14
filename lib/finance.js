// Money and scores for one Spanish property (all € and rough estimates).
//  invest():  buy to rent long-term – purchase tax (ITP or VAT+AJD), notary/registry, fit-out,
//             rent from the city's €/m², IBI, community fees, insurance, tax on rent → net return.
//  holiday(): buy to let to tourists – nightly price from Airbnb's city page × occupancy.
//  live():    0–100 score for buying to live in.
//  tenant():  0–100 score for renting a flat or a room, with the monthly total.
//  land():    0–100 score for plots and rural fincas.
(function (root) {
  "use strict";

  const S = () => root.SpainData || require("./regions.js");

  const COSTS = {
    notaryRegistry: 0.012, // notary + land registry + gestoría ≈ 1–1.5%
    notaryMin: 1500,
    refresh: 4000, // paint, small fixes, white goods before renting
    finishPerM2: { reform: 650, good: 50, renovated: 0, new: 0 }, // "a reformar" ≈ €600–700/m²
    rentedMonths: 11,
    ibiRate: 0.003, // IBI per year ≈ 0.3% of the price when the listing doesn't say
    communityPerM2: 1.0, // community fees €/m²/month (flats) when the listing doesn't say
    insurance: 250,
    maintenanceRate: 0.005, // repairs per year, share of price
    houseRentFactor: 0.85, // houses rent for less per m² than flats
    buildingShare: 0.6, // part of the price that is the building (depreciation 3%/yr)
    // tax on rent: EU/EEA non-resident 19% on net (costs and 3% depreciation deductible);
    // non-EU non-resident 24% on gross; resident: IRPF on net after the 50% reduction (~15% effective).
    tax: { eu_nonresident: { rate: 0.19, on: "net" }, non_eu: { rate: 0.24, on: "gross" }, resident: { rate: 0.15, on: "net" } },
    holiday: { occupancy: 0.6, platformFee: 0.15, management: 0.2, utilitiesMonth: 150, cleaningPerStay: 0 },
  };

  const place = p => S().city(p.city) || S().NATIONAL;

  function buyCosts(p) {
    const price = +p.price || 0, area = +p.area || 0;
    const tax = S().purchaseTax(price, p.city, !!p.newBuild);
    const notary = Math.max(COSTS.notaryMin, price * COSTS.notaryRegistry);
    const finish = (COSTS.finishPerM2[p.finish] || 0) * area;
    return { tax, notary, finish, totalCapital: price + tax.amount + notary + finish };
  }

  function runningCosts(p) {
    const price = +p.price || 0, area = +p.area || 0;
    const ibi = p.ibi || price * COSTS.ibiRate;
    const community = (p.communityFee || (p.type === "house" ? 0 : area * COSTS.communityPerM2)) * 12;
    return { ibi, community, insurance: COSTS.insurance, maintenance: price * COSTS.maintenanceRate, estimatedIbi: !p.ibi, estimatedCommunity: !p.communityFee };
  }

  function rentTax(gross, costs, price, profile) {
    const t = COSTS.tax[profile] || COSTS.tax.eu_nonresident;
    if (t.on === "gross") return gross * t.rate;
    const deprec = price * COSTS.buildingShare * 0.03;
    return Math.max(0, gross - costs - deprec) * t.rate;
  }

  // opts = { taxProfile, rentM2 (override) }
  function invest(p, opts = {}) {
    const c = place(p);
    const price = +p.price || 0, area = +p.area || 0;
    const b = buyCosts(p);
    const fitOut = COSTS.refresh + b.finish;
    const totalCapital = b.totalCapital + COSTS.refresh;
    const rentM2 = (opts.rentM2 || c.rentM2) * (p.type === "house" ? COSTS.houseRentFactor : 1);
    const rent = Math.round(area * rentM2);
    const gross = rent * COSTS.rentedMonths;
    const r = runningCosts(p);
    const costs = r.ibi + r.community + r.insurance + r.maintenance;
    const tax = rentTax(gross, costs, price, opts.taxProfile);
    const netYear = gross - costs - tax;
    const ppm2 = area ? price / area : 0;
    return {
      purchaseTax: Math.round(b.tax.amount), taxKind: b.tax.kind, taxRate: b.tax.rate,
      notary: Math.round(b.notary), fitOut: Math.round(fitOut), totalCapital: Math.round(totalCapital),
      rent, gross: Math.round(gross), ibi: Math.round(r.ibi), community: Math.round(r.community), insurance: r.insurance,
      maintenance: Math.round(r.maintenance), rentTax: Math.round(tax), estimatedIbi: r.estimatedIbi, estimatedCommunity: r.estimatedCommunity,
      netYear, netMonthly: netYear / 12,
      netRoi: totalCapital ? (netYear / totalCapital) * 100 : 0,
      grossYield: price ? ((rent * 12) / price) * 100 : 0,
      paybackYears: netYear > 0 ? totalCapital / netYear : null,
      ppm2, vsCityPct: c.priceM2 && ppm2 ? ((ppm2 - c.priceM2) / c.priceM2) * 100 : null,
      cityKnown: c !== S().NATIONAL,
    };
  }

  // Holiday let: nightly price ≈ city average from Airbnb, scaled by size (studio/1-bed = 1).
  function holiday(p, opts = {}) {
    const c = place(p);
    const market = S().HOLIDAY[p.city];
    const fx = opts.usdToEur || 0.92;
    let nightly = null;
    if (market) nightly = market.avg * (market.currency === "USD" ? fx : market.currency === "GBP" ? 1.17 : 1);
    if (nightly == null) return { unknown: true, rules: c.holiday || null };
    const rooms = p.rooms || (p.area ? Math.max(1, Math.round(p.area / 35)) : 2);
    const sizeFactor = Math.min(2.2, Math.max(0.8, 0.8 + 0.25 * (rooms - 1)));
    const night = nightly * sizeFactor;
    const h = COSTS.holiday;
    const occ = opts.occupancy || h.occupancy;
    const grossYear = night * 365 * occ;
    const b = buyCosts(p);
    const furnish = 8000;
    const totalCapital = b.totalCapital + furnish;
    const r = runningCosts(p);
    const costs = grossYear * (h.platformFee + h.management) + h.utilitiesMonth * 12 + r.ibi + r.community + r.insurance + r.maintenance;
    const tax = rentTax(grossYear, costs, +p.price || 0, opts.taxProfile);
    const netYear = grossYear - costs - tax;
    return {
      night: Math.round(night), occupancy: occ, grossYear: Math.round(grossYear), costs: Math.round(costs), rentTax: Math.round(tax),
      totalCapital: Math.round(totalCapital), netYear, netMonthly: netYear / 12,
      netRoi: totalCapital ? (netYear / totalCapital) * 100 : 0,
      rules: c.holiday || null,
    };
  }

  // Buy to live: value 30, space 25, running costs 25, comfort 20. Unknown facts count half.
  function live(p, need = {}) {
    const c = place(p);
    const parts = {};
    const ppm2 = p.area ? p.price / p.area : null;
    if (ppm2 && c.priceM2) {
      const diff = (ppm2 - c.priceM2) / c.priceM2;
      parts.value = { score: Math.max(0, Math.min(30, 15 - diff * 60)), max: 30, value: diff * 100 };
    } else parts.value = { score: 15, max: 30, unknown: true };
    let space = 0;
    const want = need.rooms || 3;
    space += p.rooms != null ? Math.min(13, (p.rooms / want) * 13) : 6.5;
    space += p.terrace ? 5 : p.terrace === false ? 0 : 2;
    space += p.parking ? 4 : need.parking ? 0 : 2;
    space += p.storage ? 3 : 1;
    parts.space = { score: Math.min(25, space), max: 25 };
    let run = 12.5;
    const ec = p.energyClass;
    if (ec) run = { A: 25, B: 21, C: 17, D: 13, E: 9, F: 5, G: 2 }[ec] ?? 12.5;
    else if (p.newBuild || (p.year && p.year >= 2010)) run = 20;
    else if (p.year && p.year < 1980 && p.finish !== "renovated") run = 7;
    if (p.communityFee != null && p.area) run -= Math.min(5, Math.max(0, (p.communityFee / p.area - 1.2) * 4));
    if (p.finish === "reform") run -= 4;
    parts.costs = { score: Math.max(0, Math.min(25, run)), max: 25, unknown: !ec && !p.year && !p.newBuild };
    let comfort = 0;
    comfort += p.lift ? 6 : p.lift === false ? (p.floor > 1 ? 0 : 4) : 3;
    comfort += p.ac ? 5 : p.ac === false ? 0 : 2;
    comfort += p.heating ? 4 : 2;
    comfort += p.pool || p.garden ? 5 : 1;
    parts.comfort = { score: Math.min(20, comfort), max: 20 };
    const total = Object.values(parts).reduce((a, x) => a + x.score, 0);
    return { total: Math.round(total), parts };
  }

  // Renting (flat or room). ctx = { medianM2, medianRoom } from listings found in the same scan.
  function tenant(p, ctx = {}) {
    const c = place(p);
    const parts = {};
    const pros = [], cons = [], ask = [];
    const rent = +p.price || 0;
    const bills = p.bills === "included" ? 0 : p.type === "room" ? 60 : Math.round(40 + (p.area || 60) * 1.2);
    const total = rent + bills;
    let diff = null;
    if (p.type === "room") {
      if (ctx.medianRoom) diff = (rent - ctx.medianRoom) / ctx.medianRoom;
    } else if (p.area) {
      const ref = ctx.medianM2 || c.rentM2;
      diff = (rent / p.area - ref) / ref;
    }
    parts.price = diff == null ? { score: 20, max: 40, unknown: true } : { score: Math.max(0, Math.min(40, 20 - diff * 80)), max: 40, value: diff * 100 };
    if (diff != null && diff < -0.1) pros.push("cheaper"); else if (diff != null && diff > 0.15) cons.push("pricier");
    parts.clarity = { score: (p.bills ? 5 : 0) + (p.deposit ? 3 : 0) + (p.agencyFee === false ? 2 : 0), max: 10 };
    if (!p.bills) ask.push("bills"); if (!p.deposit) ask.push("deposit"); if (p.agencyFee == null) ask.push("agency");
    if (p.minMonths == null) ask.push("minTerm");
    parts.equipment = { score: p.furnished ? 14 : p.furnished === false ? 6 : 10, max: 20 };
    parts.equipment.score += (p.ac ? 3 : 0) + (p.heating ? 3 : 0);
    parts.equipment.score = Math.min(20, parts.equipment.score);
    parts.comfort = { score: Math.min(15, (p.lift ? 4 : 2) + (p.terrace ? 4 : 1) + (p.parking ? 3 : 1) + (p.pets ? 2 : 1) + (p.bills === "included" ? 2 : 0)), max: 15 };
    parts.location = { score: p.city ? 10 : 7.5, max: 15, unknown: true };
    if (p.bills === "included") pros.push("billsIncluded");
    if (p.furnished) pros.push("furnished");
    if (p.pets === false) cons.push("noPets");
    if (p.agencyFee) cons.push("agencyFee");
    const score = Object.values(parts).reduce((a, x) => a + x.score, 0);
    return { total: Math.round(score), parts, rent, bills, billsEstimated: p.bills !== "included", monthly: total, diffPct: diff == null ? null : diff * 100, pros, cons, ask };
  }

  // Plots and fincas. ctx = { landMedian: median €/m² of plots found }
  function land(p, ctx = {}) {
    const price = +p.price || 0, m2 = +p.plotM2 || 0;
    const ppm2 = m2 ? price / m2 : null;
    const tax = S().purchaseTax(price, p.city || "madrid", false);
    const notary = Math.max(COSTS.notaryMin, price * COSTS.notaryRegistry);
    const parts = {};
    const vs = ppm2 && ctx.landMedian ? ((ppm2 - ctx.landMedian) / ctx.landMedian) * 100 : null;
    parts.plotValue = vs == null ? { score: 15, max: 30, unknown: true } : { score: Math.max(0, Math.min(30, 15 - (vs / 100) * 40)), max: 30, value: vs };
    const cls = { urban: 30, developable: 18, rustic: 8 };
    parts.planning = p.landClass ? { score: cls[p.landClass], max: 30 } : { score: 12, max: 30, unknown: true };
    const U = { water: 7, electricity: 6, sewage: 4, road: 3 };
    const u = p.utilities || [];
    parts.utilities = u.length ? { score: Math.min(20, u.reduce((a, k) => a + (U[k] || 0), 0)), max: 20 } : { score: 5, max: 20, unknown: true };
    parts.extras = { score: (p.hasBuilding ? 10 : 4) + (p.village ? 4 : 0), max: 20 };
    parts.extras.score = Math.min(20, parts.extras.score);
    const total = Math.round(Object.values(parts).reduce((a, x) => a + x.score, 0));
    return { ppm2, ha: m2 ? m2 / 10000 : null, purchaseTax: Math.round(tax.amount), notary: Math.round(notary), totalCapital: Math.round(price + tax.amount + notary), vsPct: vs, median: ctx.landMedian || null, score: { total, parts } };
  }

  function median(xs) {
    const a = xs.filter(x => x > 0).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  const api = { COSTS, invest, holiday, live, tenant, land, median, buyCosts };
  root.Finance = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
