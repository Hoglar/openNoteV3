# Spec 004 — Easy Work

Status: Ny editor, tilkoblet opprettelse og øvingslys er implementert. Produksjonsdrift er beskrevet i [Spec 006](006-production.md).

## Formål og innhold

Et offentlig kunnskapskart for enkel repetisjon i alle fag. Hver stjerne har
tittel, valgfri teori i Markdown og inntil 50 oppgaver med stabile ID-er, Markdown-tekst
og valgfri fasit. Alle kan lese. Innlogging og valgt brukernavn kreves for å
skrive. Bare originalens eier kan redigere eller slette den.

Innhold kan skrives i appen eller importeres som en versjonert JSON-fil med
Markdown-felt. Malen i `public/templates/star-v1.json` kan fylles ut utenfor
appen, for eksempel med AI. Import fyller editoren; eksplisitt lagring gjør
innholdet offentlig. Eksport bruker samme format. Ingen AI kjøres i appen.
Notater, teori, oppgaver og fasit bruker samme trygge Markdown-/mattevisning;
HTML, bilder og vedlegg støttes ikke. Teori har maks 50 000 tegn, tittel 120,
hver oppgave/fasit 10 000 tegn. Ved import og lagring kan oppgavelisten være
inntil 150 000 byte som kompakt JSON i UTF-8, inkludert ID-er og feltnavn.

Det holder å skrive en tittel og velge «Save star». Oppgaver og import
åpnes ved behov. Ny stjerne har ingen fast forklaring ved lagreknappen.
En vanlig stjerne som «Matte» kan samle flere undertemaer.
Tom teori og tomme oppgavesett skjules på stjernesiden. Filformat v1 beholder
begge feltene og tillater tom tekst og tom liste.

«New star» og «Add linked star» åpner samme skjema. Tittel og teori er
synlige fra start med samme bredde og Markdown-editor som i Notes.
«Cancel» og «Save star» står til høyre i en fast topplinje med sidetittelen,
også ved redigering. Teori har delt forhåndsvisning på stor skjerm og
«Write» og «Preview» på mobil, som i Notes. Kartet og skjult
forhåndsvisning av teori trenger ikke laste Markdown eller KaTeX.
Hvis modulen ikke kan lastes, vises kildeteksten som i Notes. Teorifeltet har samme
minste høyde og vekst med innholdet som notatfeltet. Ett Enter mellom
tekstlinjer gir linjeskift i forhåndsvisning og lesing av teori, spørsmål
og fasit. Sammenslåtte oppgaver beholder en kort overskrift på én linje.

Under lagring låses skjemaet til serveren svarer. Tekst og valg gjenopprettes
etter omlasting i samme fane, for samme konto, editor og stjerneversjon.
Utkast fjernes ved lagring, bekreftet forkasting, utlogging eller kontosletting
i fanen. Sperret nettleserlagring skal ikke hindre vanlig lagring.
Sammenfoldede oppgaver viser et kort formatert utdrag med matematikk.

Oppgavene vises som nummererte rader. «Add exercise» åpner én oppgave
med fokus i «Question». Teorien og andre oppgaver foldes sammen.
«Question» og «Answer» deler ett skrivefelt med Markdown og matematikk.
Teori, spørsmål og fasit har samme verktøylinje, jukselapp og grafblokker som
[Notes](002-notes.md). Grafene vises i forhåndsvisning og lesing, også
etter import. Sammenfoldede oppgaver viser bare et tekstutdrag av grafen.
«Preview» viser spørsmålet og eventuell fasit samlet. Bytte av visning eller
oppgave beholder det som er skrevet. Fasit er valgfri.

## Kart og lån

- Kartet fyller bredden ved siden av menyen og mesteparten av høyden i første
  skjermbilde, også når kartet er tomt. Kartnavn, søk og «New star» ligger
  langs overkanten. En lenke ved underkanten leder til biblioteket nedenfor.
