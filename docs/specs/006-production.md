# Spec 006 — Forberedelse til serverdrift

Status: Første versjon kjører på https://opennote.no fra 2026-11-23,
med offentlig HTTPS. Offentlig beta skal åpne Google-innlogging for alle
nettverk. GitHub forblir deaktivert. Tilgangsfilteret beholdes for avgrenset
testing og tilbakeføring. Før åpningen var appversjonen `d09687a`, rullet ut 2026-12-15 etter grønn CI og Production
check i GitHub. Ved denne utrullingen ble versjonsmarkøren fullført manuelt etter kontroll
av kjørende bilder, migrasjoner, HTTPS og gjenoppretting av backupen.
Nettverksfilteret ga først HTTP 403 etter at utviklingsmaskinens offentlige
adresse endret seg. Etter oppdatering av testadressen ble Google-videresending
bekreftet i Chromium ved 360 og 1440 piksler. Innloggingsruten ga fortsatt
HTTP 403 fra nettverket utenfor testlisten.
Serveroppsett, migrasjoner, helsesjekk og lokal backup/gjenoppretting er
kontrollert. Google-videresending og nettverksbegrensning er kontrollert.
Brukeren har bekreftet ekte Google-innlogging/retur etter CSRF-rettingen.
Én kryptert backup ble hentet til Parrot og gjenopprettet på utviklingsmaskinen
16. desember 2026. Lesing og skriving med begrenset approlle bestod.
Parrot-nøkkelen ble deaktivert etter forsøket. Daglig databasebackup er aktivert 16. desember 2026
på VPS-en kl. 03 UTC uavhengig av hjemme-PC-en. Manuell henting fra
utviklingsmaskinen lager en fersk kopi over SSH og krypterer den lokalt med GPG.
Første manuelle kjøring av tjenesten og separat gjenoppretting bestod.
Ved tap av VPS-en er siste nedlasting gjenopprettingspunktet.

## Formål

Gjør oppsett, oppdatering og gjenoppretting repeterbart før og under serverdrift.
Behold én VPS og kostnadsrammen i ADR 003. Lokal utvikling skal fortsatt fungere
med sitt eksisterende oppsett.

## Oppførsel

- Et eget produksjonsoppsett bruker Docker Compose med Caddy, Django/Gunicorn
  og PostgreSQL. Bare Caddys HTTP/HTTPS-porter publiseres. Data og sertifikater
  har egne varige volumer.
- Caddy serverer ferdigbygget React og sender reserverte API-/innloggingsruter
  til backend før SPA-reserven. Direkte lenker virker. Manglende byggefiler
  under `/assets/` skal gi 404, ikke HTML. HTML må sjekkes på nytt etter oppdatering.
- HTTPS og sikre cookies gjelder i produksjon. Tillit til proxyens HTTPS-header
  aktiveres eksplisitt; Caddy overskriver den, og backend er ikke offentlig eksponert.
  Tilgangslogger er av. Caddy og Gunicorn bruker varselnivå. Django og
  Gunicorns apparbeidere skriver korte feilsammendrag uten meldingsinnhold,
  forespørselsdata eller full feilsporing. PostgreSQL utelater SQL ved vanlige
  feil samt ekstra feildetaljer. Docker roterer to filer à 1 MB per container
  etter størrelse, uten fast lagringstid.
- Hemmeligheter ligger i en separat, Git-ignorert produksjonsfil og tas ikke
  med i containerbygg. Appens databasebruker er ikke superbruker og kan ikke
  opprette databaser eller roller.
- Innlogging under egen testing begrenses til eksplisitte IP-adresser/nettverk
  med `LOGIN_ALLOWED_IPS`. Caddy avviser andre adresser på `/accounts` og
  `/_allauth`, inkludert underruter, før backend. Forfalskede videresendingsheadere
  gir ikke tilgang. Innstillingen må settes ved oppstart; tom verdi avvises.
  Dette avgrenser nye innlogginger, ikke Google-identitet eller eksisterende økter.
  Offentlig lesing av innhold er fortsatt tilgjengelig.
- Frontend og backend pakkes utenfor VPS-en med samme versjonstag. Utrulling
  startes av brukeren fra utviklingsmaskinen. Publiseringsskriptet bruker siste
  pushede commit på `main` etter grønn CI og Production check for samme commit.
  Brukeren kan forhåndsvise versjon og endringer. GitHub får ingen servertilgang.
