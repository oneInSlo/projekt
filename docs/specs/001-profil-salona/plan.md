# 001 – Pregled profila salona – tehnični načrt

Specifikacija: [spec.md](spec.md)

## Pregled rešitve

Backend dobi eno novo zaščiteno končno točko `GET /api/v1/salons/:id`, ki z dvema parametriziranima poizvedbama vrne javne podatke aktivnega salona in njegove aktivne nail artiste. Frontend dobi novo stran `/salon/:id` znotraj `ProtectedRoute` (z enako postavitvijo kot `/dashboard`: stranska vrstica + vsebina), na katero že vodi gumb *»Ogled profila«*. Razdelki *Storitve in cenik*, *Delovni čas* in *Galerija del* so statična prazna stanja – API zanje ne vrača podatkov, ker jih v bazi ni (glej spec, *Izven obsega*). Da lahko stran loči »salon ne obstaja« (400/404) od napake strežnika (500), `apiFetch` začne metati `ApiError` s statusno kodo.

## Podatkovna baza

Brez sprememb. Uporabljene so obstoječe tabele `salon`, `category`, `regions` in `nail_artist`.

## Backend

| Metoda | Pot | Avtorizacija | Opis |
|---|---|---|---|
| GET | `/api/v1/salons/:id` | prijavljen (`authenticateToken`), katerakoli vloga | Profil aktivnega salona z aktivnimi artisti |

**Kontroler:** `getSalonProfile` v `backend/src/controllers/salon.controller.js`.

**Pot:** `router.get("/:id", authenticateToken, getSalonProfile)` v `salon.routes.js`, registrirana **za** vsemi obstoječimi GET potmi (`/categories`, `/regions`, `/get-categories`, `/my-salon`, `/find-salon`, `/all`), da `/:id` ne prestreže teh poti.

**Parametri:** `id` (UUID) v poti. Validacija z enakim regularnim izrazom kot `authorizeSalonMutation` (`/^[0-9a-f-]{36}$/i`).

**Poizvedbi** (obe parametrizirani z `$1`):

1. Salon:
   ```sql
   SELECT s.id, s.name, s.description, s.category_id, c.name AS category_name,
          s.region_id, r.name AS region_name, s.address, s.city, s.postal_code,
          s.phone, s.email, s.instagram, s.image_url
   FROM salon s
   LEFT JOIN category c ON c.id = s.category_id
   LEFT JOIN regions r ON r.id = s.region_id
   WHERE s.id = $1 AND s.is_active = true
   ```
   `LEFT JOIN` na kategorijo (za razliko od iskanja), ker je `salon.category_id` v shemi lahko `NULL` – salon brez kategorije mora prikazati profil, ne 404. Stolpca `manager_id` ne vračamo.
2. Artisti (samo, če salon obstaja):
   ```sql
   SELECT id, display_name, specialty, bio, experience_years
   FROM nail_artist
   WHERE salon_id = $1 AND is_active = true
   ORDER BY display_name, id
   ```
   Brez `JOIN` na `"user"` – tako odgovor po konstrukciji ne vsebuje e-pošte, gesla ali žetonov (SK-7). `is_active = true` izloči artiste, ki povabila še niso sprejeli (SK-3).

**Odgovori:**

| Koda | Kdaj | Telo |
|---|---|---|
| 200 | salon obstaja in je aktiven | `{ salon: { id, name, description, category_id, category_name, region_id, region_name, address, city, postal_code, phone, email, instagram, image_url, artists: [{ id, display_name, specialty, bio, experience_years }] } }` |
| 400 | `id` ni veljaven UUID | `{ message: 'Invalid salon ID' }` |
| 401 | ni žetona (middleware) | `{ message: 'Unauthorized. No token provided.' }` |
| 404 | salona ni ali ni aktiven | `{ message: 'Salon not found' }` |
| 500 | napaka baze | `{ message: 'Internal server error' }` + `console.error('getSalonProfile error:', error)` |

## Frontend

