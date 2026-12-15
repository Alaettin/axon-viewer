# Axon Viewer: ein Dienst liefert API und gebautes Frontend.
# Daten (Konfiguration, Uploads) liegen in DATA_DIR, im Container ein Volume unter /data.
FROM node:24-slim

WORKDIR /app
RUN npm install -g pnpm@10.30.3

# Erst nur die Paketlisten, damit der Installationsschritt im Cache bleibt
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build \
  && CI=true pnpm install --frozen-lockfile --prod

ENV NODE_ENV=production \
    PORT=3240 \
    DATA_DIR=/data

EXPOSE 3240
CMD ["node", "server/dist/index.js"]
