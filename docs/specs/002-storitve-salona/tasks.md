# 002 – Objava storitev salona – naloge

Načrt: [plan.md](plan.md)

- [x] **T1 – Migracija `008_create_service.sql`** (SK-1–SK-5, SK-10)
  - Datoteke: `backend/db/migrations/008_create_service.sql` (**nova** – zahteva potrditev uporabnice; obstoječih migracij ne spreminjamo)
  - Tabela `service` (`salon_id` `ON DELETE CASCADE`, `category_id` → `category`, `name` `CHECK (btrim(name) <> '')`, `duration_minutes` `CHECK BETWEEN 1 AND 480`, `price NUMERIC(10,2) CHECK >= 0`, `created_at`), indeks `service_salon_id_idx`. Brez `UNIQUE` na nazivu.
  - Preverjanje: uporabnica požene `node scripts/migrate.js` v `backend/` na lokalni bazi
  - Commit: `feat: tabela storitev salona`

- [x] **T2 – Kontroler storitev s testi** (SK-1–SK-6, SK-9, SK-10)
  - Datoteke: `backend/src/controllers/service.controller.js` (nova), `backend/tests/service.controller.test.js` (nova)
  - `SERVICE_LIST_SQL` (izvožena), notranji `findManagerSalon(req)` (403), `getMySalonServices`, `createService` z validacijo po tabeli v planu, `23503` → 400 `Invalid category_id`, 500 s `console.error('<akcija> error:', error)`.
  - Testi: 201 s `salon.id` iz poizvedbe vodje in obrezanim nazivom; `salon_id` v telesu ignoriran; mejni primeri naziva (prazen, presledki, 150/151), trajanja (0, -5, 30.5, 481, `"abc"`, 1, 480), cene (manjka, -1, `"abc"`, `""`, 10.555, 1e9, 0, `"35.50"`), kategorije (manjka, 0, `"x"`, `23503`); 403 brez vstavljanja; enak naziv → 201; 500 za obe akciji; `getMySalonServices` 200 s parametrom `[salon.id]` in 403.
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
  - Commit: `feat: končni točki za storitve salona`

- [x] **T3 – Poti `/my-salon/services` in test routerja** (SK-1, SK-6)
  - Datoteke: `backend/src/routes/salon.routes.js`, `backend/tests/salon.routes.test.js`
  - `router.get` in `router.post("/my-salon/services", authenticateToken, …)` pred `/:id`.
  - Testi: prvi handler GET in POST `/my-salon/services` je `authenticateToken`; GET `/my-salon/services` je registriran pred GET `/:id`; obstoječi testi ostanejo zeleni.
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
  - Commit: `feat: poti za storitve salona`

- [x] **T4 – Storitve v profilu salona** (SK-7, SK-8, SK-9)
  - Datoteke: `backend/src/controllers/salon.controller.js`, `backend/tests/salon.controller.test.js`
  - `getSalonProfile` izvede tretjo poizvedbo (`SERVICE_LIST_SQL`, parameter `[salonId]`) in vrne `services`.
  - Testi: odgovor vsebuje `services`; poizvedba ima `sv.salon_id = $1` in parameter `[salonId]`; prazen `services`; 404 brez poizvedbe storitev; obstoječi testi dobijo tretji mock `{ rows: [] }`.
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
  - Commit: `feat: storitve v profilu salona`

- [x] **T5 – API klient za storitve** (SK-1, SK-7)
  - Datoteke: `frontend/src/lib/api.ts`, `frontend/src/lib/api.test.ts`
  - Tipa `SalonService`, `CreateServicePayload`; `SalonProfile.services`; funkciji `getMySalonServices`, `createService`.
  - Testi: pot `/salons/my-salon/services`, metoda (GET/POST), JSON telo, glava `Authorization`; `ApiError` s statusom 400 ob zavrnitvi.
  - Preverjanje: `npm run lint` in `npm test` v `frontend/`
  - Commit: `feat: API klient za storitve salona`

