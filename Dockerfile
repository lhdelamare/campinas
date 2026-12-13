# syntax=docker/dockerfile:1

# 1) Build da aplicação Vite + React + TypeScript
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts tailwind.config.js postcss.config.js ./
COPY src ./src
COPY public ./public

RUN npm run build && rm -rf dist/data

# 2) Runtime de produção enxuto (Node + Python 3 para sync via /admin-campinas e cron no Coolify)
FROM node:22-alpine AS runner

RUN apk add --no-cache python3 ca-certificates tzdata

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    TZ=America/Sao_Paulo

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY public/data ./public/data
COPY data ./data
COPY scripts ./scripts
COPY server.mjs package.json ./

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "server.mjs"]
