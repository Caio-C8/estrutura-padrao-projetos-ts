FROM node:26.15.1-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN npm install --global pnpm@12.31.0 --no-audit --no-fund
WORKDIR /app

FROM base AS dependencies

COPY . .
RUN pnpm install --frozen-lockfile

FROM dependencies AS builder

RUN pnpm --filter @repo/database db:generate
RUN pnpm --filter @repo/api build
RUN pnpm --filter @repo/api deploy --prod /prod/api

FROM builder AS migration

CMD ["pnpm", "--filter", "@repo/database", "db:migrate:deploy"]

FROM base AS runner

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 api

COPY --from=builder --chown=api:nodejs /prod/api ./
COPY --from=builder --chown=api:nodejs /app/apps/api/dist ./dist

USER api

EXPOSE 3001

CMD ["node", "dist/main.js"]
