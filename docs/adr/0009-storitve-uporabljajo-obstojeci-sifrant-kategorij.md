# Storitve uporabljajo obstoječi šifrant kategorij namesto ločene tabele ServiceCategory

## Kontekst in problem

[Podatkovni model](../03-podatkovni-model.md) predvideva ločeno entiteto `ServiceCategory` (naziv, `slug`, opis, `is_active`), na katero se sklicuje storitev. V dejanski bazi te tabele ni: migracija `004_update_salon_details.sql` je ustvarila šifrant `category` (`id`, `name`) s petimi kategorijami (npr. *Gel in akrilni nohti*, *Trajni lak (Gelish)*), ki ga uporabljajo saloni in iskanje salonov po kategoriji. Pri objavi storitev ([specifikacija 002](../specs/002-storitve-salona/spec.md), US-04) mora imeti vsaka storitev kategorijo, zato se je treba odločiti, na kateri šifrant se storitev sklicuje.

## Obravnavane možnosti

* Storitev se sklicuje na obstoječi šifrant `category` (`service.category_id → category.id`).
* Nova tabela `service_category` po podatkovnem modelu, ločena od kategorij salonov.
* Prosto besedilo kategorije pri storitvi, brez šifranta.

## Izid odločitve

Izbrana možnost: **obstoječi šifrant `category`**, ker kategorije salonov že opisujejo vrste storitev za nohte, frontend jih že nalaga prek `GET /api/v1/salons/categories`, iskanje po kategoriji pa lahko kasneje upošteva tudi storitve brez preslikave med dvema šifrantoma. Ločena tabela bi zahtevala podvojene vrednosti in dodatno vzdrževanje, prosto besedilo pa ne bi omogočalo zanesljivega filtriranja. V dejanskih tabelah velja migracija, zato se podatkovni model v tem delu razlikuje od baze.

## Posledice

* Dobro: brez nove tabele in podvojenih kategorij; isti seznam kategorij za salone in storitve.
* Dobro: nova migracija doda samo tabelo `service` s tujim ključem na `category`.
* Slabo: šifrant nima stolpcev `slug`, `description` in `is_active` iz podatkovnega modela; kategorije ni mogoče skriti brez nove migracije.
* Slabo: če bodo saloni in storitve v prihodnje potrebovali različne kategorije, bo treba šifrant ločiti z novo migracijo in prenosom podatkov.
