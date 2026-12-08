/* Fixtures — matching a person's setup (big events, teams, players, free-text names)
   against fixtures. Shared by the app (browser) and the email job (Node), so both
   always agree on what someone follows.                                          */
(function (root) {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // turn the saved setup into fast matchers
  function compile(opts, setup) {
    setup = setup || {};
    const majorsById = Object.fromEntries((opts.majors || []).map(m => [m.id, m]));
    const topById = Object.fromEntries((opts.top || []).map(t => [t.id, t]));
    const majors = (setup.majors || []).map(id => majorsById[id]).filter(Boolean)
      .map(m => ({ s: m.s, re: new RegExp(m.re, 'i') }));
    const follows = [];
    (setup.follows || []).forEach(id => {
      const t = topById[id]; if (!t || !t.terms || !t.terms.length) return;
      follows.push({ s: t.s, re: new RegExp('\\b(' + t.terms.map(x => esc(norm(x))).join('|') + ')\\b') });
    });
    // free-text extras: "Sharks, Bulls, Kaizer Chiefs" → any sport
    String(setup.other || '').split(/[,;\n]+/).map(x => norm(x).trim()).filter(x => x.length >= 3)
      .forEach(x => follows.push({ s: null, re: new RegExp('\\b' + esc(x) + '\\b') }));
    return { majors, follows };
  }

  // { major, follow } for one event
  function test(e, c) {
    if (!c) return { major: false, follow: false };
    const hay = norm(e.name + ' ' + e.comp);
    const major = c.majors.some(m => m.s === e.s && m.re.test(e.comp + ' ' + e.name));
    const follow = c.follows.some(f => (!f.s || f.s === e.s) && f.re.test(hay));
    return { major, follow };
  }

  root.FxMatch = { compile, test, norm };
})(typeof window !== 'undefined' ? window : globalThis);
