# NNN – <Naziv> – tehnični načrt

Specifikacija: [spec.md](spec.md)

## Pregled rešitve

<Kratek opis pristopa.>

## Podatkovna baza

<Brez sprememb | nova migracija `NNN_opis.sql` (zahteva potrditev uporabnika): tabele, stolpci, indeksi.>

## Backend

| Metoda | Pot | Avtorizacija | Opis |
|---|---|---|---|
| GET | `/api/v1/...` | javno / prijavljen / vloga | … |

Za vsako končno točko: telo/parametri, odgovor, statusne kode.

## Frontend

- Nove ali spremenjene strani in poti v `main.tsx`
- Nove komponente
- Nove funkcije in tipi v `src/lib/api.ts`

## Testni načrt

| Test | Datoteka | Pokriva |
|---|---|---|
| … | `backend/tests/....test.js` | SK-1 |

## Tveganja in alternative

- …
