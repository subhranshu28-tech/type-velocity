# ---- 1. Build the React app -------------------------------------------
FROM node:22-alpine AS web

WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY tsconfig*.json vite.config.ts index.html ./
COPY src ./src
RUN pnpm build

# ---- 2. Compile the Java scores API -----------------------------------
FROM eclipse-temurin:21-jdk-alpine AS api

WORKDIR /app
COPY server ./server
RUN mkdir -p classes \
    && javac -d classes server/typevelocity/Server.java

# ---- 3. Runtime --------------------------------------------------------
FROM eclipse-temurin:21-jre-alpine

LABEL org.opencontainers.image.title="Type Velocity" \
      org.opencontainers.image.description="Gamified typing practice with a Java scores API" \
      org.opencontainers.image.source="https://example.com/type-velocity"

WORKDIR /app

COPY --from=api /app/classes ./classes
COPY --from=web /app/dist ./public

ENV PORT=8080 \
    PUBLIC_DIR=/app/public \
    DATA_DIR=/app/data

RUN addgroup -S app && adduser -S app -G app \
    && mkdir -p /app/data \
    && chown -R app:app /app

EXPOSE 8080
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O - http://127.0.0.1:8080/api/health > /dev/null || exit 1

USER app

CMD ["java", "-Xms32m", "-Xmx192m", "-XX:+UseSerialGC", "-cp", "/app/classes", "typevelocity.Server"]
