# Axon Viewer

Viewer für die AAS einer Axon-Core-Instanz unter `/<ItemID>`, ersetzt den DTI-Viewer. KI-gebaute
Fassung, aus der die Entwickler die produktive bauen; Design 1:1 aus dem Artefakt „Axon Viewer“.
Entscheidungen, Designvorlagen und Stolperfallen in der Outline-Akte `22 Axon Viewer`.

**Das Repo ist öffentlich** (`Alaettin/axon-viewer`).

## Aufbau

| Ort | Inhalt |
|---|---|
| `server/src` | Fastify 5: `app.ts` Routen, `axonClient.ts` Zugriff auf Axon Core, `dppApi.ts`, `store.ts` Konfiguration, `env.ts` |
| `web/src` | Vue 3, Vuetify 4, TanStack Vue Query; `pages/` (Start, Standard, Expert, Product, DPP) |
| `shared/src` | geteilte Typen und Logik: Konfiguration, Vorlagen, Theme, Validierung, AAS-Typen, DPP-Modell |
| `e2e/` | Playwright: `viewer.spec.ts`, `rcMock.ts` (Fixture statt RC) |
| `Dockerfile` | node:24-slim, `DATA_DIR=/data` |

## Harte Regeln

1. **Herstellervorlagen tragen im Produkt nie Firmennamen.**
2. **Die Schalenkennung hängt am Viewer-Host, nicht an der Base URL** (wie beim DTI Proxy).
3. `JWT_SECRET` ist Pflicht. `DATA_DIR` in `.env` ist relativ zu `server/`, im Container `/data`.
4. e2e läuft seriell; einzelne Tests mit `-g` scheitern ohne die vorigen. Seit RC mit 400 antwortet,
   läuft e2e mit `E2E_MOCK=1` gegen das Fixture. Der Playwright-Webserver (Port 3241) braucht vorher
   `pnpm build`.

## Befehle

```
pnpm install
pnpm test           # Vitest in allen Paketen
pnpm typecheck
pnpm build          # erst web, dann server
pnpm dev            # Server und Vite (5290) parallel
pnpm start          # Server aus dist auf 3240
pnpm e2e            # Playwright
start.bat           # bauen falls nötig, Server auf 3240, Browser öffnen; start.bat dev für Vite
```

## Deployment

Sliplane, Projekt `axon-viewer`, `https://axon-viewer.sliplane.app`, Volume `/data`, Image aus
`Dockerfile`, Port 3240. Laut Projekt-Memory baut Sliplane aus `main`; vor dem Push also grün
testen. Health: `GET /api/health` liefert `{ok:true}`, danach die Logs prüfen.
