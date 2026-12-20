# Ceebos TV — autoritativ arbejdsprocedure

## Authority og turn-start

Læs denne fil før repositoryarbejde. Kør derefter som første operation i hver
ny TV Work-turn fra TV-repositoryet:

```powershell
node scripts/work-time.mjs auto-accumulate
```

Det registrerer kun tidligere afsluttede turns med autoritativ `duration_ms`.
Den aktive turn registreres aldrig. Standardrapporten er read-only; brugeren
skal ikke synkronisere efter hver opgave. Se [Work Time](docs/WORK_TIME_TRACKING.md).
Hvis brugeren udtrykkeligt forbyder alle writes, respekteres det: kør eventuelt
`sync --dry-run`, og rapportér udskudt accumulation. Ved integrity-fejl: stop
skrivninger, rapportér årsagen, og gæt aldrig tid. Manglende duration eller
usikker klassifikation er en synlig udeladelse, ikke tilladelse til at estimere.

Dokumentationshierarki:

1. `AGENTS.md`: arbejdsproces, sikkerhed og stopregler.
2. [TV_PROJECT_GUIDE.md](docs/TV_PROJECT_GUIDE.md): mål, grænser og aktuel fase.
3. Fasespecifikke dokumenter: evidens, scope og godkendte beslutninger.
4. Closure og [TV_PHASE_HISTORY.md](docs/TV_PHASE_HISTORY.md): resultat/historik.

Repository source er authority for faktisk implementation. Dokumentation må
ikke fremstille planer som implementeret adfærd. Dokumentér regler ét sted og
henvis dertil fra sekundære dokumenter.

## Repositorygrænser

TV-appen er display/runtime-klient til eksisterende Ceebos SaaS, ikke et nyt
produkt, en ny administrationsplatform eller en parallel runtime-authority.
Administration forbliver i Ceebos-webplatformen.

Ceebos-main er authority for Display, InfoScreen, PublicScreen, runtime
resolution, Slides, Playlists, Layouts, Assets, tenantgrænser, auth/security,
API'er, rate limiting samt deployment/environment-kontrakter. Undersøg relevant
aktuel source, instruktioner og dokumentation før forslag; antag ikke adfærd ud
fra filnavne eller tidligere beskrivelser. Registrér source-path, commit og
relevante lokale ændringer i auditten.

Main-repositoryet er read-only, medmindre en senere eksplicit brugerfase
autoriserer ændringer dér. Kør ikke mains tidsregistrering, builds, tests eller
andre referencekommandoer, der skriver. Opret aldrig TV-filer i main. Hvis
TV-repositoryet ikke er writable: `TV REPOSITORY WRITE ACCESS REQUIRED` og stop.
Hvis main ikke kan identificeres sikkert: rapportér den præcise manglende sti
eller repository-identitet. Se den verificerede reference i projektguiden.

## Faser og arbejdsform

Produktfaser hedder `TV.0`, `TV.1`, `TV.2`, … . `TV.Setup` er intern foundation,
ikke produktfase. `TV.Bootstrap` bruges kun til den tidligere readiness-runs
tidsregistrering. Nye arkitekturområder undersøges før implementation:

```text
analyse → current architecture/root cause → muligheder → anbefaling
→ præcist scope → implementation → tests → browser/device validation
→ closure report
```

Klassificér opgaven: A analyse, B bugfix, C funktion/tooling, D refaktorering,
E dokumentation eller F arkitektur. Analyse giver ikke i sig selv tilladelse
til implementation. Root cause går før symptomfix; adskil kodefejl fra miljø,
cache, eksisterende fejl og manglende evidens. Ingen frameworkbeslutning før
TV.0. Ingen nye vendors/services/dependencies uden konkret teknisk grund og
godkendt scope. Foretræk eksisterende Ceebos-stack og authorities.

Kontrollér Git-status og diff før og efter ændringer. Bevar brugerændringer.
Ingen oprydning, destruktive Git-operationer eller scopeudvidelse uden mandat.
Commit kun opgavens ændringer; push kun efter eksplicit anmodning. Stop ved
uklare authorities, nødvendige nye produktvalg, manglende adgang, uventede
overlappende ændringer eller en fases absolutte stopbetingelse. Efter closure
afventes næste instruktion; næste fase startes ikke automatisk.

