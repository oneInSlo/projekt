# 003 – MCP strežnik za NailBabe

| | |
|---|---|
| **Uporabniška zgodba** | ni ločene zgodbe – razvojno orodje, ki agentu omogoči dostop do funkcionalnosti US-02 (iskanje salonov), US-03 (profil salona) in US-04 (objava storitev) ([docs/05-uporabniske-zgodbe.md](../../05-uporabniske-zgodbe.md)) |
| **Vloge** | kodirni agent (npr. Claude Code), ki deluje v imenu ločenega agentovega računa z vlogo vodja salona s salonom; razvijalec, ki strežnik nastavi in potrjuje pisalna dejanja |
| **Stanje** | potrjeno |

## Opis

Razvijalec želi, da kodirni agent med delom na projektu dostopa do podatkov delujoče aplikacije NailBabe (saloni, storitve, podatkovni model) in z njo izvaja preprosta dejanja, ne da bi bral bazo neposredno ali sestavljal HTTP zahteve na roko. Za to nastane lasten MCP strežnik v mapi `mcp-server/`, ki prek obstoječega REST API-ja backenda ponudi bralna orodja (iskanje salonov, profil salona, storitve agentovega salona), eno pisalno orodje (ustvarjanje storitve) in vir z opisom podatkovnega modela. Agent se prijavi z ločenim računom, zato ima natanko tiste pravice, ki jih ima ta račun v aplikaciji; backend ostane edini, ki preverja pravice in veljavnost podatkov.

## Obseg

**Vključeno:**
- MCP strežnik v mapi `mcp-server/` (TypeScript, uradni SDK `@modelcontextprotocol/sdk`, `zod`, transport stdio), ki kliče obstoječi backend API na naslovu iz `NAILBABE_API_URL` (privzeto `http://localhost:3000/api/v1`),
- bralna orodja:
  - `search_salons` – iskanje aktivnih salonov po nazivu, kategoriji in regiji s straničenjem (`GET /salons/find-salon`),
  - `get_salon` – profil salona po ID z artisti in storitvami (`GET /salons/:id`),
  - `list_my_services` – storitve salona agentovega računa (`GET /salons/my-salon/services`),
- pisalno orodje `create_service` – nova storitev salona agentovega računa (`POST /salons/my-salon/services`),
- vir `nailbabe://data-model` – opis tabel `salon`, `nail_artist`, `service`, `category` in `regions`, kot jih določajo migracije v `backend/db/migrations/`,
- prijava z ločenim agentovim računom prek `POST /users/login` s poverilnicami iz okoljskih spremenljivk `NAILBABE_AGENT_EMAIL` in `NAILBABE_AGENT_PASSWORD` ter ponovna prijava ob poteku žetona,
- validacija vhodov orodij z zod shemami, preden strežnik pokliče API,
- Vitest testi validacije in API klienta (z mockanim `fetch`), lint z oxlint in preverjanje tipov s `tsc` v `npm run build`,
- job `mcp-server` v CI (`.github/workflows/ci-cd.yml`: lint, build, test, brez deploya) in razširitev lint hooka (`.claude/hooks/lint-changed-file.mjs`) na `mcp-server/src/`,
- vpis strežnika v `.mcp.json` (okoljske spremenljivke prek `${...}`) in pravila v `.claude/settings.json` (bralna orodja dovoljena, `create_service` z vprašanjem),
- `mcp-server/README.md` (zagon, orodja, viri, primer uporabe z agentom) in ukazi za `mcp-server/` v `AGENTS.md`.

**Izven obsega:**
- nove ali spremenjene končne točke backenda in spremembe sheme baze – strežnik uporablja samo obstoječi API,
- neposreden dostop strežnika do baze (SQL),
- ostala pisalna dejanja (urejanje ali brisanje salona in storitev, povabila artistov, registracija uporabnikov),
- ustvarjanje agentovega računa in salona – razvijalec ga ustvari ročno v aplikaciji (registracija vodje salona in ustvarjanje salona),
- osveževanje žetona prek `GET /users/refresh` (piškotek) – strežnik se namesto tega znova prijavi,
- transport HTTP/SSE, objava paketa na npm in namestitev strežnika (CI ga samo preveri: lint, build, test),
- popravek backenda, ki za potečen žeton vrne 403 namesto 401 (ugotovitev iz pregleda projekta) – strežnik obe obliki obravnava kot potečen žeton.