**`src/lib/api.ts`**
- Nov razred `ApiError extends Error` z lastnostjo `status: number`. `apiFetch` ob neuspešnem odgovoru vrže `ApiError` namesto `Error`. Obstoječa koda ostane združljiva, ker je `ApiError` podrazred `Error` in `message` ostane enak.
- Nova tipa `SalonArtist` (`id`, `display_name: string | null`, `specialty`, `bio`, `experience_years` – vsi razen `id` lahko `null`) in `SalonProfile` (vsa polja salona iz odgovora, nullable kjer je stolpec v bazi nullable, + `artists: SalonArtist[]`).
- Nova funkcija `getSalonProfile(id: string, accessToken: string)` → `apiFetch<{ salon: SalonProfile }>(`/salons/${encodeURIComponent(id)}`, { accessToken })`.

**`src/lib/images.ts`** (novo)
- `resolveImageUrl(url)` premaknjena iz `dashboard.tsx` (nespremenjena logika, `VITE_IMAGE_UPLOAD_URL`), da jo uporabljata iskanje in profil. `dashboard.tsx` jo uvozi.

**`src/lib/salon-profile.ts`** (novo)
- `formatSalonAddress(salon)` – sestavi »ulica, poštna številka mesto« iz neničelnih delov; vrne `null`, ko ni nobenega dela (prikaz *»ni podatka«*).
- `isNotFoundError(error)` – `true` za `ApiError` s statusom 400 ali 404 (prikaz *»Salon ne obstaja«*), sicer `false` (prikaz *»Profila salona ni bilo mogoče naložiti. Poskusite znova.«*).

**`src/pages/(auth)/salon-profile.tsx`** (nova stran)
- Prebere `id` z `useParams`, `accessToken` iz `useAuth`, pokliče `getSalonProfile`; stanja: nalaganje (*»Nalagam profil salona…«*), napaka (404/400 ali 500, z `Link` na `/dashboard` *»Nazaj na iskanje«*), uspeh.
- Postavitev po wireframu: glava (naziv, kategorija, regija), naslovna slika ali nadomestni prikaz *»Salon nima slike«* (tudi ob `onError` slike), nato kartice (shadcn `Card`): *O salonu* (opis), *Kontakt* (naslov, telefon, e-pošta, Instagram), *Delovni čas*, *Nail artisti*, *Storitve in cenik*, *Galerija del*.
- Besedila praznih stanj točno po SK-4 in SK-5.

**`src/components/profile-section.tsx`** (nova komponenta)
- `ProfileSection` – `Card` z naslovom razdelka in vsebino; prop `emptyText` se prikaže, ko vsebine ni. Uporabljena za vseh šest razdelkov, da so prazna stanja enotna.

**`src/main.tsx`**
- `<Route path="/salon/:id" element={<SalonProfile />} />` znotraj `<ProtectedRoute />` (SK-8: neprijavljen → `/login`).

`dashboard.tsx` se poleg uvoza `resolveImageUrl` ne spreminja – povezava `/salon/${result.id}` že obstaja (SK-1).

## Testni načrt

