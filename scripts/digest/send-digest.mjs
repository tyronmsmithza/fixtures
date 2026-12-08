// Fixtures — email digest job.
// Runs every morning at 06:30 SAST from .github/workflows/digest.yml.
//   daily   → every day: today + tomorrow
//   weekly  → Mondays: the next 7 days
//   monthly → 1st of the month: the next 30 days
// Each person gets only the sports, big events and teams they picked in the app's
// welcome flow (same matching as the app: www/match.js + www/setup-options.json).
//
// Needs three repository secrets (Settings → Secrets and variables → Actions):
//   FIREBASE_SERVICE_ACCOUNT  the JSON key of a Firebase service account (know-it-all-5f931)
//   GMAIL_USER                the Gmail address the emails come from
//   GMAIL_APP_PASSWORD        a Google "app password" for that address
// Options: --dry (print, send nothing) · env FORCE=1 (send everyone now, whatever the day)
//          env TEST_TO=you@x.com (send one preview to that address only)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WWW = path.join(HERE, '..', '..', 'www');
const DRY = process.argv.includes('--dry');
const FORCE = process.env.FORCE === '1' || process.env.FORCE === 'true';
const TEST_TO = (process.env.TEST_TO || '').trim();
const DB_URL = 'https://know-it-all-5f931-default-rtdb.europe-west1.firebasedatabase.app';
const APP_LINK = 'https://github.com/tyronmsmithza/fixtures/releases/latest';

await import(pathToFileURL(path.join(WWW, 'match.js')).href);            // sets globalThis.FxMatch
const { FxMatch } = globalThis;
const OPTS = JSON.parse(fs.readFileSync(path.join(WWW, 'setup-options.json'), 'utf8'));
const DATA = JSON.parse(fs.readFileSync(path.join(WWW, 'fixtures.json'), 'utf8'));

