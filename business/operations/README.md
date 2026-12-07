# Driftsarbeid

Dette er prosjektets DevOps-mappe. Start en økt her med hele openNote som
arbeidsområde, eller be om driftshjelp fra prosjektroten.

> Publiser designendringene mine på opennote.no.

Med den beskjeden følger økten [driftsmandatet](AGENTS.md) fra lokale endringer
til kontroll på nettstedet. Hvis du bare vil se hva som er klart, kan du heller
be om «Vis hva som vil bli publisert».

## Grunnlag

- [Driftsveiledning](../../docs/deployment.md): oppsett, oppdatering og backup.
- [Spec 006](../../docs/specs/006-production.md): implementert oppsett, kontroller og begrensninger.
- [ADR 003](../../docs/adr/003-backend-database-og-drift.md): driftsretning og budsjett.
- [Hostingvurdering](../../docs/hosting.md): leverandørkandidater som må verifiseres ved valg.

## Neste mulige oppgaver

- Beholde grønn CI og Production check for hver versjon som skal rulles ut;
  brukeren har bekreftet begge grønne før første utrulling.
- Planlegge ekstern backup, oppbevaring og kontroll av gjenoppretting.
- Etablere overvåking/vedlikehold og kontrollere leverandørbrannmuren.

Gjeldende versjon og verifisert driftsstatus står i [driftsveiledningen](../../docs/deployment.md).
[Økonomivurderingen](../finance/onecom-cloud-server-s.md) er grunnlaget før kjøpet.
