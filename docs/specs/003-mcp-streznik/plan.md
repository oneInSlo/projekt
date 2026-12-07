# 003 – MCP strežnik za NailBabe – tehnični načrt

Specifikacija: [spec.md](spec.md)

## Pregled rešitve

Nov samostojen Node.js paket `mcp-server/` (ES moduli, TypeScript, prevajanje s `tsc` v `dist/`). Strežnik je tanka plast nad obstoječim REST API-jem: zod sheme preverijo vhod orodja, `NailBabeApiClient` (lasten razred nad globalnim `fetch`) izvede zahtevo z agentovim žetonom, rezultat pa se vrne kot JSON besedilo. Pravice in dokončno validacijo še naprej preverja backend.

```
mcp-server/
  package.json          # type: module, skripte build/start/lint/test/test:coverage
  tsconfig.json         # module/moduleResolution nodenext, strict, outDir dist, brez *.test.ts
  .oxlintrc.json        # plugina typescript, oxc
  vitest.config.ts      # okolje node, pokritost src/ brez index.ts
  README.md
  src/
    index.ts            # vstop: readConfig → NailBabeApiClient → createServer → StdioServerTransport
    config.ts           # readConfig(env)
    api-client.ts       # NailBabeApiClient, ApiError, isTokenRejection
    schemas.ts          # zod sheme vhodov orodij
    data-model.ts       # besedilo vira nailbabe://data-model
    server.ts           # createServer(client): registracija orodij in vira
    *.test.ts           # testi ob datotekah (kot frontend)
```

### Odvisnosti (potrditev ob `npm install`)

| Paket | Vrsta | Razlog |
|---|---|---|
| `@modelcontextprotocol/sdk` (^1.32) | dependency | uradni SDK: `McpServer`, `StdioServerTransport`, `InMemoryTransport` za teste |
| `zod` (^4) | dependency | sheme vhodov orodij (SDK jih pretvori v JSON Schema) |
| `typescript` (~7.0, kot frontend) | dev | `tsc` za build in preverjanje tipov |
| `@types/node` (^24) | dev | tipi za `process`, `fetch` |
| `oxlint` (`1.91.0`, enaka različica kot v frontendu) | dev | lint |
| `vitest`, `@vitest/coverage-v8` (^5.1, kot frontend) | dev | testi in pokritost |

Node 24 ima globalni `fetch`, zato HTTP knjižnica ni potrebna.

### Konfiguracija (`config.ts`)

`readConfig(env = process.env)` vrne `{ apiUrl, email, password }`:
- `apiUrl` = `NAILBABE_API_URL` brez končne `/`, privzeto `http://localhost:3000/api/v1`,
- `email`, `password` iz `NAILBABE_AGENT_EMAIL`, `NAILBABE_AGENT_PASSWORD` – lahko manjkata; strežnik se kljub temu zažene (orodja in vir so vidni), napaka se pojavi ob prvem klicu, ki potrebuje prijavo (SK-9).

### API klient (`api-client.ts`)

- `ApiError extends Error` s `status` (številka ali `null` pri nedosegljivem backendu) in `message` iz telesa backenda.
- `isTokenRejection(status, message)`: `true` za 401 ali za 403, kadar sporočilo vsebuje *token* (backend: *»Token has expired. Please login again.«*, *»Invalid token format.«*, *»Forbidden - Invalid or expired token«*). 403 *»Only a salon manager with a salon can manage services«* vrne `false` (SK-14).
- `login()`: če manjka e-pošta ali geslo → `ApiError(null, 'Missing environment variables: NAILBABE_AGENT_EMAIL, NAILBABE_AGENT_PASSWORD')` (samo imena manjkajočih). `POST {apiUrl}/users/login` z `{ email, password }`; pri ne-2xx `ApiError(status, 'Agent login failed: <message>')`; shrani `accessToken` v pomnilnik. Hkratni klici si delijo isto obljubo prijave.
- `request(method, path, { query, body })`: če žetona ni, `login()`; zahteva z `Authorization: Bearer <token>`, `Accept`/`Content-Type: application/json`; prazne vrednosti v `query` izpusti. Če `isTokenRejection` → ponastavi žeton, **enkrat** `login()` in ponovi; drugi neuspeh vrne `ApiError` brez novega poskusa (SK-8). Napaka omrežja → `ApiError(null, 'NailBabe API is unreachable at <apiUrl>: <vzrok>')` (SK-11). Telo napake: `message` iz JSON, sicer `Request failed (<status>)`.
- Geslo se ne pojavi v nobenem sporočilu ali dnevniku (SK-9); strežnik na stdout ne piše ničesar razen protokola (stdio), diagnostika gre na stderr.
- Metode orodij:

