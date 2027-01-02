# Arkitekturvalg

## Frontend og backend er egne applikasjoner

Vi ønsker tydelige ansvarsområder og å lære API-basert utvikling. Frontend viser
innhold og sender forespørsler; backend validerer data, håndhever
eierskap og lagrer i en relasjonsdatabase. Bare backend skal ha databasetilgang.
Avveiningen er mer oppsett og koordinering enn med én samlet applikasjon.

Begge bor i dette repositoryet. React ligger i `src/`, og Django med Django
REST Framework ligger i `backend/`. PostgreSQL 17 brukes også i backend-testene.
Backend er en modulær monolitt med implementerte moduler for `accounts`,
`notes`, `easywork`, `todos`, `habits`, `books` og `moderation`. ADR 003 beskriver teknologivalg og driftsretning.

[Todo](specs/008-todo.md) har egne endepunkter som alltid filtrerer på
innlogget eier. Offentlig lesetilgang for notater og stjerner gjelder ikke
oppgaver. Delmål tilhører én oppgave og arver tilgang og sletting via den. Oppgavene lastes først når brukeren åpner modulen.

Data for [Habits](specs/009-habit-tracker.md) lastes ved åpning. Django avgrenser alle
oppslag til eieren, lagrer én rad per registrert vanedag og låser vanen ved
oppdatering. Målinger lagrer dagsmålet slik at økninger ikke endrer låste dager.
Pausedag lagres på dagens rad. En egen målhistorikk per vane og dato
bevarer endringer selv når ingen måling finnes eller en måling fjernes.
Kalender, automatisk gjennomføring og statistikk beregnes ved
lesing fra samme regler. Det trengs ingen nattjobb eller lagrede statistikkopier.

[Books](specs/010-books.md) skiller felles bokdata fra den enkelte leserens
hylleplass og gjennomlesninger. En unik hylleplass per leser og bok gir én
vurdering selv ved gjenlesing. Hylleplassens status avgjør hva leseren
leser nå. En uavsluttet gjennomlesning kan ligge på «Want to read»
slik at leseren beholder sidetall og startdato. Notes eier en valgfri fremmednøkkel til boka
og tilbyr filtrering på bok. Konto- og hyllefjerning lar katalogen bestå.
Eksterne søk gjøres i Django mot to faste tjenester med tidsgrense og kort
mellomlagring. Open Library-utgaver hentes sidevis på validert verk-ID.
Ved opprettelse kan en signert referanse knytte omslags-ID til valgt tittel
og ISBN. Uten omslags-ID og ISBN søker Django på tittel og forfatter
når boka blir synlig. Ved treff fylles katalogens tomme omslags-ID ut
atomisk. Manglende treff og feil mellomlagres kort per bok.
Nettleseren laster bildet direkte fra Open Library
med ISBN eller numerisk omslags-ID uten henvisningsadresse.
Manuell registrering og lesing fungerer uavhengig av dem.
Books låser katalograden ved administrasjon og fremdrift slik at kontrollen av
sidetall og koblinger gjelder når endringen lagres. Easy Work eier også frakobling fra boksiden.
Et eget oppslag for én bok unngår å laste hele kartet.

## Appbytte

Meny og ruter deler dynamiske importer for de fem appene. Fokus, pekerhvile
og trykk forbereder koden uten å åpne siden. Bare oversiktene i
[Spec 001](specs/001-app-shell.md) velger eksplisitt forhåndsvisning
i API-klienten. Inntil tre svar kan brukes i minnet i 15 sekunder.
Et nytt kall går alltid til serveren. Søk, privat øvingslys, Todo og
Habits er utelatt. Endringer og øktbytte forkaster kopiene.

## Backend og videre drift

