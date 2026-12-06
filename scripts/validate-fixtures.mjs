// Validates www/fixtures.json — run before every push: node scripts/validate-fixtures.mjs
import fs from 'node:fs';
const file = new URL('../www/fixtures.json', import.meta.url);
const SPORTS = ['rugby','cricket','f1','motogp','cycling','football','golf','olympics','worlds','tennis','boxing','events'];
const errs = [];
let d;
try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('Invalid JSON:', e.message); process.exit(1); }
if (typeof d.updated !== 'string' || isNaN(new Date(d.updated))) errs.push('"updated" must be an ISO timestamp');
if (!Array.isArray(d.events) || !d.events.length) errs.push('"events" must be a non-empty array');
const seen = new Set();
(d.events || []).forEach((e, i) => {
  const where = `#${i} ${e && e.name}`;
  if (!SPORTS.includes(e.s)) errs.push(`${where}: unknown sport "${e.s}"`);
  for (const k of ['comp', 'name', 'venue', 'dt']) if (typeof e[k] !== 'string' || !e[k].trim()) errs.push(`${where}: missing ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+02:00$/.test(e.dt || '')) errs.push(`${where}: dt must look like 2027-01-30T14:30:00+02:00 (SAST)`);
  if (e.ends && !/^\d{4}-\d{2}-\d{2}$/.test(e.ends)) errs.push(`${where}: ends must be YYYY-MM-DD`);
  if (e.ends && !e.span) errs.push(`${where}: ends set but span not true`);
  if (e.ends && e.ends < (e.dt || '').slice(0, 10)) errs.push(`${where}: ends before start`);
  if (e.sessions && !Array.isArray(e.sessions)) errs.push(`${where}: sessions must be an array`);
  const key = `${e.s}|${(e.dt||'').slice(0,10)}|${(e.name||'').toLowerCase()}`;
  if (seen.has(key)) errs.push(`${where}: duplicate`);
  seen.add(key);
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log(`OK — ${d.events.length} events, updated ${d.updated}`);