## Funkcionalne zahteve

- **Z-1:** Strežnik se zažene prek transporta stdio in agentu ponudi orodja `search_salons`, `get_salon`, `list_my_services`, `create_service` ter vir `nailbabe://data-model`. Vsako orodje ima opis, iz katerega je razvidno, kaj vrne, katere parametre sprejme in ali kaj spreminja.
- **Z-2:** Naslov API-ja strežnik prebere iz `NAILBABE_API_URL`; če spremenljivka ni nastavljena, uporabi `http://localhost:3000/api/v1`.
- **Z-3:** Strežnik se prijavi prek `POST /users/login` s poverilnicami iz `NAILBABE_AGENT_EMAIL` in `NAILBABE_AGENT_PASSWORD`. Poverilnic ni v repozitoriju (niti v `.mcp.json`, kjer so samo sklici `${...}`). Če spremenljivki nista nastavljeni, orodje vrne razumljivo napako, ki pove, kateri spremenljivki manjkata; vrednosti gesla ne izpiše nikoli.
- **Z-4:** Strežnik dostopni žeton hrani v pomnilniku in ga uporabi za vse zahteve. Ko backend zavrne zahtevo, ker žeton ni veljaven ali je potekel (401 ali 403 s sporočilom o poteku ali neveljavnem žetonu; drugi 403, npr. *»Only a salon manager…«*, ne), se strežnik enkrat znova prijavi in zahtevo ponovi; če tudi ta ne uspe, vrne napako.
- **Z-5:** `search_salons` sprejme neobvezne parametre `name`, `category` (ID ali naziv), `region` (ID ali naziv), `limit` (1–50) in `offset` (≥ 0) ter vrne seznam salonov in podatek, ali obstaja še več rezultatov.
- **Z-6:** `get_salon` sprejme obvezen `salon_id` v obliki UUID in vrne profil salona z artisti in storitvami.
- **Z-7:** `list_my_services` brez parametrov vrne storitve salona agentovega računa.
- **Z-8:** `create_service` sprejme `name` (1–150 znakov, ne samo presledki), `duration_minutes` (celo število 1–480), `price` (nenegativno število s piko kot decimalnim ločilom, največ dve decimalki, npr. `35.5`) in `category_id` (pozitivno celo število) ter ustvari storitev v salonu agentovega računa. Salona ni mogoče izbrati.
- **Z-9:** Neveljavne vhode orodij strežnik zavrne z razumljivim sporočilom že pred klicem API-ja (zod), backend pa ostaja dokončna kontrola (npr. neobstoječa kategorija).
- **Z-10:** Napake API-ja (400, 403, 404, 409, 500) in nedosegljiv backend orodje vrne kot rezultat z oznako napake ter statusno kodo in sporočilom backenda, ne da bi se strežnik ustavil.
- **Z-11:** Vir `nailbabe://data-model` opiše tabele `salon`, `nail_artist`, `service`, `category` in `regions` (stolpci, tipi, omejitve in povezave) po stanju migracij `001`–`008`.
- **Z-12:** Strežnik je v `.mcp.json` vpisan z imenom `nailbabe`. V `.claude/settings.json` so bralna orodja strežnika dovoljena brez vprašanja, `create_service` pa zahteva potrditev uporabnika.

## Sprejemni kriteriji