- django-allauth håndterer Google/GitHub, tilpasset dataminimeringen i ADR 001.
- Egen brukermodell lagrer UUID og selvvalgt, permanent brukernavn uten e-postfelt.
  En unik PostgreSQL-indeks på `lower(display_name)` reserverer valgte navn;
  tomme navn er tillatt før første navnevalg. Profil-API-et låser kontoraden
  under navnevalg, slik at samtidige forespørsler ikke kan endre valgt navn.
  Feltet `display_name` og API-feltene beholdes for kompatibilitet.
  Provider-tilpasninger fjerner ekstra profildata før allauth gjør databaseoppslag
  og oppdatering. Allauth håndterer også nytt kontovalg før sletting via egen OAuth-state
  og eksisterende callback. Adapteren stanser denne flyten før ordinær
  innlogging eller registrering slik at feil konto aldri bytter økten.
  Serverøkt og profil-API er beskrevet i [Spec 003](specs/003-auth.md).
- Backend håndhever eierskap og validering, og bruker serverlagrede økter.
- I neste versjon teller backend innloggingsforsøk og skrivende API-kall per
  nettverksadresse i hver Gunicorn-prosess. Caddy setter adressen fra selve
  tilkoblingen. Kortlivede tellere krever ingen ekstra tjeneste.
- Separate frontend- og backend-bygg eksponeres på samme HTTPS-origin via
  Caddy i produksjonsoppsettet, med reserverte API-/innloggingsruter.
  Lokalt gjør Vite denne videresendingen til Django på port 8000.
- Én PostgreSQL-database lagrer innhold, relasjoner og økter. Vi starter uten
  egen grafdatabase, kø eller cachetjeneste.
- `compose.yaml` starter bare lokal PostgreSQL med vedvarende volum og
  loopback-port. Python kjøres i eget virtuelt miljø. Pakker er låst i
  `backend/requirements.txt`; `.env` og virtuelle miljøer er ignorert av Git.
- Startbudsjettet er maksimalt 140 NOK per måned inkludert mva og nødvendig
  drift, uten eksisterende domene. Egen drift på én VPS med app og database
  er valgt for starten. Første versjon kjører hos One.com. Oppsett og vedlikehold skal
  dokumenteres, inkludert backup utenfor serveren og testet gjenoppretting.
  Se [hostingvurderingen](hosting.md). Kapasitet økes etter målt behov og innenfor
  avtalt budsjett.

`compose.production.yaml` samler Caddy med statisk frontend, Django/Gunicorn og
PostgreSQL på én VPS. Bare webserveren publiserer porter. En egen approlle eier
databasen uten administratorrettigheter. Backend stoler på proxyens overskrevne
HTTPS-header bare ved eksplisitt aktivering i produksjon. To Gunicorn-prosesser
med to tråder hver er en startkonfigurasjon, ikke et målt kapasitetsløfte.

Bildene bygges utenfor VPS-en med samme versjonstag. Manuell utrulling etter
grønn CI beholder kontrollen uten automatisk utrulling fra GitHub.
Appen stoppes kort mens backup og migrasjoner kjøres; null nedetid er ikke et krav.
Kode kan bare tilbakeføres når databasestrukturen fortsatt passer. Dump og separat
gjenopprettingstest er kjørt på VPS-en. Første versjon er tilgjengelig på
`opennote.no` med Google som første innloggingsmetode. Brukeren har bekreftet
ekte Google-innlogging. Permanente brukernavn er rullet ut 2026-11-30.
Siden hjemme-PC-en ofte er avslått, kjører daglig databasebackup på VPS-en.
Eieren henter krypterte kopier manuelt. Ved tap av VPS-en kan endringer
siden siste nedlasting gå tapt. Se [driftsveiledningen](deployment.md).
I offentlig beta tillates alle IPv4- og IPv6-adresser. Ved avgrenset testing filtrerer Caddy etter tilkoblingens
IP-adresse via `LOGIN_ALLOWED_IPS`. Dette er en midlertidig nettverksavgrensning,
ikke en kontotillatelsesliste. Caddy-konfigurasjonen monteres skrivebeskyttet fra
`deploy/Caddyfile`, slik at driftskonfigurasjon kan oppdateres uten nye appbilder.
Se [Spec 006](specs/006-production.md) og [driftsveiledningen](deployment.md).

