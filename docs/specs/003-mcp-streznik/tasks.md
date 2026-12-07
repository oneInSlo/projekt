# 003 – MCP strežnik za NailBabe – naloge

Načrt: [plan.md](plan.md)

- [x] **T1 – Ogrodje paketa `mcp-server/`** (SK-13)
  - Datoteke: `mcp-server/package.json`, `mcp-server/package-lock.json` (**potrditev** – nove odvisnosti), `mcp-server/tsconfig.json`, `mcp-server/.oxlintrc.json`, `mcp-server/vitest.config.ts`, `mcp-server/tsconfig.test.json` (preverjanje tipov testov v `npm run build`)
  - `oxlint` zaklenjen na `1.91.0` (kot frontend), ker Windows Application Control blokira nativni modul `1.97.0`.
  - Skripte `build` (`tsc -p tsconfig.json`), `start`, `lint` (`oxlint`), `test`, `test:coverage`; odvisnosti po tabeli v planu.
  - Preverjanje: `npm ci` v `mcp-server/`
  - Commit: `chore: ogrodje MCP strežnika`

- [x] **T2 – Konfiguracija in API klient s testi** (SK-2–SK-5, SK-7–SK-11, SK-14)
  - Datoteke: `mcp-server/src/config.ts`, `mcp-server/src/config.test.ts`, `mcp-server/src/api-client.ts`, `mcp-server/src/api-client.test.ts`
  - `readConfig`, `ApiError`, `isTokenRejection`, `NailBabeApiClient` (prijava, en ponovni poskus, metode orodij). Mock `GET /salons/:id` v obliki `{ salon: { …, artists, services } }`.
  - Preverjanje: `npm run lint` in `npm test` v `mcp-server/`
  - Commit: `feat: API klient MCP strežnika s prijavo agenta`

- [x] **T3 – Zod sheme s testi** (SK-2, SK-3, SK-6)
  - Datoteke: `mcp-server/src/schemas.ts`, `mcp-server/src/schemas.test.ts`
  - Preverjanje: `npm run lint` in `npm test` v `mcp-server/`
  - Commit: `feat: validacija vhodov orodij MCP strežnika`

- [x] **T4 – Vir podatkovnega modela, strežnik in vstop s testi** (SK-1, SK-5–SK-7, SK-11, SK-12)
  - Datoteke: `mcp-server/src/data-model.ts`, `mcp-server/src/server.ts`, `mcp-server/src/server.test.ts`, `mcp-server/src/index.ts`
  - Štiri orodja z opisi in anotacijami, vir `nailbabe://data-model`, stdio transport.
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `mcp-server/`
  - Commit: `feat: orodja in vir MCP strežnika`

- [x] **T5 – Lint hook za `mcp-server/src/`** (SK-13)
  - Datoteke: `.claude/hooks/lint-changed-file.mjs`
  - Preverjanje: urejanje datoteke v `mcp-server/src/` sproži oxlint
  - Commit: `chore: lint hook za MCP strežnik`

- [x] **T6 – `.mcp.json` in pravice v `.claude/settings.json`** (SK-1, SK-5)
  - Datoteke: `.mcp.json`, `.claude/settings.json` (**potrditev**)
  - Poverilnici s prazno privzeto vrednostjo `${NAILBABE_AGENT_EMAIL:-}`, `${NAILBABE_AGENT_PASSWORD:-}`, da Claude Code naloži `.mcp.json` tudi brez njiju.
  - Preverjanje: JSON veljaven; brez poverilnic, samo `${...}`
  - Commit: `chore: MCP strežnik nailbabe v konfiguraciji agenta`

- [x] **T7 – CI job `mcp-server`** (SK-13)
  - Datoteke: `.github/workflows/ci-cd.yml` (**potrditev**)
  - Job lint → build → test:coverage, `deploy.needs` dobi `mcp-server`.
  - Commit: `ci: preverjanje MCP strežnika`

- [x] **T8 – Dokumentacija** (SK-1, SK-13)
  - Datoteke: `mcp-server/README.md`, `README.md` (razdelek *Agentno programiranje*, tabela *Datoteke za agenta*: `.mcp.json` z `nailbabe`, vrstica `mcp-server/`), `AGENTS.md`, `docs/adr/0010-mcp-streznik-prek-rest-api.md`, `docs/07-pregled-projekta.md`
  - Commit: `docs: MCP strežnik v README, AGENTS.md in ADR 0010`

- [x] **T9 – Končno preverjanje**
  - `npm run lint`, `npm test`, `npm run build` v `mcp-server/`; `npm run lint`, `npm test` v `backend/`; `npm run lint`, `npm test`, `npm run build` v `frontend/`
  - Ročno (uporabnica, ob tekočem backendu): ponovni zagon Claude Code → `/mcp` pokaže `nailbabe`; klic `search_salons`, `get_salon`, `list_my_services`; `create_service` zahteva potrditev, nova storitev vidna v `list_my_services`
  - Osnutek opisa PR (`docs/specs/003-mcp-streznik/pr-description.md`)
  - Rezultati (2026-12-07): `mcp-server/` lint ✅, test ✅ (4 datoteke, 100 testov; pokritost 100 % vrstic), build ✅; `backend/` lint ✅, test ✅ (71); `frontend/` lint ✅ (obstoječa opozorila, brez napak), test ✅ (52), build ✅.
  - Dejanski zagon prek stdio (SDK `StdioClientTransport`, lokalni backend, agentov račun): štiri orodja in vir na seznamu; `list_my_services` → `{ "services": [] }`; `search_salons` z `name: "Agent"` najde *»Agent Test Salon«*; `get_salon` vrne profil z `artists` in `services`; neobstoječ UUID → `NailBabe API error (404): Salon not found`; brez poverilnic → `Missing environment variables: …`. `create_service` ni bil poklican – preveri ga uporabnica v Claude Code (potrditveno okno).
  - Demo v Claude Code (2026-12-07, strežnik `nailbabe` povezan v seji): naloga *»Poišči salon Agent Test Salon, pokaži njegov profil in storitve mojega salona. Nato v moj salon dodaj storitev Test MCP, 30 minut, 12.50 €, kategorija 2, in preveri, da je dodana.«* → 6 klicev orodij: `search_salons` (najde *Agent Test Salon*), `list_my_services` (`[]`), `get_salon` (0 artistov, 0 storitev) brez vprašanja; `create_service` (`Test MCP`, 30, 12.5, 2) **s potrditvijo uporabnice** → 201 *»Service created successfully«*, cena `"12.50"`; `list_my_services` in `get_salon` nato vsebujeta *Test MCP* (SK-1, SK-4, SK-5).