- **SK-1:** Ko agent v Claude Code odpre seznam MCP strežnikov, potem je strežnik `nailbabe` povezan in ponuja štiri orodja z opisi ter vir `nailbabe://data-model`.
- **SK-2:** Ko agent pokliče `search_salons` z delom naziva obstoječega salona, potem dobi seznam salonov, ki ga vsebujejo, in podatek `hasMore`; ko pokliče `search_salons` z `limit` 0 ali 51 ali z negativnim `offset`, potem dobi napako validacije in API ni poklican.
- **SK-3:** Ko agent pokliče `get_salon` z ID obstoječega salona, potem dobi profil salona z artisti in storitvami; ko ga pokliče z nizom, ki ni UUID, potem dobi napako validacije brez klica API-ja; ko ga pokliče z neobstoječim UUID, potem dobi napako s statusom 404.
- **SK-4:** Ko agent pokliče `list_my_services`, potem dobi storitve salona agentovega računa (ali prazen seznam, če jih salon nima).
- **SK-5:** Ko agent pokliče `create_service` z veljavnimi podatki, potem Claude Code pred izvedbo zahteva potrditev uporabnika, po potrditvi pa backend storitev ustvari (201) in orodje vrne ustvarjeno storitev, ki je nato vidna v `list_my_services`.
- **SK-6:** Ko agent pokliče `create_service` s praznim nazivom, trajanjem izven 1–480 ali necelim, z negativno ceno, ceno z več kot dvema decimalkama ali ceno v obliki niza z vejico (`"35,50"`), potem dobi napako validacije in API ni poklican; cena `0` in trajanji 1 ter 480 so sprejeti.
- **SK-7:** Ko agent pokliče `create_service` z neobstoječo kategorijo, potem orodje vrne napako s statusom 400 in sporočilom backenda.
- **SK-8:** Ko strežnik prvič potrebuje žeton, potem se prijavi prek `POST /users/login` in žeton uporabi v glavi `Authorization: Bearer …`; ko backend žeton zavrne kot potečen (401 ali 403), potem se strežnik enkrat znova prijavi in zahtevo ponovi; ko je tudi ponovljena zahteva zavrnjena, potem orodje vrne napako brez nadaljnjih poskusov.
- **SK-9:** Ko `NAILBABE_AGENT_EMAIL` ali `NAILBABE_AGENT_PASSWORD` ni nastavljena ali je prijava zavrnjena (401), potem orodje vrne napako, ki pove vzrok, geslo pa se ne pojavi v nobenem izpisu ali rezultatu.
- **SK-10:** Ko `NAILBABE_API_URL` ni nastavljen, potem strežnik kliče `http://localhost:3000/api/v1`; ko je nastavljen, kliče podani naslov.
- **SK-11:** Ko backend ni dosegljiv ali vrne 500, potem orodje vrne napako z razumljivim sporočilom, strežnik pa teče naprej.
- **SK-12:** Ko agent prebere vir `nailbabe://data-model`, potem dobi opis tabel `salon`, `nail_artist`, `service`, `category` in `regions`, ki se ujema z migracijami (npr. `salon.region_id` namesto odstranjenega stolpca `region`, `service.price NUMERIC(10,2)`).
- **SK-13:** Ko v `mcp-server/` poženemo `npm run lint`, `npm test` in `npm run build`, potem vsi uspejo, enako v CI jobu `mcp-server`; ko pregledamo repozitorij, v njem ni agentovih poverilnic.
- **SK-14:** Ko backend zahtevo zavrne s 403 z vzrokom, ki ni žeton (npr. račun nima salona), potem se strežnik ne prijavi znova in orodje vrne napako 403.

## Odprta vprašanja

Ni odprtih vprašanj. Odgovori:
- ime strežnika `nailbabe` (orodja `mcp__nailbabe__*`),
- lint z oxlint (kot frontend), tipe preveri `tsc` v `npm run build`,
- CI dobi job `mcp-server` (lint, build, test, brez deploya),
- agentov račun `agent@nailbabe.local` (vodja salona) s salonom *»Agent Test Salon«* že obstaja, poverilnici sta v uporabniških okoljskih spremenljivkah; README opiše postopek za nov račun,
- ponovna prijava samo pri 401 in pri 403 s sporočilom o poteku ali neveljavnem žetonu,
- lint hook se razširi na `mcp-server/src/` (oxlint).
