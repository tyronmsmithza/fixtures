/* Fixtures — welcome flow (first launch) + email sign-up sync.
   Five steps, each with Skip: you · sports · big events · teams & players · email updates.
   Choices are saved on the phone (P.setup in the interest profile) and shape the feed:
   ticked sports are favourites, unticked ones are tucked away unless a followed team
   or big event is involved. Name, email and email-update choice are also saved to the
   app's Firebase database so the daily email job (scripts/digest) can send updates.

   Uses globals from the main script in index.html: P, FAV, HARD, SPORTS, EVENTS,
   keepEvent, saveProfile, renderAll, toast. Matching lives in match.js (FxMatch).   */
(function () {
  const FB_CFG = {
    apiKey: 'AIzaSyDHCmQQLWoTxcQdKkWXvuICcX8NHXHvO8o',
    authDomain: 'know-it-all-5f931.firebaseapp.com',
    databaseURL: 'https://know-it-all-5f931-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'know-it-all-5f931',
    messagingSenderId: '107990738112',
    appId: '1:107990738112:web:565eb97cf63a512a99b925'
  };
  const TUCKED = -4;            // unticked sport: hidden unless a followed team / big event lifts it
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const FREQS = [
    ['daily',   'Daily',   'Every morning at 06:30 — what’s on today and tomorrow'],
    ['weekly',  'Weekly',  'Monday at 06:30 — your week ahead'],
    ['monthly', 'Monthly', '1st of the month at 06:30 — your month ahead'],
    ['none',    'No emails', 'Just use the app']
  ];
  const STEPS = ['you', 'sports', 'majors', 'teams', 'email'];

  let OPTS = { majors: [], top: [] };
  let COMPILED = null;
  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function loadOpts() {
    try { const r = await fetch('setup-options.json', { cache: 'no-cache' }); if (r.ok) OPTS = await r.json(); } catch {}
  }
  function recompile() { COMPILED = (P.setup && window.FxMatch) ? FxMatch.compile(OPTS, P.setup) : null; }

  // extra interest for one event from the welcome setup (read by interest() in index.html)
  window.setupBoost = function (e) {
    if (!COMPILED) return { b: 0, fav: false };
    const r = FxMatch.test(e, COMPILED);
    const b = (r.follow ? FAV + 1 : 0) + (r.major ? FAV : 0);
    return { b, fav: b > 0 };
  };

  /* ---------------- the flow ---------------- */
  let D = null, step = 0, root = null, editing = false;

  function draftFrom(s) {
    s = s || {};
    return {
      name: s.name || '', email: s.email || '',
      sports: new Set(s.sports || []), majors: new Set(s.majors || []),
      follows: new Set(s.follows || []), other: s.other || '', freq: s.freq || ''
    };
  }

  function open(edit) {
    if (root) return;
    editing = !!edit; D = draftFrom(edit ? P.setup : null); step = 0;
    root = document.createElement('div');
    root.className = 'ob'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Set up Fixtures');
    document.body.appendChild(root); document.body.classList.add('ob-lock');
    requestAnimationFrame(() => root.classList.add('on'));
    render();
  }
  function close() {
    if (!root) return;
    const r = root; root = null; r.classList.remove('on'); document.body.classList.remove('ob-lock');
    setTimeout(() => r.remove(), 220);
  }

  function counts() { const c = {}; EVENTS.forEach(e => { if (keepEvent(e)) c[e.s] = (c[e.s] || 0) + 1; }); return c; }

  function render() {
    const id = STEPS[step], last = step === STEPS.length - 1;
    const dots = STEPS.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'cur' : ''}"></i>`).join('');
    root.innerHTML = `
      <div class="ob-top">
        <div class="ob-prog" aria-label="Step ${step + 1} of ${STEPS.length}">${dots}</div>
        <button class="ob-skip" data-k="skip">Skip</button>
      </div>
      <div class="ob-body" id="obBody">${body(id)}</div>
      <div class="ob-err" id="obErr" role="alert"></div>
      <div class="ob-bar">
        ${step > 0 ? '<button class="ob-back" data-k="back">Back</button>' : '<span></span>'}
        <button class="ob-next" data-k="next">${last ? (editing ? 'Save' : 'Finish') : 'Next'}</button>
      </div>`;
    bind(id);
    root.querySelector('#obBody').scrollTop = 0;
    const f = root.querySelector('input'); if (f && id === 'you' && !editing) setTimeout(() => f.focus(), 250);
  }

  function body(id) {
    if (id === 'you') return `
      <div class="ob-eye">${editing ? 'Your setup' : 'Welcome to Fixtures'}</div>
      <h1>${editing ? 'Your details' : 'Let’s set up your feed'}</h1>
      <p class="ob-lead">${editing ? 'Change anything, or skip a step to keep it as it is.' : 'Five quick steps so the app shows what you care about. You can skip any of them.'}</p>
      <label class="ob-field"><span>Your name</span><input id="obName" type="text" autocomplete="given-name" maxlength="60" placeholder="e.g. Tyron" value="${escH(D.name)}"></label>
      <label class="ob-field"><span>Email</span><input id="obEmail" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="you@example.com" value="${escH(D.email)}"></label>
      <p class="ob-note">Your email is only used for the fixture emails you choose in the last step. It isn’t shared with anyone.</p>`;

    if (id === 'sports') {
      const c = counts();
      const tiles = Object.keys(SPORTS).map(k => {
        const on = D.sports.has(k), n = c[k] || 0;
        return `<button class="ob-tile${on ? ' on' : ''}" data-sport="${k}" aria-pressed="${on}" style="--sc:${SPORTS[k].color}">
          <span class="dot"></span><b>${SPORTS[k].label}</b><small>${n ? n + ' coming up' : 'none listed yet'}</small><span class="tick">✓</span></button>`;
      }).join('');
      return `
        <div class="ob-eye">Step 2 · Sports</div>
        <h1>Which sports do you follow?</h1>
        <p class="ob-lead">Tick all that apply. The rest get tucked away, but you can still see them.</p>
        <div class="ob-tools"><button class="ob-link" data-k="allSports">${D.sports.size === Object.keys(SPORTS).length ? 'Clear all' : 'Select all'}</button></div>
        <div class="ob-grid">${tiles}</div>`;
    }

    if (id === 'majors') {
      const order = Object.keys(SPORTS);
      const picked = order.filter(k => D.sports.has(k)), rest = order.filter(k => !D.sports.has(k));
      const group = k => {
        const ms = OPTS.majors.filter(m => m.s === k); if (!ms.length) return '';
        return `<div class="ob-grp"><div class="ob-gh" style="--sc:${SPORTS[k].color}"><i></i>${SPORTS[k].label}</div>
          <div class="ob-chips">${ms.map(m => chip('major', m.id, m.label, D.majors.has(m.id))).join('')}</div></div>`;
      };
      return `
        <div class="ob-eye">Step 3 · Big events</div>
        <h1>Which big events do you care about?</h1>
        <p class="ob-lead">Their fixtures get a ★ and always show up, even in sports you didn’t tick.</p>
        ${picked.map(group).join('')}
        ${rest.length && picked.length ? '<div class="ob-sub">Other sports</div>' : ''}
        ${rest.map(group).join('')}`;
    }

    if (id === 'teams') {
      const teams = OPTS.top.filter(t => t.kind === 'team'), players = OPTS.top.filter(t => t.kind !== 'team');
      const bubbles = list => list.map(t => chip('follow', t.id, t.label, D.follows.has(t.id), SPORTS[t.s] && SPORTS[t.s].color)).join('');
      return `
        <div class="ob-eye">Step 4 · Teams & players</div>
        <h1>Who are your favourites?</h1>
        <p class="ob-lead">Tap any you support. Their fixtures get a ★ and go to the top of your feed.</p>
        <div class="ob-sub">Teams</div><div class="ob-chips">${bubbles(teams)}</div>
        <div class="ob-sub">Players</div><div class="ob-chips">${bubbles(players)}</div>
        <label class="ob-field" style="margin-top:18px"><span>Anyone else?</span>
          <input id="obOther" type="text" maxlength="300" placeholder="e.g. Sharks, Bulls, Kaizer Chiefs" value="${escH(D.other)}"></label>
        <p class="ob-note">Separate names with commas. They’re starred whenever they appear in the schedule.</p>`;
    }

    // email
    const needEmail = D.freq && D.freq !== 'none' && !EMAIL_RE.test(D.email);
    return `
      <div class="ob-eye">Step 5 · Email updates</div>
      <h1>Want your fixtures by email?</h1>
      <p class="ob-lead">${D.name ? escH(D.name.split(' ')[0]) + ', we' : 'We'}’ll send only the sports, events and teams you picked.</p>
      <div class="ob-freqs" role="radiogroup">
        ${FREQS.map(([k, t, d]) => `<button class="ob-freq${D.freq === k ? ' on' : ''}" role="radio" aria-checked="${D.freq === k}" data-freq="${k}">
          <span class="rad"></span><span><b>${t}</b><small>${d}</small></span></button>`).join('')}
      </div>
      <div id="obEmailBox" ${needEmail ? '' : 'hidden'}>
        <label class="ob-field"><span>Email for your updates</span><input id="obEmail2" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="you@example.com" value="${escH(D.email)}"></label>
      </div>
      <p class="ob-note">Change or stop these any time: tap the sliders button (top right) → Your setup.</p>`;
  }

  function chip(kind, id, label, on, color) {
    return `<button class="ob-chip${on ? ' on' : ''}" data-${kind}="${id}" aria-pressed="${on}"${color ? ` style="--sc:${color}"` : ''}>${color ? '<i></i>' : ''}${escH(label)}</button>`;
  }

  function err(msg) { const e = root.querySelector('#obErr'); e.textContent = msg || ''; e.classList.toggle('on', !!msg); }

  function bind(id) {
    const toggle = (set, key, el) => { set.has(key) ? set.delete(key) : set.add(key); el.classList.toggle('on'); el.setAttribute('aria-pressed', set.has(key)); };
    root.querySelectorAll('[data-sport]').forEach(b => b.onclick = () => { toggle(D.sports, b.dataset.sport, b); syncAllBtn(); });
    root.querySelectorAll('[data-major]').forEach(b => b.onclick = () => toggle(D.majors, b.dataset.major, b));
    root.querySelectorAll('[data-follow]').forEach(b => b.onclick = () => toggle(D.follows, b.dataset.follow, b));
    root.querySelectorAll('[data-freq]').forEach(b => b.onclick = () => {
      D.freq = b.dataset.freq;
      root.querySelectorAll('[data-freq]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
      const box = root.querySelector('#obEmailBox');
      const need = D.freq !== 'none' && !EMAIL_RE.test(D.email);
      box.hidden = !need; if (need) setTimeout(() => box.querySelector('input').focus(), 50);
      err('');
    });
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'allSports') {
        const all = Object.keys(SPORTS), full = D.sports.size === all.length;
        D.sports = new Set(full ? [] : all); render(); return;
      }
      if (k === 'back') { readInputs(); step--; render(); return; }
      if (k === 'skip') { skipStep(id); return; }
      if (k === 'next') { if (!readInputs(true)) return; advance(); }
    });
    root.querySelectorAll('input').forEach(i => i.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); root.querySelector('[data-k="next"]').click(); }
    }));
    function syncAllBtn() { const a = root.querySelector('[data-k="allSports"]'); if (a) a.textContent = D.sports.size === Object.keys(SPORTS).length ? 'Clear all' : 'Select all'; }
  }

  // read text fields; with check=true, validate before moving on
  function readInputs(check) {
    const v = sel => { const el = root.querySelector(sel); return el ? el.value.trim() : null; };
    const id = STEPS[step];
    if (id === 'you') {
      const name = v('#obName'), email = v('#obEmail');
      if (check && email && !EMAIL_RE.test(email)) { err('That email doesn’t look right. Fix it, or clear it to carry on.'); return false; }
      D.name = name; D.email = email;
    }
    if (id === 'teams') D.other = v('#obOther') || '';
    if (id === 'email') {
      const e2 = v('#obEmail2');
      if (e2 !== null && !root.querySelector('#obEmailBox').hidden) {
        if (check && !EMAIL_RE.test(e2)) { err('Add a valid email so we know where to send your updates — or pick “No emails”.'); return false; }
        D.email = e2;
      }
      if (check && !D.freq) D.freq = 'none';
    }
    err(''); return true;
  }

  function skipStep(id) {
    // Skip = leave this step's answers as they were before the flow opened
    const prev = draftFrom(editing ? P.setup : null);
    if (id === 'you') { D.name = prev.name; D.email = prev.email; }
    if (id === 'sports') D.sports = prev.sports;
    if (id === 'majors') D.majors = prev.majors;
    if (id === 'teams') { D.follows = prev.follows; D.other = prev.other; }
    if (id === 'email') D.freq = prev.freq || 'none';
    advance();
  }

  function advance() {
    if (step < STEPS.length - 1) { step++; render(); return; }
    finish();
  }

  function finish() {
    const before = P.setup || {};
    const s = {
      done: true, at: Date.now(),
      name: D.name || '', email: D.email || '',
      sports: [...D.sports], majors: [...D.majors], follows: [...D.follows],
      other: D.other || '', freq: D.freq || 'none',
      uid: before.uid || null, synced: false
    };
    applySports(s, before);
    P.setup = s;
    saveProfile(); recompile(); close(); renderAll();
    const first = s.name ? s.name.split(' ')[0] : '';
    toast(editing ? 'Setup saved' : (first ? `You’re all set, ${escH(first)}` : 'You’re all set') +
      (s.freq !== 'none' && s.email ? ` · ${s.freq} emails on` : ''));
    sync();
  }

  // ticked sports → favourites; unticked → tucked away; players lift their sport
  function applySports(s, before) {
    const was = new Set(before.sports || []);
    if (s.sports.length) {
      Object.keys(SPORTS).forEach(k => {
        const cur = P.sports[k] || 0;
        if (s.sports.includes(k)) P.sports[k] = Math.max(FAV, cur <= HARD ? 0 : cur);
        else if (cur > HARD && (cur > TUCKED || was.has(k))) P.sports[k] = TUCKED;
        P.asked['s:' + k] = Date.now();
      });
    }
    const top = Object.fromEntries(OPTS.top.map(t => [t.id, t]));
    s.follows.forEach(id => {
      const t = top[id]; if (!t || !SPORTS[t.s]) return;
      const cur = P.sports[t.s] || 0;
      if (cur > HARD) P.sports[t.s] = Math.max(cur === TUCKED ? 0 : cur, t.kind === 'player' ? 2 : 1);
    });
  }

  /* ---------------- sync to Firebase (for the email job) ---------------- */
  let fbP = null;
  function loadScript(src) {
    return new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(el); });
  }
  function fb() {
    if (fbP) return fbP;
    fbP = (async () => {
      if (!window.firebase || !firebase.database) {
        if (!window.firebase) await loadScript('vendor/firebase/firebase-app-compat.js');
        if (!firebase.auth) await loadScript('vendor/firebase/firebase-auth-compat.js');
        if (!firebase.database) await loadScript('vendor/firebase/firebase-database-compat.js');
      }
      const app = firebase.apps.find(a => a.name === 'fixtures') || firebase.initializeApp(FB_CFG, 'fixtures');
      const auth = app.auth();
      // wait for a saved guest session to come back before making a new one
      let user = await new Promise(res => { const off = auth.onAuthStateChanged(u => { off(); res(u); }); });
      if (!user) user = (await auth.signInAnonymously()).user;
      return { db: app.database(), uid: user.uid, stamp: firebase.database.ServerValue.TIMESTAMP };
    })();
    fbP.catch(() => { fbP = null; });
    return fbP;
  }

  async function sync() {
    const s = P.setup; if (!s || s.synced) return;
    const hasEmail = EMAIL_RE.test(s.email || '');
    if (!hasEmail && !s.uid) { s.synced = true; saveProfile(); return; }   // nothing to store
    try {
      const { db, uid, stamp } = await fb();
      const ref = db.ref('fixtures_users/' + uid);
      if (!hasEmail) await ref.remove();
      else await ref.set({
        v: 1, name: (s.name || '').slice(0, 60), email: s.email, freq: s.freq || 'none',
        sports: s.sports, majors: s.majors, follows: s.follows, other: (s.other || '').slice(0, 300),
        app: (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) ? 'android' : 'web',
        updated: stamp
      });
      s.uid = uid; s.synced = true; saveProfile();
    } catch (e) {
      console.warn('[welcome] sync failed, will retry next launch', e);
    }
  }

  window.Welcome = {
    async init() {
      await loadOpts(); recompile();
      if (P.setup) renderAll();
      if (!P.setup || !P.setup.done) open(false);
      else if (!P.setup.synced) setTimeout(sync, 2500);
    },
    open: () => open(true),
    summary() {
      const s = P.setup; if (!s || !s.done) return null;
      const f = FREQS.find(x => x[0] === s.freq);
      return { name: s.name, email: s.email, freq: f ? f[1] : 'No emails', on: s.freq !== 'none' && !!s.email,
        picks: s.sports.length + s.majors.length + s.follows.length + (s.other ? s.other.split(',').filter(x => x.trim()).length : 0) };
    }
  };
})();