| Metoda | Zahteva backenda | Odgovor backenda |
|---|---|---|
| `searchSalons({ name?, category?, region?, limit?, offset? })` | `GET /salons/find-salon?…` | `{ salons, limit, offset, hasMore }` |
| `getSalon(salonId)` | `GET /salons/:id` (`encodeURIComponent`) | `{ salon: { …, artists: [...], services: [...] } }` |
| `listMyServices()` | `GET /salons/my-salon/services` | `{ services }` |
| `createService({ name, duration_minutes, price, category_id })` | `POST /salons/my-salon/services` | 201 `{ message, service }` |

### Sheme (`schemas.ts`)

| Orodje | Polje | Pravilo |
|---|---|---|
| `search_salons` | `name` | neobvezen niz, obrezan, 1–150 znakov |
| | `category`, `region` | neobvezen niz (ID ali naziv), obrezan, 1–100 znakov |
| | `limit` | neobvezno celo število 1–50 |
| | `offset` | neobvezno celo število ≥ 0 |
| `get_salon` | `salon_id` | obvezen UUID (`z.uuid()`) |
| `list_my_services` | – | brez parametrov |
| `create_service` | `name` | obrezan niz 1–150 znakov (samo presledki → napaka) |
| | `duration_minutes` | celo število 1–480 |
| | `price` | `z.number()` ≥ 0, končno, `String(price)` ustreza `/^\d{1,8}(\.\d{1,2})?$/` (kot backend); niz `"35,50"` ali `"35.50"` zavrne, ker ni število |
| | `category_id` | pozitivno celo število |

Vsako polje ima `.describe(...)` v angleščini (opisi orodij in polj so v angleščini, ker jih bere agent in so del API-ja; uporabniški vmesnik jih ne prikazuje). Sporočila napak so v angleščini, kot pri backendu.

### Strežnik (`server.ts`)

`createServer(client)` vrne `McpServer({ name: 'nailbabe', version })` z:
- `registerTool(name, { title, description, inputSchema, annotations }, handler)`; bralna orodja `readOnlyHint: true`, `create_service` `readOnlyHint: false, destructiveHint: false, idempotentHint: false`. Opis vsakega orodja pove, kaj vrne, katere parametre sprejme in (pri `create_service`) da ustvari zapis v salonu agentovega računa ter da je cena število s piko.
- Handler kliče metodo klienta in vrne `{ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }`. `ApiError` ujame in vrne `{ isError: true, content: [{ type: 'text', text: 'NailBabe API error (<status>): <message>' }] }` (oz. brez statusa) – strežnik teče naprej (Z-10).
- Neveljaven vhod zavrne SDK na podlagi `inputSchema` z napako validacije, preden pokliče handler (Z-9); testi to preverijo prek pravega klienta.
- `registerResource('data-model', 'nailbabe://data-model', { title, description, mimeType: 'text/markdown' }, …)` vrne `DATA_MODEL_MARKDOWN` iz `data-model.ts`.

### Vir `nailbabe://data-model` (`data-model.ts`)

