# Multi-Agent Studio — Self-hosted Docker Image
# Build: docker build -t multi-agent-studio .
# Run:   docker run -p 4000:4000 -p 3000:3000 multi-agent-studio

FROM node:22-alpine AS base
RUN npm install -g pnpm@10

# ─── Dependencies ─────────────────────────────────
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages/tsconfig/ packages/tsconfig/
COPY packages/eslint-config/ packages/eslint-config/
COPY packages/shared/package.json packages/shared/
COPY packages/sdk/package.json packages/sdk/
COPY packages/cli/package.json packages/cli/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

# ─── Build shared packages ───────────────────────
FROM deps AS builder
WORKDIR /app
COPY . .
RUN pnpm --filter @mas/shared build
RUN pnpm --filter @mas/sdk build
RUN pnpm --filter @mas/api build
RUN pnpm --filter @mas/web build

# ─── API Production ──────────────────────────────
FROM base AS api
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/package.json ./
EXPOSE 4000
ENV NODE_ENV=production
ENV PORT=4000
CMD ["node", "apps/api/dist/index.js"]

# ─── Web Production ──────────────────────────────
FROM base AS web
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/package.json ./apps/web/
COPY --from=builder /app/package.json ./
EXPOSE 3000
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@mas/web", "start"]
