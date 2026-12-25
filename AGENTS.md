# AGENTS.md – NailBabe 💅🏽

Navodila za kodirnega agenta. NailBabe je spletna platforma za iskanje lepotnih salonov in rezervacijo terminov pri nail artistih. Monorepo: `backend/` (Node.js + Express 5, JavaScript, PostgreSQL), `frontend/` (React 19 + TypeScript + Vite + Tailwind 4 + shadcn/ui) in `mcp-server/` (MCP strežnik za agenta, TypeScript).

## Ukazi

Vse ukaze poganjaj iz ustrezne mape (`backend/`, `frontend/` ali `mcp-server/`).

| Namen | Backend (`cd backend`) | Frontend (`cd frontend`) | MCP strežnik (`cd mcp-server`) |
|---|---|---|---|
| Namestitev | `npm ci` | `npm ci` | `npm ci` |
| Zagon (razvoj) | `npm run dev` (port 3000, `node --watch` – ob spremembi kode se sam ponovno zažene) | `npm run dev` (port 5173) | zažene ga Claude Code iz `.mcp.json` (`node mcp-server/dist/index.js`); ročno `npm start` (stdio) |
| Lint | `npm run lint` (ESLint) | `npm run lint` (oxlint) | `npm run lint` (oxlint) |
| Testi | `npm test` (Vitest) | `npm test` (Vitest) | `npm test` (Vitest) |
| Pokritost | `npm run test:coverage` | `npm run test:coverage` | `npm run test:coverage` |
| Build | – (CI preveri sintakso z `node --check`) | `npm run build` (`tsc -b && vite build`) | `npm run build` (`tsc`: tipi s testi, nato prevod v `dist/`) |

Lokalna baza: `docker compose up -d` v korenu (PostgreSQL 16 na `localhost:5432`, baza `nailbabe`), nato `node scripts/migrate.js` v `backend/`. Zdravje API-ja: `GET http://localhost:3000/health`.

Teste in lint lahko poganjaš brez baze – testi bazo mockajo (`tests/helpers.js`), testi `mcp-server/` pa `fetch`.

## Struktura projekta

```
backend/
  index.js                 # Express aplikacija, montira /api/v1/users in /api/v1/salons
  src/routes/*.routes.js   # definicije poti (Router), samo povezovanje na kontrolerje
  src/controllers/*.js     # logika končnih točk, SQL poizvedbe prek req.db.query
  src/middleware/          # authenticateToken (JWT), uploadSalonImage (multer)
  src/config/db.js         # pg Pool, query(), withTransaction()
  db/migrations/NNN_*.sql  # SQL migracije, izvaja jih scripts/migrate.js
  tests/*.test.js          # Vitest testi kontrolerjev, helpers.js (mockRes, mockDb)
frontend/src/
  main.tsx                 # usmerjanje (react-router), ProtectedRoute za prijavljene
  pages/                   # strani; (auth)/ = strani za prijavljene uporabnike
  components/              # lastne komponente (kebab-case.tsx); components/ui = generirane shadcn komponente
  context/AuthContext.tsx  # accessToken, user, login/logout
  lib/api.ts               # apiFetch() in tipizirane funkcije za klice API-ja
mcp-server/src/            # lasten MCP strežnik nailbabe (TypeScript, stdio), kliče REST API; testi *.test.ts zraven datotek
e2e/tests/*.spec.ts        # E2E-testi uporabniških tokov (Playwright); support.ts = pomožne funkcije in priprava podatkov prek API-ja
eslint.config.js, .mega-linter.yml, .jscpd.json, .semgrep/   # analiza kode za MegaLinter (glej README, razdelek Analiza kode)
docs/                      # dokumentacija projekta (glej spodaj)
```

## Dokumentacija – kdaj jo preberi

- `docs/05-uporabniske-zgodbe.md` – uporabniške zgodbe (US-xx) s sprejemnimi kriteriji. **Preberi pred vsako novo funkcionalnostjo.**
- `docs/03-podatkovni-model.md` – načrtovani podatkovni model. Dejanske tabele so v `backend/db/migrations/` – ko se razlikujeta, velja migracija.
- `docs/adr/` – arhitekturne odločitve. Preberi, preden spreminjaš arhitekturo, avtentikacijo, shranjevanje datotek ali e-pošto.
- `docs/07-pregled-projekta.md` – kaj je implementirano in kaj ne. Razdelki 1–3 so pregled ob prevzemu (se ne spreminjajo), razdelek *Posodobitve po prevzemu* se dopolni ob vsaki novi funkcionalnosti. Za trenutno stanje preberi oboje.
- `docs/specs/NNN-<ime>/` – specifikacije funkcionalnosti (`spec.md`, `plan.md`, `tasks.md`).
- `docs/06-wireframes.md` in `docs/wireframes/` – izgled strani.