Markdown opis po migracijah `001`–`008` (velja migracija, ne `docs/03`): `salon` (vključno s `category_id`, `region_id`, `image_url`; brez odstranjenega `region`; `manager_id UNIQUE` → `salon_manager`), `nail_artist`, `service`, `category` (5 vnosov), `regions` (12 vnosov), relacije in opomba, kateri API vrne katero tabelo. Navedena so imena seed vrednosti, ker jih agent rabi za `category_id`.

### Vstop (`index.ts`)

`#!/usr/bin/env node`; `readConfig()`, `new NailBabeApiClient(config)`, `createServer(client).connect(new StdioServerTransport())`; napaka ob zagonu → `console.error` in `process.exit(1)`.

## Podatkovna baza

Brez sprememb.

## Backend

Brez sprememb. Strežnik uporablja obstoječe točke `POST /users/login`, `GET /salons/find-salon`, `GET /salons/:id`, `GET`/`POST /salons/my-salon/services`.

## Frontend

Brez sprememb.

## Konfiguracija agenta in CI (potrditev ob vprašanju)

**`.mcp.json`** – nov strežnik:
```json
"nailbabe": {
  "type": "stdio",
  "command": "node",
  "args": ["mcp-server/dist/index.js"],
  "env": {
    "NAILBABE_API_URL": "${NAILBABE_API_URL:-http://localhost:3000/api/v1}",
    "NAILBABE_AGENT_EMAIL": "${NAILBABE_AGENT_EMAIL:-}",
    "NAILBABE_AGENT_PASSWORD": "${NAILBABE_AGENT_PASSWORD:-}"
  }
}
```
Zagon iz `dist/` (po `npm run build`) – brez dodatne odvisnosti za izvajanje TypeScripta. Poverilnici imata prazno privzeto vrednost (`:-`): Claude Code ob manjkajoči spremenljivki brez privzete vrednosti ne naloži celotnega `.mcp.json` (tudi `playwright` ne), s prazno vrednostjo pa strežnik teče in orodje vrne napako po SK-9.

**`.claude/settings.json`** – `allow`: `mcp__nailbabe__search_salons`, `mcp__nailbabe__get_salon`, `mcp__nailbabe__list_my_services`; `ask`: `mcp__nailbabe__create_service`. Branje vira je bralno dejanje in ostane privzeto.

**`.claude/hooks/lint-changed-file.mjs`** – nov cilj `oxlint` s `cwd: "mcp-server"`, ujemanje `mcp-server/src/**/*.ts`.

**`.github/workflows/ci-cd.yml`** – nov job `mcp-server`: checkout → setup-node 24 (cache `mcp-server/package-lock.json`) → `npm ci` → `npm run lint` → `npm run build` → `npm run test:coverage` → naloži `mcp-server/coverage`. Brez artefakta za deploy. `deploy.needs` dobi `mcp-server`, da pokvarjen strežnik ne gre v `main` z zelenim deployem (strežnik se sam ne namešča).

## Dokumentacija

- `mcp-server/README.md`: namen, zahteve (Node 24, tekoč backend), nastavitev agentovega računa (registracija vodje salona, ustvarjanje salona, uporabniške okoljske spremenljivke v PowerShell/bash – brez vrednosti gesla), build in zagon, tabela orodij z vhodi in izhodi, vir, pravice v Claude Code, primer pogovora z agentom, odpravljanje težav.
- korenski `README.md`, razdelek *Agentno programiranje*: tabela *Datoteke za agenta* (`.mcp.json` z `nailbabe`, nova vrstica `mcp-server/`).
- `AGENTS.md`: stolpec `mcp-server/` v tabeli ukazov, struktura, razdelek *MCP* (`nailbabe`, pravice, potreben build), hook.
- [ADR 0010](../../adr/0010-mcp-streznik-prek-rest-api.md): MCP strežnik kot odjemalec REST API-ja z ločenim agentovim računom (namesto neposrednega dostopa do baze).
- `docs/07-pregled-projekta.md`: vrstica v *Posodobitve po prevzemu*.

## Testni načrt

