# VaultFind app (glass UI, local-first PWA) — build with Node, serve the
# static files with unprivileged nginx (non-root, port 8080 in-container).
# There is deliberately NO API base URL here: documents are processed and
# stored on the user's device and never sent to a server.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
