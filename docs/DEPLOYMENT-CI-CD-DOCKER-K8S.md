# VaultFind — CI/CD, Docker and Kubernetes, in plain English

This guide explains, step by step, how VaultFind is built, tested and
deployed: on your own computer with Docker, on a local Kubernetes cluster,
and live on Cloudflare Pages. **Everything here is zero-spend.**

> **The one rule that shapes everything:** VaultFind is **local-first**.
> User documents are processed and stored **on the user's device** and
> **never leave it**. So the live product is only static files — there is
> no public backend, no public database, and no document API. The Spring
> Boot code in `src/` is legacy/optional self-hosted reference only;
> deploying it publicly would break the privacy promise. `render.yaml`
> is intentionally empty for exactly this reason — keep it that way.

> Plain English first, technical detail after — every section starts with
> "what this means for you" before any command.

---

## 1. The words, in simple language

| Word | Simple meaning | VaultFind example |
| --- | --- | --- |
| **CI** (Continuous Integration) | A robot that checks every code change: "does it still build? do tests pass?" | GitHub Actions runs frontend tests/build + Docker builds on each push |
| **CD** (Continuous Delivery/Deployment) | Putting a checked change live | Cloudflare Pages redeploys the static app |
| **Docker image** | A sealed box with the app + everything it needs | `vaultfind-frontend` image = nginx + built static files |
| **Container** | One running copy of that box | The frontend container on port 8080 |
| **Docker Compose** | One file that starts boxes together locally | `docker-compose.yml`: frontend by default; optional backend behind a profile |
| **Kubernetes (K8s)** | A manager that keeps boxes running and routes traffic | `k8s/` manifests — frontend only by default |
| **Pod / Deployment / Service** | Running unit / "keep N copies" / stable internal address | `vaultfind-frontend` deployment + service |
| **ConfigMap / Secret** | Settings / passwords kept outside the image | Only needed for the optional backend; the app itself needs neither |
| **Probe** | Health question K8s asks repeatedly | `GET /` on the frontend; `/actuator/health` on the optional API |
| **Ingress** | Front door routing outside traffic to services | Optional `vaultfind.local` → frontend |
| **Registry** | Warehouse for images (GHCR, Docker Hub) | Not used today; GHCR is free for public repos if ever needed, with approval first |
| **Rollback** | Going back to the previous working version | See §8 |

## 2. What is live today (the real setup)

```text
Visitor's phone / browser
      │
      ▼
Cloudflare Pages  ──  https://vaultfind.pages.dev   (static PWA, glass UI, free)
      │
      ▼
On the device itself: documents, search, encryption, backup export.
No server ever receives a document. No account, no upload, no API call
for documents.
```

- There is **no Render backend** for VaultFind (unlike Beacon). Do not
  create one for the public app.
- The optional backend, if self-hosted for experiments, uses
  **`/api/v1/...` as the canonical path** (`/api/...` alias also works) and
  `GET /actuator/health` for health.
- Mobile apps (Capacitor, `frontend/android`, `frontend/ios`) are built
  from the same frontend; store publishing is covered in
  `docs/PUBLISHING-CHECKLIST.md`, not here.

## 3. The full flow, from code change to live

```text
You change code
   │  git push to main
   ▼
CI (GitHub Actions, after the one-time activation in §7)
   ├─ frontend: npm ci + npm test + npm run build
   ├─ optional backend: mvn verify        (reference code stays healthy)
   └─ docker: build both images + validate YAML   (build only, no push)
   │  green = safe to deploy. CI itself never deploys.
   ▼
CD (free)
   └─ Cloudflare Pages rebuilds the static app from the repo
   ▼
Verify (§9 checklist) ── bad? ──► Rollback (§8)
```

## 4. Step by step — run VaultFind locally with Docker

**What this means for you:** one command serves the app on your computer.
Documents you add stay in that browser on that machine. Cost is zero.

Prerequisite: Docker Desktop (or Engine + Compose) running.
Check: `docker --version`, `docker compose version`.

1. Clone and enter the repo:
   ```bash
   git clone https://github.com/saurabhjaju2418/secure-document-intelligence.git
   cd secure-document-intelligence
   ```
2. Build and start the app (frontend only — the real product):
   ```bash
   docker compose -f docker-compose.yml up --build
   ```
3. Open <http://localhost:3000>. Add a test document, lock/unlock, search —
   all of it happens locally in the browser.
4. Stop: `Ctrl+C`, then `docker compose -f docker-compose.yml down`.

