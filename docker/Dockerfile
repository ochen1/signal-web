# Copyright 2026 Signal Web contributors
# SPDX-License-Identifier: AGPL-3.0-only
#
# Self-hosted Signal Web: bridge server + browser bundle in one image.
# Build from the repository root:
#   docker build -f docker/Dockerfile -t signal-web .

FROM node:24.15.0-bookworm AS build

ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    # The Electron binary is never used by the web build.
    ELECTRON_SKIP_BINARY_DOWNLOAD=1 \
    CI=true

RUN corepack enable && corepack prepare pnpm@10.18.1 --activate

WORKDIR /app

# Dependency layer (cache-friendly).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
COPY packages ./packages
# use-node-version would make pnpm download another Node inside the image;
# the image already pins 24.15.0.
RUN sed -i '/use-node-version/d' .npmrc && \
    pnpm install --frozen-lockfile

# Source + build.
COPY . .
RUN sed -i '/use-node-version/d' .npmrc && \
    pnpm run generate && \
    pnpm run build:web

FROM node:24.15.0-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    SIGNAL_WEB_DATA=/data \
    PORT=8915

RUN corepack enable && corepack prepare pnpm@10.18.1 --activate

WORKDIR /app
COPY --from=build /app /app

VOLUME /data
EXPOSE 8915

# tsx runs the TypeScript server directly (it is a production dependency of
# this fork's web target).
CMD ["pnpm", "exec", "tsx", "web/server/index.node.ts"]
