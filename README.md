# 🇪🇸 Spain Home Finder (Spanish housing market)

A mobile-first website that reads Spanish property portals, evaluates every offer and ranks it. You can switch it between **English, Español, Polski and Deutsch**.

## Five modes

| Mode | What it ranks by |
|---|---|
| 💼 Buy to rent | Net return after the purchase tax (ITP, or VAT + AJD for new builds), notary and registry, fit-out, IBI, community fees, insurance and tax on rent (EU non-resident 19% on net, non-EU 24% on gross, or resident) |
| 🏖️ Holiday let | Nightly price from Airbnb's own city page × occupancy, minus platform, management, bills and tax. Also shows each city's tourist-licence rules (banned, restricted or licence needed) |
| 🏡 Buy to live | A 0–100 score: price vs the city, space, running costs (energy class, age, fees) and comfort (lift, AC, pool…) |
| 🔑 Rent a home | Flats and rooms: monthly total, price vs similar offers, a 0–100 tenant score and questions to ask the landlord |
| 🌳 Land & rural | Plots and fincas: €/m² vs other plots found, planning status (urbano, urbanizable or rústico), utilities and buildings. Abandoned villages are optional |

Other tabs: **Check a listing** (paste a link or the listing text), **Saved** (⭐), **Market** (22 cities: €/m², rent, gross yield, ITP and holiday rules) and **Sources**.

## The 19 portals

Each portal's robots.txt was checked in December 2026. Only the pages it allows are read, and only the first page or a few pages per scan.

| Portal | How it's used |
|---|---|
| fotocasa.es | Automatic: "<city>-capital" list, first page only (its robots.txt disallows filters, later pages and the /madrid/ /barcelona/ /valencia/ segments) |
| habitaclia.com, yaencontre.com | Automatic: city lists for sale and rent |
| thinkspain.com | Automatic: province list (?numpag allowed) |
| kyero.com | Automatic: area pages for Málaga, Alicante, Murcia, Almería, Mallorca and Tenerife |
| spainpropertyportal.com | Automatic, **one page per scan**: its robots.txt sets a 180 s crawl delay, and the Worker caches it for 6 hours |
| spotahome.com, housinganywhere.com | Automatic: rent mode, plain /s/<city> pages |
| terrenos.es, cocampo.com, afinca.es | Automatic: land mode, province pages |
| aldeasabandonadas.com | Automatic: land mode, when "villages" is ticked |
| airbnb.com | Holiday mode only: the average nightly price by month from the plain /s/<City>--Spain page. No listings are read |
| idealista.com | Never scraped: it blocks automated readers and its terms forbid getting around that. **Automatic through its official Search API** once you add your key (see below) |
| pisos.com, milanuncios.com | **Not automatic**: milanuncios blocks automated readers, and pisos.com's rules could not be checked. Search link and saved pages only |
| fincasrusticas.org | **Not automatic**: its robots.txt could not be read. Search link and saved pages only |
| badi.com | **Not automatic**: rooms are searched inside its app |
| vrbo.com | **Not automatic**: its robots.txt disallows search pages. Search link only |

Portals that refuse automated reading are never bypassed.

### Adding idealista offers while you browse (bookmark)
In the app, the Sources tab has a **📥 Send to Home Finder** bookmark. Open a results page on idealista yourself (pisos.com, milanuncios, fotocasa, habitaclia, yaencontre, badi, vrbo and fincasrusticas work too) and tap the bookmark. It copies the offers on your screen (link, card text and photo) and opens the app with them. They are evaluated and ranked with the rest, and kept on that device for 30 days. Nothing is read from those sites automatically.
- **Computer:** drag the yellow button to the bookmarks bar.
- **Phone (Chrome):** copy the bookmark code and save it as a bookmark's address. On a results page, type the bookmark's name in the address bar and tap it.

### Switching on idealista (official API)
Request Search API access at https://developers.idealista.com. Approval and quota are up to idealista. Add the key and secret as `IDEALISTA_API_KEY` and `IDEALISTA_API_SECRET` in two places: in Cloudflare (Worker → Settings → Variables and secrets) for the Scan button, and in GitHub (Settings → Secrets and variables → Actions) for the Actions scan. Each scan makes one API request per search, and the Worker caches results for 6 hours.

### Adding pages yourself
1. Open the search in your browser and save the results page (Ctrl+S → "Web page, complete", or .mhtml).
2. Upload it to `raw_html/` in this repository.
3. The **Read saved pages** workflow parses it into `data/saved.json`. The site then merges those offers into the feed and evaluates them like the rest. Offers are kept for 30 days.

## How it runs

- `index.html` and `lib/*.js` make up the site. The libraries are UMD, shared by the browser and Node: `regions.js` (cities, prices, rents, ITP/AJD, holiday rules), `listing-es.js` (reads listing facts in Spanish and English), `portals.js` (pages and link patterns), `finance.js` (money and scores), `scan.js` (scan → rank), `idealista-api.js` (official API) and `i18n.js` (EN/ES/PL/DE).
- `worker.js` is a Cloudflare Worker. It serves the site plus `/api/fetch`, which only reads allowed portals and rejects any query parameters or paths their robots.txt forbids, and `/api/fx` (USD→EUR).
- **Scan in the browser:** the "Scan listings" button.
- **Scan in GitHub Actions:** Actions → *Scan portals* → Run workflow. It runs the searches in `criteria.json` and writes `data/report.json` and `reports/latest.md`. It runs only when you start it. Add a `schedule:` line to `.github/workflows/scan.yml` for daily scans.

### Deploy to Cloudflare
Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick this repo. It deploys on every push, and the link is `spanish-housing-market.<your-subdomain>.workers.dev`.

### Develop
```
npm test             # parser, scan and translation tests (mocked pages)
npx wrangler@4 dev   # http://127.0.0.1:8787
```

## Data sources
- Asking prices and rents for city rows: idealista reports, November 2026.
- ITP / AJD: regional rates for 2026 (guiafiscal.es, Ministerio de Hacienda "Tributación autonómica 2026"). Personal reductions (young buyers, large families, main home) are **not** applied.
- Holiday-licence status is a summary. Always check with the town hall and the building's community.

All figures are estimates, not financial, tax or legal advice.