## Validering

- Dokumentation: links, authority-konflikter, korrekt status og `git diff --check`.
- Tooling/Work Time: `npm test`, `npm run check`, CLI help/standard, relevante
  filterkommandoer, auto-accumulation, dry-run og idempotency-fixtures.
- Senere app/API/security: fokuserede unit-/integrationstests, stackens type-
  og lintchecks samt negativ test af auth, tenants, tokenlivscyklus og cache.
  De konkrete kommandoer fastlægges først med stacken.
- Browser/device: UI og runtimeændringer kræver relevante manuelle flows,
  konsol-/logkontrol, fjernbetjening/fokus, app-/TV-restart, netværksudfald,
  stale/cache/recovery og revocation på målplatforme. Notér hardware, OS,
  appversion og resultat. Browservalidering alene beviser ikke TV-kompatibilitet.
- Kør ikke hele E2E-suiter uden tilladelse. Manglende device-adgang skal fremgå
  som ikke valideret, aldrig som PASS. Ingen app-build i TV.Setup.

## Secrets og filer

UTF-8 uden BOM, LF, afsluttende newline, to mellemrum; se `.editorconfig` og
`.gitattributes`. Ingen `.env` i Git, providercredentials i docs, devicecredentials
i tests eller secretværdier i closure. Tests bruger kun syntetiske data.
Logs, sessions, screenshots, exports, binære apppakker og transaction-artifacts
holdes ude af Git. Ingen rå prompts eller samtalesvar kopieres til ledgeren.
Sikkerhedsvurdering skal dække least privilege, tenant isolation, bounded input,
tokenbeskyttelse, revocation og sikker observability, når relevant.

## Closure

Start med Opgavetype. Rapportér scope, authority/evidens, root cause når
relevant, filer/ændringer, tests og manuel validering, Security assessment,
begrænsninger, eksisterende fejl, Git-status, commit/push, readiness og næste
godkendelsespunkt. Brug præcise PASS/FAIL/ikke udført, aldrig estimeret succes.
Opdatér det kompakte faseindeks uden at duplikere hele closure.

Afslut hver konkret TV-opgaves svar med en enkelt klassifikationslinje før en
eventuel krævet successmarkør, fx:

```text
Work Time: TV.0 / ANALYSIS_AUDIT
```

Brug den faktiske fase og én af `IMPLEMENTATION`, `ANALYSIS_AUDIT`, `UI_POLISH`,
`VALIDATION_RELEASE` efter hovedformål. Markøren klassificerer kun; den er aldrig
duration-authority. Kvitteringer og generel chat uden konkret arbejde får ingen
markør. Klassifikation arves aldrig fra en tidligere turn.

## Evidence & Approval Reuse Gate — PROCESS.6

Før planlægning, implementation, tests og godkendelsesspørgsmål skal Work ved
nye og genoptagne opgaver vurdere relevant tidligere arbejde. Gælder alle spor,
herunder GLOBAL, PLATFORM, PWA, TV, REALTIME, SUPPORT, SALES, SYSTEM og SECURITY,
og ved sessionsskift. Søg efter funktion, symptom og kontrakt på tværs af spor,
ikke kun fasenavn. Læs de få relevante journaler, sourcepins og resultatrapporter;
ingen rutinemæssig gennemlæsning af hele historikken.

Registrér kort vurderingen i eksisterende fasejournal/resultatrapport eller i
Work-status ved enkel Type G uden repositoryændring. Angiv tidligere opgave,
checkpoint, evidens og begrundelse for gyldighed. Vurdér officiel research,
implementation/komponenter, fejlrettelser, tests/AC, Git/deployments, godkendelser,
WCM/privat PowerShell, cloudressourcer, backup/recovery og erfaringer. Irrelevante
områder markeres kort; lokal procesændring kræver ikke cloud- eller secretopslag.
Kontrollér relevante eksisterende WCM-bindinger og den godkendte private procedure,
før ejeren bedes indtaste credentials igen; eksponér ingen credentialværdier.

| Evidensklasse | Beslutning |
| --- | --- |
| REUSED | Tidligere evidens gælder fortsat; referér kilde og checkpoint. |
| DELTA | Genbrug baseline; kontrollér kun påvirket kode, kontrakt eller miljøforskel. |
| NEW | Ingen dækkende tidligere evidens findes; angiv det konkrete hul. |
| RETEST | Gentag en tidligere kontrol med konkret grund og reference. |

