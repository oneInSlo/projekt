# 002 – Objava storitev salona – tehnični načrt

Specifikacija: [spec.md](spec.md)

## Pregled rešitve

Nova tabela `service` (migracija `008_create_service.sql`) s tujim ključem na salon in na obstoječi šifrant `category` ([ADR 0009](../../adr/0009-storitve-uporabljajo-obstojeci-sifrant-kategorij.md)). Backend dobi nov kontroler `service.controller.js` z dvema zaščitenima končnima točkama pod `/api/v1/salons/my-salon/services` (seznam in ustvarjanje storitev salona prijavljenega vodje), obstoječi `GET /api/v1/salons/:id` pa v odgovoru doda še `services`. Salon se vedno določi iz žetona (`req.user.id` → `salon_manager` → `salon`), zato ga v zahtevi ni mogoče podtakniti (Z-1). Frontend dobi stran `/dashboard/services` z obrazcem in seznamom, razdelek *Storitve in cenik* na profilu pa prikaže storitve namesto vedno praznega stanja (nadomesti SK-4 iz 001 za ta razdelek).

## Podatkovna baza

Nova migracija **`backend/db/migrations/008_create_service.sql`** (nova datoteka – zahteva potrditev uporabnika; obstoječih migracij ne spreminjamo):

```sql
CREATE TABLE service (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salon_id UUID NOT NULL REFERENCES salon(id) ON DELETE CASCADE,
    category_id INT NOT NULL REFERENCES category(id),
    name VARCHAR(150) NOT NULL CHECK (btrim(name) <> ''),
    duration_minutes INT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 480),
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX service_salon_id_idx ON service (salon_id);
```

- Omejitve `CHECK` podvajajo validacijo kontrolerja kot zadnje varovalo; kontroler napake zavrne prej z 400.
- `ON DELETE CASCADE`: obstoječi `DELETE /salons/:id` izbriše tudi storitve salona.
- Namenoma **brez** stolpcev `description`, `currency`, `is_active`, `updated_at` iz podatkovnega modela: ta funkcionalnost jih ne vnaša in ne ureja (pravilo skilla – brez praznih stolpcev). Valuta je fiksno EUR. Doda jih specifikacija, ki bo uvedla urejanje ali skrivanje storitev.
- Brez omejitve `UNIQUE (salon_id, name)` – enak naziv je dovoljen (Z-8).
- Brez povezovalne tabele `service_artist` (izven obsega).

## Backend

| Metoda | Pot | Avtorizacija | Opis |
|---|---|---|---|
| GET | `/api/v1/salons/my-salon/services` | prijavljen vodja salona s salonom | Storitve salona prijavljenega vodje |
| POST | `/api/v1/salons/my-salon/services` | prijavljen vodja salona s salonom | Ustvari storitev salona prijavljenega vodje |
| GET | `/api/v1/salons/:id` (sprememba) | prijavljen (nespremenjeno) | Profil salona, odgovor dobi še `services` |

**Kontroler:** nova datoteka `backend/src/controllers/service.controller.js` z akcijama `getMySalonServices` in `createService`. Skupni notranji pomočnik `findManagerSalon(req)` (ni izvožen):

```sql
SELECT s.id FROM salon s
JOIN salon_manager sm ON sm.id = s.manager_id
WHERE sm.user_id = $1
```

Brez vrstice → **403** `{ message: 'Only a salon manager with a salon can manage services' }`. To pokrije stranko, nail artista in vodjo brez salona z eno poizvedbo (SK-6). Avtorizacija se preveri **pred** validacijo telesa.

**Poti** (v `salon.routes.js`, oba z `authenticateToken`):

```js
router.get("/my-salon/services", authenticateToken, getMySalonServices)
router.post("/my-salon/services", authenticateToken, createService)
```

Pot ima dva segmenta, zato je `GET /:id` (en segment) ne prestreže; kljub temu jo registriramo pred `/:id` zaradi berljivosti, test poti pa preveri, da GET `/my-salon/services` ni ujet v `/:id`.

### GET `/salons/my-salon/services`

Poizvedba (`$1` = `salon.id`):

```sql
SELECT sv.id, sv.name, sv.duration_minutes, sv.price, sv.category_id, c.name AS category_name
FROM service sv
JOIN category c ON c.id = sv.category_id
WHERE sv.salon_id = $1
ORDER BY c.name, sv.name, sv.id
```

