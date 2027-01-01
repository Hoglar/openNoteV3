# Spec 010 — Books

Books er publisert på opennote.no.

## Formål

Brukerne skal kunne holde oversikt over egen lesing, oppdage bøker i
andres offentlige bokhyller og skrive vanlige notater om en bok.

## Oppførsel

- Bøker i katalogen kan kobles til temaer på Easy Work-kartet. Bokstjernen
  åpner den vanlige boksiden. Kobling og frakobling endrer ikke bokhyllen.

- Første visning er en bokhylle med ett kort per bok i et rutenett.
  Kortet viser omslag, tittel, forfatter og aktuell lesestatus. Bøker
  uten omslagsbilde får et typografisk omslag laget med CSS.
- «My library» åpner med «Reading». Delte hyller viser «All» først.
  Hyllen har søk og fire filtre. Kortene viser status eller fremdrift
  uten redigeringsfelt. Eieren kan bytte mellom «Reading», «Want to read»
  og «Finished» på boksiden. Valget lagres med en gang.
- «Want to read» beholder sist lagrede side og startdato. Tilbake til
  «Reading» fortsetter samme uferdige gjennomlesning. «Finished» avslutter
  den. Hvis ingen lesing finnes, opprettes én fullført lesing. Å flytte en
  ferdiglest bok til ønskelisten og tilbake til «Finished» gir ingen dublett.
- Alle kan se hvem bokhyllen tilhører, hva personen leser nå («Reading»)
  og hvilke bøker personen har lest («Finished»). Bare eieren kan endre
  bokhyllen. Før lagring skal det være tydelig at både bokhyllen og
  registrert lesefremdrift er offentlige.
- Leseren kan oppdatere hvilken side de har kommet til. Alle kan se
  registrert side og, når totalt sidetall er kjent, andelen lest i prosent.
- «Read again» på en ferdiglest bok starter en ny gjennomlesning på side
  null med status «Reading». Hver gjennomlesning har egen fremdrift,
  startdato og eventuell sluttdato. Tidligere gjennomlesninger beholdes
  i historikken. Omtale, vurdering og notater forblir knyttet til boka.
- «Add manually» lar brukeren registrere tittel, forfatter og sidetall
  uten å søke etter bokdata. ISBN er valgfritt.
- Brukeren kan søke etter tittel, forfatter eller ISBN. Vis treff i egen
  katalog først. Ved behov kan brukeren søke videre hos Open Library og
  Biblioteksentralen og kontrollere de foreslåtte feltene før lagring.
- Registreringsskjemaet låses under lagring og beholder feltene ved feil.
  Et sent svar skal ikke flytte brukeren bort fra en annen side.
- Flere lesere kan bruke samme bokoppføring. Hver leser har sin egen
  lesestatus og kan skrive en kort, valgfri offentlig omtale i bokhyllen.
  Bare leseren selv kan endre eller fjerne sin omtale.
- Hver leser kan gi boka én valgfri offentlig vurdering fra én til fem
  stjerner, med eller uten omtale. Bare leseren kan endre eller fjerne
  sin vurdering. Boksiden viser gjennomsnittet og antall vurderinger,
  hvor mange som leser eller har lest boka og antall tilknyttede notater.
- «+ Note» på en bok åpner den vanlige editoren i Notes med boka valgt.
  Først ved lagring publiseres notatet. Det vises både i Notes og på
  boksiden. Samme regler for eierskap og kommentarer gjelder som i
  [Spec 002](002-notes.md).

## Akseptansekriterier

1. En besøkende uten innlogging kan åpne en annens bokhylle og skille
   mellom pågående og fullførte bøker.
2. En annen bruker kan lese bokhyllen uten å kunne endre den.
3. Et notat opprettet fra boka kan åpnes fra begge steder. Endringer
   i Notes vises også på boksiden.
4. Manuell registrering fungerer uten ISBN, ved manglende treff og når
   eksterne tjenester er utilgjengelige.
5. To lesere kan velge samme bok og ha ulike omtaler og lesestatus.
   Endring av én omtale påvirker verken bokopplysningene eller Notes.
6. Når en leser lagrer side 150 av 300, kan en besøkende uten innlogging
   se side 150 av 300 og 50 % lest. Bare leseren kan endre egen fremdrift.
7. Fire og fem stjerner gir 4,5 i snitt fra to vurderinger. Endres den
   første til tre, blir snittet 4 fra fortsatt to vurderinger. Lesere uten
   vurdering påvirker ikke snittet. Uten vurderinger vises «No ratings yet».