Vurdér ændret kode, dependencies, miljø, konfiguration, sikkerhedspolitik og risiko.
Nyt fasenavn, session eller commit-hash er ikke alene retestgrund. Lokal PASS er
ikke hosted PASS; genbrug komponentbevis til at afgrænse manglende integration.
Friske mutable forudsætninger kontrolleres ved handlingen, der kræver dem.
Genkør ikke fuld preflight, suite eller build for en urelateret SHA/journalændring.

| Godkendelsesklasse | Beslutning |
| --- | --- |
| REUSED | Dokumenteret gyldig godkendelse dækker den konkrete handling. |
| EXTENSION | Kun nødvendig udvidelse af eksisterende scope forelægges. |
| NEW | Handlingen er ikke dækket. |
| MANDATORY | Platformbekræftelse eller personlig MFA skal stadig udføres. |
| EXPIRED | Tilladelsen er udløbet; den autoriserer ikke ny udførelse. |

Kontrollér opgave, branch, miljø, ressourcer, tilladte handlinger, budget/reserve
og varighed. Brugte engangshandlinger eller lukkede adgangsvinduer genoplives ikke.
Skeln udløbet testadgang fra stående snæver autorisation til original genskabelse;
opgavens aktuelle begrænsninger har forrang. Forelæg kun nødvendig NEW/EXTENSION/
MANDATORY med anbefaling og kort konsekvens. Samlede fasepakker, tidlig ejerhandling
og løbende oprydning følger afsnit 1.2. Konkrete main/Production-checkpoints, MFA og
obligatoriske handlingstidsbekræftelser bevares efter GIT_WORKFLOW.md.

### Fælles evidenskontrol og normal fasevedligeholdelse — PROCESS.6.3–6.4

- Før arbejdet: brug fælles preflight med --find <scope eller søgeord> til at
  finde eksisterende resultater, løsninger, beslutninger og godkendelser.
  Kør den almindelige scope- og miljøkontrol før nye tests/builds.
  Afgræns arbejdet til det uafklarede delta.
- Under arbejdet: registrér modtagne godkendelser fra den oprindelige
  reference i det eksisterende katalog. Angiv scope, budget, tidsvindue
  og eventuelle bekræftelser. Genbrug godkendte miljøer, Skills, syntetiske
  data og eksisterende tests. Luk adgange og markér brugte eller afsluttede
  engangstilladelser med det samme.
- Ved faseclosure: registrér nye verificerede resultater, relevante
  checkpoints/afhængigheder og kendte løsninger, restforhold og beslutninger.
  Kør samme preflight med --catalog-check --phase <FASE> og versionsregistrér
  de relevante oplysninger efter Git-reglerne. Brug eksisterende journal og
  fasearkiv. Opret ingen særskilt dokumentationsfase.

En gengivet historisk PASS med uafklaret dækning er søgbar og kræver
målrettet vurdering før automatisk genbrug. OPEN eller PARTIAL kvalificerer
kun den dokumenterede rest. Brug samme scope, miljø og kontekst, så en
senere verificeret observation erstatter tidligere status korrekt.
Stående beslutninger har kilde og omfang. Historiske eller lukkede
godkendelser kan ikke bruges til en ny handling.

Fra TV køres samme Platform-entry point med absolut checkout-sti.

Inden en ny test, build eller deployment køres Platformens fælles preflight
fra det aktive checkout. Udfyld genbrugsgaten med Context: <runtimekontekst>
og eksakte evidence:<scope> eller approval:<id>-referencer i den eksisterende
journal. Samme funktion skal have samme scope på tværs af Work-spor. Brug
seneste verificerede receipt for det konkrete miljø og den godkendte kontekst.

Preflight kontrollerer ZIP-checksum, manifest og JSON-assertions, og sammenligner
listede afhængigheder med målecheckpointet i de verificerede checkouts. En ny
SHA, journal- eller urelateret filændring er ikke i sig selv et delta. En aktiv
mismatch giver review, relevante ændrede stier giver DELTA, og planlagt NEW
eller RETEST med gyldig PASS for samme scope afvises. En dokumenteret fejl i
seneste receipt kan give RETEST, medmindre en kvalificeret erstatning er angivet.
Ved manglende eller tvetydig evidens vurderes kun det dokumenterede hul.