## Konvencije

**Splošno**
- Imena v kodi (spremenljivke, funkcije, datoteke) so v angleščini; dokumentacija in nova besedila v uporabniškem vmesniku v slovenščini.
- Brez razlagalnih komentarjev v kodi: razlogi za odločitve (npr. vrstni red poti) gredo v `plan.md` ali opis PR, varovalo pa je test.
- Commit sporočila: `feat: …`, `fix: …`, `docs: …`, `test: …`, `ci: …`, `chore: …` + kratek opis v slovenščini.
- Veje: `feature/<opis>`, `fix/<opis>`, `docs/<opis>`, `chore/<opis>`; v `main` pridejo spremembe samo prek PR.

**Backend**
- ES moduli (`import`/`export`), relativni uvozi s končnico `.js`.
- Kontroler: `export const imeAkcije = async function (req, res) { … }`, camelCase. Baza vedno prek `req.db.query(sql, params)` (zaradi testov), nikoli z uvozom `pool` v kontrolerju.
- SQL vedno parametriziran (`$1, $2`), nikoli z lepljenjem nizov.
- Odgovori: `res.status(koda).json({ … })`. Napake so `{ message: '…' }` **v angleščini** (tako dela obstoječa koda; frontend sporočilo prikaže takšno, kot je): 400 validacija, 401 ni prijave, 403 ni dovoljeno, 404 ne obstaja, 409 konflikt, 500 `Internal server error`.
- Vsaka napaka v `catch` se zabeleži s `console.error('<imeAkcije> error:', error)`.
- Poti: `/api/v1/<vir>` (množina, kebab-case), zaščitene poti uporabljajo `authenticateToken`.
- Neuporabljeni argumenti imajo predpono `_` (ESLint pravilo).

**Frontend**
- Datoteke komponent v kebab-case (`salon-card.tsx`), komponente v PascalCase, hooki `use-*.ts`.
- Klici API-ja samo prek funkcij v `src/lib/api.ts` (z `apiFetch`) in tipov, ki so tam definirani.
- UI gradniki iz `src/components/ui` (shadcn); stili s Tailwind razredi.
- Povezava z videzom gumba je `<Link className={cn(buttonVariants({ … }))}>`, ne `<Button render={<Link />}>`: Base UI pri slednjem v konzoli javi napako `nativeButton`, `nativeButton={false}` pa povezavi da vlogo gumba. `cn` je obvezen, ker razrešuje konflikte razredov (npr. obroba pri `outline`). Obstoječi primer v `dashboard.tsx` (*»Ogled profila«*) je napačen – ne kopiraj ga.
- Nove strani dodaj v `src/main.tsx`; strani za prijavljene znotraj `<ProtectedRoute />`.

**Testi**
- Vitest. Backend testi v `backend/tests/<ime>.test.js`, frontend testi zraven datoteke (`api.test.ts`).
- Vsaka nova ali spremenjena končna točka in funkcija v `lib/` dobi teste. Kaj morajo pokriti in kako jih pisati, določa skill `write-tests`.

## Pravilo pred oddajo spremembe

Preden rečeš, da je naloga končana, **obvezno** poženi in popravi vse napake:

1. `npm run lint` in `npm test` v `backend/`, če si spreminjal backend.
2. `npm run lint`, `npm test` in `npm run build` v `frontend/`, če si spreminjal frontend.
3. `npm run lint`, `npm test` in `npm run build` v `mcp-server/`, če si spreminjal MCP strežnik.
4. `npm run lint` in `npm run typecheck` v `e2e/`, če si spreminjal E2E-teste; če si spreminjal uporabniški tok, ki ga pokriva E2E-test, prosi uporabnika, da požene `npm test` v `e2e/` (potrebuje tekoče bazo, backend in frontend).
5. `npm run lint:quality` v korenu repozitorija (strožja pravila, ki jih v PR preveri MegaLinter: prazen `catch`, `test.only`/`.skip`, `TODO`, kompleksnost …), za vsako spremembo kode. Pravil ne obidi z `eslint-disable` ali `.skip`: težavo odpravi.
6. V povzetku navedi, katere ukaze si pognal in ali so uspeli. Če test pade, tega ne skrivaj.

Isti koraki tečejo v CI (`.github/workflows/ci-cd.yml`: lint → build → test → deploy; MCP strežnik v ločenem jobu `mcp-server`, E2E-testi v jobu `e2e`), ki mora ostati zelen.