| Koda | Kdaj | Telo |
|---|---|---|
| 200 | vodja s salonom | `{ services: [{ id, name, duration_minutes, price, category_id, category_name }] }` |
| 401 | ni žetona (middleware) | `{ message: 'Unauthorized. No token provided.' }` |
| 403 | uporabnik ni vodja s salonom | `{ message: 'Only a salon manager with a salon can manage services' }` |
| 500 | napaka baze | `{ message: 'Internal server error' }` + `console.error('getMySalonServices error:', error)` |

### POST `/salons/my-salon/services`

Telo (JSON): `{ name: string, duration_minutes: number, price: number | string, category_id: number }`.

Validacija (vrstni red; prva napaka vrne 400):

| Polje | Pravilo | Sporočilo |
|---|---|---|
| `name` | niz; po `trim()` neprazen; največ 150 znakov | `name is required` / `name must be at most 150 characters` |
| `duration_minutes` | celo število (število ali niz samih števk) od 1 do 480 | `duration_minutes must be an integer between 1 and 480` |
| `price` | število ali niz, ki ustreza `/^\d{1,8}(\.\d{1,2})?$/` (po pretvorbi števila v niz); negativne vrednosti, `NaN`, prazen niz in več kot 2 decimalki so zavrnjeni | `price must be a non-negative number with at most 2 decimal places` |
| `category_id` | pozitivno celo število | `category_id must be a positive integer` |

Zgornja meja 8 celih mest izhaja iz `NUMERIC(10,2)`; brez nje bi prevelika cena povzročila napako baze (500) namesto 400. Shrani se obrezan naziv.

Vstavljanje (CTE, da odgovor vsebuje ime kategorije):

```sql
WITH inserted AS (
  INSERT INTO service (salon_id, category_id, name, duration_minutes, price)
  VALUES ($1, $2, $3, $4, $5)
  RETURNING id, name, duration_minutes, price, category_id
)
SELECT i.id, i.name, i.duration_minutes, i.price, i.category_id, c.name AS category_name
FROM inserted i JOIN category c ON c.id = i.category_id
```

| Koda | Kdaj | Telo |
|---|---|---|
| 201 | storitev ustvarjena | `{ message: 'Service created successfully', service: { id, name, duration_minutes, price, category_id, category_name } }` |
| 400 | neveljavno telo; neobstoječa kategorija (`23503`) | `{ message: '…' }` (zgoraj) / `{ message: 'Invalid category_id' }` |
| 401 | ni žetona | middleware |
| 403 | ni vodja s salonom | kot pri GET |
| 500 | druga napaka baze | `Internal server error` + `console.error('createService error:', error)` |

Neobstoječa kategorija se ugotovi iz kršitve tujega ključa (`error.code === '23503'`), kot v `createSalon` – brez dodatne poizvedbe (SK-5).

### Sprememba `getSalonProfile`

Za poizvedbo artistov tretja poizvedba (samo, ko salon obstaja):

```sql
SELECT sv.id, sv.name, sv.duration_minutes, sv.price, sv.category_id, c.name AS category_name
FROM service sv
JOIN category c ON c.id = sv.category_id
WHERE sv.salon_id = $1
ORDER BY c.name, sv.name, sv.id
```

Odgovor 200: `{ salon: { …, artists: [...], services: [...] } }`. Poizvedba je enaka kot pri `GET /my-salon/services`; deli se kot nizovna konstanta `SERVICE_LIST_SQL`, izvožena iz `service.controller.js` in uvožena v `salon.controller.js`. `WHERE sv.salon_id = $1` zagotovi, da storitve drugih salonov niso prikazane (Z-7, SK-7).

`pg` vrne `NUMERIC` kot niz (npr. `"35.00"`), zato je `price` v odgovoru niz; frontend ga oblikuje.

## Frontend

**`src/lib/api.ts`**
- Nov tip `SalonService { id: string; name: string; duration_minutes: number; price: string; category_id: number; category_name: string }`.
- Nov tip `CreateServicePayload { name: string; duration_minutes: number; price: number; category_id: number }`.
- `SalonProfile` dobi `services: SalonService[]`.
- `getMySalonServices(accessToken)` → `apiFetch<{ services: SalonService[] }>("/salons/my-salon/services", { accessToken })`.
- `createService(payload, accessToken)` → `apiFetch<{ message: string; service: SalonService }>("/salons/my-salon/services", { method: "POST", body: JSON.stringify(payload), accessToken })`.

