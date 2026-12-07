---
name: write-adr
description: Zapis nove arhitekturne odločitve (ADR) v docs/adr/. Uporabi, ko sprememba uvede novo tehnologijo, knjižnico, zunanjo storitev, spremeni avtentikacijo, podatkovni model ali način namestitve, ali ko uporabnik prosi za ADR.
---

# Pisanje ADR

1. Preglej obstoječe ADR-je v `docs/adr/` – ne podvajaj in ne nasprotuj obstoječi odločitvi brez sklica nanjo.
2. Naslednja številka: najvišja `NNNN` + 1 (štirimestno, npr. `0009`).
3. Ime datoteke: `docs/adr/NNNN-kratek-opis-v-kebab-case.md` (slovensko, brez šumnikov v imenu datoteke).
4. Vsebina po predlogi `docs/adr/adr-template.md`:
   - **Naslov** (`# …`) opiše problem in rešitev.
   - **Kontekst in problem** – zakaj je odločitev potrebna, omejitve.
   - **Obravnavane možnosti** – vsaj dve realni alternativi.
   - **Izid odločitve** – izbrana možnost in utemeljitev (povezava na zahteve).
   - **Posledice** – vsaj ena dobra in ena slaba.
5. Piši v slovenščini, jedrnato (do ~40 vrstic).
6. Če ADR nadomesti starejšega, to zapiši v obeh.
