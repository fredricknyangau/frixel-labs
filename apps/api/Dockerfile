# syntax=docker/dockerfile:1
#
# Build from the REPOSITORY ROOT (the lockfile lives there):
#   docker build -f apps/api/Dockerfile -t frixel-api .
#   docker build -f apps/api/Dockerfile --target migrate -t frixel-api-migrate .
#
# Stages
#   build    full dependencies; runs `prisma generate` and compiles TypeScript
#   migrate  `build` + the Prisma CLI: run `prisma migrate deploy` as a one-off job
#   runtime  production dependencies + compiled output only; non-root

ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-slim AS build
# openssl: needed by Prisma's schema engine (migrations) on Debian slim images
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
# Only @frixel/api's dependency tree (not apps/web). --ignore-scripts: no
# dependency install scripts run in the build; argon2 ships prebuilt binaries
# and Prisma generates its client explicitly below.
RUN npm ci -w @frixel/api --ignore-scripts
COPY apps/api apps/api
WORKDIR /repo/apps/api
# `build` = prisma generate && nest build (generate happens at build time, so
# the runtime image never needs the schema engine).
RUN npm run build

FROM build AS migrate
ENV NODE_ENV=production
USER node
CMD ["npx", "--no-install", "prisma", "migrate", "deploy"]

FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
RUN npm ci -w @frixel/api --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /repo/apps/api/dist /repo/apps/api/dist
WORKDIR /repo/apps/api
# Never run as root in the container.
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
