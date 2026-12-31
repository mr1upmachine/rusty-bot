# Node runs the TypeScript directly, so there's nothing to build.
FROM node:26-bookworm-slim
ENV NODE_ENV=production DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY lists ./lists
COPY src ./src
RUN mkdir /data && chown node:node /data
USER node
CMD ["node", "src/main.ts"]
