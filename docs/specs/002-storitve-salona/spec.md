# 002 – Objava storitev salona

| | |
|---|---|
| **Uporabniška zgodba** | US-04 – Objava storitev in terminov ([docs/05-uporabniske-zgodbe.md](../../05-uporabniske-zgodbe.md)) |
| **Vloge** | vodja salona (objava storitev), prijavljen uporabnik (ogled storitev na profilu salona) |
| **Stanje** | potrjeno |

## Opis

Vodja salona želi objaviti storitve, ki jih salon ponuja, da se stranke na profilu salona lahko odločijo za ustrezno storitev in vidijo, koliko traja in koliko stane. Ob prevzemu storitve v sistemu ne obstajajo (glej [pregled projekta](../../07-pregled-projekta.md), US-04), razdelek *Storitve in cenik* na profilu salona iz [specifikacije 001](../001-profil-salona/spec.md) pa vedno prikazuje prazno stanje. Ta specifikacija vodji salona omogoči ustvarjanje storitev z nazivom, trajanjem, ceno in kategorijo ter njihov prikaz v razdelku *Storitve in cenik*. Specifikacija pokriva prva dva sprejemna kriterija US-04; povezava storitev z artisti in prosti termini ostajata za kasnejše specifikacije.

**Razmerje do specifikacije 001:** ta specifikacija za razdelek *Storitve in cenik* nadomesti SK-4 (in pripadajoči del Z-4) iz [specifikacije 001](../001-profil-salona/spec.md), po katerem je razdelek vedno prazen. Razdelek zdaj prikaže objavljene storitve salona, prazno stanje pa samo, kadar salon storitev nima (SK-7, SK-8). Za razdelka *Delovni čas* in *Galerija del* SK-4 iz 001 še naprej velja.

**Kategorije:** storitve uporabljajo obstoječi šifrant kategorij `category` (enak kot saloni) namesto ločene entitete `ServiceCategory` iz podatkovnega modela – glej [ADR 0009](../../adr/0009-storitve-uporabljajo-obstojeci-sifrant-kategorij.md).

## Obseg

**Vključeno:**
- stran za upravljanje storitev v nadzorni plošči vodje salona z obrazcem za novo storitev in seznamom obstoječih storitev njegovega salona,
- ustvarjanje storitve z nazivom, trajanjem (v minutah), ceno (v EUR) in kategorijo iz obstoječega šifranta kategorij,
- validacija vnosa na strežniku in v obrazcu (obvezni naziv, trajanje in kategorija; nenegativna cena),
- povezava do strani storitev iz nadzorne plošče vodje salona,
- prikaz storitev salona v razdelku *Storitve in cenik* na profilu salona (`/salon/:id`) z nazivom, kategorijo, trajanjem in ceno,
- obstoječe prazno stanje *»Salon še nima objavljenih storitev«*, kadar salon nima storitev,
- nova tabela za storitve (storitve ta funkcionalnost tudi ustvarja).

**Izven obsega:**
- **povezava storitve z nail artisti** (3. kriterij US-04) – kasnejša specifikacija; zato ta funkcionalnost ne doda povezovalne tabele med storitvami in artisti,
- **prosti termini nail artistov in preverjanje prekrivanja** (4. kriterij US-04) – kasnejša specifikacija,
- urejanje, skrivanje in brisanje storitev,
- opis storitve, fotografija storitve in valute, različne od EUR,
- urejanje šifranta kategorij in ločen šifrant kategorij storitev (glej ADR 0009),
- rezervacija storitve (US-05),
- popravki drugih napak iz pregleda projekta (odjava, preverjanje vlog v frontendu ipd.).

## Funkcionalne zahteve

- **Z-1:** Prijavljen vodja salona, ki ima salon, lahko ustvari storitev svojega salona z nazivom, trajanjem v minutah, ceno v EUR in kategorijo. Storitev se vedno doda salonu prijavljenega vodje; salona ni mogoče izbrati ali podtakniti v zahtevi.
- **Z-2:** Sistem zavrne storitev:
  - brez naziva ali z nazivom, ki vsebuje samo presledke, oziroma z nazivom, daljšim od 150 znakov,
  - brez trajanja ali s trajanjem, ki ni celo število od 1 do 480 minut (koraki niso predpisani),
  - brez cene ali s ceno, ki ni število, je negativna ali ima več kot dve decimalni mesti,
  - brez kategorije ali z neobstoječo kategorijo.
