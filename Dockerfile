ARG DEBIAN__DOCKER_IMAGE__TAG__DATE
FROM debian:stable-${DEBIAN__DOCKER_IMAGE__TAG__DATE}-slim AS building
ARG DEBIAN__DOCKER_IMAGE__TAG__DATE
USER root
RUN useradd -m -s /bin/bash builder
RUN mkdir /home/builder/fairlch
RUN chown builder:builder /home/builder/fairlch
RUN apt-get update && apt-get install -y --no-install-recommends curl xz-utils ca-certificates && rm -rf /var/lib/apt/lists/*
ARG NODE_JS__VERSION
ENV NODE_JS__VERSION=${NODE_JS__VERSION}
RUN curl -fsSL https://nodejs.org/dist/v${NODE_JS__VERSION}/node-v${NODE_JS__VERSION}-linux-x64.tar.xz -o /tmp/node.tar.xz
RUN tar -xJf /tmp/node.tar.xz -C /tmp
RUN cp -r /tmp/node-v${NODE_JS__VERSION}-linux-x64/* /usr/local/
RUN rm -rf /tmp/node.tar.xz /tmp/node-v${NODE_JS__VERSION}-linux-x64
WORKDIR /home/builder/fairlch
COPY --chown=builder:builder . .
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 && rm -rf /var/lib/apt/lists/*
USER builder
RUN npm clean-install
ENV NODE_OPTIONS="--import=@native-typescript/loader-of-typescript-for-node-js/entrypoint"
ENV ADAPTER__NAME="Node"
ENV ADAPTER__SHOULD_BE_USED="yes"
ARG HOSTING__BASE_PATH
ENV HOSTING__BASE_PATH=${HOSTING__BASE_PATH}
RUN npm run build
ARG DEBIAN__DOCKER_IMAGE__TAG__DATE
FROM debian:stable-${DEBIAN__DOCKER_IMAGE__TAG__DATE}-slim AS running
ARG DEBIAN__DOCKER_IMAGE__TAG__DATE
USER root
RUN useradd -m -s /bin/bash runner
RUN mkdir /home/runner/fairlch
RUN chown runner:runner /home/runner/fairlch
RUN apt-get update && apt-get install -y --no-install-recommends curl xz-utils ca-certificates && rm -rf /var/lib/apt/lists/*
ARG NODE_JS__VERSION
ENV NODE_JS__VERSION=${NODE_JS__VERSION}
RUN curl -fsSL https://nodejs.org/dist/v${NODE_JS__VERSION}/node-v${NODE_JS__VERSION}-linux-x64.tar.xz -o /tmp/node.tar.xz
RUN tar -xJf /tmp/node.tar.xz -C /tmp
RUN cp -r /tmp/node-v${NODE_JS__VERSION}-linux-x64/* /usr/local/
RUN rm -rf /tmp/node.tar.xz /tmp/node-v${NODE_JS__VERSION}-linux-x64
WORKDIR /home/runner/fairlch
COPY --chown=runner:runner --from=building /home/builder/fairlch/build ./build
COPY --chown=runner:runner --from=building /home/builder/fairlch/package-lock.json ./package-lock.json
COPY --chown=runner:runner --from=building /home/builder/fairlch/package.json ./package.json
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 && rm -rf /var/lib/apt/lists/*
USER runner
WORKDIR /home/runner/fairlch
RUN npm clean-install --omit=dev
ENV NODE_OPTIONS="--import=@native-typescript/loader-of-typescript-for-node-js/entrypoint"
ENV ADAPTER__NAME="Node"
ENV ADAPTER__SHOULD_BE_USED="yes"
ENTRYPOINT ["npm", "run", "start:build"]