## Frontend

- React og TypeScript for komponenter og typer, Vite for utvikling og bygg.
- React Router i nettleseren for URL-er, historikk og bytte uten full sideinnlasting.
- `src/app` eier ruter og felles layout.
- `src/features` samler komponenter og stilark per modul. [Kodekartet](code-map.md)
  kobler modulene til Django, spesifikasjoner og tester.
- `src/styles.css` inneholder felles stil og layout. Modulene importerer egne
  stilark slik at for eksempel Notes kan endres uten å laste notatstilene på forsiden.

Notes skiller ruter, liste, lesing, redigering og kommentarer. `notesApi.ts`
samler endepunkter og dataformat for notater, mens `src/shared/api.ts` eier
felles HTTP-håndtering. Dermed kan en endring i et endepunkt gjøres ett sted.

Notat-, stjerne- og bokskjemaene bruker `useEditorSave` for varsling om
ulagrede endringer, lagringsstatus og feil. Bare et skjema som fortsatt er
åpent får navigere eller rydde utkast ved svar. Hver modul eier fortsatt
validering, innhold og valg av neste side.

`SessionProvider` henter innloggingsstatus fra backend. Demo-innlogging er
fjernet; serverøkten bevares ved oppfriskning. Manglende leverandørnøkler og
nettverksfeil vises på innloggingssiden. Skjulte knapper er aldri tilgangskontroll.

Easy Work bruker `sessionStorage` for gjenoppretting i samme fane.
Kontonøkkel, editor og versjon skiller utkast. Backend mottar bare eksplisitt
lagret stjerneinnhold. Utlogging og kontosletting rydder utkast i fanen.

## ADR-er

- [ADR 001 — Innlogging og dataminimering](adr/001-innlogging-og-dataminimering.md)
  vedtar Google/GitHub-innlogging, selvvalgt brukernavn og minst mulig
  lagret profildata. Ekte Google-innlogging lokalt er bekreftet av brukeren;
  Google på serveren er også bekreftet. GitHub og personvernavklaringer før
  offentlig drift gjenstår.
- [ADR 002 — Eierskap og sletting av stjerner](adr/002-eierskap-og-sletting-av-stjerner.md)
  skiller sletting av originalen fra fjerning i eget kart. Lånte forekomster
  forsvinner ved sletting av originalen; selvstendige nabostjerner består.
  Beslutningen er implementert og testet mot PostgreSQL.
- [ADR 003 — Backend, database og driftsretning](adr/003-backend-database-og-drift.md)
  velger Django, Django REST Framework, django-allauth og PostgreSQL, med
  sikkerhet, lite driftsarbeid og forutsigbare kostnader som prioriteringer.
  Backend er implementert og første serverversjon kjører med Google-innlogging
  som første innloggingsmetode. Ekstern gjenoppretting er prøvd.

## Innholdsmodulene

- `notes` eier notater, temaetiketter og flate kommentarer. Et notat har en
  valgfri mange-til-mange-relasjon til delt stjerneinnhold i `easywork`.
  Sletting av en stjerne fjerner bare denne relasjonen, ikke notatet.
  Når lesesiden viser et notat, kan også en anonym leser sende en
  CSRF-beskyttet POST til `/api/notes/<id>/views/`. Serveren utelater innlogget forfatter og øker ellers bare notatets
  teller atomisk. Slik kan editoren hente samme notat uten å telle en visning,
  og det trengs ingen egen logg over lesere.
- `easywork` eier `Star` (delt innhold), `Placement` (brukerens permanente
  koordinater og aktiv-status), `Connection` (brukerens forbindelser) og
  `Practice` (egen øving). En stjerne kan brukes i mange kart uten kopiering.
