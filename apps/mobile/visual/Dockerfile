# Visual regression baselines are generated and checked only in this image (ADR-0015).
# Pinned to the linux/amd64 manifest so every host rasterizes identically.
# The Playwright version must match @playwright/test in apps/mobile/package.json.
# The pnpm version must match `packageManager` in the root package.json.
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:3f936b2fe433744e8e63bb238a2659b9eb1fdd201d7aa65e4c43f2a84726f97c

RUN npm install -g pnpm@10.21.0

WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/mobile/package.json apps/mobile/
COPY packages/events-core/package.json packages/events-core/
RUN pnpm install --frozen-lockfile

COPY . .

ENV CI=1 TIMELEFT_VISUAL_IN_DOCKER=1
WORKDIR /repo/apps/mobile
ENTRYPOINT ["pnpm", "test:visual:in-container"]