Optional legacy backend (only to study/self-host; **never** the public demo,
because documents would go to that server):

```bash
docker compose -f docker-compose.yml --profile optional-backend up --build
# API health: http://localhost:8080/actuator/health
# MinIO console: http://localhost:9001 (local demo login in the compose file)
```

Notes:

- `compose.yaml` (older file) is that optional backend stack on its own.
  `docker-compose.yml` is the documented file; its default is frontend-only.
- Local demo passwords (`*-local-only`) are for your machine only.
- Both images run non-root with Docker `HEALTHCHECK`s; `docker ps` shows
  `(healthy)` when ready.

## 5. Step by step — run VaultFind on local Kubernetes (kind or minikube)

**What this means for you:** the static app managed by Kubernetes on your
laptop, for learning/demos. Still local-first — K8s only serves the files;
documents still live on each visitor's device. Pick kind **or** minikube.

Prerequisites: Docker running, `kubectl`, and kind
(<https://kind.sigs.k8s.io>) or minikube (<https://minikube.sigs.k8s.io>).

1. Create a local cluster:
   ```bash
   kind create cluster --name vaultfind
   # OR:  minikube start
   ```
2. Build and load the frontend image:
   ```bash
   docker build -t vaultfind-frontend:local ./frontend
   kind load docker-image vaultfind-frontend:local --name vaultfind
   # OR minikube:  minikube image load vaultfind-frontend:local
   ```
3. Deploy (frontend only — no secret needed):
   ```bash
   kubectl apply -k k8s/
   kubectl -n vaultfind get pods -w    # wait for Running / Ready
   ```
4. Open it:
   ```bash
   kubectl -n vaultfind port-forward svc/vaultfind-frontend 3000:80
   ```
   Then <http://localhost:3000>.
5. Debug if needed:
   ```bash
   kubectl -n vaultfind get all
   kubectl -n vaultfind logs deploy/vaultfind-frontend
   ```
6. Clean up:
   ```bash
   kubectl delete namespace vaultfind
   kind delete cluster --name vaultfind    # or: minikube stop
   ```

Optional Ingress: `k8s/ingress.yaml` (`vaultfind.local` → frontend) needs an
ingress controller add-on; it is commented out of `k8s/kustomization.yaml`
on purpose. Port-forward needs no add-on.

Optional backend in K8s (reference only, same warning as §4): it lives in
`k8s/optional-backend/` so `kubectl apply -k k8s/` can never start it by
accident. To try it locally you must also build/load
`vaultfind-api:local`, create the real secret from the commands in
`k8s/secret.example.yaml`, then
`kubectl apply -f k8s/optional-backend/`. Never expose it publicly as
"VaultFind" — that would contradict the privacy promise.

Manifests give you: non-root containers, dropped capabilities, CPU/memory
requests + limits, readiness/liveness probes, config in a ConfigMap, and
passwords only via a Secret you create — never committed.

## 6. Step by step — deploy live (Cloudflare Pages, free)

**What this means for you:** only static files go live. No server, no
database, no document ever uploaded. If any screen asks for payment, stop —
the free path is the intended one.

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to
   Git** → select this repo.
2. Build settings: framework preset **Vite** (or none), root directory
   `frontend`, build command `npm run build`, output directory `dist`.
3. **No API environment variable.** The app must not be pointed at a
   document server. (This is the deliberate difference from Beacon.)
4. Deploy, open <https://vaultfind.pages.dev>, run the §9 checklist.
5. Pushing to `main` redeploys automatically once the Git connection is on.
   Service-worker note: after a deploy, an already-open tab may keep the old
   version until refresh — hard-refresh (or close/reopen the PWA) when
   verifying, and tell users the same if they report "old app".

Render: **nothing to deploy.** `render.yaml` stays `services: []`. If an old
`docintel-api` service still exists in a Render account, keep it
suspended/deleted so nobody mistakes it for the product.

## 7. Step by step — switch CI on (one manual paste)

**What this means for you:** the workflow is ready in
`.github/workflows-ready/ci.yml`, but GitHub only runs workflows inside
`.github/workflows/`, and the Muse GitHub App cannot push files there.
One human paste in the browser switches it on; after that it is automatic
and free for this public repo.

1. Open the repo on github.com → **Add file → Create new file**.
2. Name it exactly `.github/workflows/ci.yml` (slashes create the folders).
3. Paste the **full** contents of `.github/workflows-ready/ci.yml`, commit
   to `main`.
4. Open the **Actions** tab and watch the first run go green.
5. From then on, every push/PR to `main` runs frontend tests + build,
   optional-backend tests, both Docker builds, and YAML validation.
   CI never deploys and never pushes images.

Optional later, **only with your explicit approval**: publish the frontend
image to GHCR (free for public repos). Deliberately not in the workflow today.

## 8. Rollback — going back when a deploy is bad

**What this means for you:** undo first, debug second.

- **Cloudflare Pages:** Pages project → **Deployments** → last good
  deployment → **Rollback to this deployment**. Instant. Remember the
  service-worker note in §6.5 when verifying — hard-refresh.
  User documents are on devices, so a frontend rollback never touches them.
- **Local Compose:** `down`, `git checkout <good-sha>`, `up --build`.
- **Kubernetes:** `kubectl -n vaultfind rollout undo deployment/vaultfind-frontend`,
  then `kubectl -n vaultfind rollout status deployment/vaultfind-frontend`.
- **Code:** `git revert <bad-commit>` and push; CI + Cloudflare carry the
  fix live. Prefer revert over force-push (history stays honest).

## 9. Verify checklist (after every deploy)

- [ ] <https://vaultfind.pages.dev> loads after a hard-refresh, glass UI OK
- [ ] Lock screen + Help/About visible; unlock with a test passphrase works
- [ ] Add a test document, search finds it, original downloads back
- [ ] Browser Network tab: **no document upload** to any server (privacy rule)
- [ ] Theme (Dark/System/Day) and language picker work; PWA installs
- [ ] Backup export works; forgotten-passphrase warning still honest
- [ ] GitHub Actions CI green for the deployed commit
- [ ] No secret values in the commit diff; `render.yaml` still `services: []`

Local equivalents: app on `localhost:3000`, `docker ps` shows `(healthy)`,
or `kubectl -n vaultfind get pods` shows Ready.

## 10. Secrets — the rules

- The live app needs **no secrets at all** — that is a feature.
- Optional-backend secrets live only in a local `kubectl` Secret, your
  shell, or a self-hosted env — **never in git**.
  `k8s/secret.example.yaml` contains only `CHANGE_ME` placeholders.
- Android/iOS signing keys stay out of git (already in `.gitignore`).
- If a real secret ever lands in a commit, rotate it immediately.

## 11. Zero-spend summary

| Piece | Service | Cost |
| --- | --- | --- |
| App hosting | Cloudflare Pages free | ₹0 / $0 |
| Backend / database | None live (local-first by design) | $0 |
| CI | GitHub Actions (public repo) | $0 |
| Images | Built locally; no registry push | $0 |
| Local K8s | kind or minikube on your laptop | $0 |

## 12. Troubleshooting quick table

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Old app after deploy | Service worker cache | Hard-refresh; close/reopen the PWA (§6.5) |
| Blank page locally | Port clash / build failed | Check `docker compose logs`; free port 3000 or change it |
| `ImagePullBackOff` in K8s | Cluster can't see `vaultfind-frontend:local` | Re-run `kind load` / `minikube image load` (§5.2) |
| Optional API crash-loops | DB/MinIO secret mismatch | Match secret values; `kubectl -n vaultfind logs deploy/vaultfind-api` |
| CI not running | Workflow still in `workflows-ready/` | Do the one-time paste in §7 |
| Someone suggests a public backend | Misunderstanding the product | Point them to the privacy rule at the top of this guide |

## 13. Files added by this plan

```text
frontend/Dockerfile                 app image (unprivileged nginx, healthcheck)
Dockerfile                          OPTIONAL backend image (non-root, healthcheck)
.dockerignore, frontend/.dockerignore
docker-compose.yml                  frontend by default; backend behind a profile
k8s/namespace.yaml                  vaultfind namespace
k8s/configmap.yaml                  non-secret settings (optional backend)
k8s/secret.example.yaml             template only — CHANGE_ME, never real values
k8s/frontend.yaml                   app deployment + service (probes, resources)
k8s/ingress.yaml                    optional front door (needs ingress controller)
k8s/kustomization.yaml              kubectl apply -k k8s/  (frontend only)
k8s/optional-backend/               legacy API + Postgres + MinIO (reference only)
.github/workflows-ready/ci.yml      CI workflow, ready for the §7 paste
.github/workflows-ready/README.md   why it is parked + activation steps
docs/DEPLOYMENT-CI-CD-DOCKER-K8S.md this guide
```
