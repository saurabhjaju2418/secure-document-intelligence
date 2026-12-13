<div align="center">

<img src="assets/project-banner.svg" alt="Secure document intelligence banner" width="900" />

# Secure Document Intelligence

**Your documents never leave this device.**

React 19 · TypeScript · pdf.js · mammoth · WebCrypto AES-256-GCM · IndexedDB · PWA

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

## How it works

- **Parse in browser:** PDF via pdf.js, DOCX via mammoth, TXT/MD natively (max 10 MB/file). Scanned/no-text PDFs are rejected honestly.
- **Encrypt at rest on device:** passphrase → PBKDF2-HMAC-SHA256 (600,000 iterations) → AES-256-GCM key, fresh 96-bit nonce per record. Titles, filenames, text and audit details are ciphertext in IndexedDB; plaintext exists only in memory while unlocked. Lock clears key + decrypted docs from memory.
- **Forgotten passphrase = data unrecoverable**, by design. Export an encrypted backup (still passphrase-protected) and import it on another device/browser yourself.
- **Local profiles:** admin / editor / viewer are profiles on this one device. “Sharing” grants another local profile access on the same device. True multi-user sharing and cross-device sync would require a server and are **intentionally not done** — documents must not leave the device.
- **Audit log:** local only, encrypted like documents.
- **Privacy panel in UI:** what is stored where, export/import encrypted backup, delete-all-my-data.
- **Seeded demo documents are synthetic** and labelled as such (2 shared with viewer profile, 1 admin-only proving local isolation).
- **PWA:** manifest + service worker (app-shell cache only); installable, offline after first load.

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
chunking, local-profile ACL search with citations. `npm run build` type-checks and
bundles; parsers are lazy-loaded chunks.

## License

MIT. See LICENSE.