## Omejitve

Pravila veljajo na dveh ravneh in so uveljavljena v `.claude/settings.json`.

### Prepovedano – tudi s potrditvijo ne (`deny`)

- Branje in urejanje skrivnosti: `.env`, `.env.local`, `.env.development`, `.env.production`, `*.pem`, `*.key`, `id_rsa*`. Imena spremenljivk najdeš v `backend/.env.example` in `frontend/.env.example`. Če je potrebna nova spremenljivka, jo dodaj v `.env.example` in povej uporabniku, katero vrednost naj vpiše v `.env`.
- Nevarni ukazi: `rm -rf`, `git push --force` / `-f`, `git reset --hard`, `git clean -f`, `DROP` prek `psql`.

### Samo z izrecno potrditvijo uporabnika (`ask`)

- Vse v `backend/db/migrations/`. Dovoljena je samo **nova** migracija `NNN_opis.sql`; obstoječih migracij ne urejaj nikoli, ker so že izvedene na produkcijski bazi – spremembo sheme vedno naredi z novo migracijo. (Claude Code pri pravilih ne loči novih in obstoječih datotek, zato pri potrditvi uporabnik preveri, da gre za novo datoteko.)
- `.github/workflows/` – CI/CD cevovod in deploy.
- Konfiguracija okolja: `.env.example`, `docker-compose.yml`, `backend/Dockerfile`.
- Konfiguracija agenta: `.claude/settings.json`, `.mcp.json`.
- Odvisnosti: `package.json`, `package-lock.json`, `npm install <paket>`.
- `frontend/src/components/ui/` – generirane shadcn komponente.
- `git commit` in `git push` – privzeto ju izvaja uporabnik sam; agent predlaga ukaze in sporočilo commita.

### Hook – samodejni lint

Po vsakem `Edit`/`Write` datoteke v `backend/` (`.js`), `frontend/src/` (`.ts`, `.tsx`; brez `components/ui/`) ali `mcp-server/src/` (`.ts`) se zažene `eslint --fix` oziroma `oxlint --fix --deny-warnings` za to datoteko (`.claude/hooks/lint-changed-file.mjs`); pri oxlintu so tudi opozorila napaka. Če hook javi napako, jo popravi takoj.

## Skills (`.claude/skills/`)

- `feature-spec` – **vsaka** nova funkcionalnost gre skozi specifikacijski tok (spec → plan → tasks → implementacija).
- `add-api-endpoint` – nova končna točka na backendu (route + controller + test + `lib/api.ts`).
- `write-tests` – pisanje Vitest testov po konvencijah projekta.
- `write-adr` – zapis nove arhitekturne odločitve.

## MCP (`.mcp.json`)

Okoljske spremenljivke v `.mcp.json` vedno zapiši s privzeto vrednostjo `${VAR:-…}` (za poverilnice prazno: `${VAR:-}`): če spremenljivka brez privzete vrednosti ni nastavljena, Claude Code ne naloži celotnega `.mcp.json` in ne deluje noben strežnik.

- `nailbabe` – lasten MCP strežnik iz `mcp-server/` (podrobnosti v `mcp-server/README.md`). Orodja `search_salons`, `get_salon`, `list_my_services` (branje, dovoljena brez vprašanja) in `create_service` (pisanje, vedno s potrditvijo uporabnika), vir `nailbabe://data-model`. Deluje v imenu ločenega agentovega računa (vodja salona s salonom); poverilnici `NAILBABE_AGENT_EMAIL` in `NAILBABE_AGENT_PASSWORD` sta samo v uporabnikovih okoljskih spremenljivkah – ne beri ju, ne izpisuj in ne zapisuj v datoteke. Potreben je tekoč backend (`:3000`) in `npm run build` v `mcp-server/` po vsaki spremembi strežnika (nato ponovna povezava v `/mcp`). Ob novi migraciji, ki spremeni tabele `salon`, `nail_artist`, `service`, `category` ali `regions`, posodobi `mcp-server/src/data-model.ts`.
- `playwright` – brskalnik za preverjanje delovanja UI. Uporablja Microsoft Edge (`--browser msedge`), ker Chrome ni nujno nameščen; brskalnika ne nameščaj sam. Pred uporabo morata teči backend (`:3000`) in frontend (`:5173`) – zaženi ju uporabnik; če ne tečeta, ga prosi za zagon. Brskalnik sme dostopati samo do `localhost:5173` in `localhost:3000`, profil je začasen (`--isolated`). Za prijavo uporabi testni račun, ki ti ga da uporabnik – gesel ne zapisuj v datoteke.