- `common` inneholder felles API-validering, forfattervisning, paginering og
  lesetilgang/eierskapskontroll. Innlogging og brukernavn kreves for skriving.
  Øving kontrolleres mot innlogget bruker, ikke eieren av den lånte stjernen.
  JSON-parseren begrenser forespørsler til 512 kB og avviser tegn som databasen
  ikke kan lagre; innholdsfeltene har egne, strengere grenser.
- Easy Work eier bokas kartposisjon og koblingene til temaer i samme kart.
  En unik referanse per kart og katalogbok lar flere temaer dele posisjonen.
  Books eier fortsatt bokdata. Bare punkter med aktive koblinger vises.
- Databasebegrensninger hindrer duplikate kartforekomster og forbindelser.
  Endepunktene til en forbindelse sorteres fortsatt på ID for å sikre ett par
  per kart. Feltet `relation` beskriver source i forhold til target. Ved bytte
  av rekkefølge snus `builds_on` og `foundation_for`, mens `related` er symmetrisk.
  Kartendringer og øving bruker transaksjoner med lås per bruker. Opprettelse
  av stjerne, kartforekomst og eventuell forbindelse er atomisk.
  For kart, bibliotek og stjernekoblinger til notater teller PostgreSQL
  oppgavene med `jsonb_array_length`. API-et henter sammendragsfeltene uten
  å laste teori og oppgavetekst inn i Python.
  Kartet beregner privat øvingslys fra siste fullføring ved henting, uten nye lagrede data. Sletting følger relasjonenes kaskader.
- Oppgaver lagres som en liten, validert JSON-samling med stabile ID-er i
  stjernen. Dette passer en enkel innholdsmal uten egen oppgavetjeneste.
  Øving har en innholdshash som gjør endrede oppgaver ugjort; tidspunktet på
  stjernen avviser registrering fra en foreldet visning.
- Notatsøk bruker tittel/tekst og JSON-etiketter i PostgreSQL. Oversikter
  pagineres med 20 resultater. Dedikert søkemotor og søkeindekser kan vurderes
  etter målt datamengde. Første kartgrense er 200 aktive stjerner per bruker.
- API-et returnerer privat/no-store også på offentlige innholdsruter, slik at
  brukeravhengige kart og øvingsdata ikke havner i delte mellomlagre.

Frontend bruker felles Markdown-editor, renderer og API-hjelpere i `src/shared`.
`react-markdown`, GFM, remark-math og KaTeX viser tekst, kode og formler uten
rå HTML, bilder eller betrodde KaTeX-kommandoer. React Router bruker dataruter
for å kunne varsle om ulagrede endringer. Innholdsmodulene lastes ved behov,
og Markdown med KaTeX lastes først når formatert innhold skal vises.
Notatlisten og stjernekartet deler dermed bokvelger uten at leseren må
laste formateringsbibliotekene. Skjult forhåndsvisning beholder teksten i
editoren og hopper over formateringen.

Grafblokker forblir Markdown i eksisterende felter. En avgrenset tolker
beregner funksjonsverdier lokalt uten å kjøre brukerkode. Felles SVG-visning
brukes i både lesing, forhåndsvisning og introduksjonen. Dermed trenger
forsiden verken KaTeX, Markdown-motoren eller data fra appene.

Stjernens notatlenke åpner filtrert Notater-oversikt. Easy Work trenger dermed
ikke importere Notaters backend-kode. Felles offentlig innhold holdes adskilt
fra personlig øving. Samtidig redigering er ikke samarbeid i sanntid: sist
vellykkede lagring vinner; brukeren bør unngå å redigere samme innhold i flere faner.

Funksjonell oppførsel er beskrevet i [Spec 002](specs/002-notes.md) og
[Spec 004](specs/004-easy-work.md). JSON-malen finnes i
[star-v1.json](../public/templates/star-v1.json).

## Automatiske kontroller

