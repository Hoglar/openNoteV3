# Spec 008 — Todo

## Formål

En privat oppgaveliste per konto i openNote. Listen skal kunne brukes fra
flere enheter. Grensesnittet er på engelsk som resten av appen.

## Oppførsel

- Menyikonet «Todo» åpner `/todo`. Utloggede får en lenke til innlogging.
  Fullført navnevalg kreves for å bruke listen.
- Skriv én oppgave (1–240 tegn ren tekst etter trimming) og trykk Enter eller
  «Add». Den nye oppgaven vises øverst i «Open». Feltet tømmes etter lagring.
- «Open» viser fortløpende prioritetsnummer til venstre, med 1 øverst.
  Dra i raden med musa, også i teksten eller tomrommet. Raden følger pekeren
  og en strek viser plasseringen. Enkeltklikk på teksten krysser fortsatt av.
  Avkryssingsboksen og handlingsknappene er egne kontroller. På berøringsskjerm
  brukes nummeret som håndtak slik at listen fortsatt kan rulles. Bruk pil opp
  og ned på nummeret med tastatur. Klikk på tallet for å angi en plass
  direkte, også på en annen side. Nye og gjenåpnede oppgaver går øverst.
  «Completed» viser arkivet uten prioritet.
- Ved avkryssing i «Open» vises haken og gjennomstreket tekst straks.
  Oppgaven blir stående til brukeren velger «Move to Completed». Knappen
  flytter bare avkryssede oppgaver på gjeldende side og viser antallet.
  Avkryssing lagres uavhengig av flytting. Fjern haken for å angre i «Open»
  eller gjenåpne en oppgave fra «Completed». Ved feil tilbakestilles haken.
  Begge visninger har redigering, avbryt og sletting med bekreftelse.
- «Subtasks» viser delmål i ett nivå under oppgaven, med antall avkrysset
  av totalt antall. Delmål kan legges til, krysses av, redigeres og slettes.
  «Cancel» eller Escape avbryter tittelredigering for oppgaver og delmål.
  Tomme titler kan ikke lagres. Ved lagringsfeil beholdes teksten i feltet.
  Hvert delmål har 1–240 tegn. Delmål følger hovedoppgaven ved flytting,
  arkivering, gjenåpning og sletting. Hovedoppgaven krysses av manuelt.
- `/api/todos/` tilbyr liste og oppretting. `?status=open` og `?status=completed`
  filtrerer listen. Prioritet i «Open», nyeste opprettelse først i «Completed», 20 per side. Detaljruten
  `/api/todos/<uuid>/` støtter GET, PATCH og DELETE.
- `POST /api/todos/<uuid>/move/` med `priority` flytter en egen åpen oppgave
  til angitt plass i hele listen. Rekkefølgen lagres per konto.
- `POST /api/todos/complete/` tar ID-ene til de viste avkryssede oppgavene.
  Flytting gjelder kun egne avkryssede oppgaver, høyst 20 om gangen.
- Backend avgrenser alle oppslag til innlogget eier og setter eier selv.
  Ved sletting av konto slettes alle tilhørende oppgaver. Backup følger spec 006.

## Avgrensning

Ingen deling, frister, varsler, vanesporing eller koblinger til annet innhold nå.

## Akseptansekriterier

1. Anonyme får ingen oppgaver. Andre kontoer får 404 på detaljruten, også ved
   endring og sletting. Skriving krever CSRF. Ingen eier kan settes via API.
2. Oppretting, redigering, avkryssing, gjenåpning og sletting virker på mobil
   og desktop. Lagrede oppgaver overlever oppfriskning.
3. Tom tekst avvises. Ved lagringsfeil beholdes teksten. Ved sletting eller
   flytting av siste rad på en ekstra side vises forrige side.
4. Flytting beholder hakene og varer etter oppfriskning. Ved avbrutt eller
   avvist flytting beholdes opprinnelig rekkefølge. Nummereringen fortsetter
   fra 21 på side to og har ingen hull etter sletting eller arkivering.
5. Delmål og fremdrift overlever omlasting. Andre kontoer kan verken lese
   eller endre dem, heller ikke via en annen hovedoppgave.
