FROM node:26.15.0-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/package.json
COPY app/backend/package.json app/backend/package.json
COPY app/frontend/package.json app/frontend/package.json
RUN npm ci
COPY . .
RUN DATABASE_URL=postgresql://unused:unused@localhost/unused npm run prisma:generate && npm run build -w @requirements/contracts && npm run build -w @requirements/backend
FROM node:26.15.0-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json /app/
COPY --from=build --chown=node:node /app/packages/contracts/package.json /app/packages/contracts/package.json
COPY --from=build --chown=node:node /app/packages/contracts/dist /app/packages/contracts/dist
COPY --from=build --chown=node:node /app/app/backend/package.json /app/app/backend/prisma.config.ts /app/app/backend/
COPY --from=build --chown=node:node /app/app/backend/dist /app/app/backend/dist
COPY --from=build --chown=node:node /app/app/backend/prisma /app/app/backend/prisma
COPY --from=build --chown=node:node /app/scripts /app/scripts
RUN mkdir -p /app/.private-evidence && chown node:node /app/.private-evidence
USER node
EXPOSE 3000
CMD ["sh", "scripts/start-backend.sh"]

# Provisioning credentials/binary never enter the application runtime image.
# Official Versity Gateway v1.11.0 (Apache-2.0), only go.mod and go.sum patched.
# Pin the Go security update by digest and the release source by verified commit.
# Keep this stage identical in docker/versity/Dockerfile so the build cache is shared.
FROM golang:1.27.5-bookworm@sha256:d4287285014a0f2664e06158c254c19ac707abbdc2120e66cf6a5b6b6d29ed8f AS versitygw-build
ARG VERSITYGW_COMMIT=e42ae7ab8107201e64e52ee024824e8cab3683b3
WORKDIR /src
RUN git init -q . \
    && git fetch -q --depth 1 https://github.com/versity/versitygw.git "$VERSITYGW_COMMIT" \
    && git checkout -q FETCH_HEAD \
    && test "$(git rev-parse HEAD)" = "$VERSITYGW_COMMIT"
COPY docker/versity/versitygw-v1.11.0-security.patch /tmp/security.patch
RUN git apply --index --check --unidiff-zero /tmp/security.patch \
    && git apply --index --unidiff-zero /tmp/security.patch
ENV CGO_ENABLED=0 GOFLAGS=-mod=readonly GOTOOLCHAIN=local
RUN go mod verify \
    && cd cmd/versitygw \
    && go build -trimpath -buildvcs=false \
       -ldflags "-X=main.Build=${VERSITYGW_COMMIT} -X=main.BuildTime=2026-11-06T22:51:18Z -X=main.Version=v1.11.0" \
       -o /out/versitygw
FROM runtime AS storage-init
COPY --from=versitygw-build /out/versitygw /opt/versitygw
COPY docker/versity/UPSTREAM-LICENSE docker/versity/UPSTREAM-NOTICE docker/versity/UPSTREAM-MODIFICATIONS /usr/share/licenses/versitygw/
ENTRYPOINT ["node", "scripts/init-object-storage.mjs"]