- Himmelen starter uten stjerner. Den mørkeblå bakgrunnen har et svakt
  tåkebånd. Bare temaer og bøker på kartet gir lyspunkter. De er små
  og runde med myke kanter, blåhvite for temaer og gylne for bøker.
  Den aktive stjernen lyser sterkere og forbindelsene vises i cyan.
  Kartet, venstremenyen og biblioteket deler én sammenhengende bakgrunn
  når man ruller. Kart, stjerneside og editor bruker
  engelske ledetekster.
- Under kartet står søk i stjernebiblioteket og brukernavnsøk på samme høyde i
  to like brede kolonner. På mobil følger brukernavnsøket etter biblioteket.
  Kartet kan hentes samtidig med økten. Biblioteket og brukerlisten hentes
  først når området blir synlig eller får fokus. Lenken «Star library»
  skal fortsatt fungere med tastatur. Ved retur følger kartet [Spec 001](001-app-shell.md).
- Hver bruker har ett kart, som starter tomt. Andres kart kan søkes opp og leses.
- Nye frittstående stjerner får tilfeldig plassering med litt luft rundt seg.
  «Add linked star» søker først tett ved utgangspunktet og så gradvis lenger
  ut når det er trangt. Grupper kan gli inn i hverandre, men enkeltstjerner
  skal ha nok avstand til å velges når plassen tillater det.
  Koordinatene lagres i databasen og endres ikke ved omlasting eller nye stjerner.
  I visningen får nære temaer og bøker mer luft. På referansekartet 1000 × 650
  sikter vi mot 110 px mellom punkter med høyst 42 px forskyvning per punkt.
  Samme punkter gir samme visning. Nye naboer kan påvirke forskyvningen.
- Stjerner vises som lysende punkter. Peker eller tastaturfokus viser tittel og
  forbindelser. Ett klikk, trykk eller Enter åpner temaet eller boka direkte.
  På eget kart kan man gå videre med Tab til «Add linked star» og bokvalg.
  «Locate» viser de samme snarveiene uten å åpne temaet, også på mobil.
  Avbryt fra «Add linked star» går tilbake til kartet.
  Søk gir treff på tema og boktittel en svak glød uten å endre utsnitt
  eller lyset til øvrige stjerner. Trefflisten åpnes fra antallet treff.
- «Link book» i kartet eller på temasiden kobler en bok fra katalogen til eget offentlig kart.
  Én liten gyllen stjerne per bok plasseres nær første tema og beholder plassen
  når flere temaer kobles til. Bokstjernen åpner boksiden direkte.
  Eieren kan fjerne enkeltkoblinger. Når siste tema fjernes eller kobles fra,
  forsvinner bokstjernen. Skjulte bøker skjuler også bokstjernen til gjenoppretting.
  Profilkartet bruker samme lagrede posisjoner og avstandsregel, bokmerker og forbindelser for
  temaene i utsnittet. Bøker har ingen øvingslys eller oppgaver.
- Hele kartet vises i ett utsnitt uten egen zoom eller panorering. Musehjulet
  ruller siden som vanlig. «Locate» markerer treffet der det står.
- «Show names» er av når kartet åpnes. Slå på for å vise navn ved
  temaer og bøker, også på andres kart. Lange titler kan forkortes og
  navn uten ledig plass utelates. Peker, fokus og «Locate» viser tittelen.
  Navnene flytter ikke stjerner og blokkerer ikke klikk.
  Første versjon har inntil 200 aktive stjerner inkludert bøker
  per kart; stor graf-layout og manuell flytting kommer eventuelt senere.
- En offentlig stjerne kan legges i eget kart som en referanse, ikke en kopi.
  Eiers lagrede oppdateringer vises ved neste henting; ingen sanntidssynkronisering.
- Brukeren kan koble to forskjellige stjerner i eget kart og fjerne forbindelser.
- «Related to» er en nøytral forbindelse og standard for nye og gamle koblinger.
  «Builds on» og «Foundation for» er motsatte beskrivelser av én rettet kobling.
  Hvis Fourier-rekker bygger på Integrasjon, viser Integrasjon at det er grunnlag
  for Fourier-rekker. Kartet viser pil fra grunnlag til påbygg og strek uten pil
  for nøytrale forbindelser. Øvingslys virker fortsatt begge veier.
