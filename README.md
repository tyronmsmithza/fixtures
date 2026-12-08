# Fixtures Terminal

Native Android app + PWA for upcoming sports fixtures in SAST.

- **Fixtures data:** `www/fixtures.json` — see [DATA.md](DATA.md). The app downloads the latest
  copy from GitHub on launch, so data updates need no new APK. A weekly scheduled task refreshes it.
- **Live feeds:** F1 calendar + sessions (jolpica-f1) and next fixtures for Liverpool, Real Madrid
  and the Springboks (TheSportsDB) are layered on top.
- **APK:** every push to `main` builds `fixtures-apk` in GitHub Actions (signed with the committed
  debug key so updates install over the previous version). Push a `v*` tag to also publish a Release.

---

## 📱 Installing on a phone

**Android** (native app):
1. On the phone, open the repo's **Releases** page in any browser
2. Tap `fixtures-v1.0.0.apk` to download
3. Open the APK — if Android asks, allow "Install unknown apps" for your browser
4. Tap Install. Done — "Fixtures" appears on the home screen with the gold F icon

**iPhone** (PWA — no app store needed):
1. Open `https://tyronmsmithza.github.io/fixtures/` in Safari
2. Share button → *Add to Home Screen*
3. Opens full-screen like a native app

**Sharing with your mates**: send them the Releases page URL (Android) or the
Pages URL (iPhone).

---

## 👋 Welcome flow & email updates

On first launch the app asks five quick questions, each with **Skip** and **Back**:
name & email → sports → big events → favourite teams & players (top 20 + "anyone else") →
email updates (daily / weekly / monthly / none). Anyone can redo it later from
**My interests (sliders button) → Your setup**.

- Choices are saved on the phone and shape the feed: ticked sports are favourites, unticked
  ones are tucked away, and fixtures involving a followed team or big event get a ★ and
  always show. Options live in `www/setup-options.json`; matching in `www/match.js`.
- Name, email and picks are saved to the `fixtures_users` list in the Know-It-All Firebase
  project (`know-it-all-5f931`), signed in as a guest. Each phone can only read and write
  its own entry (`firebase/database.rules.json`).
- `.github/workflows/digest.yml` runs at 06:30 SAST every day and sends each person their
  email (`scripts/digest/send-digest.mjs`): daily → today & tomorrow, weekly → Mondays,
  monthly → the 1st. Run it by hand from **Actions → Email digests → Run workflow**, with
  "test_to" set to your address for a single preview.

### One-time setup for emails
1. **Database rules** — Firebase console → know-it-all-5f931 → Realtime Database → Rules:
   paste `firebase/database.rules.json` and Publish. It contains the Know-It-All rules plus
   the new `fixtures_users` section; keep both in step if either app changes them.
2. **Service account** — Firebase console → Project settings → Service accounts →
   Generate new private key. Copy the whole JSON file into a repo secret named
   `FIREBASE_SERVICE_ACCOUNT` (Settings → Secrets and variables → Actions).
3. **Gmail** — with 2-Step Verification on, create an app password at
   myaccount.google.com/apppasswords. Add secrets `GMAIL_USER` (the address) and
   `GMAIL_APP_PASSWORD` (the 16 characters).

Until all three secrets exist the job runs and quietly sends nothing. People who reply
"stop" need to be switched off by hand (set their `freq` to `none` in the database).

## 🔄 Updating fixtures

- **Automatic** — F1 session times (jolpica-f1) + Liverpool / Real Madrid /
  Springboks fixtures (TheSportsDB) refresh every hour. You do nothing.
- **Manual** — for cricket, MotoGP, cycling, golf, tennis, Olympics, World
  Champs (no reliable free APIs), ask Claude to refresh, update `www/index.html`,
  commit, push. The web version redeploys in ~30 sec.
- **New APK release** — bump the version and push a new tag:
  ```bash
  git tag v1.0.1 && git push origin v1.0.1
  ```
  New APK appears in Releases ~2 min later. Users download and install over
  the old one.

---

## 🧩 Project structure

```
/
├── www/                 ← the web app (also deployed to GitHub Pages)
│   ├── index.html       ← main dashboard (EVENTS array lives here)
│   ├── live-data.js     ← API fetcher (jolpica-f1 + TheSportsDB)
│   ├── sw.js            ← service worker (offline cache)
│   ├── manifest.webmanifest
│   └── icons/
├── android/             ← native Android project (Capacitor-generated)
│   ├── app/
│   └── gradlew          ← local build: cd android && ./gradlew assembleDebug
├── .github/workflows/
│   └── android.yml      ← builds APK + deploys Pages on push
├── capacitor.config.json
└── package.json
```

## 🛠️ Local development (optional)

If you ever want to build the APK locally instead of waiting for CI:
```bash
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
# APK lands at: android/app/build/outputs/apk/debug/app-debug.apk
```
Requires: Node 22+, JDK 21, Android SDK (API 34+).

## 🐛 Troubleshooting

- **"App not installed" on phone** → You may have an older version with a
  different signing key. Uninstall the old app first.
- **White screen on launch** → First launch may take 1-2 seconds for the
  service worker to prime. Close and reopen.
- **F1 times look stale** → Open DevTools console: `LiveData.clear()` then
  reload to force a fresh fetch.
