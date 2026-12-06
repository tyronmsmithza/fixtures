# Fixtures data — `www/fixtures.json`

The app shows the copy of this file bundled in the APK straight away, then downloads
the latest version from
`https://raw.githubusercontent.com/tyronmsmithza/fixtures/main/www/fixtures.json`.
Editing this file on `main` updates every installed app — **no new APK needed**.

A weekly scheduled task refreshes it. Always run the validator before pushing:

```bash
node scripts/validate-fixtures.mjs
```

## File shape

```json
{
  "updated": "2026-12-06T13:30:00Z",   // ISO UTC — MUST increase on every update
  "events": [ { ...event }, ... ]       // sorted by dt
}
```

## Event fields

| field      | required | notes |
|------------|----------|-------|
| `s`        | yes | sport key — one of `rugby cricket f1 motogp cycling football golf olympics worlds tennis boxing events` |
| `comp`     | yes | competition / round, e.g. `"Premier League"`, `"Champions League · Round of 16"`. Text after `→` is hidden in the list (use it for end dates) |
| `name`     | yes | headline, e.g. `"Liverpool v Everton"` (home team first) |
| `venue`    | yes | stadium, city |
| `dt`       | yes | start in **SAST** with offset: `"2027-01-30T14:30:00+02:00"` |
| `tbc`      | no  | `true` when the time (or exact day) is provisional |
| `ends`     | no  | last day `"YYYY-MM-DD"` for multi-day events (needs `span: true`) |
| `span`     | no  | `true` for multi-day events (tournaments, Tests, Grand Tours, Games) |
| `dateTbc`  | no  | `true` when only the year is known (dt = rough placeholder) |
| `sessions` | no  | F1 / MotoGP: `[{"nm":"Qualifying","day":"Sat","time":"16:00","key":false}, ...]` (times SAST) |
| `sprint`   | no  | `true` for F1 sprint weekends |
| `stages`   | no  | Grand Tours: `[{"label":"Stage 1 · ...","time":"13:15"}, ...]` one per day |

## What Tyron follows (scope)

- **Football:** Premier League mainly — every Liverpool match (all comps) plus the big PL games
  (top-six clashes, derbies, title/top-four deciders); every Real Madrid match (all comps);
  big European games (Champions League knockouts, El Clásico, Madrid derby, other heavyweight clashes);
  big internationals (Nations League finals, AFCON, Euros/World Cup and qualifiers that matter).
- **Rugby:** every Springbok Test; big internationals (Six Nations, Rugby Championship, Bledisloe,
  Nations Championship, Rugby World Cup knockouts).
- **Cricket:** every Proteas men's match (Tests, ODIs, T20Is) and ICC events.
- **F1:** every race with full session times. **MotoGP:** every race weekend (Q / Sprint / Race).
- **Cycling:** Grand Tours, Monuments, Worlds.
- **Golf:** the four majors, Ryder/Presidents Cup, FedEx playoffs, LIV finale, DP World Tour Rolex events & SA events.
- **Tennis:** four Grand Slams (plus finals), Laver Cup, ATP & WTA Finals, Davis Cup Finals.
- **Boxing:** big fights only — world titles involving household names, undisputed/unification bouts.
- **Athletics & swimming:** ONLY the Olympics (every 4 years) and World Championships (every 2 years).
- **Big events:** other major global events — Super Bowl, NBA Finals, the Masters week, Olympics, etc.
