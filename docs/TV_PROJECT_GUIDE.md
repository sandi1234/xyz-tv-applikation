# Ceebos TV — levende projektguide

CURRENT PHASE: TV.Setup

NEXT PLANNED PHASE: Phase TV.0 – Current Ceebos Display Runtime & TV App Architecture Audit

## Mål og grænser

En appliance-lignende display/runtime-klient til Ceebos SaaS. Displayindhold og
administration forbliver i hovedplatformen; TV-repositoryet må ikke genopfinde
Display-resolution eller overtage tenant-/indholdsautoritet.

Produktvision, endnu ikke implementation: QR og kort manuel kode, kortlivet
single-use pairing, autentificeret ADMIN-godkendelse, binding til Display og
least-privilege device-identitet, der normalt overlever app-/TV-restart.
ADMIN skal kunne revoke/unpair/reassign i Ceebos. Ingen TV-login med password.

## Verificeret main-reference

- Lokal sti: `C:/Users/Privat/Documents/GitHub/xyz-v2`.
- Remote: `https://github.com/sandi1234/xyz-v2.git`.
- Reference-HEAD ved TV.Setup: `46793c11cb418beb17f288bdf24152967b26fb2d`.
- `main` var to commits foran lokal `origin/main`; remote er ikke fetched.
- Lokale ændringer i `AGENTS.md`, `docs/WORK_TIME_TRACKING.md`,
  `scripts/work-time-sync.mjs`, `scripts/work-time.mjs` og
  `scripts/work-time.test.mjs` blev læst som aktuel reference, ikke ændret.

Genverificér identitet, commit og dirty state ved TV.0-start. Stien er en lokal
reference, ikke en portabel runtime- eller deploymentkontrakt. Main er read-only.

## Kendte beslutninger

- TV-faser har selvstændig nummerering; Setup er ikke produktfase.
- Administration og Ceebos-domæneautoritet forbliver i main.
- Governance og Work Time er lokale udviklingsværktøjer, aldrig produkt-API/UI.
- TV-ledger starter separat uden main-historik eller ChatGPT-estimater.
- Arkitekturbeslutningsmappe oprettes først ved første godkendte beslutning;
  ingen tom `decisions/`-mappe eller stackdokumentation nu.

## Eksplicit uafklaret — TV.0

Android TV/Google TV og Fire TV er primære vurderingsmål; andre TV-platforme
vurderes senere ud fra realisme. React Native, Expo, native Android, Flutter,
PWA, WebView og andre teknologivalg er åbne.

Auditten skal undersøge runtime-genbrug, eksisterende pairing/health-kontrakter,
QR/manual-code-flow, device credential storage/rotation, tenant isolation,
revocation/reassignment, heartbeat/last seen, netværksudfald, offline/cache,
stale content, asset caching, runtime-/appopdateringer, performance på billig
hardware, remote-control UX, kiosk-adfærd, security og observability.

Ingen protokol, cachemodel, API eller stack er godkendt gennem dette setup.
Næste opgave kræver særskilt instruktion: [TV.0](TV_0_ARCHITECTURE_AUDIT.md).