- **Z-3:** Ob zavrnitvi storitev ni shranjena, uporabnik pa vidi razumljivo sporočilo o napaki; vneseni podatki v obrazcu ostanejo.
- **Z-4:** Storitev lahko ustvari samo vodja salona, ki ima salon. Stranka, nail artist ali vodja brez salona storitve ne more ustvariti; neprijavljen uporabnik tudi ne.
- **Z-5:** Vodja salona na strani storitev vidi seznam storitev svojega salona; nova storitev se v seznamu prikaže takoj po uspešnem ustvarjanju.
- **Z-6:** Profil salona v razdelku *Storitve in cenik* prikaže storitve salona z nazivom, kategorijo, trajanjem (npr. *»60 min«*) in ceno (npr. *»35,00 €«*), razvrščene po kategoriji in nazivu. Če salon storitev nima, razdelek prikaže *»Salon še nima objavljenih storitev«*.
- **Z-7:** Profil salona ne prikaže storitev drugih salonov.
- **Z-8:** Več storitev istega salona ima lahko enak naziv (razlikujejo se lahko v trajanju, ceni ali kategoriji).

## Sprejemni kriteriji

- **SK-1:** Ko vodja salona v obrazcu vnese naziv, trajanje, ceno in kategorijo ter obrazec odda, potem sistem storitev shrani za njegov salon, API vrne 201 z ustvarjeno storitvijo, storitev pa se prikaže v seznamu na strani storitev.
- **SK-2:** Ko vodja odda storitev brez naziva (ali samo s presledki) ali z nazivom, daljšim od 150 znakov, potem API vrne 400, storitev ni shranjena, obrazec pa prikaže sporočilo o napaki.
- **SK-3:** Ko vodja odda storitev brez trajanja ali s trajanjem 0, negativnim, neceloštevilskim ali večjim od 480 minut, potem API vrne 400 in storitev ni shranjena; trajanji 1 in 480 minut sta sprejeti.
- **SK-4:** Ko vodja odda storitev brez cene, z negativno ceno, z vrednostjo, ki ni število, ali s ceno z več kot dvema decimalkama, potem API vrne 400 in storitev ni shranjena; cena 0 je sprejeta.
- **SK-5:** Ko vodja odda storitev brez kategorije ali z neobstoječo kategorijo, potem API vrne 400 in storitev ni shranjena.
- **SK-6:** Ko storitev poskuša ustvariti neprijavljen uporabnik, potem API vrne 401; ko jo poskuša ustvariti stranka, nail artist ali vodja brez salona, potem API vrne 403 in storitev ni shranjena.
- **SK-7:** Ko stranka odpre profil salona z objavljenimi storitvami, potem razdelek *Storitve in cenik* prikaže vsako storitev z nazivom, kategorijo, trajanjem v minutah in ceno v EUR, storitve drugih salonov pa niso prikazane.
- **SK-8:** Ko stranka odpre profil salona brez storitev, potem razdelek *Storitve in cenik* prikaže *»Salon še nima objavljenih storitev«* in stran se naloži brez napake.
- **SK-9:** Ko pri ustvarjanju ali pridobivanju storitev pride do napake strežnika, potem API vrne 500 s sporočilom `Internal server error`, stran pa prikaže sporočilo o napaki namesto zrušene ali prazne strani.
- **SK-10:** Ko vodja ustvari storitev z enakim nazivom, kot ga že ima druga storitev njegovega salona, potem API vrne 201 in obe storitvi sta prikazani.

## Odprta vprašanja

- Ni odprtih vprašanj. Odgovori: kategorije iz obstoječega šifranta `category` (ADR 0009); trajanje celo število od 1 do 480 minut brez korakov; enak naziv je dovoljen; urejanje in brisanje ostaneta izven obsega.