GitHub Actions bygger og tester frontend og backend i separate jobber etter
[Spec 005](specs/005-ci.md). Backend får en midlertidig PostgreSQL-tjeneste;
nettlesertestene bruker isolerte API-svar. Låste avhengigheter installeres fra
repositoryet. Ingen produksjonsnøkler eller lokale `.env`-filer brukes i CI.
Jobbene gir hver sin status i GitHub og publiserer ikke appen. Slik kan senere
utrulling bygges på verifiserte endringer uten å blande drift inn i testene.
En separat, manuelt startet **Production check** prøver containerkjeden med
lokale testsertifikater og syntetiske data, inkludert backup/gjenoppretting.
Den trenger ingen server, OAuth-nøkler eller publiseringstilgang.
Et vellykket løp beholder de samme testede bildene, tagget med commit-ID,
sammen med en Git-kildekopi og sjekksummer i ett døgn. Disse kan overføres
til VPS-en ved manuell utrulling uten at utviklingsmaskinen må bygge på nytt.

## Videre produktretning

Stjernestørrelse i Easy Work følger direkte påbygg og nøytrale koblinger.
Profilkartet og Easy Work deler en deterministisk justering av avstand i
visningen. Den lagrede plasseringen beholdes, se [Spec 004](specs/004-easy-work.md).
Adaptiv halveringstid, størrelse etter aktivitet og repetisjonsintervaller er
fortsatt ideer i [idénotatet](ideas/easy-work-stjernehimmel.md), ikke implementert
læringsteori. AI kan brukes utenfor portalen; ingen integrert AI er innført.
Offentlig drift, ratebegrensning, kontosletting og øvrige personvernavklaringer
følger fortsatt ADR 001 og 003 før lansering.

## Organisering av prosjektarbeidet

Prosjektroten er overordnet arbeidsområde for utvikling og koordinering.
`business/` samler faglige instrukser og vurderinger, med tilgang til relevant
prosjektgrunnlag innenfor miljøets tillatelser. Dette er dokumentorganisering,
ikke nye appmoduler eller egne agentprosesser. Specs, ADR-er og driftsveiledningen
beholder sine eksisterende roller; fagmappene lenker til dem for å unngå
motstridende kopier. Se [Spec 007](specs/007-workspaces.md) og
[fagoversikten](../business/README.md).

## Offentlige profiler

Profiloppslaget i `common/portfolio.py` bruker offentlig navn eller ID
fra Accounts. Bio ligger på kontoen. Ved `overview=1` får klienten
også avgrensede offentlige utdrag fra Notes, Easy Work og Books i samme
svar. PostgreSQL teller notater og kartpunkter før utdragene avgrenses.
Easy Work og profilen bruker samme oppslag for bokstjerner. Profilen avgrenser
koblingene til de viste temaene i én spørring, uavhengig av antall bøker.
Vanlige navneoppslag i appene henter bare ID og brukernavn.
Ingen ekstra aktivitetslogg lagres, og private øvingsdata inngår ikke.

## Moderering

[Moderering](specs/011-moderation.md) bruker fremmednøkler til notater, bøker
og kommentarer slik at rapporter slettes med originalen. Notes avgrenser
offentlige spørringer, også for Books. Modereringsmodulen leser originalene
med egen tilgangskontroll. Rollen følger en konfigurert intern konto-ID.
Books bruker samme skjulemarkør som Notes. Hylle, notater og kart leser
synlige bøker via `Book.visible()` for å bevare koblinger gjennom skjuling.

[Admin](specs/012-admin.md) bruker eksisterende moderatortilgang. Egne
leseendepunkter samler summer fra modulene og målinger ved forespørsel.
For å holde backupene adskilt fra appen deler verten bare en tidsmarkør
via en egen skrivebeskyttet mappe. Ingen tilgang til Docker-sokkelen kreves.

Trafikk telles med én atomisk økning av en dagssum i PostgreSQL etter at
appen har fått CSRF-token. Klienten sender kun type, uten besøkt sti.
Tellekall har egen forespørselsgrense slik at de ikke bruker skrivekvoten.