- Oppdateringsrutinen stopper skriving, tar databasebackup, kjører migrasjoner,
  starter valgt versjon og kontrollerer helse. Tilbakeføring av kode krever
  kompatibel databasestruktur; databasen rulles ikke automatisk tilbake.
- Backupverktøy skriver en privat, konsistent PostgreSQL-dump og avviser
  ufullstendige arkiver. Et eget verktøy prøver gjenoppretting i en midlertidig
  database uten publiserte porter, adskilt fra utvikling og produksjon.
- En manuelt startet GitHub-workflow bygger og kontrollerer hele containerkjeden
  med syntetiske data, inkludert backup/gjenoppretting. Ved suksess beholdes
  de testede appbildene med commit-tagger, en Git-kildekopi og SHA256-sjekksummer
  som et nedlastbart bygg i ett døgn. Den endrer ingen server og har ingen
  produksjonshemmeligheter. Vanlig CI må også være grønn før manuell utrulling.

## Akseptansekriterier

1. Konfigurasjon uten nødvendige hemmeligheter/versjon avvises.
2. Backend får HTTPS-status gjennom proxyen, uten redirect-løkke. Cookies,
   CSRF og ukjente API-ruter oppfører seg riktig gjennom serveroppsettet.
3. Bare webserveren har publiserte porter; appen bruker en begrenset databaserolle.
4. Bygg inneholder ikke `.env`, utviklingsdatabase, Git-historikk eller lokale backupfiler.
5. Helsesjekk, direkte frontendlenker, statiske filer og reell backup/gjenoppretting
   er dekket av kontrollverktøyet. Feil gjør workflowen rød.
6. Driftsveiledningen beskriver første oppsett, oppdatering, tilbakeføring,
   backup og vedlikehold, med tydelig skille mellom ferdige verktøy og utestet drift.
7. I offentlig beta kan besøkende utenfor testnettverket åpne personvernsiden
   og starte Google-innlogging med gyldig CSRF og riktig returadresse.
   I avgrenset modus avvises andre nettverk fra innloggingsrutene også med forfalskede IP-headere,
   mens offentlig lesing fungerer. Tillatt nettverk kan starte Google-innlogging.
8. Publisering avviser feil kontrollstatus, feil commit og avvik i kildekopi eller
   sjekksummer før serveroppdatering. Lokale arbeidsfiler inngår ikke. Etter
   oppstart kontrolleres aktiv versjon, gjenoppretting av backup, offentlig
   helse og innloggingsstart. Samme aktive versjon kan kontrolleres på nytt.
9. Den daglige jobben venter på publiseringslåsen. Bare en vellykket
   dump med kontrollert arkivliste utløser sletting av ferdige VPS-kopier
   som er minst 30 døgn gamle etter UTC-tiden i filnavnet. Ved feil beholdes
   alle tidligere kopier. Eksterne kopier ryddes ved neste vellykkede henting
   eller separat opprydding. En avbrutt henting skal ikke etterlate et ferdig
   arkiv eller slette eldre kopier. Forhåndsvisning gjør ingen endringer.
   Lenker, undermapper, ufullstendige filer og andre filnavn skal stå urørt.
   Egen timer for utløpte Django-økter aktiveres separat.
10. En simulert appfeil gir feilkategori uten testinnhold eller OAuth-kode.
    En vanlig SQL-feil skal ikke skrive spørringen til databaseloggen.

## Avgrensning

GitHub-nøkler for produksjon og kontroll av leverandørbrannmur gjenstår.
Før ordinær bruk med brukerdata må daglig VPS-backup, manuell ekstern kopi
og gjenoppretting være prøvd. Overvåking og oppfølging av feil gjenstår.
I offentlig beta settes `LOGIN_ALLOWED_IPS` eksplisitt til `0.0.0.0/0 ::/0`.
Misbruksvern, øktkontroll og eierskap gjelder fortsatt.
Googles Testing-status alene begrenser ikke `openid`-innlogging.
En lokal dump alene oppfyller ikke backupkravet. Offentlig beta har misbruksvern og
kontosletting. Åpne personvernspørsmål i ADR 001/003 følges opp under betaen. Ingen garanti om kapasitet
eller tilgjengelighet gis før måling på serveren.

## Verifikasjon

- Publiseringsskriptet er prøvd lokalt med en tidligere versjonspakke og simulerte
  GitHub- og serverkall. Første gjennomkjøring med skriptet mot VPS-en gjenstår.

- TypeScript/produksjonsbygg og alle 25 backend-tester består, inkludert
  eksplisitt proxy-tillit, sikre cookies, HTTPS-redirect og CSRF.
