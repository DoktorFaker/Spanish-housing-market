// Reads the alert e-mails that idealista, pisos.com, milanuncios (and fotocasa, habitaclia…)
// send for your saved searches, and keeps their offers in data/saved.json for 30 days.
// The mailbox is opened READ-ONLY: nothing is marked as read, moved or deleted.
// Secrets (GitHub → Settings → Secrets and variables → Actions):
//   IMAP_HOST (e.g. imap.gmail.com), IMAP_USER (your address), IMAP_PASSWORD (an app password).
// Optional: IMAP_FOLDER (default INBOX), ALERT_DAYS (default 7).
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { extractOffers, saveOffers, unwrapLinks } from "./extract.mjs";

const { IMAP_HOST, IMAP_USER, IMAP_PASSWORD } = process.env;
const FOLDER = process.env.IMAP_FOLDER || "INBOX";
const DAYS = +(process.env.ALERT_DAYS || 7);
const SENDERS = ["idealista.com", "pisos.com", "milanuncios.com", "fotocasa.es", "habitaclia.com", "yaencontre.com", "kyero.com", "thinkspain.com", "badi.com", "fincasrusticas.org"];

if (!IMAP_HOST || !IMAP_USER || !IMAP_PASSWORD) {
  console.log("Alert e-mails are not set up: add the IMAP_HOST, IMAP_USER and IMAP_PASSWORD secrets.");
  process.exit(0);
}

const client = new ImapFlow({ host: IMAP_HOST, port: 993, secure: true, auth: { user: IMAP_USER, pass: IMAP_PASSWORD }, logger: false });
await client.connect();
const lock = await client.getMailboxLock(FOLDER, { readOnly: true });
const all = [];
try {
  const since = new Date(Date.now() - DAYS * 864e5);
  const uids = new Set();
  for (const domain of SENDERS) for (const uid of (await client.search({ since, from: domain }, { uid: true })) || []) uids.add(uid);
  console.log(`${uids.size} alert e-mails since ${since.toISOString().slice(0, 10)}`);
  if (uids.size) {
    // BODY.PEEK: reading the source does not mark the e-mail as read
    for await (const msg of client.fetch([...uids], { source: true }, { uid: true })) {
      const mail = await simpleParser(msg.source);
      const from = (mail.from && mail.from.value[0] && mail.from.value[0].address) || "";
      const html = unwrapLinks(mail.html || (mail.textAsHtml || ""));
      const r = extractOffers(html, { from, source: "alert" });
      console.log(`${from} – ${(mail.subject || "").slice(0, 60)}: ${r.offers.length} offers`);
      all.push(...r.offers);
    }
  }
} finally {
  lock.release();
  await client.logout();
}
console.log(`saved.json: ${await saveOffers(all)} offers`);