| Test | Datoteka | Pokriva |
|---|---|---|
| privzeti in podani `apiUrl` (odrezana `/`), manjkajoče poverilnice | `mcp-server/src/config.test.ts` | SK-10, SK-9 |
| sheme: veljavni vhodi in mejne vrednosti (`limit` 0/1/50/51, `offset` -1, ne-UUID, naziv prazen/presledki/150/151, trajanje 0/1/480/481/30.5, cena -1/0/10.555/`"35,50"`/`"35.50"`/35.5, `category_id` 0) | `mcp-server/src/schemas.test.ts` | SK-2, SK-3, SK-6 |
| klient (mock `fetch`): prijava z e-pošto in geslom, `Bearer` žeton, ponovna uporaba žetona, URL in poizvedbeni parametri, telo `create_service`, ponovna prijava pri 401 in 403 *token*, brez ponovne prijave pri 403 *Only a salon manager*, en sam ponovni poskus, neuspela prijava, manjkajoči spremenljivki (geslo ni v sporočilu), nedosegljiv backend, 404/400/500 sporočila | `mcp-server/src/api-client.test.ts` | SK-2–SK-5, SK-7–SK-11, SK-14 |
| strežnik prek `InMemoryTransport` in SDK `Client`: seznam štirih orodij z opisi in anotacijami, branje vira (vsebuje tabele in `region_id`), uspešen klic orodja, napaka API-ja kot `isError`, neveljaven vhod ne pokliče klienta | `mcp-server/src/server.test.ts` | SK-1, SK-5, SK-6, SK-7, SK-11, SK-12 |
| ročno: `/mcp` v Claude Code, klic vseh orodij na lokalnem backendu z agentovim računom, potrditveno okno pri `create_service`, storitev vidna v `list_my_services` in na `/dashboard/services` | – | SK-1, SK-4, SK-5 |
| lint, build, test v `mcp-server/` in CI job | – | SK-13 |

## Tveganja in alternative

- **Žeton velja 15 minut**, backend za potečen žeton vrača 403 → `isTokenRejection` se zanaša na besedilo sporočila (*token*). Če backend sporočilo spremeni, se ponovna prijava ne sproži; test v `api-client.test.ts` uporablja dejanska sporočila iz `auth.middleware.js`. Popravek backenda (401) je izven obsega; 401 je že podprt.
- **Osveževanje prek `GET /users/refresh`** bi zahtevalo hranjenje piškotka; ponovna prijava je enostavnejša in ob 15-minutnem žetonu poceni.
- **Neposreden dostop do baze** (SQL prek `pg`) bi obšel pravila backenda in pravice vlog – zavrnjeno (ADR 0010).
- **`tsx`/`ts-node` za zagon brez builda** – dodatna odvisnost; `.mcp.json` zato kaže na `dist/`, README zahteva `npm run build` pred prvo uporabo.
- **Vir podatkovnega modela je ročno zapisan** in se lahko razlikuje od prihodnjih migracij; test preveri ključne stolpce, README in AGENTS.md opozorita, da ga je ob novi migraciji treba posodobiti. Branje SQL datotek ob zagonu bi bilo krhko (strežnik ni nujno zagnan iz korena).
- **Agent lahko ustvari storitev v napačnem salonu?** Ne – backend salon določi iz žetona (Z-8 iz 002), zato agent piše samo v *»Agent Test Salon«*.
- **oxlint zaklenjen na `1.91.0`:** Windows Application Control (Smart App Control) je blokiral nativni modul novejše različice (`1.97.0`, *»An Application Control policy has blocked this file«*), različica iz frontenda pa deluje. Ob nadgradnji preveri `npm run lint` na Windows.
- **Tipi testov:** `tsconfig.json` (prevod v `dist/`) izključi `*.test.ts`, zato `npm run build` najprej požene `tsc -p tsconfig.test.json` (brez izhoda), ki preveri tudi teste.
- **Izpis na stdout** pokvari stdio protokol – vsa diagnostika gre prek `console.error`.
