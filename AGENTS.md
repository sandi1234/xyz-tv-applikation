# Ceebos TV — autoritativ arbejdsprocedure

<!-- process66-bootstrap -->
## Obligatorisk fasestart og genoptagelse

- Bekræft Work-session, repository, branch, worktree og checkpoint. Kør repositoryets Work Time-procedure på første repositoryhandling, når writes er tilladt.
- Find Platform-checkouten via `git worktree list` for `xyz-v2`. Den lokale faseauthority har afsnittet **Fasegodkendelser og adgangsvinduer** i `docs/GIT_WORKFLOW.md`. Brug den verificerede checkout for fælles regler og katalog. Dette ændrer ingen produktbranch.
- Før ny fase eller ved skift af kontekst: kør Platformens `node scripts/release-local-preflight.mjs --work-rules` med de relevante checkouts. Læs derefter de relevante afsnit i `docs/GIT_WORKFLOW.md`, `docs/TESTING.md`, `docs/BROWSER_ACCEPTANCE.md` og `docs/PROJECT_JOURNAL.md`. Ved afkortning, forkert override eller gamle regler: læs den fulde, verificerede authority før berørte handlinger.
- Find seneste verificerede evidens og oprindelige godkendelser i den eksisterende journal og resultater. Genbrug gyldig PASS og gyldigt mandat. Saml forventede handlinger, budget, reserve, adgangsfrister og oprydning. En ny session eller SHA kræver i sig selv hverken en ny godkendelse eller gentest.
- Ved genoptagelse: læs seneste checkpoint og verificér kun faktisk usikker eller udløbet tilstand. Stop den handling, der kræver udløbet adgang. Ryd op straks når behovet ophører, og fortsæt det øvrige godkendte arbejde. Respektér personlig MFA og bekræftelser ved selve handlingen.
- Brug Work-browseren og genbrug gyldigt operatørlogin. Brug eksisterende private WCM-/PowerShell-procedure. Luk kun egne overflødige faner. Fjern midlertidige privilegier efter brug, og afslut ejer-/Root-session, når ejerarbejdet er færdigt. Brug aldrig privat Chrome som automatisk fallback.
<!-- /process66-bootstrap -->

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

## Fælles Ceebos-procedure

Brug Platform-checkoutens eksisterende preflight med `--tv-checkout`, når
TV-regler eller TV-afhængigheder kontrolleres. TV beholder egne runtime-,
validerings- og Work Time-kontrakter. Fysisk test af brugerens boks følger
PWA-repositoryets `docs/TV_SETTINGS.md` og beslutningen
`tv.physical-test-connection` i Platform-journalen. Klargør den etablerede
forbindelse før ejerhandling, bevar parring og appdata, brug integreret
opdatering og anvend aldrig ADB på brugerens boks.