const SPORTS = {
  rugby: ['Rugby', '#34c48f'], cricket: ['Cricket', '#5aa9ff'], f1: ['F1', '#ff5a5f'], motogp: ['MotoGP', '#b77cff'],
  cycling: ['Cycling', '#e0b400'], football: ['Football', '#5fb52f'], golf: ['Golf', '#e08a40'], olympics: ['Olympics', '#2bb5cf'],
  worlds: ['World Champs', '#e2559c'], tennis: ['Tennis', '#9bbd12'], boxing: ['Boxing', '#ff7a2a'], events: ['Big Events', '#6b7a99']
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- SAST clock helpers (SAST = UTC+2, no daylight saving) ----
const SAST = 2 * 3600e3;
const sast = ms => new Date(ms + SAST);                       // read with getUTC*()
const sastMidnight = ms => { const d = sast(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - SAST; };
const fmtDay = ms => { const d = sast(ms); return `${DAY[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const fmtTime = ms => { const d = sast(ms); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const endsMs = e => e.ends ? Date.parse(e.ends + 'T23:59:59+02:00') : Date.parse(e.dt);

const NOW = Date.now();
const today = sast(NOW);
const isMonday = today.getUTCDay() === 1, isFirst = today.getUTCDate() === 1;
const DAY_MS = 86400e3;
const WINDOWS = {
  daily:   { due: true,     to: sastMidnight(NOW) + 2 * DAY_MS - 1,  cap: 30,  label: () => `Today & tomorrow · ${fmtDay(NOW)}` },
  weekly:  { due: isMonday, to: sastMidnight(NOW) + 7 * DAY_MS - 1,  cap: 60,  label: w => `Your week · ${fmtDay(NOW)} – ${fmtDay(w.to)}` },
  monthly: { due: isFirst,  to: sastMidnight(NOW) + 30 * DAY_MS - 1, cap: 120, label: () => `Your month · ${MONTH[today.getUTCMonth()]} ${today.getUTCFullYear()}` }
};

const EVENTS = (DATA.events || []).filter(e => e && e.dt && SPORTS[e.s] && !e.dateTbc).map(e => ({ ...e, ts: Date.parse(e.dt) }));

function pick(user, freq) {
  const w = WINDOWS[freq];
  const from = sastMidnight(NOW);
  const sports = new Set(user.sports || []);
  const c = FxMatch.compile(OPTS, user);
  const anyPicks = sports.size || (user.majors || []).length || (user.follows || []).length || (user.other || '').trim();
  const out = [];
  for (const e of EVENTS) {
    const starts = e.ts >= from && e.ts <= w.to;
    const running = e.span && e.ts < from && endsMs(e) >= from;
    if (!starts && !running) continue;
    const m = FxMatch.test(e, c);
    if (anyPicks && !sports.has(e.s) && !m.major && !m.follow) continue;
    out.push({ ...e, star: m.follow || m.major, running: !starts });
  }
  out.sort((a, b) => (a.running - b.running) || (a.ts - b.ts));
  return out.slice(0, w.cap);
}

function render(user, freq, evs) {
  const w = WINDOWS[freq];
  const first = (user.name || '').trim().split(/\s+/)[0];
  const running = evs.filter(e => e.running), upcoming = evs.filter(e => !e.running);
  const row = e => {
    const [lab, col] = SPORTS[e.s];
    const time = e.running ? 'On now' : e.span ? 'Starts ' + fmtTime(e.ts) : (e.tbc ? 'TBC' : fmtTime(e.ts));
    const comp = String(e.comp).replace(/\s*→.*$/, '');
    return `<tr><td style="padding:10px 12px 10px 0;vertical-align:top;font:600 14px/1.3 Menlo,Consolas,monospace;color:#111;white-space:nowrap">${esc(time)}</td>
      <td style="padding:10px 0;vertical-align:top;border-bottom:1px solid #eee">
        <span style="display:inline-block;font:700 10px/1 Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:${col};padding:4px 6px;border-radius:4px">${esc(lab)}</span>
        <span style="font:12px Arial,sans-serif;color:#777;margin-left:6px">${esc(comp)}</span>
        <div style="font:600 16px/1.3 Arial,sans-serif;color:#111;margin-top:4px">${e.star ? '<span style="color:#d99a1f">★</span> ' : ''}${esc(e.name)}</div>
        <div style="font:13px Arial,sans-serif;color:#777;margin-top:2px">${esc(e.venue || '')}${e.ends ? ' · until ' + esc(fmtDay(endsMs(e))) : ''}</div>
      </td></tr>`;
  };
  let body = '';
  if (running.length) body += `<tr><td colspan="2" style="padding:18px 0 4px;font:700 13px Arial,sans-serif;color:#0b8a54;text-transform:uppercase;letter-spacing:.08em">Happening now</td></tr>` + running.map(row).join('');
  let day = '';
  for (const e of upcoming) {
    const d = fmtDay(e.ts);
    if (d !== day) { day = d; body += `<tr><td colspan="2" style="padding:18px 0 4px;font:700 13px Arial,sans-serif;color:#b37400;text-transform:uppercase;letter-spacing:.08em">${esc(d)}</td></tr>`; }
    body += row(e);
  }
  const html = `<!doctype html><html><body style="margin:0;background:#f4f5f7">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7"><tr><td align="center" style="padding:20px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden">
    <tr><td style="background:#0a0d14;padding:20px 22px">
      <div style="font:700 12px Arial,sans-serif;letter-spacing:.16em;color:#f0b54a;text-transform:uppercase">Fixtures</div>
      <div style="font:700 22px/1.25 Arial,sans-serif;color:#fff;margin-top:6px">${esc(w.label(w))}</div>
      <div style="font:14px Arial,sans-serif;color:#9aa6bd;margin-top:4px">${first ? 'Hi ' + esc(first) + ' — h' : 'H'}ere’s what’s coming up in your sports. All times SAST.</div>
    </td></tr>
    <tr><td style="padding:4px 22px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table></td></tr>
    <tr><td style="padding:16px 22px 22px;background:#fafafa;font:12.5px/1.5 Arial,sans-serif;color:#888">
      ★ = a team or big event you follow. Kick-off times firm up closer to each event.<br>
      You get this ${esc(freq)} because you chose it in the Fixtures app. To change or stop it, open the app → My interests → Your setup, or just reply “stop”.<br>
      <a href="${APP_LINK}" style="color:#b37400">Get the Fixtures app</a>
    </td></tr>
  </table></td></tr></table></body></html>`;
  const text = [`${w.label(w)} — all times SAST`, '']
    .concat(evs.map(e => `${e.running ? 'On now' : fmtDay(e.ts) + ' ' + (e.span ? fmtTime(e.ts) : e.tbc ? 'TBC' : fmtTime(e.ts))}  ${e.star ? '★ ' : ''}${e.name} — ${String(e.comp).replace(/\s*→.*$/, '')} (${SPORTS[e.s][0]})`))
    .concat(['', `To change or stop these emails, open Fixtures → My interests → Your setup, or reply "stop".`, APP_LINK]).join('\n');
  const subject = freq === 'daily' ? `Your fixtures today & tomorrow · ${fmtDay(NOW)}`
    : freq === 'weekly' ? `Your week in sport · ${fmtDay(NOW)} – ${fmtDay(w.to)}`
    : `Your month in sport · ${MONTH[today.getUTCMonth()]}`;
  return { subject, html, text };
}

// ---- load sign-ups ----
const { GMAIL_USER, GMAIL_APP_PASSWORD, FIREBASE_SERVICE_ACCOUNT, DRY_USERS } = process.env;
let users, admin = null;
if (DRY && DRY_USERS) {
  users = JSON.parse(fs.readFileSync(DRY_USERS, 'utf8'));          // local test: a JSON file of sign-ups
} else {
  if (!FIREBASE_SERVICE_ACCOUNT) { console.log('No FIREBASE_SERVICE_ACCOUNT secret yet — nothing to do.'); process.exit(0); }
  if (!DRY && (!GMAIL_USER || !GMAIL_APP_PASSWORD)) { console.log('No GMAIL_USER / GMAIL_APP_PASSWORD secrets yet — nothing to send.'); process.exit(0); }
  admin = (await import('firebase-admin')).default;
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)), databaseURL: DB_URL });
  users = (await admin.database().ref('fixtures_users').get()).val() || {};
}
const byEmail = new Map();
Object.entries(users).forEach(([uid, u]) => {
  if (!u || !u.email) return;
  const k = String(u.email).trim().toLowerCase();
  const prev = byEmail.get(k);
  if (!prev || (u.updated || 0) > (prev.updated || 0)) byEmail.set(k, { ...u, uid });   // newest setup per email wins
});
console.log(`${byEmail.size} sign-up(s) · today ${fmtDay(NOW)} SAST · Monday=${isMonday} 1st=${isFirst}${FORCE ? ' · FORCE' : ''}${TEST_TO ? ' · TEST_TO' : ''}`);

let jobs = [];
if (TEST_TO) {
  const u = byEmail.get(TEST_TO.toLowerCase()) || { name: '', email: TEST_TO, freq: 'weekly' };
  jobs.push({ to: TEST_TO, user: u, freq: u.freq && u.freq !== 'none' ? u.freq : 'weekly' });
} else {
  for (const u of byEmail.values()) {
    const f = u.freq;
    if (!WINDOWS[f]) continue;                       // 'none' or unknown
    if (!FORCE && !WINDOWS[f].due) continue;
    jobs.push({ to: u.email, user: u, freq: f });
  }
}

let mailer = null;
if (!DRY) {
  const nodemailer = (await import('nodemailer')).default;
  mailer = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
}
let sent = 0, skipped = 0, failed = 0;
for (const j of jobs) {
  const evs = pick(j.user, j.freq);
  if (!evs.length) { skipped++; console.log(`skip ${j.freq} — nothing coming up for ${j.to.replace(/(.).*@/, '$1***@')}`); continue; }
  const m = render(j.user, j.freq, evs);
  if (DRY) { console.log(`\n=== DRY ${j.freq} → ${j.to}\n${m.subject}\n${m.text}`); sent++; continue; }
  try {
    await mailer.sendMail({
      from: `"Fixtures" <${GMAIL_USER}>`, to: j.to, subject: m.subject, text: m.text, html: m.html,
      headers: { 'List-Unsubscribe': `<mailto:${GMAIL_USER}?subject=stop>` }
    });
    sent++; console.log(`sent ${j.freq} (${evs.length} fixtures) → ${j.to.replace(/(.).*@/, '$1***@')}`);
    await new Promise(r => setTimeout(r, 1500));      // stay well inside Gmail's sending limits
  } catch (e) { failed++; console.error(`FAILED → ${j.to.replace(/(.).*@/, '$1***@')}: ${e.message}`); }
}
console.log(`done · sent ${sent} · nothing-to-send ${skipped} · failed ${failed}`);
if (admin) await admin.app().delete();
if (failed && !sent) process.exit(1);
