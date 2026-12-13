# Roadmap — Secure Document Intelligence

**Status: 🔨 Building (Raw MVP → v1.0)** · Build order and phases below. One project at a time; this repo is built after the previous project ships v1.0, in portfolio order.

## Where it is today (honest)
Raw MVP: OIDC-scoped document ingestion, AES-256-GCM encrypted chunks, keyword search with citations (Java 21 / Spring Boot 3.4.2). No UI, no semantic search, no file parsing yet.

## Target stack (project-specific)
- **Apache Tika / PDFBox** extraction, **Tesseract OCR** for scans
- **Spring AI embeddings + pgvector** semantic search, cited Q&A
- **MinIO/S3** object storage with pre-signed URLs, envelope encryption
- ACL-based access control, PII redaction, full audit log; React document workspace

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
### Phase 1 — Core platform
- [ ] Upgrade Java 21 → 25 LTS, Spring Boot 3.4.2 → 4.2
- [ ] File upload (PDF/DOCX/TXT) + Tika extraction + MinIO storage
- [ ] ACLs per document/collection + audit log
- [ ] React document workspace (upload, list, search)
- [ ] Tests: unit + Testcontainers; CI green

### Phase 2 — Semantic search + cited Q&A
- [ ] Chunking + embeddings (Spring AI) + pgvector
- [ ] Semantic search and Q&A with source citations
- [ ] OCR pipeline for scanned documents

### Phase 3 — Privacy & governance
- [ ] PII detection/redaction pipeline
- [ ] Retention policies + admin console
- [ ] Threat-model document

### Phase 4 — Ship v1.0
- [ ] Security hardening: CodeQL clean, dependency scanning, SBOM
- [ ] Demo with synthetic enterprise documents only
- [ ] Tag v1.0 release, update portfolio card to Shipped

---
*Maintained by Saurabh Jaju. Roadmap first, then build phase by phase — checkboxes move only when code is merged and CI is green.*
