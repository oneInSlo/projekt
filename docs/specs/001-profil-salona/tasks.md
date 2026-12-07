# 001 – Pregled profila salona – naloge

Načrt: [plan.md](plan.md)

Baza: brez sprememb (glej plan), zato ni naloge za migracijo.

- [x] **T1 – Kontroler `getSalonProfile` s testi** (SK-2, SK-3, SK-5, SK-6, SK-7, SK-9)
  - Datoteke: `backend/src/controllers/salon.controller.js`, `backend/tests/salon.controller.test.js`
  - Validacija UUID (400), poizvedba aktivnega salona (`LEFT JOIN` kategorija in regija, 404), poizvedba aktivnih artistov brez `"user"`, 500 s `console.error('getSalonProfile error:', error)`.
  - Testi: 200 s parametri `[id]` in `is_active = true` v obeh poizvedbah; prazen `artists`; brez zasebnih stolpcev in `manager_id`; 400 brez klica baze; 404 brez poizvedbe artistov; 500.
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
  - Commit: `feat: končna točka za profil salona`

- [x] **T2 – Pot `GET /:id` in test routerja** (SK-1, SK-6, SK-8)
  - Datoteke: `backend/src/routes/salon.routes.js`, `backend/tests/salon.routes.test.js` (nova)
  - `router.get("/:id", authenticateToken, getSalonProfile)` registrirana za vsemi obstoječimi GET potmi.
  - Testi: prvi handler GET `/:id` je `authenticateToken`; GET `/:id` je za `/my-salon`, `/all`, `/find-salon`, `/categories`, `/regions`, `/get-categories`.
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
  - Commit: `feat: pot GET /api/v1/salons/:id`

- [x] **T3 – `ApiError` in `getSalonProfile` v API klientu** (SK-1, SK-6, SK-8, SK-9)
  - Datoteke: `frontend/src/lib/api.ts`, `frontend/src/lib/api.test.ts`
  - Razred `ApiError` (`status`), `apiFetch` vrže `ApiError`; tipa `SalonArtist`, `SalonProfile`; funkcija `getSalonProfile(id, accessToken)`.
  - Testi: `ApiError` s `status` in `message` (404, 500); `getSalonProfile` kliče `/salons/:id` z `Authorization` in kodiranim `id`; obstoječi testi ostanejo zeleni.
  - Preverjanje: `npm run lint` in `npm test` v `frontend/`
  - Commit: `feat: API klient za profil salona`

- [x] **T4 – `resolveImageUrl` v `lib/images.ts`** (SK-2, SK-5)
  - Datoteke: `frontend/src/lib/images.ts` (nova), `frontend/src/lib/images.test.ts` (nova), `frontend/src/pages/(auth)/dashboard.tsx` (samo uvoz, odstranitev lokalne funkcije in konstante)
  - Testi: `null`/prazen niz → `null`; absolutni `http(s)` URL; `data:` URL; relativna pot z in brez začetne `/`.
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `frontend/`
  - Commit: `chore: resolveImageUrl premaknjen v lib/images.ts`

- [x] **T5 – Pomožne funkcije profila** (SK-2, SK-5, SK-6, SK-9)
  - Datoteke: `frontend/src/lib/salon-profile.ts` (nova), `frontend/src/lib/salon-profile.test.ts` (nova)
  - `formatSalonAddress(salon)`, `isNotFoundError(error)`.
  - Testi: poln naslov, delni naslov, brez podatkov → `null`; `ApiError` 400/404 → `true`, 500 in navaden `Error` → `false`.
  - Preverjanje: `npm run lint` in `npm test` v `frontend/`
  - Commit: `feat: pomožne funkcije za prikaz profila salona`

- [x] **T6 – Stran profila salona** (SK-1–SK-9)
  - Datoteke: `frontend/src/components/profile-section.tsx` (nova), `frontend/src/pages/(auth)/salon-profile.tsx` (nova), `frontend/src/main.tsx`
  - Komponenta `ProfileSection` (naslov, vsebina, `emptyText`); stran z nalaganjem, napako (404/400 → *»Salon ne obstaja«*, sicer besedilo SK-9, povezava *»Nazaj na iskanje«*), naslovno sliko ali *»Salon nima slike«*, razdelki *O salonu*, *Kontakt*, *Delovni čas*, *Nail artisti*, *Storitve in cenik*, *Galerija del* z besedili praznih stanj iz SK-4 in SK-5.
  - Pot `/salon/:id` znotraj `<ProtectedRoute />`.
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `frontend/`
  - Commit: `feat: stran profila salona`

- [x] **T7 – Ročno preverjanje (Playwright MCP)** (SK-1–SK-9)
  - Pogoj: uporabnica zažene bazo, backend (`:3000`) in frontend (`:5173`) ter da testni račun stranke.
  - Scenariji: klik *»Ogled profila«* iz iskanja (SK-1); salon s polnimi podatki in artisti (SK-2, SK-3); prazni razdelki storitev, delovnega časa in galerije (SK-4); salon brez slike/opisa/kontakta/artistov (SK-5); neobstoječ in neveljaven ID (SK-6); odgovor API-ja v zavihku omrežja brez zasebnih podatkov (SK-7); odjavljen uporabnik → `/login` (SK-8); ustavljena baza → besedilo SK-9 (SK-9); konzola brez napak; iskanje še vedno deluje (vrstni red poti).
  - Če katerega od podatkov (npr. salon brez slike ali neaktiven artist) ni v lokalni bazi, ga uporabnica pripravi ali se scenarij označi kot nepreverjen.
  - Rezultat (2026-12-07, Edge prek Playwright MCP, trije saloni v lokalni bazi):
    - SK-1, SK-2, SK-4, SK-6, SK-8, SK-9 in delovanje iskanja preverjeni na pravih podatkih. SK-9: baza ustavljena po prijavi, odprt profil z navigacijo v aplikaciji (ob ponovnem nalaganju strani `/users/refresh` brez baze vrne 500 in odjavi uporabnika).
    - SK-3 in SK-5 (artisti, manjkajoč opis in kontakt, slika, ki se ne naloži): v bazi ni ustreznih podatkov, zato je bil odgovor `GET /salons/:id` prestrežen v brskalniku (`page.route`). Izločanje neaktivnih artistov pokriva samo backend unit test. *»Salon nima slike«* preverjen tudi na pravih podatkih.
    - SK-7: odgovor brez `manager_id`; stolpce artistov pokriva unit test (v bazi ni artistov).
    - Popravek med preverjanjem: *»Nazaj na iskanje«* je bil `Button` z `render={<Link />}`, kar je v konzoli sprožilo napako Base UI (`nativeButton`); zamenjan s pravim `Link` z razredi `cn(buttonVariants({ variant: "outline" }))`. Ista obstoječa napaka ostaja na *»Ogled profila«* v `dashboard.tsx` (izven obsega).

- [x] **T8 – Dokumentacija**
  - Datoteke: `docs/07-pregled-projekta.md` (vrstica v *Posodobitve po prevzemu*; razdelki 1–3 ostanejo nespremenjeni), `docs/specs/001-profil-salona/tasks.md` (odkljukane naloge)
  - Commit: `docs: posodobljen pregled projekta za US-03`

- [ ] **T9 – Končno preverjanje in osnutek PR**
  - `npm run lint` in `npm test` v `backend/`; `npm run lint`, `npm test` in `npm run build` v `frontend/` (AGENTS.md)
  - Osnutek opisa PR po `templates/pr-description.md`, z razdelkom *Posegi* (zmanjšan obseg brez novih tabel, glava spec kot tabela, test routerja za zaščitene poti).