8. Når samme leser åpner «Read again» og registrerer side 30, viser hyllen
   ett kort med den nye fremdriften. Forrige gjennomlesning står fortsatt
   som fullført i historikken. Leseren telles bare én gang blant dem som
   har lest boka, uansett antall fullførte gjennomlesninger.

9. «Explore» viser felles katalog. «Readers» finner offentlige bokhyller
   etter brukernavn. «Want to read» legger en bok i egen offentlige leseliste.
   Fjerning fra hyllen sletter egne gjennomlesninger, omtale og vurdering,
   mens boka, andres hyller og vanlige notater beholdes.
10. Katalogen gjenbruker normalisert ISBN. Uten ISBN gjenbrukes en oppføring
    med samme tittel, forfatter og sidetall blant bøker uten ISBN. Ved ulik
    informasjon for samme ISBN skal brukeren velge eksisterende bok eksplisitt.

11. Open Library-treff viser omslag og lar brukeren bla i utgavene av
    et verk med språk, år, forlag, ISBN og sidetall der dette finnes.
    Valget fyller ut redigerbare felt med den utgavens opplysninger.
    ISBN-10 konverteres til ISBN-13. Manglende verdier står tomme.
    Direkte ISBN-søk går til utgaven. Ved registrering uten utgave kan
    verkets median foreslås med tydelig merking. Listen kan åpnes igjen
    uten nytt søk, og feil ved henting hindrer ikke manuell registrering.

12. Bokhyllen, boksiden og profilens leseliste viser omslag for nye og
    eksisterende bøker. Ny bok beholder utgavens omslags-ID når tittel og
    ISBN beholdes. Ellers brukes ISBN. Uten begge kreves
    samsvar på tittel og forfatter hos Open Library. Omslaget kan da være
    fra en annen utgave. Ved manglende treff, feil eller tomt bilde beholdes
    CSS-omslaget uten at innholdet flytter seg eller lesingen blokkeres.

13. Books forbereder forbindelsen til Open Library når bokmodulen åpnes.
    Synlige omslag prioriteres. Søk og utgavelister bruker små bilder,
    bokhylle, profil og bokside bruker mellomstore bilder.
    Ved treff på tittel og forfatter lagres omslags-ID i katalogen, også
    for eldre bøker. Senere visninger trenger ikke nytt søk etter ID-en.
    Bøker med ISBN kan fortsatt hente bildet direkte uten metadataoppslag.

14. Etter registrering kan bare admin rette tittel, forfatter, ISBN og sidetall
    via «⋯» på boksiden. Avvis duplikater og nye sidetall under aktiv fremdrift.
    Første felles rettelse av sidetall erstatter tidligere lokale sidetall
    på hyllene. Historiske lesinger beholdes.
15. Boksiden viser egne kartkoblinger også uten hylleplass. «Unlink» fjerner
    én. «Remove from map» krever bekreftelse og fjerner alle for denne boka.
16. Ved rask skriving samles katalog- og hyllesøk til ett oppslag etter en kort pause.
    Oppdatering av fremdrift beholder omslaget på skjermen.

17. Innloggede med brukernavn kan melde feil i bokdata via «⋯».
    Admin kan etter bekreftelse slette bøker uten hylleplass, notat eller
    kartkobling. Bøker i bruk kan skjules og gjenopprettes uten tap av data.
    Skjuling fjerner boka fra katalog, hyller, profiler, notatvisning og kart.
    Notatteksten og temaene forblir synlige.

18. Egen hylle åpner med bøker under lesing. I en delt hylle vises alle
    statuser. Statusvelgeren vises bare på boksiden for eierens egen
    hylleplass. Ved feil beholdes gammel status og endringen kan prøves igjen.
19. Etter «Reading» → «Want to read» → «Reading» er side, startdato,
    lesings-ID, omtale og vurdering uendret. Etter «Finished» gir «Read
    again» en ny lesing. Statusbytte skal fungere på mobil og med tastatur.

## Avgrensning

- Omslag hentes automatisk fra Open Library når boka vises. Nettleseren
  sender ingen henvisningsadresse. Forlagstekster hentes ikke.
- Manuelt søk etter bokdata krever innlogging og eksplisitt valg av kilde. Søk eller verk-ID og sidetall for trefflisten
  sendes videre fra Django, uten openNote-konto eller leserhistorikk.
- En bok med kjent sidetall tillater 0 til og med siste side. «Finished»
  avslutter lesingen eksplisitt. Datoer settes automatisk i Oslo-tid.
- Ulike utgaver kan ha egne oppføringer. Sammenslåing av katalogoppføringer er utenfor første versjon.

## Deling

/books/hoglar åpner hele den offentlige bokhyllen til Hoglar med søk
og statusfiltre. /books/readers/:id og bokdetaljenes adresser beholdes.
