# Store listing & release guide — Doc Intelligence (iOS + Android)

App: **Secure Document Intelligence**, short name **Doc Intelligence**
Bundle/package ID: `com.saurabhjaju.docintelligence` · Version 1.0.0 (build/code 1)
Web/PWA: https://secure-doc-intelligence-console.netlify.app
Privacy policy URL (after Netlify redeploy): https://secure-doc-intelligence-console.netlify.app/privacy.html

## The one-line pitch
Your government, medical, banking and personal documents — organised, searchable
and encrypted **on your phone only**. Nothing is uploaded, ever.

## App Store listing copy
- Name: VaultFind: Private Doc Vault (30 chars: check availability)
- Subtitle: PDF Search, Never Uploaded
- Keywords: document vault,pdf search,private scanner,offline documents,secure folder,passport vault,contract search,no cloud,encrypted vault,ejari,expiry reminder
- Category: Productivity (secondary: Utilities)
- Description:
  > Keep your important documents organised and private.
  > 🏛️ Government (Emirates ID, passport, visa, Aadhaar, PAN) · 🏥 Medical ·
  > 🏦 Finance & Banking · 🎓 Education · 🏠 Property & Ejari · ✈️ Travel ·
  > 🚗 Vehicle · 🛡️ Insurance · ⚖️ Legal · 👨‍👩‍👧 Family · 👤 Personal + your own categories.
  > • Auto-categorises on-device (keyword detection, you confirm)
  > • Search inside PDFs/DOCX/text with citations
  > • Expiry reminders for IDs, visas, licences, policies
  > • AES-256-GCM encrypted vault, passphrase only you know
  > • Fun basketball upload: drag, aim, shoot your document into the vault 🏀
  > • Works fully offline. No account. No uploads. No ads. No tracking.
  > • 20 languages: English by default, switch to your mother tongue anytime
  >   (Hindi, Marathi, Arabic, Urdu, Bengali, Tamil, Telugu, Kannada,
  >   Malayalam, Gujarati, Punjabi, Spanish, French, German, Portuguese,
  >   Russian, Chinese, Japanese, Korean). RTL supported.
  > Forgotten passphrase = data unrecoverable, by design. Export encrypted backups.
- Promotional text: New: 20 languages + smart categories + expiry reminders. Still 100% on-device.

## Google Play listing copy
- Title: VaultFind: Private Doc Vault
- Short description (80): Government, medical & bank documents — encrypted on your phone, never uploaded.
- Full description: reuse App Store description above + "Android build requests no INTERNET permission."
- Category: Productivity · Tags: document manager, privacy, offline

## Privacy answers (both stores)
- Apple nutrition label: **Data Not Collected**. Tracking: No. (`PrivacyInfo.xcprivacy` included.)
- Play Data safety: No data collected, no data shared, no ads. Data encrypted
  in transit: N/A (no network). Deletion: in-app "Delete all my data" + uninstall.
- Age rating: 4+ / Everyone (no objectionable content; user documents are private).
- Review notes for Apple/Google reviewers:
  > No account needed. Tap "Create encrypted vault", set any passphrase (8+ chars),
  > synthetic demo documents are seeded across categories. Add a PDF/TXT to see
  > on-device parsing + auto-category. The app makes no network calls with
  > document data; Android build has no INTERNET permission.

## Screenshots checklist
Capture on a real device/simulator with synthetic demo docs only:
1. Category chips home (Government/Medical/Finance counts) 2. Expiry reminders
3. Search with citations 4. Privacy panel 5. Vault lock screen.
Sizes: iPhone 6.9" 1320×2868 + 6.5" 1242×2688 (App Store Connect shows exact
required sets); Play: phone 1080×1920+ (min 2, up to 8), feature graphic 1024×500,
icon 512×512 (use `frontend/assets/icon-only.png` resized).

## Accounts, fees, timelines (verified Dec 2026 — recheck before paying)
- Apple Developer Program: **US$99/year**. Identity verification; personal
  account shows your name as seller. Review typically days once account active.
- Google Play Console: **US$25 one-time**. Identity verification. **New personal
  accounts (created after 13 Nov 2023) must run a closed test: ≥12 testers opted
  in for 14 consecutive days**, then apply for production access (~≤7 days review).
  Plan ~3+ weeks to public Play launch on a brand-new personal account.
  Organisation accounts skip the closed-test rule (need D-U-N-S).

## Build & sign
### Android (AAB for Play)
```bash
cd frontend && npm ci && npm run build && npx cap sync android
# one-time: create upload keystore (keep it + passwords safe, NEVER commit)
keytool -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
# create frontend/android/keystore.properties (gitignored):
#   storeFile=/absolute/path/upload.keystore
#   storePassword=...  keyAlias=upload  keyPassword=...
cd android && ./gradlew bundleRelease   # app/build/outputs/bundle/release/app-release.aab
./gradlew assembleDebug                 # debug APK for direct testing
```
Enrol in Play App Signing; upload the AAB to internal testing first, then closed
testing (12 testers / 14 days if new personal account), then production.

### iOS (needs a Mac or cloud Mac CI)
No Mac available in this workspace. Options: GitHub Actions `macos` workflow
(prepared at `.github/workflows/mobile.yml` — must be added via GitHub web UI
because the GitHub App cannot push workflow files), or Codemagic
(`codemagic.yaml` in repo root; connect repo, add App Store Connect API key).
In Xcode: select your Team (signing), bundle ID `com.saurabhjaju.docintelligence`,
Archive → Distribute → App Store Connect → TestFlight → submit for review.

## Storage model (honest)
Native apps bundle the web app; the vault lives in the WebView's IndexedDB
inside the app sandbox (iOS: app container; Android: app-private storage).
Ciphertext only, same AES-256-GCM vault as the PWA. Uninstalling deletes it.
Android Auto Backup is disabled (`allowBackup=false`) so the vault is not
cloud-backed-up. Moving devices = export encrypted backup, import on new device.


Final publishing pack, ASO UAE+India, screenshot plan, costs and exact steps: docs/PUBLISHING-CHECKLIST.md
Support: saurabhjaju2418@gmail.com · Privacy: https://secure-doc-intelligence-console.netlify.app/privacy.html

## Supported languages (in-app i18n, 20)
Default: **English** on first launch (never auto-switched from device locale).
User picks their mother tongue in the 🌐 language picker (lock screen +
workspace header); the choice is saved on-device only. All UI strings —
vault, categories, search, upload/download, expiry, privacy, errors — are
translated in bundled locale files; no translation API, works offline.
RTL layout for Arabic and Urdu.
Languages: English (default), हिन्दी Hindi, मराठी Marathi, العربية Arabic (RTL), اردو Urdu (RTL), Español, Français, Deutsch, Português, Русский, 简体中文, 日本語, 한국어, বাংলা Bengali, தமிழ் Tamil, తెలుగు Telugu, ಕನ್ನಡ Kannada, മലയാളം Malayalam, ગુજરાતી Gujarati, ਪੰਜਾਬੀ Punjabi.
Store localization note: submit the English listing first; add localized
store listings per language in App Store Connect / Play Console using the
in-app translations as the source. Native-speaker review recommended before
store submission for each localized listing.
