# NailBabe MCP strežnik

MCP strežnik (Model Context Protocol), prek katerega kodirni agent (npr. Claude Code) dostopa do aplikacije NailBabe: išče salone, bere profile salonov in storitve ter ustvarja storitve. Strežnik ne dostopa do baze – kliče obstoječi REST API backenda z ločenim agentovim računom, zato agent sme natanko to, kar sme ta račun ([ADR 0010](../docs/adr/0010-mcp-streznik-prek-rest-api.md), [specifikacija 003](../docs/specs/003-mcp-streznik/spec.md)).

- TypeScript, uradni SDK [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk), `zod`, transport **stdio**
- Node.js 24 (globalni `fetch`)

## Zahteve

1. Teče backend (`npm run dev` v `backend/`, privzeto `http://localhost:3000`) z bazo (`docker compose up -d` in `node scripts/migrate.js`).
2. Obstaja **agentov račun** – vodja salona, ki ima salon (glej spodaj).
3. Nastavljene so okoljske spremenljivke:

| Spremenljivka | Obvezna | Privzeto | Pomen |
|---|---|---|---|
| `NAILBABE_API_URL` | ne | `http://localhost:3000/api/v1` | osnovni naslov API-ja |
| `NAILBABE_AGENT_EMAIL` | da | – | e-pošta agentovega računa |
| `NAILBABE_AGENT_PASSWORD` | da | – | geslo agentovega računa |

Poverilnic **ne zapisujte** v repozitorij (niti v `.mcp.json` niti v `.env` datoteke v projektu). `.mcp.json` vsebuje samo sklice `${...}`.

## Agentov račun

Agent uporablja ločen račun, ne vašega osebnega:

1. Zaženite backend in frontend ter v aplikaciji (`http://localhost:5173`) registrirajte uporabnika z vlogo **vodja salona** (npr. `agent@nailbabe.local`).
2. Prijavite se z njim in ustvarite salon (npr. *»Agent Test Salon«*). Storitve, ki jih ustvari agent, se vedno dodajo temu salonu.
3. Poverilnici nastavite kot **uporabniški** okoljski spremenljivki in znova zaženite terminal ter Claude Code:

   PowerShell (Windows, trajno za uporabnika):
   ```powershell
   [Environment]::SetEnvironmentVariable('NAILBABE_AGENT_EMAIL', 'agent@nailbabe.local', 'User')
   [Environment]::SetEnvironmentVariable('NAILBABE_AGENT_PASSWORD', '<geslo>', 'User')
   ```

   bash/zsh (`~/.bashrc` ali `~/.zshrc`):
   ```bash
   export NAILBABE_AGENT_EMAIL='agent@nailbabe.local'
   export NAILBABE_AGENT_PASSWORD='<geslo>'
   ```

Če spremenljivki manjkata, se strežnik vseeno zažene, orodja pa vrnejo napako *»Missing environment variables: …«* (geslo se ne izpiše nikoli).

## Namestitev in zagon

```bash
cd mcp-server
npm ci
npm run build        # preveri tipe (tudi testov) in prevede v dist/
```

Claude Code strežnik zažene sam iz `.mcp.json` v korenu (`node mcp-server/dist/index.js`), zato je po vsaki spremembi kode potreben `npm run build` in ponovni zagon Claude Code (ali `/mcp` → *Reconnect*). Ročni zagon (strežnik čaka na sporočila JSON-RPC na stdin):

```bash
npm start
```

Ostali ukazi: `npm run lint` (oxlint), `npm test` (Vitest), `npm run test:coverage`.

Strežnik vsa diagnostična sporočila piše na stderr, ker je stdout rezerviran za protokol MCP.

## Orodja

| Orodje | Vrsta | Klic API-ja | Vhod | Izhod |
|---|---|---|---|---|
| `search_salons` | branje | `GET /salons/find-salon` | neobvezno: `name`, `category` (ID ali naziv), `region` (ID ali naziv), `limit` 1–50, `offset` ≥ 0 | `{ salons, limit, offset, hasMore }` |
| `get_salon` | branje | `GET /salons/:id` | `salon_id` (UUID) | `{ salon: { …, artists, services } }` |
| `list_my_services` | branje | `GET /salons/my-salon/services` | – | `{ services }` salona agentovega računa |
| `create_service` | **pisanje** | `POST /salons/my-salon/services` | `name` (1–150), `duration_minutes` (celo število 1–480), `price` (število s piko, ≥ 0, največ 2 decimalki, npr. `35.5`), `category_id` | `{ message, service }` |

