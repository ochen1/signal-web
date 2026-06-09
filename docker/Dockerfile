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
# - use-node-version would make pnpm download another Node inside the
#   image; the image already pins 24.15.0.
# - The root postinstall (acknowledgments + electron-builder
#   install-app-deps) needs the full source tree and Electron tooling,
#   neither of which the web image wants; dependency-level install
#   scripts (native builds) still run.
RUN sed -i '/use-node-version/d' .npmrc && \
    npm pkg set scripts.postinstall="echo web image: skipping electron postinstall" && \
    pnpm install --frozen-lockfile

# Source + build. SOURCE_DATE_EPOCH replaces `git show` in
# get-expire-time (.git is not in the build context).
COPY . .
RUN sed -i '/use-node-version/d' .npmrc && \
    SOURCE_DATE_EPOCH=$(date +%s) pnpm run generate && \
    pnpm run build:web

FROM node:24.15.0-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    SIGNAL_WEB_DATA=/data \
    PORT=8915

# Upstream's SQL worker bundle links @signalapp/ringrtc, whose Linux
# prebuilt needs libpulse at dlopen time even though calls are unused.
RUN apt-get update && \
    apt-get install -y --no-install-recommends libpulse0 && \
    rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@10.18.1 --activate

# @signalapp/ringrtc (linked by upstream's sql worker bundle for call
# enums) dlopens libpulse at load time on Linux.
RUN apt-get update && apt-get install -y --no-install-recommends libpulse0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app /app

VOLUME /data
EXPOSE 8915

# tsx runs the TypeScript server directly (it is a production dependency of
# this fork's web target).
CMD ["pnpm", "exec", "tsx", "web/server/index.node.ts"]
