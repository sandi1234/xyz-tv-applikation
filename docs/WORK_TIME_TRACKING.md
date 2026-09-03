# Ceebos TV — dokumenteret udviklingsindsats

## Authority og model

[work-time-ledger.json](work-time-ledger.json) er eneste persistente tidsauthority.
Dette dokument er kontrakt, ikke en manuelt vedligeholdt total. CLI'en validerer
ledgeren før rapportering eller ændring. Ingen main-baseline, historiske runs,
phase totals eller hardcodede main-sekunder er importeret.

`WORK`: kun afsluttede TV Work-turns med systemets positive heltals-`duration_ms`.
`seconds = Math.round(duration_ms / 1000)` pr. run, som i main-modellen.
`CHATGPT`: eksplicit etablerede, reproducerbare UTC start/slut-timestamps med
eksakt positiv heltalsforskel; unik entry-ID og reference. Ingen rekonstruktion.
`TOTAL_SECONDS = WORK_SECONDS + CHATGPT_SECONDS`. Parallel indsats tælles separat;
det er dokumenteret indsats, ikke forløbet vægurtid. Git-, fil- og wall-clock-
timestamps bruges aldrig som Work-varighed.

Startledger: 0 Work-runs / 00:00:00 og 0 ChatGPT-entries / 00:00:00. Den afsluttede
TV.Bootstrap må importeres deterministisk, hvis dens duration-authority findes.
Setup-runnen indgår først efter completion i en senere turn. Aktuelle tal fås
altid fra CLI'en, ikke denne startbeskrivelse.

## Automatisk akkumulering og lokal adapter

Agenten kører `node scripts/work-time.mjs auto-accumulate` ved næste TV-turns
start efter læsning af AGENTS. Det er et repository-workflow, ikke en installeret
baggrundsservice eller en garanti om app-native hooks. Brugeren skal ikke køre
manuel sync efter hver opgave. Normalrapporten skriver aldrig.

Adapteren genbruger main-modellens lokale JSONL `session_meta`, `turn_context`
og `event_msg/task_complete` med `duration_ms`. Discovery-root er
`CODEX_HOME/sessions`, ellers brugerprofilens `.codex/sessions`. Der læses ingen
credentials. Der installeres ingen OpenAI-integration eller SDK.