Approval-rækker genbruger den eksisterende journal og bruger scope,
miljø, branch, ressource, handling, vindue og aktuelt restbudget. Verificér
fortsat brugerens oprindelige godkendelse, ekstern konfiguration,
engangshandlinger, samlet forbrug og obligatoriske kontroltrin. Scriptet giver
ingen tilladelse. Historiske markdown-rækker kan læses med --review-only
--record-only. Den tilstand kvalificerer ingen ny handling.

FINAL.1.1 bruger evidence:final11.screen-iframe i preview med konteksten
protected-staging. Se [seneste status i Platformens projektjournal](https://github.com/sandi1234/xyz-v2/blob/rebuild/docs/PROJECT_JOURNAL.md).
Den tidligere kanoniske Preview-vej og den lokale 503-prøve har hver deres
afgrænsede kontekst. Uden nyt konkret delta gentages ingen hosted prøve.

TV kalder Platformens autoritative script direkte.

    node <Platform-checkout>/scripts/release-local-preflight.mjs --reuse-review <journal.md> --phase <FASE> --review-only

Angiv --evidence-dir <mappe> ved anden ZIP-placering og --pwa-checkout eller
--tv-checkout når scope peger på disse checkouts. Brug eksisterende Python og
Node. Ved release uden --review-only køres også Platformens CI-paritet.

## Fælles Ceebos-regler – PROCESS.6.2

Brug Platformens eksisterende AGENTS.md og docs/GIT_WORKFLOW.md som fælles
arbejds- og Git-reference. Find den aktive Platform-checkout med `git worktree list`
fra `xyz-v2` og verificér branch, arbejde og checkpoint. Lokal dokumentation
ejer dette repositorys runtime-, miljø- og valideringskrav. Et tværgående
mandat gælder kun de udtrykkeligt omfattede repositories og handlinger.

Vælg seneste verificerede evidens for samme funktion og miljø frem for ældre
status. Åbn den konkrete reference, kontrollér checkpoint, omfang, resultat og
relevante ændringer, og registrér vurderingen i den eksisterende projektjournal
eller faserapport. Et indeks, en plan eller et grønt lokalt resultat alene
kvalificerer ikke en hosted integration. Genåbn kun en afsluttet opgave ved
en dokumenteret ændring, afvigelse eller et konkret evidenshul. Brug det
eksisterende preflight-script i review-only til at kontrollere registreringen.
Platformens CI-/Prisma-paritet køres kun for relevante Platform-releases.

Brug allerede installerede Work/Codex Skills og læs fælles projektskills fra
den verificerede Platform-checkouts `.agents/skills/`: webvalidering, Vercel
CLI, providers og databasedrift efter behov. Browserarbejde og mail kan bruge
de eksisterende Work-installationer. En projekt-skill kan læses fra Platform
også ved arbejde i PWA eller TV. Installer eller kopier den ikke pr. repo.
Genbrug versionspassende research og officielle kilder for ændret
leverandøradfærd. Kontrollér de delte renderer-/devicekontrakter og brug
repositoryets faktiske lockfil, CI-runtime og Android-wrapper. Forskellige
værktøjspins ændres kun ved konkret kompatibilitetsbehov.

Kontrollér gyldig tidligere godkendelse, før brugeren spørges. Afgræns en
fasepakke til branch, miljø, ressourcer, handlinger, budget, tid og oprydning.
Genbrug den inden for scope, også ved nye korrigerende commits. Verificér
remote og build-effekt før push. `main`, Production og distributionsændringer
følger konkret godkendelse, repositoryets Git-regler og platformens krav.
Udpeg hver kundevendt destination ud fra den aktive deploymentbinding.

Genbrug Work-browser og eksisterende godkendte private WCM-/PowerShell-
procedurer. Brugeren varetager personlig MFA og private handlinger. Hold
Development/Preview og Production adskilt for database, credentials, env og
builds. Klienter får ingen Platform-databasecredentials. Luk midlertidige
adgange straks efter brug, og verificér genskabelse. Angiv i resultatet
faktiske checkpoints, udførte og genbrugte checks, resterende blokeringer,
omkostning og registreret afsluttet Work Time uden secrets.
