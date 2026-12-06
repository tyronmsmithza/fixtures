# Fixtures Terminal

Native Android app + Progressive Web App for live sports fixtures (SAST).
Covers Springboks, Proteas, F1, MotoGP, cycling, Liverpool, Real Madrid,
tennis majors, golf (PGA/LIV/DP World Tour), Olympics & World Championships.

Built as a Capacitor-wrapped web app — one codebase, two deliverables:
- **Android APK** — installs natively, offline-capable, no Play Store needed
- **Web PWA** — opens at the GitHub Pages URL, installable on iPhone

Live F1 session times auto-pull from jolpica-f1; Liverpool / Real Madrid /
Springboks fixtures pull from TheSportsDB. Everything else is curated.

---

## 🚀 First-time setup — push this to your GitHub

### 1. Create the repo
Go to https://github.com/new and create a public repo:
- **Owner**: `tyronmsmithza`
- **Name**: `fixtures`
- Leave it empty (no README, no .gitignore)

### 2. Push these files
From a terminal in the folder where you unzipped this bundle:
```bash
git init
git add .
git commit -m "Fixtures Terminal — initial"
git branch -M main
git remote add origin https://github.com/tyronmsmithza/fixtures.git
git push -u origin main
```

### 3. Turn on GitHub Pages
On GitHub: **Settings → Pages**. Source: **GitHub Actions**. That's it — the
workflow deploys the web app automatically on every push to `main`.

Web URL will be: `https://tyronmsmithza.github.io/fixtures/`

### 4. Build your first APK
Push a version tag:
```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions compiles the APK (~2 minutes), creates a Release, and attaches
the `.apk` file. Watch it at **Actions** tab, then find it under **Releases**.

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
