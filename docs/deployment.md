# Klargjøring og drift på én VPS

Første utrulling er kontrollert 2026-11-23 på https://opennote.no. Google er
valgt for offentlig beta. GitHub er deaktivert. Innloggingsstart er kontrollert,
og brukeren har bekreftet ekte Google-innlogging etter rettingen av CSRF-feilen.
Daglig databasebackup er aktiv på VPS-en. Eksterne kopier hentes manuelt.
Varsling og
øvrige lanseringskrav nedenfor gjenstår før ordinær bruk.

- One.com-VPS: Ubuntu 26.04.1 LTS, amd64, Docker Engine 29.10.0 og Compose 5.8.0.
- Appmappe: `/home/administrator/opennote`. Siste versjon før åpning var
  `d09687aa7b6b3d665a8b78a5adde652012d338a3`, rullet ut 2026-12-15 og lagret i `.release-commit`.
- [CI](https://github.com/Hoglar/openNoteV3/actions/runs/49547458950) og
  [Production check](https://github.com/Hoglar/openNoteV3/actions/runs/49547790208)
  er kontrollert grønne. Testede linux/amd64-bilder ble hentet fra GitHub sammen
  med kildekopien. Kildeinnholdet er sammenlignet med den testede commiten.
  Arkivene ligger under `~/opennote-incoming/<versjon>.<suffiks>/`; SHA256 er kontrollert.
- SSH bruker nøkkel og `administrator` med passordfri sudo. SSH-passord og
  direkte root-innlogging er deaktivert. UFW tillater TCP 22/80/443 for IPv4/IPv6;
  standardpolicy er deny inn/rutet og allow ut. Leverandørbrannmuren er ikke kontrollert.
- Caddy publiserer TCP 80/443. Backend og PostgreSQL har ingen publiserte porter.
  Offentlig HTTPS og helsesjekken fungerer; backend og database er healthy.
- `.env.production` er opprettet direkte på serveren, eies av `administrator`
  og har modus 600. Tre uavhengige hemmeligheter er generert uten loggutskrift.
  Kjør driftskommandoene nedenfor med `sudo -n bash` på denne serveren.

Lokal utvikling bruker fortsatt
`compose.yaml`; serveroppsettet bruker `compose.production.yaml` gjennom
`scripts/production.sh`. [Spec 006](specs/006-production.md) beskriver omfanget.

## Google på opennote.no i offentlig beta

Produksjonsnøkler er lagt inn i serverens `.env.production`. Lokal utvikling
beholder sine egne nøkler og innstillinger. Ved nytt oppsett brukes et separat
Google Cloud-prosjekt for produksjon.
I Google Auth Platform settes Branding til openNote, Audience til External og
Data Access til bare `openid`. Testing kan beholdes under klargjøringen.

Opprett **Clients → Create client → Web application**, navn `openNote production`.
Authorized redirect URI er nøyaktig
`https://opennote.no/accounts/google/login/callback/`.
Authorized JavaScript origins trengs ikke for vår serverstyrte flyt.
Last ned klientens JSON ved opprettelsen og oppbevar den privat, for eksempel
i Git-ignorert `.local/google-production.json` med filmodus 600. Ikke del innholdet
i chat eller legg det i Git. Verdiene overføres til de eksisterende Google-feltene
i serverens `.env.production`, uten å endre utviklingsnøklene.

Ved avgrenset test begrenser Caddy `/accounts` og `/_allauth`, inkludert underruter, til den
offentlige IP-adressen observert fra utviklingsmaskinens SSH-tilkobling.
`LOGIN_ALLOWED_IPS` i serverens private miljøfil angir tillatte adresser/CIDR-er
adskilt med mellomrom. Adressen lagres ikke i Git. Andre adresser får 403,
uavhengig av `X-Forwarded-For`. Offentlig lesing og eksisterende økter berøres ikke.
Alle på samme nettverksadresse kan logge inn; dette avgrenser ikke Google-kontoer.
Ved VPN, nytt nettverk eller endret offentlig IP må innstillingen oppdateres og
web-containeren gjenskapes med `sudo -n bash scripts/production.sh up -d --no-deps --force-recreate web`.
En vanlig container-restart laster ikke nye miljøvariabler.

Googles Testing-status/testbrukerliste er ikke en sperre for `openid` alene.
Offentlig beta bruker `LOGIN_ALLOWED_IPS='0.0.0.0/0 ::/0'`. Gjenskap bare web
etter endring, og kontroller Google-start også utenfor det gamle testnettverket.
Ved tilbakeføring, sett tidligere liste tilbake i miljøfilen og gjenskap web.
Behold øvrige innstillinger og gjeldende versjon.

Google-start er kontrollert med riktig HTTPS-callback, `openid`, state og PKCE.
Nettverksavvisning, falske IP-headere og mobil-/desktopvisning er kontrollert.
En feil i referrer-policy ga først CSRF-403 ved ekte nettleserklikk, selv om
kontrollen med manuelt satt Origin bestod. Frontend bruker nå `same-origin`,
mens API/OAuth-svar beholder `no-referrer`. Faktisk skjemainnsending er kontrollert
i Chromium ved 1440/360 piksler med ekte CSRF, cookie og videresending; forespørselen
til Google fanges av testen, så ingen Google-konto brukes. Testen ligger i
`scripts/login-browser-check.mjs` og er lagt til Production check med syntetiske nøkler.
Ekte Google-retur er bekreftet av brukeren. Manuell kontroll av navnevalg, økt ved oppfriskning,
utlogging og gjeninnlogging til samme konto gjenstår. GitHub forblir deaktivert.

Versjon `a5bad60` innfører permanente, unike brukernavn etter Spec 003.
Den er rullet ut 2026-11-30 med databasebackup før `accounts.0002_unique_username`.
Etter oppdateringen er HTTPS, offentlige ruter, Google-start i Chromium på
desktop/mobil og nettverksbegrensningen kontrollert. Ny databasebackup er
gjenopprettet i en separat container med 34 migrasjoner. Ekte Google-retur var
bekreftet før oppdateringen; den er ikke gjentatt med brukerens konto av agenten.

Tidligere appbilder med taggen `b4da1885ab57fe47476bf5b67a35e4aa860c5d8b` er beholdt.
Kildekopi og privat miljøfil fra før oppdateringen ligger i
`.local/deployments/a5bad6041ac2fdf13469bf66eb3989075491f7da/` på serveren.
Gjeldende Caddy-konfigurasjon monteres skrivebeskyttet og inngår i den nye versjonen.
Ved tilbakeføring må nettverksbegrensningen bevares, eller Google deaktiveres først.

Ved utrulling av `7e8aae9` 2026-12-06 krevdes ingen nye migrasjoner.
Sikkerhetskopien tatt før oppstart ble gjenopprettet i en separat database.
Etter oppstart ble Google-videresending kontrollert på mobil og desktop fra
testnettverket. Utenfor testnettverket svarte innloggingsruten med HTTP 403.
Kontomenyen, bekreftelsen og avbryt ble prøvd på nettstedet med simulert økt.

Designversjonen `b31616e` ble kontrollert på nettstedet 2026-12-07. Notes,
Easy Work, Sign in og Google-videresending ble prøvd ved 360 og 1440 piksler.
Innlogging fra utenfor testnettverket ga HTTP 403. Utrullingen krevde ingen
nye migrasjoner. Databasebackupen ble gjenopprettet i en separat testdatabase.

Kilder: [Google om webklienter](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred),
[Google om Testing-unntaket](https://support.google.com/cloud/answer/15549945?hl=en).

## Kontroll før utrulling

Appadressen er `https://opennote.no`, med DNS hos Domeneshop.
Direkte oppslag mot `ns1.hyp.net` 2026-11-23 bekrefter A `185.117.250.140`
og ingen AAAA-peker for rotdomenet etter brukerens endring. Andre DNS-cacher
kan fortsatt ha gamle verdier. MX/TXT og andre navn endres ikke som del av
oppsettet. `www` og VPS-ens IPv6 er ikke konfigurert for appen.

For versjonen som skal rulles ut: velg
**Actions → Production check → Run workflow**. Den bygger
containerne, kjører migrasjoner, kontrollerer HTTPS med et lokalt testsertifikat,
tester databasebrukeren og prøver backup/gjenoppretting. Ingen secrets eller
server kreves. Vanlig **CI** må også være grønn før en versjon skal brukes.
Testworkflowens oppryddingskommandoer må aldri kjøres mot produksjonsdata.

Etter vellykket Production check finnes artefakten `opennote-release-<commit>`
i ett døgn. Den inneholder de testede linux/amd64-appbildene, `source.tar.gz`,
`COMMIT` og `SHA256SUMS`. Last ned fra riktig kjøring, kontroller at kjøringens
commit og `COMMIT` stemmer, og kjør `sha256sum -c SHA256SUMS` før overføring og
på serveren etterpå. Ingen produksjonsnøkler følger med. Dette er et alternativ
til lokal Docker-bygging; utrullingen startes fra utviklingsmaskinen etter begge grønne kontroller.

## Konfigurasjon og bygg

Krever Docker Engine med Compose v2.24+ og Bash. Bygg på en utviklings-/byggemaskin
med samme CPU-arkitektur som VPS-en, eller bygg eksplisitt for VPS-ens plattform.
Bruk et rent, committet checkout som har bestått CI. Bygg utenfor VPS-en sparer minne.

For bygg alene trengs ingen produksjonshemmeligheter. En ren kildekopi kan
hentes med `git archive` fra den testede commiten. Med `release` satt til
commit-ID og `source_dir` til denne kopien, bygg begge Dockerfilene direkte:

```sh
sudo docker build --pull -f "$source_dir/deploy/backend.Dockerfile" -t "opennote-backend:$release" "$source_dir"
sudo docker build --pull -f "$source_dir/deploy/web.Dockerfile" -t "opennote-web:$release" "$source_dir"
```

Dette er et alternativ til Compose-bygg nedenfor. Produksjonsfilen trengs
ved oppstart på VPS-en; ikke opprett ekte produksjonsnøkler bare for å bygge.

```sh
umask 077
cp deploy/production.env.example .env.production
chmod 600 .env.production
```

Fyll filen uten å dele innholdet i chat, logger eller Git:

- `SITE_DOMAIN`: ett vertsnavn, uten protokoll, port, sti eller wildcard.
- `LOGIN_ALLOWED_IPS`: eksplisitte IP-adresser/CIDR-er for innlogging, se ovenfor.
  Manglende eller tom verdi stopper Compose. Eksempelfilen tillater bare loopback.
- `OPENNOTE_RELEASE`: commit-ID eller annen unik versjon. Begge bilder bruker
  samme tag. Gjenbruk aldri en tag til endrede bilder.
- Tre forskjellige hemmeligheter: Django-nøkkel, databaseadministratorens
  passord og appens databasepassord. Generer hver med
  `python3 -c 'import secrets; print(secrets.token_urlsafe(64))'`.
- Egne OAuth-klienter for produksjon. Google-callback er
  `https://DITT-DOMENE/accounts/google/login/callback/`; GitHub bruker
  `/accounts/github/login/callback/`. Leverandør uten nøkler forblir deaktivert.

```sh
bash scripts/production.sh config --quiet
bash scripts/production.sh build --pull
mkdir -p .local/releases
set -o pipefail
# Erstatt VERSJON med samme verdi som OPENNOTE_RELEASE.
docker image save opennote-backend:VERSJON opennote-web:VERSJON | gzip > .local/releases/VERSJON.tar.gz
sha256sum .local/releases/VERSJON.tar.gz
```

Byggkonteksten har en tillatelsesliste som utelater lokale hemmeligheter og
databaser. Node/Python-basebilder følger sin hoved-/underversjon ved nybygg;
byggene er ikke bitidentiske. Caddy/PostgreSQL er låst til konkrete versjoner.
Behold forrige versjons bilder til den nye er verifisert.

## Første utrulling

1. Bekreft total innen 140 NOK inkl. nødvendige sikkerhetskopier og mva.
   Installer støttet Linux og Docker etter
   [offisiell veiledning](https://docs.docker.com/engine/install/). Bruk SSH-nøkkel
   og begrens Docker-tilgang til driftsbrukeren. Åpne bare SSH og TCP 80/443;
   kontroller også Docker-portene mot leverandørens brannmur.
2. Pek domenets DNS mot serveren. Fjern feil AAAA-record hvis IPv6 ikke brukes.
   Caddy håndterer sertifikater når domenet og portene er tilgjengelige.
3. Legg samme checkout på VPS-en og opprett `.env.production` der med modus 600.
   Overfør bildefilen via SSH og sammenlign SHA256 før innlasting:

```sh
docker image load --input /sti/til/VERSJON.tar.gz
bash scripts/production.sh pull db
bash scripts/release.sh
```

Ved utpakking av vårt eget kontrollerte Git-arkiv må filmodusene bevares:
`tar -xzf source.tar.gz -C APPMAPPE --no-same-owner --same-permissions`.
`deploy/init-db.sh` skal ha modus 755, slik at PostgreSQL-brukeren i containeren
kan lese/kjøre den. En restriktiv `umask` under utpakking fjernet dette ved
første forsøk. Rettigheten ble gjenopprettet, og initialiseringen ble fullført
etter kontroll av at approlle og apptabeller manglet. Ingen datavolumer ble slettet.

Ved første utrulling bestod 33 migrasjoner og Django-produksjonskontrollen.
En ny dump etter migrasjonene ble gjenopprettet i en separat, midlertidig database.
Dette tester lokal gjenoppretting av en tom appdatabase; ekstern backup er fortsatt
ikke konfigurert. Offentlig HTTPS, HTTP-videresending, frontendruter, statiske
filer, sikre CSRF-cookies og deaktivert innlogging er kontrollert fra utsiden.
En nettleserkontroll ved 1440 og 360 piksler bekrefter startsiden, navigasjon
til Notater/Easy Work og deaktiverte innloggingsknapper uten JavaScript-feil.

Bare Caddy publiserer porter. Appens databaserolle er ikke administrator.
Oppstarts-SQL kjører bare på tomt databasevolum. **Passordendring i miljøfilen
endrer ikke et eksisterende databasepassord**; rotasjon må også utføres i PostgreSQL.
Ikke del `compose config` uten `--quiet`, ettersom utdata kan inneholde hemmeligheter.

Kontroller HTTPS, `/api/health/`, direkte frontendlenker, Google-innlogging,
lagring, oppfriskning og utlogging. Backend-porten må aldri eksponeres offentlig:
den stoler eksplisitt på HTTPS-headeren som Caddy overskriver. Tilgangslogger
er av. Caddy og Gunicorn bruker varselnivå. Appfeil oppsummeres med teknisk
feilsted og eventuell feiltype. PostgreSQL bruker korte feil uten vanlig
SQL-utskrift. Også korte databasefeil kan inneholde verdier. Behandle logger privat.
Docker roterer etter størrelse (to filer à 1 MB per container) uten fast tidsfrist.
HSTS gjelder bare appens vertsnavn; vi har ikke bundet andre underdomener til
HTTPS eller valgt preload. Derfor stilnes Django-varslene `security.W005`/`W021`.
Øvrige produksjonskontroller kjøres med varsel som feil.

## Oppdatering og tilbakeføring

### Publiser siste push til main

Kjør fra `business/operations` på utviklingsmaskinen. Første kommando viser
aktiv versjon, versjonen på GitHub og commitene mellom dem. Andre kommando
starter publiseringen og kan gi et kort avbrudd.

```sh
python3 ../../scripts/publish.py --vis
python3 ../../scripts/publish.py
```

Bruk en GitHub CLI-innlogging med tilgang til Actions, Git-tilgang til
`origin` og en kjent SSH-vertsnøkkel med nøkkelinnlogging til
`administrator@185.117.250.140`. Sett `OPENNOTE_SSH_HOST` hvis nøkkelen bruker
et annet SSH-alias for samme VPS. Skriptet finner `gh` på PATH eller i
prosjektets `.local/tools/github-cli/`. Nettleserkontrollen bruker prosjektets
Node-avhengigheter, Playwright Chromium og det tillatte testnettverket.

Skriptet venter på CI for siste push, starter Production check og viser lenker
til begge kjøringene. Det sammenligner kildekopien med Git, kontrollerer SHA256
lokalt og på serveren og oppdaterer med de testede bildene. Serverens miljøfil
beholder innloggingsgrensen og hemmelighetene. Utrullingen tar backup før
migrasjonene og prøver gjenoppretting i en separat database etter oppstart.
Til slutt kontrolleres kjørende bildetagger, offentlig HTTPS, helse og
Google-start på mobil og desktop. Prøv også brukerflyten du endret.

Er samme versjon allerede aktiv, gjentas bare sluttkontrollene. Ved feil etter
at serverfilene er begynt endret, peker `.local/publish-pending` i appmappen
på kopiene fra før oppdateringen. Kontroller kjørende versjon, miljøfil,
migrasjoner og backup etter veiledningen nedenfor. Fjern markøren først når
serveren igjen har en kjent, kontrollert tilstand. Pakker, lokale
serverbackuper og tilbakeføringsfiler bruker diskplass for hver utrulling.

### Manuell oppdatering og tilbakeføring

Etter grønn CI og Production check: bygg med ny tag utenfor VPS-en, overfør
og last inn bildene. Noter gammel versjon og oppdater checkout og
`OPENNOTE_RELEASE` på serveren. Les migrasjonene og planlegg et kort avbrudd.

`bash scripts/release.sh` sjekker konfigurasjon/bilder, stopper appen, tar backup,
kjører migrasjoner og starter valgt versjon. Feil avbryter videre steg; appen
kan forbli stoppet. Kontroller HTTPS og brukerflytene etterpå, og kopier backupen
utenfor serveren. Ikke kjør flere oppdateringer samtidig.

Før migrasjoner kan gammel konfigurasjon/versjon startes igjen med
`bash scripts/production.sh up -d --no-build --wait backend web`. Etter
migrasjoner må gammel kode først bekreftes kompatibel med ny databasestruktur.
Å bytte bilder ruller ikke databasen tilbake. Ved nødvendig gjenoppretting:
behold appen stoppet, prøv backupen i en ny database/et nytt volum og verifiser
før bytte. Behold gammel database til resultatet er kontrollert. Dette er et
eget inngrep og kan miste endringer etter backup-tidspunktet.

## Backup og vedlikehold

```sh
backup=$(bash scripts/backup.sh)
bash scripts/restore-check.sh "$backup"
```

Backup bruker PostgreSQLs konsistente snapshot, en midlertidig fil og deretter
`.dump` ved suksess. Mappe får modus 700 og fil 600. Dumpen inneholder også
konto-/øktdata, er ikke kryptert av skriptet og skal behandles privat.
Daglig backup rydder også eldre utrullingskopier. Gjenopprettingstesten bruker egen container
uten nettverk/publiserte porter og sletter bare sitt midlertidige volum etterpå.
Kjør store tester på separat maskin med nok disk. Bruk bare egne, betrodde dumper.

16. desember 2026 hentet Parrot én kryptert kopi til
`~/.local/share/opennote-backup/archives/`. Henteskriptet på Parrot bruker
egen `ssh_config` i mappen over arkivene. VPS-tilgangen for hentenøkkelen ble
deaktivert etter testen. Ingen daglig henting på Parrot er nødvendig.

Den private dekrypteringsnøkkelen ligger uten passord i den private mappen
`~/.local/share/opennote-backup/gnupg/` på utviklingsmaskinen. En separat
sikkerhetskopi av nøkkelen gjenstår. Kopien fra Parrot ble dekryptert og
gjenopprettet som begrenset approlle i en isolert PostgreSQL 17-database på
utviklingsmaskinen. Lesing, skriving og tilbakerulling bestod før testbasen ble fjernet.

### Manuell nedlasting

Fra prosjektroten på utviklingsmaskinen, med kjent SSH-vert, administratornøkkel
og én mottakernøkkel i openNotes GPG-nøkkelring, kjør

```sh
bash scripts/pull-backup.sh
```

Kommandoen henter en ny dump via SSH. Den venter på publiseringslåsen i opptil
to minutter og krypterer lokalt i `~/.local/share/opennote-backup/archives/`.
Den skriver filstien ved suksess. Eldre krypterte arkiver fra denne mappen
ryddes etter vellykket henting når de er minst 30 døgn gamle. Kontroller
andre kopier separat, særlig engangskopien på Parrot. Parrot kan være avslått.
Ta gjerne en kopi ukentlig og før større endringer. Ved tap av VPS-en kan
alle endringer etter siste nedlasting gå tapt. Oppbevar også dekrypteringsnøkkelen
trygt på et separat medium. Kopi og nøkkel på samme PC er sårbare ved tap av PC-en.

På en betrodd maskin med Docker, dekrypter i en privat midlertidig mappe med
`umask 077` og `gpg --homedir ~/.local/share/opennote-backup/gnupg --output kopi.dump --decrypt ARKIV`.
Kjør `sudo bash scripts/restore-check.sh kopi.dump` og fjern klartekstkopien etterpå.

30. desember 2026 ble den krypterte kopien fra 29. desember dekryptert
direkte til en midlertidig PostgreSQL 17 på utviklingsmaskinen. Databasen
brukte privat Unix-sokkel uten nettverkslytting. Gjenoppretting med begrenset
rolle, lesing, skriving og tilbakerulling bestod. Testbasen ble fjernet og
kontrolltidspunktet registrert. Prøven brukte den lokale originalnøkkelen.

### Kontroll ved publisering

`python3 scripts/publish.py` og `--vis` varsler hvis siste lokale nedlasting
mangler eller er eldre enn sju dager. Datoen hentes fra filnavnet, så
kontrollen alene viser ikke at innholdet kan gjenopprettes. Uten publisering
kommer ingen varsel. Kjør eventuelt `python3 scripts/backup_reminder.py`
separat. Returkode 1 betyr at noe må følges opp.

Etter en vellykket prøve fra et eksternt arkiv med `restore-check.sh` som
beskrevet over, noter dato og resultat uten brukerdata i driftsloggen.
Kjør så `touch ~/.local/share/opennote-backup/restore-checked`. Manglende
markør eller minst 30 dager siden prøven gir en påminnelse. Varslene
blokkerer aldri publisering.

### Separat nøkkelkopi

Monter en betrodd USB-enhet. Kontroller med `lsblk -f` at monteringspunktet
tilhører riktig fysisk enhet. Bruk det faktiske monteringspunktet i stedet
for eksemplet under.

```sh
bash scripts/backup-key.sh "/media/bruker/USB"
```

Velg en lang, unik passfrase i GPG-vinduet. Skriptet lager en ny mappe,
krypterer nøkkelmaterialet og sammenligner den dekrypterte kopien med
originalen i minnet. Se etter «Kontrollert nøkkelkopi» før du løser ut
enheten. Oppbevar passfrasen separat og behold originalen. Ved feil skal
kopien regnes som ubekreftet. Prøv gjenoppretting på en separat betrodd
maskin med tom, privat GPG-mappe før du baserer deg på kopien.

### Daglig backup på VPS-en

Aktivert 16. desember 2026. Første manuelle kjøring av tjenesten og gjenoppretting
i separat database bestod. Timeren kjører kl. 03 UTC (04 vinter, 05 sommer i
Norge) og tar igjen en uteblitt kjøring etter oppstart. Den venter inntil 30
minutter på publiseringslåsen. Etter vellykket dump og kontroll av arkivlisten
ryddes ferdige VPS-dumper eldre enn eller lik 30 døgn. Ved feil beholdes
tidligere kopier. Følg opp feil og plassbruk. Kopiene ligger på samme disk som
databasen og omfatter ikke miljøfilen, nøkler eller serverens konfigurasjon.

Fra `/home/administrator/opennote` på VPS-en ved oppsett eller endring av
tjenestefilene, forhåndsvis oppryddingen først. Systemfilene oppdateres separat
fra vanlige utrullinger. Ved helt ny installasjon må `.local/publish.lock`
opprettes som administrator før første kjøring slik at publisering kan ta låsen.

```sh
sudo python3 -I scripts/retention.py --local
sudo install -D -m 644 scripts/retention.py /usr/local/lib/opennote/retention.py
sudo install -m 644 deploy/systemd/opennote-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now opennote-backup.timer
systemctl list-timers opennote-backup.timer
sudo journalctl -u opennote-backup.service -n 15
```

Start en prøve med `sudo systemctl start opennote-backup.service`.
Stans fremtidige kjøringer med `sudo systemctl disable --now opennote-backup.timer`.

- Daglig: sjekk backup, helse og ledig disk. Uten aktiv timer ryddes utløpte økter med
  `bash scripts/production.sh exec -T backend python manage.py clearsessions`.
  Følg opp feil i timerjobbene. Automatisk varsling gjenstår.
- Ukentlig: vurder sikkerhetsoppdateringer og logger. Test nye bilder før
  utrulling. Prosjekteier går gjennom [Dependabot-varsler](https://github.com/Hoglar/openNoteV3/security/dependabot)
  for npm og Python hver uke. Sjekk egne varslingsinnstillinger på GitHub.
  Vurder kritiske varsler straks, oppdater låste versjoner og kjør CI og
  Production check før publisering. Varsling fletter ingen endringer.
- Månedlig: prøv ekstern gjenoppretting og kontroller faktura mot budsjettet.
  Kostnadsvarsler er ikke et hardt tak; ingen automatisk kapasitetsøkning.
- PostgreSQL-hovedoppgradering krever egen plan. Ikke bytt hovedversjon over
  eksisterende datavolum, og ikke bruk `down --volumes` i produksjon.

Følg opp den offentlige betaen med kontroll av ratebegrensning, kontosletting,
personvern/avtaler og gjennomgang av OAuth etter ADR 001/003. Overvåking og
ressursbehov må kontrolleres på valgt server. Serverkjøp alene åpner ikke appen.

Grunnlag: [Djangos produksjonskontroll](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/),
[proxy-krav](https://docs.djangoproject.com/en/5.2/ref/settings/#secure-proxy-ssl-header),
[Caddys SPA-mønster](https://caddyserver.com/docs/caddyfile/patterns#single-page-apps-spas)
og [Compose-oppstartsrekkefølge](https://docs.docker.com/compose/how-tos/startup-order/).


## Daglig opprydding

Timeren for utløpte Django-økter ble aktivert på VPS-en 16. desember 2026.
Første manuelle kjøring bestod. Den kjører kl. 04.15 UTC på VPS-en og tar
igjen en uteblitt kjøring ved oppstart. Ved ny installasjon:

```sh
sudo install -m 644 deploy/systemd/opennote-retention.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now opennote-retention.timer
sudo systemctl list-timers opennote-retention.timer
```

Valgfri opprydding på Parrot som backupbrukeren. Denne kan slette siste
kopi etter 30 døgn uten å hente en ny. Forhåndsvis
og kontroller at kun ferdige, krypterte arkiver er med.

```sh
base="$HOME/.local/share/opennote-backup"
python3 -I scripts/retention.py --archives "$base/archives"
install -m 600 scripts/retention.py "$base/"
mkdir -p ~/.config/systemd/user
install -m 644 deploy/systemd/user/opennote-retention.service deploy/systemd/opennote-retention.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now opennote-retention.timer
systemctl --user list-timers opennote-retention.timer
```

Kontroller siste resultat med `systemctl status opennote-retention.service`.
Stans videre kjøringer med `sudo systemctl disable --now opennote-retention.timer`.
På Parrot bruk `systemctl --user` uten sudo for begge. Stans timeren før
tilbakeføring til en utgave uten skriptet. Slettede arkiver kan ikke angres.
Ved reell gjenoppretting hold appen stengt til gamle økter er ugyldiggjort
og slettinger etter kopitidspunktet er avklart og gjentatt. Dette er manuelt.

Ikke slett filer direkte i Dockers datamappe. Gjennomgå inaktive
kontoer etter to år og rydd avsluttede e-postsaker innen 90 dager manuelt.

### System i Admin

Ved standard lokal backup oppdaterer `scripts/backup.sh` tidsmarkøren
`.local/backup-status/last-success` etter fullført dump og kontroll med
`pg_restore --list`. Backend får bare statusmappen montert skrivebeskyttet.
En egen eksportmappe påvirker ikke markøren. Ved ukjent eller gammel status
(over 26 timer), sjekk timer, tjenestelogg og faktiske arkiver som beskrevet
over. Gjenoppretting og eksterne kopier kontrolleres separat.

Linux-minne og oppetid kommer fra /proc i backend. Disk viser filsystemet
for appen, som kan avvike fra databasevolumet. Ved nedetid brukes fortsatt
eksterne helsesjekker og SSH.