**`src/lib/services.ts`** (novo, čiste funkcije za teste)
- `formatServiceDuration(minutes)` → `"60 min"`.
- `formatServicePrice(price)` → `Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" })`, npr. `"35,00\u00a0€"` (med zneskom in `€` je neprelomni presledek U+00A0); sprejme niz ali število.
- `validateServiceForm({ name, duration, price, categoryId })` (vrednosti iz obrazca kot nizi) → `{ errors: Partial<Record<"name" | "duration" | "price" | "categoryId", string>>, payload?: CreateServicePayload }`. Enaka pravila kot backend, sporočila v slovenščini (npr. *»Vnesite naziv storitve.«*, *»Trajanje mora biti celo število od 1 do 480 minut.«*, *»Cena mora biti nenegativno število z največ dvema decimalkama.«*, *»Izberite kategorijo.«*). Decimalna vejica v ceni se pretvori v piko.

**`src/components/service-list.tsx`** (nova komponenta)
- `ServiceList({ services })` – seznam vrstic: naziv, kategorija, trajanje, cena (z `formatServiceDuration`/`formatServicePrice`). Uporabljata jo stran storitev in profil salona.

**`src/pages/(auth)/services.tsx`** (nova stran, pot `/dashboard/services`)
- Enaka postavitev kot ostale strani (stranska vrstica + vsebina).
- Uporabnik, ki ni `salon_manager`, je preusmerjen na `/dashboard` (kot `create-salon.tsx`).
- Ob nalaganju `getMySalon` + `getSalonCategories` + `getMySalonServices`. Vodja brez salona vidi *»Najprej ustvarite salon.«* s povezavo na `/dashboard/create-salon` (`Link` + `buttonVariants` + `cn`).
- Obrazec: *Naziv* (`Input`, `maxLength=150`), *Trajanje (min)* (`type="number"`, `min=1`, `max=480`, `step=1`), *Cena (€)* (`inputMode="decimal"`), *Kategorija* (nativni `select` kot v `create-salon.tsx`), gumb *»Dodaj storitev«*. Napake `validateServiceForm` se prikažejo pri poljih; napaka API-ja (angleško sporočilo, kot je) nad gumbom. Vneseni podatki ob napaki ostanejo (Z-3); ob uspehu se obrazec počisti, storitev pa doda v seznam (Z-5).
- Seznam *Storitve salona* z `ServiceList`; prazno stanje *»Salon še nima objavljenih storitev«*. Napaka nalaganja: *»Storitev ni bilo mogoče naložiti. Poskusite znova.«* (SK-9).

**`src/pages/(auth)/salon-profile.tsx`**
- Razdelek *Storitve in cenik*: `isEmpty={!salon.services?.length}`, vsebina `<ServiceList services={salon.services} />`; prazno besedilo ostane *»Salon še nima objavljenih storitev«* (SK-7, SK-8).

**`src/components/app-sidebar.tsx`**
- V skupino `NAV_ITEMS` za vodjo salona doda postavko *»Storitve«* → `/dashboard/services`.

**`src/main.tsx`**
- `<Route path="/dashboard/services" element={<Services />} />` znotraj `<ProtectedRoute />`.

## Testni načrt

