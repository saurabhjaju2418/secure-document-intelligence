# Privacy Policy — Secure Document Intelligence (Doc Intelligence)

Last updated: 13 December 2026. Developer: Saurabh Jaju.

**Your documents never leave your device.** This app has no document server,
no user accounts, no analytics, no advertising and no tracking.

- Documents you add are parsed, categorised, searched and stored **only on
  your device**, encrypted with AES-256-GCM using a key derived from your
  passphrase (PBKDF2-HMAC-SHA256, 600,000 iterations).
- We do not collect, receive, store or share your documents, filenames,
  extracted text, categories, expiry dates, or any personal data.
- The Android app requests **no INTERNET permission**. The web version's
  Content-Security-Policy (`connect-src 'self'`) prevents sending data to
  other servers.
- Category auto-detection (e.g. Emirates ID, passport, Aadhaar, PAN, Ejari,
  medical reports) runs locally with keyword matching; nothing is sent for
  classification.
- Encrypted backups are created only when you tap Export; the file stays
  under your control and still needs your passphrase.
- Deleting the app / clearing app data / "Delete all my data" removes the
  vault from the device. A forgotten passphrase cannot be recovered — by
  design, nobody else has your key.
- App stores may collect their own install/crash statistics under their
  policies; the app itself sends them no document data.

Contact: via the developer contact shown on the store listing.