- [ ] **T6 – Oblikovanje in validacija storitev** (SK-2–SK-5, SK-7)
  - Datoteke: `frontend/src/lib/services.ts` (nova), `frontend/src/lib/services.test.ts` (nova)
  - `formatServiceDuration`, `formatServicePrice` (`Intl.NumberFormat("sl-SI", EUR)`), `validateServiceForm` s slovenskimi sporočili in pretvorbo decimalne vejice.
  - Testi: `"60 min"`; `formatServicePrice("35.00")` → `"35,00\u00a0€"` (neprelomni presledek U+00A0), število in 0; `validateServiceForm` – veljaven vnos vrne `payload`, vsak neveljaven primer iz SK-2–SK-5 napako pri pravem polju, `"12,5"` → `12.5`.
  - Preverjanje: `npm run lint` in `npm test` v `frontend/`
  - Commit: `feat: oblikovanje in validacija storitev`

- [ ] **T7 – Komponenta `ServiceList` in profil salona** (SK-7, SK-8)
  - Datoteke: `frontend/src/components/service-list.tsx` (nova), `frontend/src/pages/(auth)/salon-profile.tsx`
  - Razdelek *Storitve in cenik* prikaže `ServiceList`, prazno stanje *»Salon še nima objavljenih storitev«* ostane za salon brez storitev.
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `frontend/`
  - Commit: `feat: prikaz storitev na profilu salona`

- [ ] **T8 – Stran storitev za vodjo salona** (SK-1–SK-6, SK-9, SK-10)
  - Datoteke: `frontend/src/pages/(auth)/services.tsx` (nova), `frontend/src/main.tsx`, `frontend/src/components/app-sidebar.tsx`
  - Preusmeritev ne-vodij na `/dashboard`; vodja brez salona → *»Najprej ustvarite salon.«* s povezavo (`Link` + `cn(buttonVariants(…))`); obrazec z napakami pri poljih in napako API-ja, podatki ob napaki ostanejo, ob uspehu počiščen obrazec in nova storitev v seznamu; napaka nalaganja → *»Storitev ni bilo mogoče naložiti. Poskusite znova.«*
  - Pot `/dashboard/services` znotraj `<ProtectedRoute />`; postavka *»Storitve«* v stranski vrstici za vodjo salona.
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `frontend/`
  - Commit: `feat: stran za objavo storitev salona`

- [ ] **T9 – Ročno preverjanje (Playwright MCP)** (SK-1–SK-10)
  - Pogoj: uporabnica zažene bazo (z migracijo 008), backend (`:3000`) in frontend (`:5173`) ter da testna računa vodje salona (s salonom) in stranke.
  - Scenariji: vodja doda storitev in jo vidi v seznamu (SK-1); napake obrazca za naziv, trajanje (0, 481), ceno (-1, 3 decimalke) in kategorijo – podatki ostanejo (SK-2–SK-5); zahteva mimo frontenda (`fetch` v brskalniku) z neveljavnim telesom vrne 400; stranka na `/dashboard/services` preusmerjena, `POST` s strankinim žetonom vrne 403 (SK-6); storitev na profilu salona z nazivom, kategorijo, trajanjem in ceno, profil drugega salona je brez nje (SK-7); profil salona brez storitev (SK-8); ustavljena baza → sporočilo o napaki (SK-9); dve storitvi z enakim nazivom (SK-10); konzola brez napak.
  - Scenariji, za katere v lokalni bazi ni podatkov, se označijo kot nepreverjeni.

- [ ] **T10 – Dokumentacija**
  - Datoteke: `docs/07-pregled-projekta.md` (vrstica v *Posodobitve po prevzemu*; razdelki 1–3 ostanejo nespremenjeni), `docs/specs/002-storitve-salona/tasks.md` (odkljukane naloge)
  - ADR 0009 in dopolnitev skilla `write-tests` (U+00A0) sta že zapisana v fazi spec/plan.
  - Commit: `docs: posodobljen pregled projekta za US-04`

- [ ] **T11 – Končno preverjanje in osnutek PR**
  - `npm run lint` in `npm test` v `backend/`; `npm run lint`, `npm test` in `npm run build` v `frontend/` (AGENTS.md)
  - Osnutek opisa PR po `templates/pr-description.md`, z razdelkom *Posegi* (ADR za šifrant kategorij, SK-4 iz 001 nadomeščen za storitve, pravilo U+00A0 v skillu `write-tests`).
