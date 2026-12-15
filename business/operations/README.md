# Driftsarbeid

Dette er prosjektets DevOps-mappe. Start en økt her med hele openNote som
arbeidsområde, eller be om driftshjelp fra prosjektroten.

> Publiser designendringene mine på opennote.no.

Med den beskjeden følger økten [driftsmandatet](AGENTS.md) fra lokale endringer
til kontroll på nettstedet. Hvis du bare vil se hva som er klart, kan du heller
be om «Vis hva som vil bli publisert».

Du kan også publisere siste push til `main` selv, med én terminalkommando.
Se [publisering fra driftsmappen](../../docs/deployment.md#publiser-siste-push-til-main).

## Grunnlag

- [Driftsveiledning](../../docs/deployment.md): oppsett, oppdatering og backup.
- [Spec 006](../../docs/specs/006-production.md): implementert oppsett, kontroller og begrensninger.
- [ADR 003](../../docs/adr/003-backend-database-og-drift.md): driftsretning og budsjett.
- [Hostingvurdering](../../docs/hosting.md): leverandørkandidater som må verifiseres ved valg.

## Driftsvurdering 7. desember 2026

Publisering fra `main` etter grønn CI og Production check passer for én utvikler
i testfasen. Vurderingen bygger på lokale skript og dokumentert drift.

1. Legg de to nye publiseringsskriptene i Git. Forhåndsvisningen er prøvd mot
   VPS-en. Følg første fulle utrulling mens det passer med et kort avbrudd.
   Ved feil etter stopp eller migrasjon kan tjenesten trenge manuell gjenoppretting.
2. Før andre lagrer innhold de vil beholde, prøv hele veien fra daglig kryptert
   backup på hjemmeserveren til et lesbart testnotat i en separat installasjon.
   Kontroller også at produksjonsinnstillinger og nødvendige nøkler kan gjenopprettes
   eller erstattes ved tap av VPS-en.
3. Prioriter varsel ved utilgjengelig tjeneste, uteblitt backup og lite ledig disk.
   Gamle versjonspakker, bilder og lokale dumper tar plass for hver utrulling.
   Avtal hva som beholdes for tilbakeføring. Følg driftsveiledningens rutine
   for sikkerhetsoppdateringer og kontroller leverandørbrannmuren før åpning.

Gjeldende versjon og verifisert driftsstatus står i [driftsveiledningen](../../docs/deployment.md).
[Økonomivurderingen](../finance/onecom-cloud-server-s.md) er grunnlaget før kjøpet.