- I Easy Work starter stjernekjernen på 3 px. Hvert direkte påbygg gir
  grunnlaget 1,5 px ekstra. «Related to» gir begge ender 1 px per nøytral
  kobling utover den første. Maksimal diameter er 8 px. Bokstjerner er
  4 px. Bøker og øving påvirker ikke temastørrelsen. Alle punktene
  har et treffområde på 44 × 44 px.
- «Connect» lar brukeren velge og endre koblingen fra den åpne stjernens
  perspektiv. Ved opprettelse velges forholdet fra den nye stjernens perspektiv.
  Valget tilhører eget kart og endrer ikke stjernens innhold.
- «Connect» åpner med fokus i tittelsøket og «New connected star».
  Tomt søk viser ingen forslag. Søk i eget kart viser tre treff om gangen
  med eier og valg for kobling. «Show more» viser tre til.
  Opptil fire direkte naboer vises ved tittelen. «View all» åpner samme
  dialog med bare eksisterende koblinger før brukeren skriver.
  «New connected star» og «Add linked star» forhåndsvelger utgangspunktet.
  I samme skjema kan man velge én egen eller lånt stjerne i eget kart,
  bytte den eller fjerne koblingen uten å miste tekst eller oppgaver.
  Koblingstype og tema står på én kompakt linje rett under tittelen,
  også på mobil. Tittelen gjentas ikke. Listen viser eier, og en liten
  kryssknapp fjerner koblingen.
  Lagring oppretter stjerne, plassering og forbindelse samlet eller ingen av dem.
  Nye tilkoblede stjerner plasseres i nærheten når det er plass. Avbryt går tilbake.
- «Remove from my map» fjerner bare egen forekomst og dens forbindelser.
  Plassering og egen øving beholdes ved gjeninnlegging; forbindelser må lages på nytt.
- «Delete original star» krever bekreftelse og fjerner originalen fra alle kart,
  med forbindelser og øvingsdata. Selvstendige naboer og notater beholdes;
  notatenes kobling til den slettede stjernen fjernes. Dette følger ADR 002.

## Øving

«Practice» leder til øvingen. I en påbegynt runde er lenken «Continue practice».
Første uferdige oppgave velges ved retur. Rundeindikatoren viser antall og
prosent fullført. En kort lyseffekt markerer registrering, med ekstra glød
ved rundeslutt. Redusert bevegelse respekteres. Varig øvingslys er uendret.
Eieren ser «Edit» direkte og en snarvei til innhold på en tom stjerne.
«More» samler eksport og fjerning fra eget kart. Teori vises først, deretter én oppgave av gangen med forrige/neste, skjult fasit
og «Complete and continue». Registrering krever at stjernen finnes i eget kart.
Egen øving lagres på serveren og deles ikke som offentlig progresjon.
Vi viser antall registrerte fullføringer og siste øving, uten å hevde mestring.
Samme oppgave telles én gang per runde. «Start new round» nullstiller markeringene,
men beholder antall og tidspunkt. Endret oppgave/fasit må gjøres på nytt;
stabile ID-er gjør at uendrede oppgaver beholder markeringen. Registrering fra
en foreldet stjerneversjon avvises med beskjed om å laste siden på nytt.

### Øvingslys

Bare eieren ser øvingslys på eget kart. Siste registrerte fullføring gir fullt
ekstralys som halveres hver sjuende dag. En direkte nabo får 20 % av dette.
Kun sterkeste bidrag brukes, uten videre spredning eller endring av øvingsdata.
Beregningen skjer ved henting. Alle stjerner har synlig grunnlys, og fokus
eller valg gir full lysstyrke. Lyset viser aktivitet, ikke mestring.

## Akseptansekriterier

1. En bruker kan opprette, lese, redigere og slette en stjerne med matematikk.
2. Import/eksport følger malen, avviser feil og bevarer oppgave-ID-er ved redigering.
3. Plassering overlever omlasting og gjeninnlegging. Lån viser originalens oppdateringer.
4. Kart, søk, valg og forbindelser fungerer med mus, tastatur og mobil.
   Ved overlapp velger trykk nærmeste stjernesentrum på skjermen.
   Tastaturvalg følger knappen som har fokus.
   En valgt stjerne kan åpnes og få en ny nabo direkte fra eget kart, og «Practice» flytter fokus til øvingen.
