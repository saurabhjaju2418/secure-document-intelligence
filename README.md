<div align="center">

<img src="assets/project-banner.svg" alt="Secure document intelligence banner" width="900" />

# Secure Document Intelligence

**Your documents never leave this device.**

React 19 · TypeScript · pdf.js · mammoth · WebCrypto AES-256-GCM · IndexedDB · PWA · Capacitor iOS/Android

</div>

**Local-first Phase 1 shipped (2026-12-13).** This is a static PWA with **no document
server**: files are parsed in your browser, encrypted with a key derived from your
passphrase, stored only in your browser's IndexedDB, and searched locally with
`source · chunk N` citations. No document content, filename, or extracted text is
sent to any server or analytics — the deployed CSP is `connect-src 'self'`, and the
app works offline after first load.

> Honest status: keyword search with citations — no embeddings/LLM yet. Phase 2
> semantic search will also run **on-device** (local embeddings model in the
> browser). No OCR for scans yet. See [ROADMAP.md](ROADMAP.md).

## In simple words (no technical background needed)

**What is VaultFind for?** It is a private locker **on your own device** for
important papers — passport, Emirates ID, Aadhaar, PAN, visa, medical
reports, bank and property documents. You keep them in one place, find any
paper quickly by searching a word, download the original file back exactly as
you added it, and get reminded before a document expires. Your documents
never leave this device: there is no account and nothing is uploaded
anywhere.

**Who uses it?** Anyone who has to find an important document in a hurry —
for example people living in the UAE or India with ID, visa, tenancy
(Ejari), insurance and family papers. On one device you can switch between
Admin (sees everything), Editor (can add documents) and Viewer (read-only,
only shared documents) profiles; these profiles exist only on that device.

**How to use it, step by step:**

