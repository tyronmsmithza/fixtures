/* Fixtures Terminal — live data layer
   ─────────────────────────────────────
   Tries to enrich the curated EVENTS array with live data from:
   • jolpica-f1 (Ergast successor): api.jolpi.ca/ergast/f1 — F1 calendar + session times
   • TheSportsDB (free tier, key "3"): thesportsdb.com — next 5 fixtures per team

   Fails open: if any API is down, blocked, or returns garbage, the app
   just uses the curated list. State is cached in localStorage for 1 hour
   so repeated opens are instant.                                              */

(() => {
  const CACHE_KEY = 'fxt-live-v2';
  const CACHE_TTL = 60 * 60 * 1000; // 1 hour

  // --- Team/series IDs for TheSportsDB ---
  const TSDB = {
    liverpool: '133602',
    realMadrid: '133738',
    springboks: '135923'   // South Africa (national rugby)
  };

  // --- Season year helper ---
  const nowYear = () => new Date().getUTCFullYear();

  // --- Cache plumbing ---
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (Date.now() - o.at > CACHE_TTL) return null;
      return o.data;
    } catch { return null; }
  }
  function writeCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch {}
  }

  // --- Convert UTC ISO to SAST ISO (+02:00) ---
  function toSAST(utcIso) {
    const d = new Date(utcIso);
    if (isNaN(d)) return null;
    // Build "YYYY-MM-DDTHH:MM:00+02:00" in SAST
    const sast = new Date(d.getTime() + 2 * 3600 * 1000);
    const pad = n => String(n).padStart(2, '0');
    return `${sast.getUTCFullYear()}-${pad(sast.getUTCMonth() + 1)}-${pad(sast.getUTCDate())}T${pad(sast.getUTCHours())}:${pad(sast.getUTCMinutes())}:00+02:00`;
  }

  // --- F1 (jolpica-f1 / Ergast) -------------------------------------------------
  async function fetchF1(year) {
    const r = await fetch(`https://api.jolpi.ca/ergast/f1/${year}.json`);
    if (!r.ok) throw new Error('jolpica ' + r.status);
    const j = await r.json();
    const races = j?.MRData?.RaceTable?.Races || [];
    const events = [];
    const f1StdSess = (fp1, fp2, fp3, q, race) => [
      { nm: 'Practice 1', day: fp1[0], time: fp1[1] },
      { nm: 'Practice 2', day: fp2[0], time: fp2[1] },
      { nm: 'Practice 3', day: fp3[0], time: fp3[1] },
      { nm: 'Qualifying', day: q[0], time: q[1] },
      { nm: 'Race', day: race[0], time: race[1], key: true }
    ];
    const f1SprintSess = (fp1, sq, sp, q, race) => [
      { nm: 'Practice 1', day: fp1[0], time: fp1[1] },
      { nm: 'Sprint Qualifying', day: sq[0], time: sq[1] },
      { nm: 'Sprint', day: sp[0], time: sp[1] },
      { nm: 'Qualifying', day: q[0], time: q[1] },
      { nm: 'Race', day: race[0], time: race[1], key: true }
    ];
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayTime = (dateStr, timeStr) => {
      if (!dateStr || !timeStr) return null;
      const utc = new Date(`${dateStr}T${timeStr}`);
      const sast = new Date(utc.getTime() + 2 * 3600 * 1000);
      return [DAYS[sast.getUTCDay()], `${String(sast.getUTCHours()).padStart(2,'0')}:${String(sast.getUTCMinutes()).padStart(2,'0')}`];
    };
    races.forEach((r, idx) => {
      const dt = toSAST(`${r.date}T${r.time || '13:00:00Z'}`);
      if (!dt) return;
      const isSprint = !!r.Sprint;
      let sessions = null;
      if (isSprint && r.FirstPractice && r.SprintQualifying && r.Sprint && r.Qualifying) {
        sessions = f1SprintSess(
          dayTime(r.FirstPractice.date, r.FirstPractice.time),
          dayTime(r.SprintQualifying.date, r.SprintQualifying.time),
          dayTime(r.Sprint.date, r.Sprint.time),
          dayTime(r.Qualifying.date, r.Qualifying.time),
          dayTime(r.date, r.time)
        );
      } else if (r.FirstPractice && r.SecondPractice && r.ThirdPractice && r.Qualifying) {
        sessions = f1StdSess(
          dayTime(r.FirstPractice.date, r.FirstPractice.time),
          dayTime(r.SecondPractice.date, r.SecondPractice.time),
          dayTime(r.ThirdPractice.date, r.ThirdPractice.time),
          dayTime(r.Qualifying.date, r.Qualifying.time),
          dayTime(r.date, r.time)
        );
      }
      events.push({
        s: 'f1',
        comp: `Formula 1 · Round ${r.round}`,
        name: r.raceName,
        venue: `${r.Circuit.circuitName}, ${r.Circuit.Location.locality}`,
        dt,
        sessions,
        sprint: isSprint,
        _live: true
      });
    });
    return events;
  }

  // --- TheSportsDB — next 5 events for a team ---------------------------------
  async function fetchTSDB(teamId) {
    const r = await fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsnext.php?id=${teamId}`);
    if (!r.ok) throw new Error('tsdb ' + r.status);
    const j = await r.json();
    return (j?.events || []).map(e => {
      const dt = toSAST(`${e.dateEvent}T${(e.strTime || '15:00:00').replace(/\+00:00$/,'')}Z`);
      if (!dt) return null;
      const home = e.strHomeTeam || '', away = e.strAwayTeam || '';
      const name = `${home} v ${away}`;
      // Map league → competition label and sport bucket
      const lg = (e.strLeague || '').toLowerCase();
      let s = 'football', comp = e.strLeague || 'Match';
      if (lg.includes('rugby') || lg.includes('nations championship') || lg.includes('rugby championship')) {
        s = 'rugby'; comp = e.strLeague;
      } else if (lg.includes('premier league')) comp = 'Premier League';
      else if (lg.includes('la liga') || lg.includes('laliga')) comp = 'La Liga';
      else if (lg.includes('champions league')) comp = 'Champions League';
      return { s, comp, name, venue: e.strVenue || '', dt, _live: true };
    }).filter(Boolean);
  }

  // --- Orchestrator: fetch all, merge, cache ----------------------------------
  async function loadLive() {
    const cached = readCache();
    if (cached) return cached;

    const tasks = [
      fetchF1(nowYear()).catch(() => []),
      fetchF1(nowYear() + 1).catch(() => []),
      fetchTSDB(TSDB.liverpool).catch(() => []),
      fetchTSDB(TSDB.realMadrid).catch(() => []),
      fetchTSDB(TSDB.springboks).catch(() => [])
    ];
    const results = await Promise.all(tasks);
    const all = results.flat();
    const data = { events: all, at: Date.now() };
    writeCache(data);
    return data;
  }

  // --- Merge logic: live takes precedence by (sport, approximate date, name) ---
  function mergeInto(curated, live) {
    if (!live?.length) return curated;
    const sameEvent = (a, b) => {
      if (a.s !== b.s) return false;
      const ad = new Date(a.dt).toDateString();
      const bd = new Date(b.dt).toDateString();
      if (ad !== bd) return false;
      // name similarity — strip spaces and casefold
      const norm = x => (x || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 20);
      return norm(a.name) === norm(b.name) || norm(a.name).includes(norm(b.name).slice(0, 10)) || norm(b.name).includes(norm(a.name).slice(0, 10));
    };
    // Drop curated events that have a live match; keep everything else
    const kept = curated.filter(c => !live.some(l => sameEvent(c, l)));
    return [...kept, ...live];
  }

  // --- Public API -------------------------------------------------------------
  window.LiveData = {
    // raw live events (cached 1h); [] on any failure
    async load() {
      try { const d = await loadLive(); return d.events || []; } catch { return []; }
    },
    merge(curated, live) { return mergeInto(curated, live); },
    async enrich(events) {
      try {
        const live = await loadLive();
        return mergeInto(events, live.events);
      } catch (e) {
        console.warn('[live-data] falling back to curated:', e);
        return events;
      }
    },
    status() {
      const c = readCache();
      return c ? { cachedAt: new Date(c.at), count: c.events.length } : null;
    },
    clear() { localStorage.removeItem(CACHE_KEY); }
  };
})();
