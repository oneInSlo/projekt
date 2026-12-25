# NailBabe 💅🏽

[![CI/CD](https://github.com/oneInSlo/projekt/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/oneInSlo/projekt/actions/workflows/ci-cd.yml)

NailBabe je načrt spletne platforme za iskanje lepotnih salonov in rezervacijo terminov pri nail artistih. Stranke lahko primerjajo salone po regiji in storitvah, pregledajo njihove profile ter rezervirajo termin z možnostjo priložitve inspiracijske fotografije. Saloni upravljajo storitve, ekipo, razpoložljivost in rezervacije.

## Nameščena aplikacija

- **Aplikacija (frontend):** https://nailbabe.netlify.app
- **Backend API:** https://nailbabe-api.onrender.com (stanje povezave z bazo: [`/health`](https://nailbabe-api.onrender.com/health))

Backend teče na brezplačnem strežniku, ki se po 15 minutah neaktivnosti ustavi, zato lahko prvi zahtevek po premoru traja do ene minute.

## Tehnologije

Predvideni tehnološki sklad vključuje React, TypeScript, Tailwind CSS in Vite za uporabniški vmesnik; Node.js, Express.js in JavaScript za backend ter REST API; PostgreSQL za podatkovno bazo; JWT in bcrypt za avtentikacijo. Za lokalni razvoj so predvideni npm ter Docker in Docker Compose. Fotografije in e-poštna obvestila uporabljajo predvideni shrambi oziroma storitvi, kot so Multer in Nodemailer/SMTP. Sklad je podrobneje opisan v [arhitekturi in tehnološkem skladu](docs/04-arhitektura-in-tehnoloski-sklad.md).

## Lokalna namestitev

### Zahteve

- Git
- Node.js in npm
- PostgreSQL

### Fork in prenos projekta

1. Na GitHubu izberite **Fork**.
2. Klonirajte svoj fork in vstopite v projekt:

   ```bash
   git clone https://github.com/VAŠ-UPORABNIK/NailBabe.git
   cd NailBabe
   ```

   URL zamenjajte z URL-jem svojega forka.

### Podatkovna baza

Ustvarite prazno PostgreSQL podatkovno bazo, na primer `nailbabe`. Primer, če imate nameščena orodja PostgreSQL:

Uporabnik v `DATABASE_URL` mora imeti pravice za ustvarjanje tabel in PostgreSQL razširitev, ki jih zahtevajo migracije.

### Okoljske spremenljivke

Ustvarite lokalni datoteki `.env` iz priloženih primerov:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

V `backend/.env` nastavite `DATABASE_URL` za svojo podatkovno bazo. Ustvarite različni skrivnosti za JWT:

```bash
openssl rand -hex 32
openssl rand -hex 32
```

Prvo vrednost vnesite kot `JWT_SECRET`, drugo pa kot `JWT_REFRESH_SECRET`. `SMTP_USER` in `SMTP_PASS` sta potrebna samo za pošiljanje e-poštnih vabil nail artistom. Skrivnosti in lokalni `.env` datoteki ne dodajajte v Git.

`frontend/.env` privzeto uporablja backend na `http://localhost:3000`. Če spremenite naslov ali vrata backend strežnika, posodobite `VITE_API_BASE_URL` in `VITE_IMAGE_UPLOAD_URL`.

### Namestitev in zagon

V prvem terminalu namestite backend odvisnosti, zaženite migracije in zaženite API:

```bash
cd backend
npm install
node scripts/migrate.js
npm run dev
```

Backend privzeto posluša na `http://localhost:3000`. Preverite povezavo z bazo na `http://localhost:3000/health`. `npm run dev` zažene strežnik z `node --watch`, ki ga ob vsaki spremembi kode samodejno ponovno zažene; `npm start` (`node index.js`) ga zažene brez spremljanja sprememb.

V drugem terminalu namestite frontend odvisnosti in zaženite Vite:

```bash
cd frontend
npm install
npm run dev
```

Frontend privzeto teče na `http://localhost:5173`.

Naložene salonske fotografije se lokalno shranijo v `backend/uploads/`. Ta mapa je namenjena lokalnemu razvoju in je izključena iz Gita.

### Koristni ukazi

Migracije so razvrščene po datotekah in se izvajajo samo enkrat; ob naslednjem zagonu `node scripts/migrate.js` preskoči že izvedene migracije.

## Agentno programiranje

Projekt je pripravljen za delo s kodirnim agentom **[Claude Code](https://docs.claude.com/en/docs/claude-code/overview)**. Navodila, kontekst, ponovljivi postopki in varnostne omejitve so v repozitoriju, zato agent lahko dela samostojno.

### Zagon

1. Namestite Claude Code (zahteva Node.js 18+ in račun Claude):

   ```bash
   npm install -g @anthropic-ai/claude-code
   ```

2. Namestite odvisnosti backenda, frontenda in MCP strežnika (`npm ci` v `backend/`, `frontend/` in `mcp-server/`), da delujeta lint hook in testi, ter zgradite MCP strežnik (`npm run build` v `mcp-server/`).
3. V korenu projekta zaženite agenta:

   ```bash
   claude
   ```

4. Ob prvem zagonu odobrite MCP strežnika `playwright` in `nailbabe` iz `.mcp.json`. Strežnik `nailbabe` potrebuje agentov račun in okoljski spremenljivki `NAILBABE_AGENT_EMAIL` in `NAILBABE_AGENT_PASSWORD` (glej [`mcp-server/README.md`](mcp-server/README.md)). Povezavo preverite z ukazom `/mcp` v Claude Code ali s `claude mcp list` v terminalu.
5. Za preverjanje v brskalniku (Playwright MCP) morata teči backend in frontend (glej [Namestitev in zagon](#namestitev-in-zagon)).

Primer naloge za agenta: *»Razvij US-03 po skillu feature-spec.«*

### Datoteke za agenta

| Datoteka / mapa | Namen |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Glavna navodila: ukazi za namestitev, zagon, lint in teste, struktura projekta, konvencije, pravilo »lint in testi pred oddajo«, omejitve. |
| [`CLAUDE.md`](CLAUDE.md) | Vstopna točka za Claude Code; vključi `AGENTS.md` (`@AGENTS.md`). |
| [`.claude/settings.json`](.claude/settings.json) | Varnostne omejitve (`deny`: `.env`, zasebni ključi, `rm -rf`, `git push --force` …; `ask`: migracije, workflowi, odvisnosti, commit/push) in hook. |
| [`.claude/hooks/lint-changed-file.mjs`](.claude/hooks/lint-changed-file.mjs) | Hook, ki po vsakem urejanju datoteke zažene ESLint (backend) ali oxlint (frontend, `mcp-server/src/`) za spremenjeno datoteko. |
| [`.claude/skills/`](.claude/skills) | Ponovljivi postopki: `feature-spec` (spec → plan → tasks → implementacija), `add-api-endpoint`, `write-tests`, `write-adr`. |
| [`.mcp.json`](.mcp.json) | MCP strežniki: `playwright` (brskalnik za preverjanje UI, omejen na `localhost:5173` in `localhost:3000`) in `nailbabe` (lasten strežnik iz `mcp-server/`; poverilnice agentovega računa iz okoljskih spremenljivk prek `${...}`). |
| [`mcp-server/`](mcp-server) | Lasten MCP strežnik `nailbabe` (TypeScript, stdio): orodja `search_salons`, `get_salon`, `list_my_services` (branje, dovoljena) in `create_service` (pisanje, s potrditvijo) ter vir `nailbabe://data-model`; kliče REST API z ločenim agentovim računom ([ADR 0010](docs/adr/0010-mcp-streznik-prek-rest-api.md)). |
| [`docs/specs/`](docs/specs) | Specifikacije funkcionalnosti, razvitih z agentom (`spec.md`, `plan.md`, `tasks.md`). |
| [`docs/`](docs) | Uporabniške zgodbe, podatkovni model, ADR-ji in pregled projekta (glej spodaj). |

Konfiguracija `.mcp.json` je pripravljena za Windows (`cmd /c npx …`). Na macOS in Linuxu odstranite `"cmd", "/c"` in kot ukaz uporabite neposredno `npx`.

Playwright MCP uporablja brskalnik **Microsoft Edge** (`--browser msedge`), ker je na Windows nameščen privzeto, Google Chrome (privzeti brskalnik Playwrighta) pa ni nujno nameščen. Če Edga nimate, nastavite drug nameščen brskalnik (npr. `chrome`) ali namestite Playwrightov Chromium (`npx playwright install chromium` in `--browser chromium`).

## CI/CD cevovod

Cevovod je definiran v [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) in se sproži ob vsakem pull requestu v vejo `main` ter ob vsakem pushu na `main`. Spremembe se razvijajo v ločenih vejah in v `main` združujejo prek pull requestov; zaščita veje `main` zahteva uspešne preverbe `lint`, `build`, `test`, `mcp-server`, `e2e` in `megalinter`.

| Faza | Kaj naredi |
|---|---|
| **lint** | Preveri slog in kakovost kode: ESLint za backend (`backend/eslint.config.js`), oxlint za frontend (`frontend/.oxlintrc.json`). Ob napaki job pade. |
| **build** | Namesti odvisnosti z npm cachingom, preveri sintakso backenda in zgradi frontend (`tsc -b` + `vite build`). Rezultate shrani kot artefakta `frontend-dist` in `backend-build`. |
| **test** | Zažene teste z Vitest za backend in frontend ter poročilo o pokritosti kode shrani kot artefakt `coverage-reports`. Če pade kateri koli test, pade cevovod. |
| **mcp-server** | Lint (oxlint), build (`tsc`) in testi MCP strežnika iz `mcp-server/`. |
| **e2e** | Zažene PostgreSQL kot service container, izvede migracije, zgradi frontend in požene 5 E2E-testov s Playwright (`e2e/`, Chromium), ki sami zaženeta backend in frontend. Če test pade, pade job; videoposnetki neuspelih testov se naložijo kot artefakt `e2e-failed-test-videos`, HTML poročilo s tracei pa kot `e2e-playwright-report`. Na pull requestu job objavi (in ob naslednjem zagonu posodobi) komentar z rezultati testov in povezavo do videoposnetkov. |
| **megalinter** | Samo na pull requestu: MegaLinter ([`.mega-linter.yml`](.mega-linter.yml)) s petimi preverjanji (glej [Analiza kode](#analiza-kode-megalinter)). Če katero pade, pade job in pull requesta ni mogoče združiti. Rezultate objavi kot komentar na PR, poročila pa shrani kot artefakt `megalinter-reports`. |
| **deploy** | Izvede se samo ob pushu na `main` in samo, če uspejo vsi prejšnji jobi. Uporabi artefakte iz joba `build`: zažene migracije baze na Neon, artefakt backenda zapakira v Docker sliko (`ghcr.io`) in jo namesti na Render, artefakt frontenda pa naloži na Netlify. |

Faze `lint`, `build`, `test`, `mcp-server`, `e2e` in `megalinter` tečejo vzporedno, `deploy` (samo ob pushu na `main`) pa počaka na vse razen `megalinter`, ki ob pushu ne teče.

### Analiza kode (MegaLinter)

MegaLinter (flavor `javascript`, v10.2.0) teče ob pull requestu v `main` z nastavitvijo `VALIDATE_ALL_CODEBASE: false`: linterja ESLint pregledata samo datoteke, spremenjene glede na `main`. Preverjanja na ravni repozitorija (jscpd, Semgrep, Trivy) po zasnovi vedno pregledajo celoten repozitorij.

| Linter (`ENABLE_LINTERS`) | Kaj preverja | Konfiguracija |
|---|---|---|
| `JAVASCRIPT_ES` | Backend (`.js`, `.mjs`) | [`eslint.config.js`](eslint.config.js) v korenu |
| `TYPESCRIPT_ES` | Frontend, MCP strežnik in E2E-testi (`.ts`, `.tsx`) | [`eslint.config.js`](eslint.config.js) v korenu (typescript-eslint) |
| `COPYPASTE_JSCPD` | Podvojena koda; pade nad 3 % podvojenih vrstic (ob uvedbi 0,88 %). Izločeni so `node_modules`, `dist`, `coverage`, generirane shadcn komponente (`components/ui`), lock datoteke in poročila. | [`.jscpd.json`](.jscpd.json) |
| `REPOSITORY_SEMGREP` | Varnostna pravila za sklad (`p/javascript`, `p/typescript`, `p/react`, `p/nodejs`, `p/expressjs`, `p/jwt`, `p/secrets`) in lastna pravila za bližnjice agentov | [`.semgrep/agent-shortcuts.yml`](.semgrep/agent-shortcuts.yml) |
| `REPOSITORY_TRIVY` | Znane ranljivosti v odvisnostih (`package-lock.json` backenda, frontenda, MCP strežnika in E2E); pade pri ranljivosti HIGH ali CRITICAL, za katero obstaja popravek | `.mega-linter.yml` |

Korenski `eslint.config.js` je strožji od linterjev posameznih paketov in je namenjen samo MegaLinterju. Preverja:

- **potencialne napake:** nedosegljiva koda (`no-unreachable`, `no-unreachable-loop`), nepravilna obravnava izjem (`no-unsafe-finally`, `no-useless-catch`, `preserve-caught-error`), `no-promise-executor-return`, `no-self-compare`, `no-constant-binary-expression`;
- **vzdržljivost:** neuporabljene spremenljivke, kompleksnost funkcij (`complexity` ≤ 15), globina gnezdenja (`max-depth` ≤ 4), število parametrov (`max-params` ≤ 5);
- **bližnjice agentov:** prazen `catch` (`no-empty`), fokusirani ali preskočeni testi (`test.only`, `.skip`, `.fixme`, `.todo` – `no-restricted-properties`), komentarji `TODO`/`FIXME`/`not implemented` (`no-warning-comments`) in `@ts-ignore` (`@typescript-eslint/ban-ts-comment`). Semgrep dodaja `throw new Error("not implemented")`, prazen `.catch(() => {})` in navidezne asercije v testih (`expect(x).toBe(x)`).

Lokalno (v korenu repozitorija):

```bash
npm ci
npm run lint:quality            # ESLint z MegaLinterjevo konfiguracijo nad vso kodo
npx mega-linter-runner@10.2.0 --flavor javascript   # celoten MegaLinter (potreben Docker)
```

### E2E-testi

Testi v [`e2e/tests/`](e2e/tests) pokrivajo glavne uporabniške tokove: registracijo in prijavo stranke, ustvarjanje salona s sliko, objavo storitve, iskanje salona z ogledom profila ter zaščito strani glede na prijavo in vlogo. Vsak test si ustvari lastne uporabnike z unikatnimi e-naslovi, zato jih lahko poganjamo na bazi z obstoječimi podatki.

Lokalni zagon (baza, backend in frontend morajo teči, testi jih uporabijo; brskalnik je Microsoft Edge):

```bash
cd e2e
npm ci
npx playwright install ffmpeg   # samo prvič, za snemanje videa
npm test
npm run report                  # HTML poročilo z videi in tracei
```

### Okolje za namestitev

| Del | Storitev |
|---|---|
| Podatkovna baza (PostgreSQL) | [Neon](https://neon.tech) |
| Backend | [Render](https://render.com) (Docker slika iz GitHub Container Registry) |
| Frontend | [Netlify](https://www.netlify.com) |

Job `deploy` uporablja GitHub okolje `production`, v katerem so shranjene skrivnosti `DATABASE_URL`, `RENDER_DEPLOY_HOOK_URL`, `NETLIFY_AUTH_TOKEN` in `NETLIFY_SITE_ID`. URL backenda se v frontend nastavi ob gradnji prek GitHub spremenljivk `VITE_API_BASE_URL` in `VITE_IMAGE_UPLOAD_URL`, naslov frontenda pa backend prebere iz okoljske spremenljivke `FRONTEND_URL` (CORS in povezave v e-poštnih vabilih).

### Lokalni zagon preverb

```bash
cd backend
npm run lint
npm test
npm run test:coverage

cd ../frontend
npm run lint
npm run build
npm test
```

## Dokumentacija

- [Zasnova rešitve](docs/01-zasnova-resitve.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [Wireframes](docs/06-wireframes.md)
- [Pregled projekta](docs/07-pregled-projekta.md)