1. Open [vaultfind.pages.dev](https://vaultfind.pages.dev) and create a
   passphrase (8 or more characters). Remember it — it is the only key, and
   if you forget it nobody can recover your documents, by design.
2. Add a document: a PDF, DOCX, TXT or MD file (up to 10 MB), or paste text.
   The file is read on your device only; it is not uploaded.
3. Check the suggested category and add an expiry date if the document has
   one, so you get reminded before it expires.
4. Later, search a word from the paper — for example “passport” or “Ejari” —
   and open the matching document to download the original.
5. Export an encrypted backup and keep it somewhere safe, then lock the
   vault when you are done.

**One example:** your landlord asks for a copy of your passport and your
Ejari tenancy certificate, and the Ejari expires next month. Instead of
searching chat messages and folders, you unlock VaultFind, search “Ejari”,
download the original file and send it — and the deadline list had already
warned you about the expiry, so you renew it in time.

**What happens in the background, in simple words:** your browser reads the
file on your device and takes out its text. Everything — file, name and
text — is locked with a key made from your passphrase (encryption) and
stored only in this browser’s storage on this device. Searching also happens
on the device, and the app works offline after it has loaded once. Two
honest warnings: clearing the browser’s site data deletes the vault (keep an
encrypted backup), and scanned photo-only PDFs cannot be read yet (no OCR
yet).

The same guide is inside the app: open **Help — what is VaultFind, in simple
words** on the lock screen or above the Privacy section.

## How it works

- **Parse in browser:** PDF via pdf.js, DOCX via mammoth, TXT/MD natively (max 10 MB/file). Scanned/no-text PDFs are rejected honestly.
- **Encrypt at rest on device:** passphrase → PBKDF2-HMAC-SHA256 (600,000 iterations) → AES-256-GCM key, fresh 96-bit nonce per record. Titles, filenames, text and audit details are ciphertext in IndexedDB; plaintext exists only in memory while unlocked. Lock clears key + decrypted docs from memory.
- **Forgotten passphrase = data unrecoverable**, by design. Export an encrypted backup (still passphrase-protected) and import it on another device/browser yourself.
- **Local profiles:** admin / editor / viewer are profiles on this one device. “Sharing” grants another local profile access on the same device. True multi-user sharing and cross-device sync would require a server and are **intentionally not done** — documents must not leave the device.
- **Audit log:** local only, encrypted like documents.
- **Privacy panel in UI:** what is stored where, export/import encrypted backup, delete-all-my-data.
- **Seeded demo documents are synthetic** and labelled as such (2 shared with viewer profile, 1 admin-only proving local isolation).
- **PWA:** manifest + service worker (app-shell cache only); installable, offline after first load.
- **Categories:** 🏛️ Government (Emirates ID, passport, visa, Aadhaar, PAN), 🏥 Medical,
  👤 Personal, 🏦 Finance & Banking, 🎓 Education, 💼 Work, 🏠 Property/Ejari, ✈️ Travel,
  🚗 Vehicle, 🛡️ Insurance, ⚖️ Legal, 👨‍👩‍👧 Family, 📁 Other + custom categories.
  Auto-suggested from filename/text keywords **on-device**; user confirms/edits.
  Filter chips with counts, search within a category.
- **Expiry reminders:** optional expiry date per document; expired/expiring-soon list, on-device.
- **Upload & download original:** original file bytes are stored AES-256-GCM-encrypted
  in the vault (max 10 MB/file, size shown, warning over 5 MB) and can be downloaded
  back byte-identical anytime (web download; native share sheet). Encrypted backup
  export/import also available.
- **Basketball upload 🏀:** adding a file is a playful micro-interaction — drag the
  file card, a dotted orange aim trajectory arcs to the hoop drop zone, shoot the
  ball in, counter + success progress/check. Mobile: tap **Shoot into vault** (normal
  file picker still works); reduced-motion respected; all 20 languages. It is UI
  delight only — the file is parsed/encrypted/stored on-device, never uploaded.
- **iOS + Android apps (Capacitor 9):** `frontend/android`, `frontend/ios`,
  app ID `com.saurabhjaju.docintelligence`, version 1.0.0. Android requests
  **no INTERNET permission** and disables cloud backup of the vault. Store
  listing, privacy answers, signing + submission steps: [docs/STORE-LISTING.md](docs/STORE-LISTING.md).
  Privacy policy: [docs/PRIVACY.md](docs/PRIVACY.md) / `/privacy.html`.

## Run locally

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
npm test                                     # crypto / chunk / search unit tests
npm run build                                # production static build
```

No environment variables. No backend to start.

## Deployment

- **Netlify (static only):** import this repo, site name `secure-doc-intelligence-console`, base `frontend`, build `npm run build`, publish `frontend/dist`. `netlify.toml` carries this plus CSP/security headers. **No env vars.**
- **Render: none.** `render.yaml` is intentionally empty — no backend, no database. The earlier `docintel-api` service should stay suspended/be deleted.
- **Legacy backend:** the Spring Boot code in `src/` (Java 25 / Boot 4.2 / Tika / PostgreSQL) is kept as optional self-hosted reference only. It is **not** part of the deployed app; deploying it would move documents to a server, contradicting the privacy requirement.

## Honest limitations

- No cross-device sync or real multi-user sharing (by design — see above).
- Browser storage limits apply; clearing site data deletes the vault (export backups).
- Keyword retrieval is deterministic and does not generate answers. No OCR, PII redaction, or semantic search yet — all future phases must stay on-device.
- Anyone with your unlocked device + passphrase can read the documents; the passphrase is the only key.

## Tests

`cd frontend && npm test` — AES-GCM/PBKDF2 roundtrip + wrong-passphrase rejection,
chunking, local-profile ACL search with citations, category auto-suggest (UAE/India
keywords), expiry status, original-file byte-identical roundtrip (SHA-256 compared). `npm run build` type-checks and
bundles; parsers are lazy-loaded chunks.

## License

MIT. See LICENSE.

## Platform-adaptive design
VaultFind feels native on each platform from one codebase: **Apple HIG on iOS**
(system font, grouped background, glass header/tab bar, 44pt targets),
**Material 3 on Android** (color roles, tonal surfaces, full-radius buttons,
48dp targets, NavigationBar), and a premium responsive web layout. Light and
dark follow the system; RTL, reduced motion and large text are respected.
Design only — documents still never leave the device.

## Languages (i18n)
The app UI is available in **20 languages**: English (default), हिन्दी Hindi, मराठी Marathi, العربية Arabic (RTL), اردو Urdu (RTL), Español, Français, Deutsch, Português, Русский, 简体中文, 日本語, 한국어, বাংলা Bengali, தமிழ் Tamil, తెలుగు Telugu, ಕನ್ನಡ Kannada, മലയാളം Malayalam, ગુજરાતી Gujarati, ਪੰਜਾਬੀ Punjabi.
**English is the default** on first launch — the app never auto-switches
from the device locale. Tap the 🌐 picker (lock screen or workspace header)
to switch to your mother tongue; the choice is saved on this device only.
Arabic and Urdu render right-to-left. All translations are bundled locale
JSON files (`frontend/src/i18n/locales/`) — no translation API, no network,
works offline, document content never leaves the device. Search also works
with non-Latin scripts (e.g. Hindi, Arabic).
**Add any language:** copy `frontend/src/i18n/locales/en.json` to
`<code>.json`, translate the values (keep keys and `{placeholders}`),
import it in `frontend/src/i18n/index.ts` and add one line each to
`LOCALES` and `LANGUAGES` (plus `RTL_CODES` if right-to-left). Missing keys
fall back to English, so partial translations work.

## API versioning

In simple words: the live VaultFind app calls no document server at all, so
there is nothing to connect to. The `/api/v1` address — version 1 of the
connection rules, with older `/api` addresses still working — applies only
to the optional backend below, which the live app does not use.

The optional backend HTTP API is versioned in the URL path. The canonical base is **`/api/v1`**
(e.g. `GET /api/v1/documents`, `POST /api/v1/documents/upload`). The older unversioned `/api/...`
routes remain as a **backward-compatible alias**; new integrations must use `/api/v1`. Breaking
changes will ship as `/api/v2` alongside v1. Role rules are identical on both prefixes.
Note: the live VaultFind app is local-first — documents never leave the device and it calls no
document API; this versioning applies to the optional backend only.
