# Multi-stage production build - guide Part 10's DevOps pipeline
# ("Docker Image -> Container Registry -> Deployment -> Kubernetes/VM").
#
# Two targets:
#   build   - has devDependencies (prisma CLI, tsx). docker-compose.yml uses it
#             for the one-shot `migrate` and `seed` services.
#   runtime - production dependencies only, non-root. This is the app image.

# --- Build stage: has devDependencies and the TypeScript compiler ---
FROM node:20-alpine AS build
WORKDIR /app
# Prisma's query engine needs OpenSSL; node:alpine does not ship it.
RUN apk add --no-cache openssl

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
RUN apk add --no-cache openssl

# Never run as root in a container - guide Part 12's security posture
# applies to the runtime environment, not just application code.
RUN addgroup -S openpapg && adduser -S openpapg -G openpapg

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npm cache clean --force

# The prisma CLI is a devDependency, so `prisma generate` cannot run here.
# Copy the client the build stage generated instead (same base image, so
# the engine binary matches this platform).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist

USER openpapg
EXPOSE 3000

# Liveness only (/health), no dependency checks - see app.ts for why.
# docker-compose.yml adds a readiness check on /ready on top of this.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "dist/index.js"]
