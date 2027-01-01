# Spec 009 — Habit Tracker

Status: Implementert førsteversjon.

## Formål og oppførsel

Brukeren skal kunne følge egne vaner og selv registrere gjennomføring.
Vanene og registreringene er private og tilhører den innloggede kontoen.

- Vaner kan planlegges hver dag, på valgte ukedager eller et valgt antall
  ganger per uke eller måned.
- En enkel vane krysses av manuelt. Ved måling kan brukeren registrere flere
  resultater samme dag. De summeres i valgt enhet. Når dagssummen når eller
  overstiger tallmålet, får ruten en markert kant. Flere målinger kan legges
  til. Først ved midnatt vises haken og dagen telles i statistikken.
  Et eksisterende dagsmål kan bare økes. Endringen gjelder fra i dag.
  «Require goal to complete» sperrer manuell fullføring under målet.
  Uten tallmål må brukeren selv krysse av.
- For en vane som «Unngå godteri» kan eieren velge å bare registrere avvik.
  En planlagt dag uten avvik teller som gjennomført når dagen er over.
  Dagens status er «pågår» fram til et avvik registreres eller dagen er over.
  Et avvik gjelder bare den aktuelle dagen. Avvik kan bare føres og rettes samme dag.
- Den samlede oversikten viser de siste 30 dagene i et GitHub-inspirert
  rutenett med én rad per vane og én kolonne per dato. Dagens dato står
  helt til høyre. Eieren kan registrere dagens vane direkte i dagens rute.
- «Rest day» markerer en tom, planlagt dag som pausedag. Den kan angres
  samme dag. Eksisterende målinger, avkryssinger og avvik må fjernes først.
  Pausedager vises med Ⅱ i begge kalendere. De gir ingen fullføring og
  påvirker verken dagrekke eller prosent. Neste dag følger vanlig plan.
  Ukes- og månedsmål begrenses av antall tilgjengelige dager uten pause.
  En periode der alle dager er pausedager hoppes over.

## Privat statistikk per vane

Når eieren åpner en vane, vises en GitHub-inspirert årskalender med én
rute per dag. Eieren kan bla mellom år. Visningen viser også nåværende
og lengste rekke (streak), gjennomføringsprosent og totalt antall
gjennomføringer. Det skal fremgå hvilken periode tallene gjelder.

For målbare vaner viser en graf utviklingen i dagssummen over tid, med
vanens måleenhet. Vis siste 30 dager på tvers av årsskiftet eller hele
valgt år. Dagsmålet vises som en trappelinje fra endringsdatoen, også
ved økning uten måling. Utelat ukjente historiske mål og fremtidige dager.
En dag uten måling skilles fra et registrert nullresultat.

## Kalender og beregning

- «Habits» åpner /habits. Innlogging og brukernavn kreves. Navn, farge og
  startdato (i dag som standard, tidligst 2000) velges ved opprettelse.
  Hver rute har status i tillegg til farge. Bare dagens planlagte rute kan endres.
  Alle tidligere dager låses ved midnatt i Oslo og kan åpnes for lesing. Sletting krever bekreftelse og fjerner historikken.
- Døgn følger Oslo-tid. For faste dager telles rekker i planlagte dager.
  For ukes- og månedsmål telles sammenhengende uker (fra mandag) eller
  kalendermåneder som når målet i antall ulike dager. For avviksregistrering
  teller avsluttede dager uten avvik. Første delperiode og korte måneder
  krever høyst antall tilgjengelige dager.
- Prosent og rekker gjelder fra start. En pågående periode teller først når
  målet nås. Ellers kan den først bryte rekken når perioden er avsluttet.
  Uten tellende perioder vises ingen prosent. Totalt antall er fullførte dager.
- Dagsmålinger kan legges til, erstattes eller nullstilles til uregistrert.
  Automatisk fullføring følger summen også etter retting. En tidligere
  manuell avkryssing beholdes til den fjernes eller dagen nullstilles.

## Akseptansekriterier

1. Eieren kan registrere at en vane er gjennomført og se egne registreringer.
2. Utloggede og andre kontoer kan verken lese eller endre vanene eller
   registreringene, heller ikke gjennom direkte API-kall.
3. Med mål på 30 minutter gir 15 og 20 minutter markert kant i dag og
   automatisk fullføring etter midnatt i begge moduser. Bare med fleksibelt mål kan eieren også
   markere dagen etter 15 minutter. Også denne haken vises først ved midnatt.
4. En uke uten godteri bortsett fra onsdag viser seks gjennomførte dager
   og ett avvik. Et forsøk på å endre onsdagen på torsdag blir avvist.
5. Dager før startdato og dager utenfor planen gir ingen automatiske fullføringer.
6. Dersom en daglig vane med manuell avkryssing registreres mandag og fredag,
   vises tirsdag til torsdag som uregistrerte. Eieren trenger ikke starte vanen på nytt.
7. Oversikten viser i dag og de 29 foregående dagene. Fra dagens kolonne kan
   eieren krysse av, føre et resultat eller registrere et avvik, avhengig av
   vanen, uten å åpne en egen vaneside.
8. Bare eieren kan se vanens årskalender, begge rekkene, gjennomføringsprosent,
   totalt antall gjennomføringer og eventuell graf. En økning fra 20 til 30 endrer bare dagens
   og fremtidige mål. En tidligere dag med 20 av 20 beholder haken.
9. To leseøkter på 15 og 20 minutter samme dag vises som 35 minutter i grafen.

10. Ved mål tre dager i uken gir fire og tre gjennomførte dager to uker
    på rad. To dager i pågående uke beholder rekken fram til ukeslutt.

11. Ti fullførte dager, én pausedag og én fullført dag gir elleve dager
    på rad og 100 %. En pausedag gir heller ingen automatisk avviksfri dag.
12. En økning fra 20 til 30 vises i grafen fra riktig dag selv etter at
    en måling er fjernet. Uten dagsmål vises bare søylene.

## Avgrensning

Poengregler og en eventuell egen treningsmodul avklares senere.

## Kompakt oversikt

Alle vanene deler én datolinje og horisontal rulling. Navnet blir stående
til venstre og åpner statistikken. Dagens rute er synlig ved åpning og
brukes til registrering. Det er ingen summeringsrad under vanene.
