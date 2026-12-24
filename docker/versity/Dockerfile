# Official Versity Gateway v1.11.0 (Apache-2.0), only go.mod and go.sum patched.
# Pin the Go security update by digest and the release source by verified commit.
# Keep this stage identical in app/backend/Dockerfile so the build cache is shared.
FROM golang:1.27.5-bookworm@sha256:d545147393d9f53226bb60624f0f53a6173493c9d3eb456ec800e15b9152036e AS versitygw-build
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
FROM node:26.15.0-bookworm-slim
COPY --from=versitygw-build /out/versitygw /usr/local/bin/versitygw
COPY docker/versity/UPSTREAM-LICENSE docker/versity/UPSTREAM-NOTICE docker/versity/UPSTREAM-MODIFICATIONS /usr/share/licenses/versitygw/
COPY docker/versity/start.mjs /opt/start.mjs
RUN mkdir -p /data && chown node:node /data
USER node
ENTRYPOINT ["node", "/opt/start.mjs"]
