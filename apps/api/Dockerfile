# Build context is the repo root (this is an npm-workspaces monorepo):
#   docker build -f apps/api/Dockerfile -t veg-api .
FROM node:22-alpine AS base
WORKDIR /app
# Prisma's query engine needs OpenSSL on Alpine.
RUN apk add --no-cache openssl

FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/customer/package.json apps/customer/package.json
COPY apps/delivery/package.json apps/delivery/package.json
COPY apps/pos/package.json apps/pos/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
# --ignore-scripts: this is a monorepo, so a plain `npm ci` here also
# runs every OTHER workspace's postinstall — notably POS's Electron
# native-module rebuild (for its weighing-scale support), which needs
# Python/build tools this minimal image doesn't have and has nothing to
# do with the API anyway. Prisma's client is generated explicitly below,
# not via a postinstall hook, so skipping scripts here is safe.
# npm is pinned: npm 10 (bundled with this image) reads the React "overrides"
# in package.json differently from npm 11, which wrote package-lock.json,
# and refuses the lock file.
RUN npx -y npm@11.15.0 ci --ignore-scripts

FROM deps AS build
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma
RUN npm run build --workspace=@veg/api

FROM base AS runtime
ENV NODE_ENV=production
# From `build`, not `deps` — the generated Prisma client (written into
# node_modules by `prisma generate` above) only exists in that stage.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/packages/shared ./packages/shared
COPY apps/api/package.json ./apps/api/package.json
COPY package.json ./package.json

# Multer saves uploaded photos here; mount a volume over it in
# docker-compose so they survive container restarts/rebuilds.
RUN mkdir -p apps/api/uploads

EXPOSE 3000
CMD ["node", "apps/api/dist/src/main.js"]
