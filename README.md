# Ceebos TV

Dette repository er til Ceebos TV-/Display-appen: en kommende display/runtime-
klient til eksisterende Ceebos SaaS/InfoScreen, ikke en ny administrationsplatform.

Produktmålet er: installér → åbn → QR + kort manuel pairing-kode → autentificeret
Ceebos ADMIN godkender i webplatformen → device bindes til et Display → vis
Displayets eksisterende runtime. Ingen email/password via TV-fjernbetjeningen.
Pairing, device-identitet og TV-runtime er **ikke implementeret**.

Status: TV.Setup repository-foundation. Repositoryet indeholder dokumentation
og dependency-fri Work Time-tooling, ingen TV-app. Stackvalg er bevidst udskudt
til TV.0; Node bruges kun til udviklingsværktøjerne og fastlægger ikke TV-stacken.

- [Arbejdsprocedure](AGENTS.md)
- [Levende projektguide](docs/TV_PROJECT_GUIDE.md)
- [Fasehistorik](docs/TV_PHASE_HISTORY.md)
- [Work Time og kommandoer](docs/WORK_TIME_TRACKING.md)
- [TV.0 auditindeks](docs/TV_0_ARCHITECTURE_AUDIT.md)

Tooling kræver Node.js 22+ og npm; ingen installation af pakker er nødvendig:

```powershell
npm run work-time
npm test
npm run check
```

På den nuværende Windows-maskine virker `npm.cmd`; PowerShell-wrapperen `npm.ps1`
peger på en manglende npm-fil. Brug om nødvendigt `npm.cmd` i stedet for `npm`.
Maskinens globale konfiguration er ikke ændret.
