---
name: write-tests
description: Pisanje Vitest testov po konvencijah projekta NailBabe – unit testi Express kontrolerjev z mockDb/mockRes in testi frontend API klienta z mockanim fetch. Uporabi, ko dodajaš ali spreminjaš kontroler, middleware ali funkcijo v frontend/src/lib, ali ko uporabnik prosi za teste.
---

# Pisanje testov

Testi ne potrebujejo baze ali strežnika – vse zunanje odvisnosti so mockane.

## Backend (`backend/tests/<ime>.test.js`)

Kontroler kličeš neposredno z lažnim `req` in `res`. Pomočniki v `tests/helpers.js`:

- `mockRes()` – `res.status`, `res.json`, `res.cookie`, `res.clearCookie` so `vi.fn()` in vračajo `res`.
- `mockDb(...results)` – vrne `{ query }`; vsak argument je rezultat **zaporednega** klica `query` (`{ rows: [...] }`) ali `Error` za zavrnjen klic.

```js
import { describe, it, expect, vi, afterEach } from 'vitest';
import { getThing } from '../src/controllers/thing.controller.js';
import { mockRes, mockDb } from './helpers.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getThing', () => {
  it('returns the thing when it exists', async () => {
    const db = mockDb({ rows: [{ id: 'a', name: 'X' }] });
    const res = mockRes();

    await getThing({ params: { id: 'a' }, user: { id: 'u1' }, db }, res);

    expect(db.query.mock.calls[0][1]).toEqual(['a']);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ thing: { id: 'a', name: 'X' } });
  });

  it('returns 500 when the database query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await getThing({ params: { id: 'a' }, db: mockDb(new Error('db down')) }, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
```

Konvencije:
- En `describe` na funkcijo, opisi `it(...)` v angleščini, v sedanjiku (`returns 404 when …`).
- Struktura arrange → act → assert, ločena s praznimi vrsticami.
- Pri SQL preverjaj **parametre** (`db.query.mock.calls[i][1]`) in ključne dele poizvedbe (`toContain`), ne celotnega niza.
- Ko kontroler logira napako, utišaj `console.error` z `vi.spyOn(...).mockImplementation`.
- Kontrolerji kot polje (`[uploadSalonImage, handler]`) – testiraj zadnji element: `const handler = createSalon.at(-1)`.
- Za `withTransaction` uporabi `vi.mock('../src/config/db.js', …)`.

**Obvezni primeri za vsako končno točko** (izpusti samo tiste, ki za točko niso mogoči, npr. 404 pri seznamu):
1. uspešen primer (200/201) s preverjenimi SQL parametri in telesom odgovora,
2. neveljaven vhod → 400,
3. ni prijave ali ni dovoljeno → 401/403 (pri zaščitenih točkah),
4. vir ne obstaja → 404,
5. napaka baze → 500.

**Zaščitene poti – test routerja (`backend/tests/<vir>.routes.test.js`).** Test kontrolerja z lažnim `req.user` ne dokaže, da je pot zaščitena, test `auth.middleware.test.js` pa ne, da pot middleware sploh uporablja. Zato za **vsako novo zaščiteno pot** dodaj test, ki v `router.stack` poišče pot (metoda + `path`) in preveri, da je njen **prvi** handler `authenticateToken`. Pri poti s parametrom (npr. `GET /:id`) v istem testu preveri še, da je registrirana **za** vsemi statičnimi potmi z isto metodo, ki bi jih sicer prestregla.

```js
import { describe, it, expect } from 'vitest';
import router from '../src/routes/salon.routes.js';
import authenticateToken from '../src/middleware/auth.middleware.js';

const findRoute = (method, path) =>
  router.stack.findIndex((layer) => layer.route?.path === path && layer.route.methods[method]);

describe('salon routes', () => {
  it('protects GET /:id with authenticateToken', () => {
    const layer = router.stack[findRoute('get', '/:id')];

    expect(layer).toBeDefined();
    expect(layer.route.stack[0].handle).toBe(authenticateToken);
  });

  it('registers GET /:id after the static GET routes', () => {
    const paramIndex = findRoute('get', '/:id');

    for (const path of ['/my-salon', '/all', '/find-salon']) {
      expect(findRoute('get', path)).toBeGreaterThan(-1);
      expect(findRoute('get', path)).toBeLessThan(paramIndex);
    }
  });
});
```

## Frontend (`frontend/src/**/<ime>.test.ts`)

Test leži ob datoteki. `fetch` je mockan z `vi.stubGlobal` (glej `src/lib/api.test.ts`):

```ts
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

it("requests the salon by id", async () => {
  fetchMock.mockResolvedValue(jsonResponse({ salon: { id: "a" } }))

  await getSalon("a", "token")

  const [url, init] = fetchMock.mock.calls[0]
  expect(String(url)).toMatch(/\/salons\/a$/)
  expect(init?.headers).toMatchObject({ Authorization: "Bearer token" })
})
```

Okolje testov je `node` (ni DOM) – testiraj logiko in API klient, ne renderiranja komponent.

**Oblikovanje z `Intl`:** `Intl.NumberFormat` (in `toLocaleString`) za `sl-SI` med zneskom in valuto vstavi **neprelomni presledek** (U+00A0), ne navadnega. V pričakovanju ga zapiši izrecno, sicer test pade, čeprav je izpis na videz enak:

```ts
expect(formatServicePrice("35.00")).toBe("35,00\u00a0€")
```

Po zapisu z `LC_ALL=C.UTF-8 grep -nP '(*UTF)\x{00A0}' <datoteka>` preveri, da v datoteki ni nevidnega znaka. Brez `(*UTF)` grep išče bajt `0xA0` in javi lažne zadetke pri znakih, ki ga vsebujejo v zapisu UTF-8 (npr. ⚠️).

## Zagon

```bash
cd backend && npm test          # ali npm run test:coverage
cd frontend && npm test
```

Test, ki pade, popravi v kodi – ne prilagajaj pričakovanj testa, razen če je test sam napačen (to omeni uporabniku).
