# Kvalitetskrav for openNote

Opprettet 1. januar 2027. Kravene gjelder på tvers av appene. Funksjonene
og unntakene beskrives i [spesifikasjonene](specs/). Her står hvordan vi
kontrollerer kvaliteten. [Målerapporten](../business/review/ytelse-og-minne.md)
viser hva vi har prøvd og under hvilke forhold.

**Gjeldende** viser til avtalte krav og arbeidsrutiner. **Forslag** er
måltall vi prøver ut. De er foreløpig ingen garanti eller publiseringssperre.
Et bestått forsøk gjelder bare miljøet og scenarioet som ble testet.

## Måltall vi prøver ut

| ID | Forslag | Slik kontrollerer vi det |
| --- | --- | --- |
| NFR-001 | API – minst 95 % av lesingene per endepunkt innen 300 ms ved normal last. | Mål hele HTTP-svaret per endepunkt. Bruk 20 aktive økter som foreløpig normalprofil. Rapporter feil separat. |
| NFR-002 | Respons – synlig reaksjon innen 200 ms for minst 95 % av handlingene i hver valgt flyt. | Mål fra inndata til synlig endring ved skriving i Notes, søk på kartet og avkryssing i Todo. Skill første respons fra ferdig lagring eller formatering. |
| NFR-003 | Kapasitet – 100 aktive økter skal klare NFR-001 uten feil i testløpet. | Første prøve er 60 lesinger per økt med ett sekund tenketid. Gjenta i et produksjonslikt testmiljø med blandet lesing og skriving før vi konkluderer om kapasitet. |
| NFR-004 | Oppetid – minst 99,5 % per kalendermåned, inkludert vedlikehold. | Sjekk forsiden og `/api/health/` via HTTPS utenfra hvert minutt. Begge må svare riktig. Rapporter manglende målinger separat. En måned på 30 dager tillater 216 minutter nedetid. |
| NFR-005 | Gjenopprettingstid (RTO) – høyst fire timer fra tap av server til brukbar tjeneste. | Ta tiden fra simulert bortfall til ny vert, konfigurasjon, data, HTTPS, innlogging og en kontrollert lesing og skriving virker. |
| NFR-006 | Datatap (RPO) – høyst 24 timer med endringer kan gå tapt ved tap av hele serveren. | Mål alder på nyeste gjenopprettbare kopi utenfor VPS-en. Prøv også gjenoppretting med separat nøkkelkopi. |

**Åpne gap.** Daglig backup på samme VPS beskytter ikke mot tap av hele
verten. Dagens manuelle henting og påminnelse ved publisering etter sju
dager oppfyller ikke NFR-006. [Gjenoppretting av databasen](deployment.md#manuell-nedlasting)
er prøvd. En tidsmålt gjenoppbygging av hele tjenesten gjenstår.
[System-fanen](specs/012-admin.md) viser øyeblikksdata. Vi mangler
uavhengig oppetidsmåling for NFR-004.

## Gjeldende krav og rutiner

| ID | Krav | Bevis eller kontroll |
| --- | --- | --- |
| NFR-007 | Testbarhet og utrulling – bare testet versjon skal publiseres. | [CI](specs/005-ci.md) og [Production check](specs/006-production.md) for samme commit. Kontroller backup, aktiv versjon, helse og endret flyt etterpå. |
| NFR-008 | Vedlikehold og utvidelser – en ny app skal kunne legges til i en egen modul. | I kodegjennomgang peker vi ut modulens ansvar, felles grensesnitt og berørte tester i [kodekartet](code-map.md). Begrunn nye modulavhengigheter i [arkitekturen](architecture.md). |
| NFR-009 | Kostnad – hold driften innenfor [startbudsjettet i ADR 003](adr/003-backend-database-og-drift.md). | Sammenlign fakturaer med 140 kr per måned inkludert mva og nødvendig drift, eksisterende domene unntatt. Regn inn backup, lagring og trafikk før nye tjenester tas i bruk. |
| NFR-010 | Brukskvalitet og tilgjengelighet – sentrale flyter fungerer på mobil og desktop, med tastatur og synlig fokus. | Test ved 360 og 1440 px. Sjekk tilgjengelige navn, kontrast og at siden ikke flyter ut. Kart og kalendere kan rulle innenfor egne felt. Se [appskallet](specs/001-app-shell.md). |
| NFR-011 | Tilgang – private data er bare tilgjengelige for eieren. Offentlige endringer og moderering krever rett rolle. | Test gjest, eier og annen konto direkte mot API-et, også ved endring og sletting. Sjekk CSRF og [moderatorrettigheter](specs/011-moderation.md). |
| NFR-012 | Personvern – begrens opplysninger til det som trengs for formålet. | Kontroller lagring, sletting og logger mot [innlogging](specs/003-auth.md) og [ADR 001](adr/001-innlogging-og-dataminimering.md). Bruk syntetiske data ved ytelsesmåling. |
| NFR-013 | Pålitelighet – lagrede endringer skal overleve omlasting og omstart. Feil skal ikke vises som vellykket lagring. | Test avvist lagring og nytt forsøk i berørt skjema. Kontroller oppdatering med eksisterende data og isolert gjenoppretting i [driftstesten](specs/006-production.md). |
| NFR-014 | Driftsinnsikt – administrator skal kunne kontrollere database, ressursbruk og alder på lokal backup. | [Spec 012](specs/012-admin.md) krever markering etter 26 timer. Uten måling skal verdien vises som utilgjengelig. Test også avvist tilgang for andre. |

## Når vi gjør en endring

Velg relevante ID-er, for eksempel NFR-002, 010 og 011 ved en ny privat
editor. Bruk funksjonens egne akseptansekriterier og sammenlign under like
forhold. Noter avvik, datagrunnlag og hva som gjenstår. Kjør de lokale
[målingene](../README.md#lokale-ytelsesmålinger) når ytelse er berørt.