5. Backend avviser endring av andres innhold, kart og øving, også ved direkte API-kall.
6. Original-sletting og kart-fjerning har forskjellig, testet effekt etter ADR 002.
7. Én oppgave vises om gangen; fullføring, ny runde og siste øving lagres per bruker.
8. Notater knyttet til en stjerne kan åpnes fra stjernen; sletting sletter ikke notatene.
9. Feil ved henting/lagring vises med mulighet til å prøve igjen; ulagret tekst beholdes.
10. En stjerne kan lagres med kun tittel og kobles direkte til en egen eller lånt stjerne.
11. Øvingslys avtar over tid, går bare ett ledd og er privat.
12. «Connect» fungerer med tastatur og mobil. Søk viser eier og forklarer tomme treff.
    Ny åpning via «Connect» starter uten treff, også etter «View all».
13. Oppgaver kan åpnes, skrives, forhåndsvises og fjernes. Ved manglende
    spørsmål åpnes riktig rad og spørsmålet får fokus.
14. Bytte av retning eller tilbake til nøytral fra begge ender beholder én
    kobling. Begge stjernesider og kartet viser lagret valg etter omlasting.
15. Vanlig «New star» kan lagres med kobling. En forhåndsvalgt kobling
    kan fjernes. Spørsmål og svar kan forhåndsvises sammen, og tomt
    spørsmål får fokus ved validering også fra mobilens forhåndsvisning.
16. Retur til en delvis fullført runde, manuell blaing, fullføring og ny runde
    gir riktig oppgave og fremdrift. Fasit er skjult ved bytte,
    også når nytt forsøk på å hente fremdrift endrer oppgaven.
17. Utkast tåler oppfriskning, skiller kontoer og fjernes ved vellykket lagring.
    Et sent svar fra en forlatt editor skal verken fjerne et nyere utkast
    eller navigere bort fra gjeldende side.
18. «Show names» kan slås av og på med tastatur, mus og berøring.
    Søk og «Locate» bevarer utsnitt og navnevalg. Musehjulet over kartet
    ruller til biblioteket uten å endre skala.
19. To temaer koblet til samme bok viser én bokstjerne. Fjerning av én
    kobling bevarer den andre og bokas posisjon. Fra boka kan eieren fjerne
    én kobling eller bekrefte fjerning fra hele eget kart. Bokhyllen og andres kart beholdes.
20. «Builds on» og «Foundation for» gir samme størrelse på grunnlaget når
    koblingen beskrives fra hver sin ende. Tre nøytrale koblinger alene
    gir 5 px i sentrum og 3 px på hver enkelt ytterstjerne. Søk og navnevisning
    bevarer størrelsen og de justerte posisjonene.
21. Et tomt kart viser ingen stjerner. Hvert tema og hver tilkoblet bok
    gir nøyaktig ett lyspunkt, også når navnene er skjult.

## Avgrensning

Adaptiv halveringstid, størrelse etter aktivitetsnivå og repetisjonsintervaller er fortsatt ideer i [idénotatet](../ideas/easy-work-stjernehimmel.md).
Kontosletting følger Spec 003 og samme regler for slettede originalstjerner.
Ingen automatisk retting, sanntidssamarbeid eller privat innhold.
Google/GitHub må konfigureres for manuell skrivetesting; det finnes ingen demo-login.

## Verifikasjon

Se [kontrollene](../../README.md#kontroller) for bygg, backend og
nettlesertester. En tidligere nettleserkontroll med to isolerte
brukere mot ekte Vite/Django/PostgreSQL verifiserte opprettelse, notatkobling,
kommentar, lån, oppdatering, øving, kartfjerning og sletting av originalen.
Testkontoer og testinnhold ble ryddet bort. Live Google/GitHub krever egne nøkler.

## Deling

/easy-work/hoglar viser hele kartet til Hoglar på denne adressen.
Eldre eierlenker fungerer fortsatt. Profilen viser inntil 40 aktive
stjerner på lagrede posisjoner. Velg en stjerne for å åpne den.
