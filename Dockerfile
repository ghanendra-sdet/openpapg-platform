# Multi-stage production build - guide Part 10's DevOps pipeline
# ("Docker Image -> Container Registry -> Deployment -> Kubernetes/VM").
# This is the image that pipeline would build and deploy; docker-compose.yml
# is for LOCAL DEV dependencies (Postgres/Redis) only, not for running the
# app itself.

# --- Build stage: has devDependencies and the TypeScript compiler ---
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run prisma:generate
RUN npm run build

# --- Runtime stage: production dependencies only, no compiler, no source ---
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Never run as root in a container - guide Part 12's security posture
# applies to the runtime environment, not just application code.
RUN addgroup -S openpapg && adduser -S openpapg -G openpapg

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npm run prisma:generate

COPY --from=build /app/dist ./dist

USER openpapg
EXPOSE 3000

# Matches app.ts's /health endpoint - liveness only, no dependency checks
# (see app.ts's comments for why that split matters).
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "dist/index.js"]
