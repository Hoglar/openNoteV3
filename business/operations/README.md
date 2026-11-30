# Driftsarbeid

Mandat: [AGENTS.md](AGENTS.md). Her samler vi vurderinger og erfaringer fra
drift. Den operative veiledningen ligger fortsatt i `docs/deployment.md`.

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

Første versjon kjører hos One.com med Google aktivert for testnettverket.
Versjon `a5bad60` med permanente brukernavn er rullet ut 2026-11-30 etter grønn
CI og Production check. Backup, migrasjon og gjenoppretting er kontrollert.
Brukeren har bekreftet ekte Google-innlogging etter CSRF-rettingen. HTTPS og lokal
backup/gjenoppretting er kontrollert; se driftsveiledningen. Hjemmeserver som
eksternt backupmål er fortsatt planlagt, ikke konfigurert eller testet.
[Økonomivurderingen](../finance/onecom-cloud-server-s.md) er grunnlaget før kjøpet.
