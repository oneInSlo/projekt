---
name: add-api-endpoint
description: Dodajanje nove REST končne točke v Express backend (route + controller + Vitest test) in pripadajoče funkcije v frontend/src/lib/api.ts. Uporabi, kadar je treba dodati ali spremeniti pot pod /api/v1/... ali ko naloga v tasks.md zahteva novo končno točko.
---

# Dodajanje nove API končne točke

## 1. Določi pot

- Vir v množini pod obstoječim routerjem: `/api/v1/salons/...` → `backend/src/routes/salon.routes.js`, `/api/v1/users/...` → `user.routes.js`.
- Nov vir (npr. `services`) → nova datoteka `src/routes/<vir>.routes.js` + `src/controllers/<vir>.controller.js` in `app.use('/api/v1/<vir>', …)` v `backend/index.js`.
- **Vrstni red poti je pomemben:** statične poti (`/my-salon`, `/all`) morajo biti registrirane **pred** parametričnimi (`/:id`), sicer jih `/:id` prestreže.

## 2. Kontroler

Vzorec (glej `getMySalon` v `src/controllers/salon.controller.js`):

```js
export const getThing = async function (req, res) {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }

  try {
    const result = await req.db.query(
      `SELECT … FROM … WHERE id = $1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: 'Thing not found' });
    }

    return res.status(200).json({ thing: result.rows[0] });
  } catch (error) {
    console.error('getThing error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
```

Pravila:
- Baza **samo** prek `req.db.query` (testi podtaknejo `mockDb`). Za več poizvedb v transakciji uporabi `withTransaction` iz `src/config/db.js`.
- Parametrizirani SQL (`$1`), nikoli lepljenje nizov. ID-ji salonov in uporabnikov so UUID; regije in kategorije so `int`.
- Validiraj vhod pred poizvedbo → 400 z jasnim `message`.
- Prijavljeni uporabnik je v `req.user` (`id`, `role`) – nastavi ga `authenticateToken`.
- Lastništvo salona preverja obstoječi middleware `requireSalonOwner` (nastavi `req.authorizedSalon`).
- Ne vračaj občutljivih stolpcev (`password_hash`, žetoni).

## 3. Pot

```js
router.get("/:id", authenticateToken, getThing)
```

Javna pot (brez prijave) samo, če to zahteva spec.

## 4. Testi

Napiši jih po skillu `write-tests` (tam je določeno, katere primere morajo pokriti).

## 5. Frontend klient

V `frontend/src/lib/api.ts` dodaj tip odgovora (`interface`) in funkcijo:

```ts
export function getThing(id: string, accessToken: string) {
  return apiFetch<{ thing: Thing }>(`/things/${encodeURIComponent(id)}`, { accessToken })
}
```

in test v `src/lib/api.test.ts` (preveri URL in metodo).

## 6. Preverjanje

Poženi ukaze iz razdelka *Pravilo pred oddajo spremembe* v `AGENTS.md`.

Če obstaja `mcp-server/` in nova končna točka spremeni API, ki ga strežnik kliče, posodobi tudi njegova orodja.
