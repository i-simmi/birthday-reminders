# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS base
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
WORKDIR /repo

# Build stage: install the whole workspace and build the web app and its service worker.
FROM base AS build
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/dates/package.json packages/dates/
COPY packages/offline/package.json packages/offline/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
COPY packages packages
RUN pnpm --filter @birthday/web build

# Runtime: production dependencies only, the API source (Node runs TypeScript directly), and the built page.
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=8787 \
    WEB_DIST=/repo/apps/web/dist
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY packages/dates/package.json packages/dates/
COPY packages/offline/package.json packages/offline/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --prod --filter @birthday/api...
COPY apps/api/src apps/api/src
COPY packages/dates/src packages/dates/src
COPY packages/offline/src packages/offline/src
COPY packages/shared/src packages/shared/src
COPY --from=build /repo/apps/web/dist /repo/apps/web/dist
WORKDIR /repo/apps/api
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "src/server.ts"]
