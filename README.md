<div align="center">

<img src="assets/project-banner.svg" alt="Secure document intelligence banner" width="900" />

# Secure Document Intelligence

**Private, cited answers begin with controlled document access.**

Java 25 · Spring Boot 4.2 · Apache Tika · AES-256-GCM · PostgreSQL · React 19

</div>

**Phase 1 shipped (2026-12-13): core platform.** Upload PDF/DOCX/TXT/MD, text is extracted with Apache Tika, split into chunks, encrypted with AES-256-GCM before persistence, and searchable with source/chunk citations. Per-document ACLs control who can see what, and every create/share/search/delete is audit-logged.

> Honest status: Phase 1 is keyword search with citations — no embeddings/LLM yet (Phase 2), no OCR for scans yet (Phase 2), no PII redaction yet (Phase 3). See [ROADMAP.md](ROADMAP.md).

## Demo

- Demo logins: `admin` / `demo-admin` (sees all + audit), `editor` / `demo-editor` (upload + share), `viewer` / `demo-viewer` (read-only, shared documents only)
- Seeded synthetic demo documents are shared with `viewer`; an admin-only demo document proves ACL isolation.
- Free-tier backend sleeps when idle — first load may take 30–60s. Live URLs are added here once Netlify/Render deploy completes.

## Implemented (Phase 1)

- Java 25 LTS + Spring Boot 4.2, Spring Security demo Basic users (ADMIN/EDITOR/VIEWER) and an `oidc` profile (JWT resource server, `roles` claim).
- `POST /api/documents/upload` — multipart PDF/DOCX/TXT/MD (max 10 MB), Apache Tika extraction; scanned/no-text files are rejected honestly (OCR is Phase 2).
- `POST /api/documents` — paste-text ingestion. `GET /api/documents` lists owned + ACL-shared documents (admin sees all).
- `GET /api/documents/search?q=...` — keyword ranking over decrypted chunks of visible documents only, excerpts with `source · chunk N` citations.
- `POST /api/documents/{id}/share` — per-document ACL grants (VIEW/EDIT per subject). VIEWER role is read-only.
- `DELETE /api/documents/{id}` — owner/admin only. `GET /api/audit` — audit trail (admin: all, others: own actions).
- Original files: MinIO/S3 when `MINIO_ENDPOINT` is configured (Docker Compose runs MinIO locally); otherwise AES-GCM-encrypted into PostgreSQL — the honest demo fallback for free-tier Render. Chunks are always encrypted.
- Flyway schema (V1 + V2 ACL/audit/storage), OpenAPI/Swagger UI, actuator health, security headers, CORS locked by env.
- React 19 + TypeScript + Vite + Tailwind workspace: role sign-in, upload, paste text, list with ACL badges, share to viewer, delete, cited search, audit view.

## Run locally

```bash
docker compose up --build          # API :8080, PostgreSQL, MinIO :9000 (console :9001)
cd frontend && npm install && npm run dev   # workspace :5173
```

Encryption key: set `DOCUMENT_ENCRYPTION_KEY` (base64, 32 bytes) or `DOCUMENT_ENCRYPTION_PASSPHRASE` (SHA-256 derived; Render generates one). The built-in demo passphrase must be changed for any non-demo use. Lost keys make content unrecoverable.

OIDC mode: `SPRING_PROFILES_ACTIVE=oidc` + `DOCINTEL_OIDC_ISSUER=https://your-idp.example/issuer`.

## Deployment

- **Frontend → Netlify**: import this repo, base `frontend`, build `npm run build`, publish `frontend/dist`, env `VITE_API_BASE_URL=<Render backend URL>`. `netlify.toml` in repo root carries these settings.
- **Backend → Render**: New → Blueprint → this repo (`render.yaml`: Docker web service `docintel-api`, health check `/actuator/health`). Render free tier allows one free PostgreSQL per workspace, so set `DATABASE_URL` to the existing instance's internal connection string — this app isolates tables in the `docintel` schema — or point it at a dedicated database. Then set `CORS_ALLOWED_ORIGINS=https://<your-site>.netlify.app`.

## Security notes and boundaries

AES/GCM/NoPadding, fresh 96-bit nonce per chunk/file, 128-bit tag. Keys are external configuration; manage/rotate via a secrets manager. Not yet included: malware scanning, OCR, embeddings/LLM answers, PII redaction, key rotation/versioning, rate limits, retention policies. Keyword retrieval is deterministic and does not generate answers. Demo documents are synthetic; do not upload real sensitive data to the public demo.

## Tests

Backend API tests (upload TXT + PDF extraction, ACL share/isolation, viewer read-only, audit, unsupported-file rejection) run with `mvn test` on JDK 25. CI workflow is prepared in `.github/workflows/ci.yml`.

## License

MIT. See LICENSE.
