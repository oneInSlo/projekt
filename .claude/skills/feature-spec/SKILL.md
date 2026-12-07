---
name: feature-spec
description: Razvoj nove funkcionalnosti ali uporabniške zgodbe (US-xx) po specifikacijskem toku spec.md → plan.md → tasks.md → implementacija. Uporabi, ko uporabnik reče "nova funkcionalnost", "implementiraj US-..", "naredi spec/plan/tasks" ali začne delo v docs/specs/.
---

# Specifikacijski tok za novo funkcionalnost

Delo poteka v štirih fazah. **Po vsaki od faz 1–3 se ustavi in počakaj, da uporabnik dokument pregleda in potrdi.** Ne skači naprej.

## 0. Priprava

1. Ugotovi, katero uporabniško zgodbo (US-xx) želi uporabnik razviti. Če ni jasno, ga vprašaj. V `docs/05-uporabniske-zgodbe.md` preberi njen opis in sprejemne kriterije.
2. Ugotovi trenutno stanje: preberi `docs/07-pregled-projekta.md` (pregled ob prevzemu **in** razdelek *Posodobitve po prevzemu*), obstoječe specifikacije v `docs/specs/` in kodo, ki jo zgodba zadeva.
3. Poišči naslednjo prosto številko: `ls docs/specs/` → `NNN` (001, 002, …).
4. Mapa: `docs/specs/NNN-<kratko-ime-v-kebab-case>/`.

## 1. spec.md – KAJ in ZAKAJ (brez tehničnih podrobnosti)

Uporabi predlogo `templates/spec.md`. Vsebuje:
- glavo kot tabelo (uporabniška zgodba, vloge, stanje), kot v predlogi,
- obseg (kaj je vključeno) in **izven obsega** (kaj namerno ne delamo),
- funkcionalne zahteve (Z-1, Z-2, …),
- sprejemne kriterije v obliki *Ko … potem …*, vsak preverljiv s testom ali ročno (SK-1, SK-2, …),
- odprta vprašanja za uporabnika.

**Obseg drži majhen – brez »praznih« tabel.** Ne predlagaj novih tabel, stolpcev ali migracij za podatke, ki jih ta funkcionalnost ne vnaša (ni končne točke ali UI za vnos). Če zgodba zahteva prikaz podatkov, ki v sistemu še ne obstajajo:
- v obsegu predvidi **prazno stanje** razdelka,
- podatke in njihov vnos premakni v **Izven obsega** in navedi, katera specifikacija/zgodba jih bo dodala (npr. »storitve: 002, US-04«),
- Z- in SK- napiši tako, da preverjajo prazno stanje, ne neobstoječih podatkov.

Shemo spremeni samo funkcionalnost, ki podatke tudi ustvarja. Če nisi prepričan, kam podatek spada, to zapiši kot odprto vprašanje, ne kot predlog nove tabele.

## 2. plan.md – KAKO

Uporabi `templates/plan.md`. Pred pisanjem preglej obstoječo kodo, ki jo boš spreminjal (kontrolerji, poti, `lib/api.ts`, `main.tsx`, migracije). Vsebuje:
- spremembe baze (nova migracija? → **potrebna potrditev uporabnika**, glej AGENTS.md),
- API končne točke (metoda, pot, avtorizacija, telo zahteve, odgovori in statusne kode); obliko odgovora **obstoječe** končne točke, ki jo plan uporablja, prepiši iz kontrolerja (`res.status(...).json(...)`), ne sklepaj je iz imen poizvedb ali tabel,
- spremembe frontenda (strani, komponente, poti),
- testni načrt (kateri testi pokrijejo kateri SK),
- tveganja in alternative.

## 3. tasks.md – naloge

Uporabi `templates/tasks.md`. Razdeli plan na majhne naloge (T1, T2, …), vsaka:
- ena logična sprememba (≈ en commit), s seznamom datotek,
- navaja, kateri SK pokriva,
- ima potrditveno polje `- [ ]`.

Vrstni red: baza → backend + testi → `lib/api.ts` + testi → frontend → ročno preverjanje (Playwright MCP) → dokumentacija.

## 4. Implementacija

- Naloge izvajaj po vrsti; za končne točke uporabi skill `add-api-endpoint`, za teste `write-tests`.
- Po vsaki nalogi odkljukaj `- [x]` v tasks.md in poženi lint + teste za spremenjeni del.
- Ko so naloge končane: poženi celoten nabor ukazov iz razdelka *Pravilo pred oddajo spremembe* v AGENTS.md.
- Če je mogoče, z MCP strežnikom `playwright` odpri `http://localhost:5173` in preveri glavni sprejemni kriterij.
- V `docs/07-pregled-projekta.md` dodaj vrstico v tabelo razdelka *Posodobitve po prevzemu* (datum, povezava na spec, US-xx, kratek opis novega stanja). Razdelkov 1–3 ne spreminjaj.
- Če je funkcionalnost spremenila konfiguracijo agenta (`.mcp.json`, hooke, skille, `.claude/settings.json`) ali dodala novo mapo za agenta, posodobi tudi tabelo *Datoteke za agenta* v razdelku *Agentno programiranje* korenskega `README.md`.
- Na koncu pripravi osnutek opisa PR po `templates/pr-description.md`.

## Ko te uporabnik popravi

Če uporabnik popravi tvoj pristop (napačna konvencija, manjkajoče pravilo), predlagaj dopolnitev `AGENTS.md` ali ustreznega skilla, da se napaka ne ponovi, in jo zabeleži v razdelek *Posegi* v osnutku PR.
