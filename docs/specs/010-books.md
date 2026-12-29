# Spec 010 — Books

Status: Lokal førsteversjon.

## Formål

Brukerne skal kunne holde oversikt over egen lesing, oppdage bøker i
andres offentlige bokhyller og skrive vanlige notater om en bok.

## Oppførsel

- Bøker i katalogen kan kobles til temaer på Easy Work-kartet. Bokstjernen
  åpner den vanlige boksiden. Kobling og frakobling endrer ikke bokhyllen.

- Første visning er en bokhylle med ett kort per bok i et rutenett.
  Kortet viser omslag, tittel, forfatter og aktuell lesestatus. Bøker
  uten omslagsbilde får et typografisk omslag laget med CSS.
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
  uten eksternt oppslag. ISBN er valgfritt.
- Brukeren kan søke etter tittel, forfatter eller ISBN. Vis treff i egen
  katalog først. Ved behov kan brukeren søke videre hos Open Library og
  Biblioteksentralen og kontrollere de foreslåtte feltene før lagring.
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

11. Open Library foreslår utgavens sidetall ved ISBN-søk. Ved søk på
    tittel eller forfatter foreslås medianen for tilgjengelige utgaver.
    Brukeren kan rette forslaget. Mangler sidetallet, står feltet tomt.

## Avgrensning

- Omslag lages lokalt med CSS. Eksterne bilder og forlagstekster hentes ikke.
- Eksternt oppslag krever innlogging og eksplisitt valg av kilde. Bare søket
  sendes videre fra Django, uten openNote-konto eller leserhistorikk.
- En bok med kjent sidetall tillater 0 til og med siste side. «Finish book»
  avslutter lesingen eksplisitt. Datoer settes automatisk i Oslo-tid.
- Ulike utgaver kan ha egne oppføringer. Sammenslåing og redigering av
  felles katalogdata er utenfor første versjon.

## Deling

/books/hoglar åpner hele den offentlige bokhyllen til Hoglar med søk
og statusfiltre. /books/readers/:id og bokdetaljenes adresser beholdes.
