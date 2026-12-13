# Roadmap — Secure Document Intelligence

**Status: 🔨 Building (Raw MVP → v1.0)** · Build order and phases below. One project at a time; this repo is built after the previous project ships v1.0, in portfolio order.

## Where it is today (honest)
**Local-first Phase 1 shipped 2026-12-13** (privacy refactor at Saurabh's direction: "users documents should not leave their device"). Deployed app is a static PWA on Netlify only — PDF (pdf.js) / DOCX (mammoth) / TXT / MD parsed in the browser, AES-256-GCM vault in IndexedDB (PBKDF2-HMAC-SHA256 600k iterations from user passphrase), local keyword search with citations, local admin/editor/viewer profiles, local audit log, encrypted backup export/import, delete-all-data, offline PWA, CSP connect-src 'self'. No document server, no database, no analytics. The earlier Spring Boot backend is legacy/optional self-hosted reference only, NOT deployed. No semantic search/OCR/PII yet — future phases must also run on-device.

## Target stack (project-specific, local-first)
- **pdf.js + mammoth** in-browser extraction; **on-device OCR** (e.g. Tesseract.js) for scans
- **On-device embeddings model in the browser** for semantic search + cited Q&A (no server embeddings)
- **IndexedDB + WebCrypto AES-256-GCM** vault; encrypted backup export/import instead of cloud storage
- Local-profile ACLs, on-device PII redaction, local audit log; React PWA workspace

## Shared platform baseline (latest stable, verified Dec 2026)
- **Java 25 LTS** (virtual threads) + **Spring Boot 4.2** + Spring Security (OIDC/JWT)
- **PostgreSQL + Flyway**, Redis/Kafka only where the design needs them
- **OpenTelemetry + Micrometer/Prometheus + Grafana**, structured JSON logs
- **React 19 + TypeScript + Vite + Tailwind CSS** dashboard
- Docker Compose one-command demo; Kubernetes + Helm manifests
- GitHub Actions CI: build, unit + Testcontainers integration tests, ArchUnit, CodeQL, Dependabot, SBOM
- OpenAPI contract-first APIs

## Definition of Done (every phase)
- [ ] Clones and runs with one command (`docker compose up`)
- [ ] CI green (build + tests), no critical Dependabot alerts
- [ ] Seeded demo data + screenshots/GIF in README
- [ ] Roadmap checkboxes ticked only for merged, tested work
- [ ] Portfolio card updated with real shipped features only

> Status labels are honest: **Raw MVP** = early API scaffold, not production. Nothing is claimed shipped until it is merged, tested and demoable.

## Phases
### Phase 1 — Local-first core platform ✅ shipped 2026-12-13
- [x] In-browser parsing: PDF (pdf.js), DOCX (mammoth), TXT/MD; drag-drop; no-text files rejected honestly
- [x] Encrypted on-device vault: passphrase → PBKDF2 (600k) → AES-256-GCM, IndexedDB ciphertext only, lock/unlock
- [x] Local profiles (admin/editor/viewer) + per-document local sharing + local audit log
- [x] React PWA workspace: search with citations, privacy panel, encrypted backup export/import, delete-all-data, offline
- [x] Unit tests (crypto roundtrip, chunking, ACL search) + production build; CSP connect-src 'self'
- [ ] CI green pending (CI workflow prepared, needs browser add — GitHub App cannot push workflows)

### Phase 2 — On-device semantic search + cited Q&A
- [ ] Local embeddings model in browser (documents still never leave the device)
- [ ] Semantic search and Q&A with source citations, fully client-side
- [ ] On-device OCR for scanned documents

### Phase 3 — Privacy & governance
- [ ] PII detection/redaction pipeline
- [ ] Retention policies + admin console
- [ ] Threat-model document

### Phase 4 — Ship v1.0
- [ ] Security hardening: CodeQL clean, dependency scanning, SBOM
- [ ] Demo with synthetic enterprise documents only
- [ ] Tag v1.0 release, update portfolio card to Shipped

## Deployment (local-first, decided 2026-12-13)
- **Netlify static PWA only**: auto-deploy from GitHub `main`, `netlify.toml` in repo (base `frontend`, publish `dist`, CSP/security headers). **No env vars.**
- **No Render backend / no database**: `render.yaml` intentionally empty; earlier docintel-api service to stay suspended/be deleted.
- Documents never leave the user's device; seeded synthetic demo docs appear after vault creation.

---
*Maintained by Saurabh Jaju. Roadmap first, then build phase by phase — checkboxes move only when code is merged and CI is green.*
