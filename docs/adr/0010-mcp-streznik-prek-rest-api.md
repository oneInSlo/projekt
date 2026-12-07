# Agent dostopa do aplikacije prek lastnega MCP strežnika, ki kliče REST API z ločenim agentovim računom

## Kontekst in problem

Kodirni agent (Claude Code) pri razvoju potrebuje dostop do podatkov delujoče aplikacije – salonov, storitev in podatkovnega modela – ter možnost izvesti preprosta dejanja, npr. ustvariti storitev za preverjanje ([specifikacija 003](../specs/003-mcp-streznik/spec.md)). Brez tega bi sestavljal HTTP zahteve na roko ali bral bazo, pri tem pa bi lahko obšel pravice vlog in validacijo backenda ([ADR 0004](0004-jwt-in-avtorizacija-na-backendu.md)). Dostop mora biti omejen, preverljiv in brez poverilnic v repozitoriju.

## Obravnavane možnosti

* Lasten MCP strežnik (TypeScript, `@modelcontextprotocol/sdk`, stdio), ki kliče obstoječi REST API s prijavo ločenega agentovega računa.
* MCP strežnik z neposrednim dostopom do PostgreSQL (npr. splošni strežnik za baze ali lasten s `pg`).
* Brez MCP strežnika: agent kliče API z `curl` prek ukazne vrstice.

## Izid odločitve

Izbrana možnost: **lasten MCP strežnik nad REST API-jem**. Backend ostane edini, ki preverja pravice in veljavnost podatkov, zato agent lahko naredi natanko to, kar sme agentov račun (vodja salona s svojim salonom). Orodja imajo zod sheme, opise in anotacije (bralno/pisalno), zato jih Claude Code lahko ločeno dovoli (`allow`) ali zahteva potrditev (`ask`). Neposreden dostop do baze bi obšel avtorizacijo in omogočil poljuben SQL; `curl` pa bi zahteval, da agent pozna in hrani žeton ter da se pravice nastavljajo na ravni celotnega ukaza.

## Posledice

* Dobro: pisalna dejanja agenta gredo skozi isto validacijo in avtorizacijo kot frontend; agent piše samo v salon svojega računa.
* Dobro: pravice v `.claude/settings.json` so po orodjih (bralna orodja dovoljena, `create_service` s potrditvijo).
* Dobro: poverilnice so samo v okoljskih spremenljivkah (`NAILBABE_AGENT_EMAIL`, `NAILBABE_AGENT_PASSWORD`).
* Slabo: nov paket `mcp-server/` z lastnimi odvisnostmi, testi in CI jobom za vzdrževanje.
* Slabo: vsaka nova zmožnost agenta zahteva končno točko v API-ju in novo orodje; vir podatkovnega modela je zapisan ročno in ga je ob novi migraciji treba posodobiti.
* Slabo: strežnik potrebuje tekoč backend in obstoječ agentov račun s salonom.