Den [officielle App Server-dokumentation](https://learn.chatgpt.com/docs/app-server)
beskriver turn-completion og skelner completed/interrupted/failed. Den garanterer
ikke denne lokale JSONL-durationkontrakt. Adapteren er derfor verificeret mod
main-source, lokale metadata og syntetiske fixtures, og skal fejle lukket ved
ukendte/malformede authorities. En tools varighed er ikke en turns varighed.

## Isolation og klassifikation

- Sessionens repository-sti skal matche TV-projektroden eksakt efter normalisering.
- Turnens egen `turn_context.cwd` skal også matche. Skift til andet repo inden
  completion eller manglende turn-kontekst giver ingen import.
- Guardian-, subagent- og identificerede fork-sessioner udelades. Sessioner fra
  main eller andre projekter udelades også ved TV-ord i tekst. Flyttede checkouts
  og worktrees kræver senere eksplicit verificeret import; ingen fuzzy pathmatch.
- Fase/kategori læses kun fra én præcis `Work Time: TV.x / CATEGORY`-linje i
  turnens eget endelige svar. Ingen nedarvning fra tidligere turn eller tool-output.
- Den tidligere bootstrap-closure har en snæver compatibilityregel: dens
  afsluttende readiness-markør sammen med Opgavetype Analyse klassificeres som
  `TV.Bootstrap / ANALYSIS_AUDIT`, stadig med begge pathchecks og duration-authority.
- Uklart tilhørsforhold/klassifikation: `UNCERTAIN – NOT INCLUDED`.
- Manglende duration: `NOT RECORDED – AUTHORITATIVE DURATION NOT AVAILABLE`.
- Aktive og afbrudte turns udelades; en genoptaget turn kræver ny completion.
- Metadata i ledgeren er begrænset til IDs, source, duration, completion, fase og
  kategori. Ingen rå prompt, svar, attachments, absolutte sessionpaths eller secrets.

Canonical duplicate key er `sessionId + turnId`. Ens gentagelser giver nul nye
runs; samme key med anden authority giver fejl. Tilladte kategorier for begge
kilder: `IMPLEMENTATION`, `ANALYSIS_AUDIT`, `UI_POLISH`, `VALIDATION_RELEASE`.
Hovedformålet bestemmer én kategori; tiden splittes ikke kunstigt.

## CLI

```powershell
npm run work-time
npm run work-time -- help
npm run work-time -- sync
npm run work-time -- sync --dry-run
npm run work-time -- source work
npm run work-time -- source chatgpt
npm run work-time -- sources
npm run work-time -- phase TV.0
npm run work-time -- category implementation
npm run work-time -- categories
npm run work-time -- phases
npm run work-time -- today
npm run work-time -- month 2026-09
npm run work-time -- top 10
```

`sync` er recovery/audit, ikke normal workflow. `--dry-run` validerer og viser
projekterede totaler uden writes. Rapportens dato/tid er runtime-local;
today/month bruger lokal dato for Work-completion og ChatGPT-start. Fasefilter
matcher eksakt fase samt punktseparerede underfaser, ikke TV.1 mod TV.10.
Top er begrænset til 1–20. Forkerte commands/options fejler.

ChatGPT står tom. En senere entry kræver eksplicit autorisation og source
`CHATGPT`, `entryId`, `start`, `end`, `seconds`, `phase`, `category`,
`authority: EXPLICIT_TIMESTAMPS`, `reference`; timestamps er UTC ISO-8601.
Tilføjelse og genberegning skal gå gennem valideringen; ingen fri tekst eller
automatisk ChatGPT-discovery i Setup.

## Integrity og recovery

Hver læsning validerer schema/source, IDs, timestamps inkl. kalenderdato,
duration/sekunder, fase/kategori og dubletter. Deklarerede totaler skal svare til
de individuelle entries. For WORK alene, CHATGPT alene og samlet gælder:

```text
sum(entries) = source/combined total = category total = phase total
TOTAL_SECONDS = WORK_SECONDS + CHATGPT_SECONDS
```

Ny authority beregnes uden at mutere den gamle. Writes tager en eksklusiv lokal
lock før genlæsning, skriver og fsync'er midlertidig fil plus recovery-backup,
validerer og renamer på samme filesystem. Persistens genlæses; ved fejl efter
rename gendannes backup via rename. Mislykket rollback bevarer lock/backup.
Concurrent writers fejler synligt og kan retryes; der sker ingen lost updates.

Ved crash kan `.work-time-ledger.*` blive liggende. De er ignorerede artifacts,
ikke tidsauthority. Slet ikke en lock automatisk: verificér at ejende proces er
stoppet, inspicér/validér ledger og backup read-only, og få recovery afklaret før
fjernelse af præcist identificerede artifacts. Kør derefter `sync --dry-run` og
`sync`. Gendan aldrig tid ved at gætte eller kopiere main-totaler.

Discovery er bounded til 10.000 filer/mapper, 1.000.000 events per session og
32 MiB per linje; symlinks følges ikke i inventory. En ufuldstændig sidste
JSON-linje udelades synligt, mens en malformed fuld TV-linje stopper importen.
Manglende/utilgængelig sessions-root er en fejl, ikke en lydløs tom historik.

## Reference og validering

Kontrakter/testmønstre er tilpasset fra Ceebos-main `work-time-core.mjs`,
`work-time-sync.mjs`, `work-time.mjs`, `work-time.test.mjs` og main Work Time-doc.
JSON vælges til TV-ledgeren for at undgå main-parserens hardcodede historiske
Markdown-baseline; menneskelige rapporter genereres af samme sourcevalidering.
Node-standardbibliotek og node:test er tilstrækkelige; ingen dependencies.

Kør `npm test`, `npm run check` og CLI-smokechecks. Fixture-data må aldrig lægges
i den rigtige ledger. Tests omfatter tom ledger, completed/active/aborted turns,
tre sekventielle runs, isolation, dubletter, malformed authority, recovery,
atomic rollback, concurrency, lokal dato/tid og alle rapportkommandoer.
