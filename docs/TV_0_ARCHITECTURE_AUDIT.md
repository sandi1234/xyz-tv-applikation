# Phase TV.0 – Current Ceebos Display Runtime & TV App Architecture Audit

Status: PLANLAGT, IKKE STARTET. Dette er et auditindeks, ingen konklusioner.

## Input og evidens, som skal indsamles

1. Main-identitet, Git-baseline, gældende instruktioner og domænedokumentation.
2. Display/InfoScreen/PublicScreen-resolution og faktiske runtime-kontrakter.
3. Slides, Playlists, Layouts, Assets og deres publication/cache-grænser.
4. Eksisterende pairing, health/heartbeat, auth/tenant-guards, APIs og rate limits.
5. Deployment/environment, opdateringsmodel og platformkrav.

For hvert fund angives source-path og relevante linjer, commit/dirty state,
faktisk adfærd, dokumenteret kontrakt, gaps og usikkerheder. Sammenlign source
og docs; filnavne alene er ikke evidens for funktionalitet.

## Forventet leverance

Aktuel arkitektur → krav/gaps → muligheder → begrundet anbefaling → præcist
næste scope med sikkerheds-, test- og browser/device-valideringsplan.
Platform- og driftskrav står i [projektguiden](TV_PROJECT_GUIDE.md).
Ingen appimplementation i auditten uden særskilt autorisation.