| Test | Datoteka | Pokriva |
|---|---|---|
| `createService` z veljavnim telesom vrne 201; vstavi `salon.id` iz poizvedbe vodje (ne iz telesa), obrezan naziv; parametri `$1–$5` | `backend/tests/service.controller.test.js` | SK-1, Z-1 |
| `createService`: `salon_id` v telesu je ignoriran | `backend/tests/service.controller.test.js` | Z-1 |
| 400 za manjkajoč naziv, samo presledke, 151 znakov; 150 znakov sprejeto; baza se ne kliče za vstavljanje | `backend/tests/service.controller.test.js` | SK-2 |
| 400 za manjkajoče trajanje, 0, -5, 30.5, 481, `"abc"`; 1 in 480 sprejeta | `backend/tests/service.controller.test.js` | SK-3 |
| 400 za manjkajočo ceno, -1, `"abc"`, `""`, 10.555, 1e9; 0 in `"35.50"` sprejeta | `backend/tests/service.controller.test.js` | SK-4 |
| 400 za manjkajočo ali neveljavno `category_id`; 400 `Invalid category_id` ob napaki `23503` | `backend/tests/service.controller.test.js` | SK-5 |
| 403, ko poizvedba vodje ne vrne salona (stranka, artist, vodja brez salona); brez vstavljanja | `backend/tests/service.controller.test.js` | SK-6 |
| enak naziv: drugo vstavljanje z istim nazivom vrne 201 (ni preverjanja podvojenih) | `backend/tests/service.controller.test.js` | SK-10 |
| 500 + `console.error` pri napaki baze (`createService`, `getMySalonServices`) | `backend/tests/service.controller.test.js` | SK-9 |
| `getMySalonServices`: 200 s seznamom, filtrira po `salon.id`, 403 brez salona | `backend/tests/service.controller.test.js` | SK-1, SK-6 |
| `getSalonProfile` vrne `services`; poizvedba ima `sv.salon_id = $1` s parametrom `[salonId]`; prazen seznam, ko storitev ni. **Obstoječi testi** dobijo tretji mockan rezultat (`{ rows: [] }`), sicer pade tretja poizvedba | `backend/tests/salon.controller.test.js` | SK-7, SK-8 |
| GET in POST `/my-salon/services` imata prvi handler `authenticateToken`; GET `/my-salon/services` je registriran pred `/:id` | `backend/tests/salon.routes.test.js` | SK-6 |
| `getMySalonServices` in `createService` kličeta pravo pot, metodo, telo in glavo `Authorization` | `frontend/src/lib/api.test.ts` | SK-1 |
| `formatServiceDuration`, `formatServicePrice` (niz, število, 0); `formatServicePrice("35.00")` pričakuje `"35,00\u00a0€"` – `Intl.NumberFormat("sl-SI", EUR)` med zneskom in `€` vrne neprelomni presledek (U+00A0), ne navadnega | `frontend/src/lib/services.test.ts` | SK-7 |
| `validateServiceForm`: veljaven vnos → `payload`; vsak neveljaven primer iz SK-2–SK-5 → napaka pri pravem polju; decimalna vejica | `frontend/src/lib/services.test.ts` | SK-2–SK-5 |
| Ročno (Playwright MCP): vodja doda storitev, napake obrazca, storitev na profilu salona, profil drugega salona brez nje, profil brez storitev, stranka na `/dashboard/services` preusmerjena | – | SK-1–SK-8, SK-10 |
| Ročno: 500 – zaustavljena baza ob tekočem backendu | – | SK-9 |

## Tveganja in alternative

- **Pot pod `/salons/my-salon/services` namesto `/api/v1/services`:** izbrana, ker se storitev vedno nanaša na salon prijavljenega vodje in sledi obstoječi `/salons/my-salon`. Alternativa `POST /api/v1/services` z novim routerjem v `index.js` bi zahtevala `salon_id` v telesu ali implicitno vezavo, ki iz poti ni razvidna. Ko bo javni seznam storitev potreben ločeno od profila, je mogoč `GET /salons/:id/services`.
- **Sprememba odgovora `GET /salons/:id`:** dodatna poizvedba in polje `services`; frontend tip se razširi. Obstoječi testi `getSalonProfile` potrebujejo tretji mock – sicer padejo (namerno vidno).
- **Cena kot niz iz `pg`:** frontend ne sme računati z nizom; `formatServicePrice` ga pretvori. Alternativa – `pg.types.setTypeParser` za `NUMERIC` – bi spremenila obnašanje globalno, zato je zavrnjena.
- **Dvojna validacija (frontend + backend):** pravila se lahko razidejo. Ublažitev: enake mejne vrednosti v testih obeh strani; backend ostane vir resnice (frontend sporočilo API-ja prikaže).
- **Ni testov React komponent** (kot v 001): logika je v `lib/services.ts`, strani se preverijo ročno s Playwright MCP.
- **Avtorizacija pred validacijo:** stranka z neveljavnim telesom dobi 403, ne 400 – namenoma, da nepooblaščen uporabnik ne izve pravil validacije.
- **Brez `is_active` pri storitvi:** do specifikacije za skrivanje storitev so vse storitve objavljene takoj ob ustvarjanju.
