# VaultFind OPTIONAL backend — legacy/self-hosted reference only.
# The live app is a local-first static PWA (vaultfind.pages.dev): user
# documents never leave their device, so this backend is NOT deployed
# publicly. Build/run it only for your own self-hosted experiments.
# See docs/DEPLOYMENT-CI-CD-DOCKER-K8S.md.
FROM maven:3-eclipse-temurin-25 AS build
WORKDIR /workspace
COPY pom.xml .
RUN mvn -q -B dependency:go-offline || true
COPY src src
RUN mvn -q -B -DskipTests package

FROM eclipse-temurin:25-jre
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends wget \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 10001 app \
 && useradd --system --uid 10001 --gid app --home-dir /app app
COPY --from=build --chown=app:app /workspace/target/document-intelligence-api-*.jar app.jar
USER app
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/actuator/health || exit 1
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75","-jar","/app/app.jar"]