Vhode preveri zod že pred klicem API-ja; backend ostane dokončna kontrola (npr. neobstoječa kategorija → `NailBabe API error (400): Invalid category_id`). Napake API-ja in nedosegljiv backend orodje vrne kot rezultat z `isError`, strežnik pa teče naprej.

**Prijava:** strežnik se ob prvem klicu prijavi prek `POST /users/login` in žeton hrani v pomnilniku. Ko backend žeton zavrne (401 ali 403 s sporočilom o poteku ali neveljavnem žetonu – backend za potečen žeton vrača 403), se enkrat znova prijavi in zahtevo ponovi. Drugi 403 (npr. *»Only a salon manager with a salon can manage services«*) vrne kot napako brez ponovne prijave.

## Viri

| URI | Vsebina |
|---|---|
| `nailbabe://data-model` | Markdown opis tabel `salon`, `nail_artist`, `service`, `category` in `regions` po migracijah `001`–`008` (stolpci, omejitve, povezave, ID-ji kategorij in regij) |

Vir je zapisan ročno v `src/data-model.ts`. Ob novi migraciji, ki spremeni te tabele, ga posodobite (in test v `src/server.test.ts`).

## Pravice v Claude Code

V `.claude/settings.json` so `mcp__nailbabe__search_salons`, `mcp__nailbabe__get_salon` in `mcp__nailbabe__list_my_services` dovoljeni brez vprašanja, `mcp__nailbabe__create_service` pa vedno zahteva potrditev uporabnika.

## Primer uporabe z agentom

1. V korenu projekta zaženite `claude`, ob prvem zagonu odobrite strežnik `nailbabe` iz `.mcp.json` in z ukazom `/mcp` preverite, da je povezan.
2. Primer naloge:

   > *Poišči salone v Podravski regiji s kategorijo Gel in akrilni nohti. Nato v moj salon dodaj storitev »Gel nohti – nov set«, 90 minut, 45,50 € v kategoriji Gel in akrilni nohti, in pokaži seznam mojih storitev.*

3. Agent:
   - prebere `nailbabe://data-model` (ID-ji kategorij in regij) ali kliče `search_salons` z `region: "Podravska"`, `category: "Gel in akrilni nohti"`,
   - kliče `create_service` z `{ "name": "Gel nohti – nov set", "duration_minutes": 90, "price": 45.5, "category_id": 2 }` – Claude Code pred izvedbo vpraša za potrditev,
   - kliče `list_my_services` in prikaže seznam z novo storitvijo (vidna je tudi na `/dashboard/services` in na profilu salona).

## Odpravljanje težav

| Težava | Vzrok in rešitev |
|---|---|
| `/mcp` kaže `nailbabe` kot *failed* | `dist/` ne obstaja – zaženite `npm ci` in `npm run build` v `mcp-server/`. |
| `Missing environment variables: …` | Spremenljivki nista nastavljeni v okolju, iz katerega je zagnan Claude Code; nastavite ju in znova zaženite terminal. |
| `Agent login failed: Invalid email or password` | Napačne poverilnice ali račun ne obstaja. |
| `NailBabe API is unreachable at …` | Backend ne teče ali `NAILBABE_API_URL` kaže drugam. |
| `NailBabe API error (403): Only a salon manager with a salon can manage services` | Agentov račun ni vodja salona ali še nima salona. |

## Struktura

```
src/
  index.ts         vstop: konfiguracija → API klient → strežnik → stdio
  config.ts        branje okoljskih spremenljivk
  api-client.ts    NailBabeApiClient (prijava, ponovna prijava, klici API-ja), ApiError
  schemas.ts       zod sheme vhodov orodij
  server.ts        registracija orodij in vira
  data-model.ts    besedilo vira nailbabe://data-model
  *.test.ts        Vitest testi (mockan fetch, InMemoryTransport)
```
