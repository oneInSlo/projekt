# 001 – Pregled profila salona

| | |
|---|---|
| **Uporabniška zgodba** | US-03 – Pregled profila salona ([docs/05-uporabniske-zgodbe.md](../../05-uporabniske-zgodbe.md)) |
| **Vloge** | stranka (profil si lahko ogleda vsak prijavljen uporabnik) |
| **Stanje** | potrjeno |

## Opis

Stranka v rezultatih iskanja izbere salon in želi na enem mestu videti vse, kar potrebuje za odločitev: kdo je salon, kje je, kako ga kontaktira in kdo v njem dela. Ob prevzemu gumb *»Ogled profila«* vodi na neobstoječo stran `/salon/:id`, backend pa nima končne točke za posamezen salon (glej [pregled projekta](../../07-pregled-projekta.md), US-03). Ta specifikacija doda stran profila salona, ki prikaže podatke, ki v sistemu že obstajajo. Razdelki, za katere podatkov še ni (storitve, delovni čas, galerija), so prikazani s praznim stanjem, da jih lahko kasnejše specifikacije napolnijo brez spremembe postavitve strani.

## Obseg

**Vključeno:**
- stran profila salona na poti `/salon/:id`, do katere vodi obstoječi gumb *»Ogled profila«*; dostopna samo prijavljenim uporabnikom (enako kot iskanje),
- naslovna slika salona iz obstoječe slike salona,
- prikaz osnovnih podatkov salona: naziv, opis, kategorija, regija, naslov (ulica, poštna številka, mesto), telefon, e-pošta, Instagram,
- prikaz aktivnih nail artistov salona z imenom, specializacijo in kratko predstavitvijo,
- razdelki *Storitve in cenik*, *Delovni čas* in *Galerija del* s praznim stanjem,
- prazna stanja za vsak manjkajoč podatek; stran se naloži brez napake,
- sporočilo *»Salon ne obstaja«*, ko salona z danim ID-jem ni ali ni aktiven.

**Izven obsega:**
- **storitve** (tabela, vnos in prikaz dejanskih storitev): dodane bodo v specifikaciji 002 (US-04); do takrat razdelek *Storitve in cenik* prikazuje prazno stanje,
- **delovni čas salona**: v bazi ni podatkov o delovnem času; razdelek prikazuje *»Delovni čas ni objavljen«*,
- **galerija fotografij del**: salon ima v bazi samo eno sliko, ki je uporabljena kot naslovna slika; razdelek *Galerija del* prikazuje prazno stanje,
- nove tabele in migracije baze: ta funkcionalnost uporablja samo obstoječe tabele,
- obrazec *Rezervirajte termin* z wireframa in prosti termini (US-04, US-05),
- javni dostop do profila brez prijave,
- zemljevid lokacije, ocene in mnenja strank,
- popravki drugih napak iz pregleda projekta (odjava, preverjanje vlog v frontendu, prikaz regije v rezultatih iskanja).

## Funkcionalne zahteve

- **Z-1:** Sistem prijavljenemu uporabniku omogoča pridobitev profila posameznega aktivnega salona po ID-ju z osnovnimi podatki, naslovno sliko in seznamom artistov.
- **Z-2:** Profil prikaže samo **objavljene** podatke: aktivne nail artiste (artist, ki povabila še ni sprejel, ni prikazan). Neaktiven salon se obravnava kot neobstoječ.
- **Z-3:** Profil ne razkrije zasebnih podatkov artistov ali vodje (e-pošta, gesla, žetoni ipd.); prikaže le javno ime, specializacijo in predstavitev artista.
- **Z-4:** Vsak razdelek (naslovna slika, opis, kontakt, artisti, storitve, delovni čas, galerija) ima svoje prazno stanje z razumljivim besedilom v slovenščini. Razdelki storitev, delovnega časa in galerije v tej funkcionalnosti vedno prikažejo prazno stanje.
- **Z-5:** Gumb *»Ogled profila«* v rezultatih iskanja odpre profil izbranega salona.
- **Z-6:** Stran ob napaki pri nalaganju (salon ne obstaja, neveljaven ID, napaka strežnika) prikaže sporočilo in povezavo nazaj na iskanje, ne prazne ali zrušene strani.
- **Z-7:** Profil je dostopen samo prijavljenim uporabnikom; neprijavljen uporabnik je preusmerjen na prijavo.

## Sprejemni kriteriji

- **SK-1:** Ko prijavljena stranka v rezultatih iskanja klikne *»Ogled profila«*, potem se odpre stran `/salon/:id` izbranega salona.
- **SK-2:** Ko stranka odpre profil salona z izpolnjenimi podatki, potem stran prikaže naslovno sliko, naziv, opis, kategorijo, regijo, naslov, telefon, e-pošto in Instagram salona.
- **SK-3:** Ko ima salon aktivne nail artiste, potem profil prikaže njihovo ime in specializacijo; artist, ki povabila še ni sprejel (neaktiven), ni prikazan.
- **SK-4:** Ko stranka odpre katerikoli profil, potem razdelek *Storitve in cenik* prikaže *»Salon še nima objavljenih storitev«*, razdelek *Delovni čas* *»Delovni čas ni objavljen«* in razdelek *Galerija del* *»Galerija je prazna«*.
- **SK-5:** Ko salon nima slike, opisa, kontaktnih podatkov ali aktivnih artistov, potem se stran naloži brez napake (brez napak v konzoli) in prikaže:
  - namesto naslovne slike nadomestni prikaz z besedilom *»Salon nima slike«*,
  - v razdelku opisa *»Salon še nima opisa.«*,
  - pri vsakem manjkajočem kontaktnem podatku (naslov, telefon, e-pošta, Instagram) *»ni podatka«*,
  - v razdelku *Nail artisti* *»Salon še nima nail artistov.«*,
  - pri artistu brez specializacije *»Specializacija ni navedena«*.
- **SK-6:** Ko stranka odpre profil salona, ki ne obstaja ali ni aktiven, oziroma z neveljavnim ID-jem, potem API vrne 404 (oziroma 400 za neveljaven ID), stran pa prikaže *»Salon ne obstaja«* s povezavo nazaj na iskanje.
- **SK-7:** Ko API vrne profil salona, potem odgovor ne vsebuje zasebnih podatkov artistov ali vodje (e-pošte, zgoščenih gesel, žetonov).
- **SK-8:** Ko neprijavljen uporabnik zahteva profil salona, potem API vrne 401, frontend pa ga preusmeri na prijavo.
- **SK-9:** Ko pri pridobivanju profila pride do napake strežnika, potem API vrne 500 s sporočilom `Internal server error`, stran pa prikaže *»Profila salona ni bilo mogoče naložiti. Poskusite znova.«* s povezavo nazaj na iskanje (brez zrušene ali prazne strani).

## Odprta vprašanja

- Ni odprtih vprašanj (odgovori na prvotna vprašanja so upoštevani v obsegu).