| Test | Datoteka | Pokriva |
|---|---|---|
| `getSalonProfile` vrne 200 s salonom in artisti; preverja parametre `[id]` obeh poizvedb ter `is_active = true` v obeh | `backend/tests/salon.controller.test.js` | SK-2, SK-3 |
| `getSalonProfile` vrne prazen seznam `artists`, ko salon nima aktivnih artistov | `backend/tests/salon.controller.test.js` | SK-5 |
| poizvedba artistov ne izbira stolpcev iz `"user"` (`email`, `password_hash`, `refresh_token_hash`), odgovor ne vsebuje `manager_id` | `backend/tests/salon.controller.test.js` | SK-7 |
| 400 za neveljaven UUID, brez klica baze | `backend/tests/salon.controller.test.js` | SK-6 |
| 404, ko salona ni (ali ni aktiven); poizvedba artistov se ne izvede | `backend/tests/salon.controller.test.js` | SK-6 |
| 500 in `console.error`, ko baza pade | `backend/tests/salon.controller.test.js` | SK-9 |
| v `router.stack` najde GET `/:id` in preveri, da je prvi handler `authenticateToken` | `backend/tests/salon.routes.test.js` | SK-8 |
| GET `/:id` je registriran za GET `/my-salon`, `/all` in `/find-salon` (ter ostalimi statičnimi GET potmi: `/categories`, `/regions`, `/get-categories`) | `backend/tests/salon.routes.test.js` | SK-1, SK-6 (vrstni red poti) |
| 401 brez žetona – obstoječi test middlewara; skupaj z zgornjim testom dokaže SK-8 | `backend/tests/auth.middleware.test.js` | SK-8 |
| `apiFetch` vrže `ApiError` s pravim `status` in `message` | `frontend/src/lib/api.test.ts` | SK-6, SK-9 |
| `getSalonProfile` kliče `/salons/:id` z `Authorization` glavo in kodira `id` | `frontend/src/lib/api.test.ts` | SK-1, SK-8 |
| `resolveImageUrl`: `null`, absolutni URL, `data:` URL, relativna pot | `frontend/src/lib/images.test.ts` | SK-2, SK-5 |
| `formatSalonAddress`: poln naslov, delni naslov, brez podatkov → `null` | `frontend/src/lib/salon-profile.test.ts` | SK-2, SK-5 |
| `isNotFoundError`: 400/404 → `true`; 500, navaden `Error` → `false` | `frontend/src/lib/salon-profile.test.ts` | SK-6, SK-9 |
| Ročno (Playwright MCP): klik *»Ogled profila«*, poln salon, salon brez podatkov, neobstoječ ID, odjavljen uporabnik, konzola brez napak | – | SK-1–SK-8 |
| Ročno: 500 – zaustavljena baza (`docker compose stop`) ob tekočem backendu | – | SK-9 |

## Tveganja in alternative

- **Ni testov React komponent:** frontend nima `@testing-library/react` in `jsdom`; dodajanje odvisnosti zahteva potrditev (`package.json`). Zato je logika praznih stanj in napak izločena v čiste funkcije v `lib/` (testirane z Vitest), sama stran pa se preveri ročno s Playwright MCP. Alternativa: v ločeni nalogi dodati testno knjižnico za komponente.
- **Vrstni red poti:** `/:id` bi pred obstoječimi potmi prestregel npr. `/my-salon` (→ 400). Ublažitev: pot je registrirana zadnja, kar preverja `salon.routes.test.js`; dodatno ročno preverjanje iskanja po spremembi.
- **Test poti bere notranjost Express routerja** (`router.stack[i].route.path/methods/stack[j].handle`). Ob nadgradnji Expressa se struktura lahko spremeni; test bo tedaj padel glasno, ne tiho. Uvoz `salon.routes.js` v testu ustvari `pg` Pool, ki se ne poveže, dokler ni poizvedbe, zato baza ni potrebna.
- **Sprememba `apiFetch`:** vse obstoječe klice zadeva sprememba razreda napake. Tveganje je nizko (podrazred `Error`, isti `message`); obstoječi testi `apiFetch` ostanejo zeleni.
- **Potečen žeton vrne 403** (znana napaka iz pregleda projekta), ne 401. Stran ga obravnava kot splošno napako; `apiFetch` že sproži `nailbabe:session-expired`, zato ni dodatnega dela.
- **Prazni razdelki storitev, delovnega časa in galerije** so v tej fazi statični. Alternativa – API vrača `services: []` itd. – je zavrnjena, ker podatkov v bazi ni (pravilo skilla `feature-spec`); specifikacija 002 bo razširila odgovor in razdelek.
- **Duplicirana poizvedba salona** (iskanje, `/all`, `/my-salon`, profil izbirajo iste stolpce): skupne SQL konstante zaradi obsega ne uvajamo.