- Django `check --deploy --fail-level WARNING` og Gunicorn-konfigurasjonskontroll
  består. HSTS gjelder bare appens vertsnavn; W005/W021 er bevisst stilnet.
- Compose 5.7.0 godkjenner konfigurasjonen. Privat backend/database og internt
  databasenettverk er kontrollert i den normaliserte konfigurasjonen.
- Caddy 2.11.9 godkjenner konfigurasjonen, og actionlint 1.7.12 godkjenner begge
  workflows. Bash-syntaks og whitespace er kontrollert.
- Hele HTTPS-kjeden er prøvd med native Caddy/Gunicorn/PostgreSQL på separate
  lokale testporter. Samme Caddy-ruting ble brukt med justerte filstier/porter:
  frontendlenker, filer, ukjente API-ruter, forfalsket proxy-header, cookies og
  CSRF bestod. Testsertifikatet ble ikke installert som systembetrodd.
- Oppstarts-SQL, migrasjoner med begrenset approlle og faktisk dump/gjenoppretting
  av et testnotat består i isolert PostgreSQL 17.11. Appens data ble ikke brukt.
- Brukeren har 2026-11-22 bekreftet
  grønn **CI** og **Production check** i GitHub etter rettingen av dialogtesten.
  Production check dekker containerbygg, HTTPS med testsertifikat, migrasjoner,
  oppdatering og dump/gjenoppretting med syntetiske data. Kjøreloggene er ikke
  kontrollert separat av agenten.
- Første versjon på VPS-en er kontrollert 2026-11-23: sjekksummer, 33 migrasjoner,
  Django-produksjonskontroll, begrenset databaserolle, private backend-/databaseporter,
  HTTP til HTTPS, gyldig offentlig sertifikat, frontendruter, statiske filer,
  sikre CSRF-cookies og deaktivert innlogging. Databasebackup er gjenopprettet
  i en separat midlertidig container. Ekte OAuth og ekstern backup er ikke testet.
- Nettleserkontroll av den publiserte siden ved 1440/360 piksler bekrefter
  startsiden, Notater/Easy Work og deaktiverte innloggingsknapper uten sidefeil.
- Etter Google-oppsett samme dag: Caddy/Compose og Django-produksjonskontroll
  består. Google er aktiv, GitHub deaktivert. Riktig callback, `openid`, state
  og PKCE er kontrollert fra testnettverket. Avvisning utenfra og av falske
  IP-headere er kontrollert. HTTPS, offentlige ruter og nettleservisning ved
  1440/360 piksler består. Brukeren har senere bekreftet ekte Google-retur
  etter CSRF-rettingen nedenfor.
- Production check er utvidet med nettverksbegrensningstesten. Første Google-oppsett
  brukte uendrede appbilder med oppdatert Caddy/Compose; dette inngår nå i `a5bad60`.
- Feilen med CSRF-403 ved faktisk nettleserklikk er rettet i Caddys referrer-policy:
  frontend bruker `same-origin`, API/OAuth bruker `no-referrer`. Ekte skjemainnsending
  i Chromium på desktop/mobil passerer nå CSRF og videresendes til Google.
  En tilsvarende test med syntetiske nøkler består i Production check.
- Utrulling 2026-11-30: [CI](https://github.com/Hoglar/openNoteV3/actions/runs/46470299067)
  og [Production check](https://github.com/Hoglar/openNoteV3/actions/runs/46470326273)
  er grønne for `a5bad60`. Testede bilder ble lastet ned, sjekksummer kontrollert
  og kildekopi sammenlignet med commiten. Serverbackup ble tatt før
  `accounts.0002_unique_username`. Helsesjekk, HTTPS, innloggingsstart på desktop/mobil
  og nettverksavvisning består etter oppdatering. Ny backup er gjenopprettet i en
  separat container med 34 migrasjoner. Ingen ny ekte Google-retur er utført av agenten.

## Driftsstatus

Publiseringsskriptet varsler hvis den krypterte kopien mangler eller er
eldre enn sju dager. Det minner om gjenopprettingsprøve etter 30 dager.
Varsler stopper ikke publisering.
Ekstern henting forblir manuell. En beskyttet nøkkelkopi på separat medium
skal prøves før den regnes som sikret. GitHub-varsler for Python og npm
følges opp ukentlig og ved hastevarsler.

Ved lokal standardbackup deles tidspunktet for siste kontrollerte arkiv
med System i [Spec 012](012-admin.md). Backend har lesetilgang bare til
statusmappen. Manglende status skal ikke hindre en backup eller utrulling.
