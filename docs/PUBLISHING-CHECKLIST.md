# VaultFind — App Publishing Pack (ready except store accounts)

Brand (test name): **VaultFind — Never Uploaded. Always Findable.**
Product: Secure Document Intelligence · Bundle `com.saurabhjaju.docintelligence` · v1.0.0
Live PWA: https://secure-doc-intelligence-console.netlify.app · Privacy: /privacy.html

## Ready now (verified 14 Dec 2026)
- [x] Capacitor iOS + Android projects, categories, upload/download originals
- [x] Android: NO INTERNET permission, allowBackup=false
- [x] iOS: PrivacyInfo.xcprivacy (Data Not Collected)
- [x] Tests 6/6 (crypto, search citations, categories, expiry, original roundtrip)
- [x] Icon 1024×1024 + splash 2732×2732 sources (`frontend/assets/`)
- [x] Store listing EN + ASO UAE/India (`docs/STORE-LISTING.md`)
- [x] Privacy policy (`docs/PRIVACY.md` + live `/privacy.html`)
- [x] Codemagic config + GitHub mobile workflow prepared
- [x] Screenshot plan + synthetic-data rule (below)

## Blocked on Saurabh (accounts/payment only)
1. **Apple Developer US$99/year** — enrol at developer.apple.com, identity verify,
   enrol Small Business Program (15% commission) before first sale.
2. **Google Play Console US$25 one-time** — play.google.com/console, identity verify.
   New personal account: closed test **≥12 testers, 14 consecutive days**, then
   apply for production (~≤7 days review). Recruit 15 real testers day 1.
3. Decide final name (VaultFind test name — check trademark/store availability),
   support email, and whether v1 ships free-only (recommended) or with Pro IAP.
   IAP/RevenueCat is NOT wired yet; do not claim Pro features in v1 listing.
4. Android upload keystore: create once, back up offline, never commit.
5. Codemagic account (free tier) OR add `.github/workflows/mobile.yml` via
   GitHub web UI (GitHub App cannot push workflow files).

## Exact release steps
### Android
1. `cd frontend && npm ci && npm test && npm run build && npx cap sync android`
2. Create keystore + `frontend/android/keystore.properties` (gitignored).
3. `cd android && ./gradlew bundleRelease` → AAB.
4. Play Console: create app → Data safety (no data collected/shared) →
   upload AAB to internal test → closed test 12/14 → production application.
### iOS
1. Codemagic: connect repo, add App Store Connect API key, run `ios-release`.
   (Or Mac/Xcode: Archive → Distribute → TestFlight.)
2. App Store Connect: listing from STORE-LISTING.md, privacy label
   Data Not Collected, age 4+, reviewer notes with synthetic demo path.
3. TestFlight test → submit for review.

## Screenshot plan (synthetic documents ONLY, never real IDs)
6 frames, big headline text, airplane-mode icon visible in frame 1:
1. Never Uploaded. — search result, airplane mode ON
2. Find any page in seconds — citation highlighted
3. Government · Medical · Finance — category chips with counts
4. Expiry reminders — visa/ID/insurance dates (sample data)
5. Encrypted vault — lock screen, passphrase
6. No account. No watermark. Works offline.
Sizes: iPhone 6.9" 1320×2868 (+6.5" if asked), Play phone ≥1080×1920,
feature graphic 1024×500, Play icon 512×512. Generate frames with
`python3 scripts/generate-store-assets.py` then replace phone mock area
with real device captures before submission.

## ASO keywords
EN: document vault, pdf search, private scanner, offline documents,
secure folder, document organiser, passport vault, contract search,
no cloud, encrypted vault, ejari, emirates id, expiry reminder
HI: दस्तावेज़ वॉल्ट, pdf खोज, सुरक्षित दस्तावेज़, ऑफलाइन दस्तावेज़
AR: خزنة مستندات, بحث PDF, مستندات بدون إنترنت (native proofread first)
Avoid competitor/government trademarks; no DigiLocker/UAE PASS affiliation.

## Costs summary
Apple $99/yr · Play $25 once · Codemagic free tier to start ·
Total cash to launch: **US$124**. Timeline: Play ~3+ weeks (closed test),
Apple days after account + review.
