# Klargjøring og drift på én VPS

Første utrulling er kontrollert 2026-11-23 på https://opennote.no. Google er
aktivert for testnettverket; GitHub er deaktivert. Innloggingsstart er kontrollert,
og brukeren har bekreftet ekte Google-innlogging etter rettingen av CSRF-feilen.
Google-oppsett og egen innloggingstest tas før backup på hjemmeserveren.
Ekstern backup og øvrige lanseringskrav nedenfor gjenstår før ordinær bruk.

- One.com-VPS: Ubuntu 26.04.1 LTS, amd64, Docker Engine 29.10.0 og Compose 5.8.0.
- Appmappe: `/home/administrator/opennote`. Aktiv versjon er
  `b31616e75658dc7d838d5a5889d939e107c7ea26`, rullet ut 2026-12-07 og lagret i `.release-commit`.
- [CI](https://github.com/Hoglar/openNoteV3/actions/runs/47869758696) og
  [Production check](https://github.com/Hoglar/openNoteV3/actions/runs/47869882763)
  er kontrollert grønne. Testede linux/amd64-bilder ble hentet fra GitHub sammen
  med kildekopien. Kildeinnholdet er sammenlignet med den testede commiten.
  Arkivene ligger under `~/opennote-incoming/<versjon>/`; SHA256 er kontrollert.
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

## Google på opennote.no — klar for egen innloggingstest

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

Caddy begrenser nå `/accounts` og `/_allauth`, inkludert underruter, til den
offentlige IP-adressen observert fra utviklingsmaskinens SSH-tilkobling.
`LOGIN_ALLOWED_IPS` i serverens private miljøfil angir tillatte adresser/CIDR-er
adskilt med mellomrom. Adressen lagres ikke i Git. Andre adresser får 403,
uavhengig av `X-Forwarded-For`. Offentlig lesing og eksisterende økter berøres ikke.
Alle på samme nettverksadresse kan logge inn; dette avgrenser ikke Google-kontoer.
Ved VPN, nytt nettverk eller endret offentlig IP må innstillingen oppdateres og
web-containeren gjenskapes med `sudo -n bash scripts/production.sh up -d --no-deps --force-recreate web`.
En vanlig container-restart laster ikke nye miljøvariabler.

Googles Testing-status/testbrukerliste er ikke en sperre for `openid` alene.
Offentlig registrering åpnes senere eksplisitt med `LOGIN_ALLOWED_IPS='0.0.0.0/0 ::/0'`,
når lanseringskravene er håndtert. Ikke bruk denne verdien for å omgå et testproblem.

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
med OAuth-URL-er er av. Driftslogger roteres.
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
Gamle filer slettes ikke automatisk. Gjenopprettingstesten bruker egen container
uten nettverk/publiserte porter og sletter bare sitt midlertidige volum etterpå.
Kjør store tester på separat maskin med nok disk. Bruk bare egne, betrodde dumper.

Hjemmeserveren skal hente én kryptert kopi daglig. Skriptene er klargjort
lokalt. Installasjon, tidsstyring, feilvarsling og prøve fra hjemmeserveren gjenstår.

1. Installer `scripts/export-backup.sh` sammen med backupskriptene på VPS-en.
   Gi hjemmeserveren en egen SSH-nøkkel. Begrens den offentlige nøkkelens linje i
   `administrator` sin `authorized_keys` med prefikset
   `restrict,command="sudo -n /bin/bash /home/administrator/opennote/scripts/export-backup.sh"`.
   Dette gir nøkkelen én operasjon som returnerer en kontrollert databasedump.
2. Sett opp et SSH-alias på hjemmeserveren for denne nøkkelen med `IdentitiesOnly yes`.
   Verifiser VPS-ens vertsnøkkel. Importer den offentlige GPG-nøkkelen til
   backupbrukeren og kontroller fingeravtrykket. Oppbevar den private
   dekrypteringsnøkkelen separat, tilgjengelig ved tap av begge serverne.
3. Kjør `bash scripts/pull-backup.sh SSH-ALIAS FINGERAVTRYKK BACKUPMAPPE` fra
   hjemmeserveren. Velg en privat mappe. Arkivet strømmes gjennom SSH til GPG.
   Fullførte kopier eldre enn 30 dager ryddes etter vellykket henting. Prøv
   først jobben manuelt, og sett deretter opp daglig kjøring og varsling ved feil.
4. På en betrodd maskin med Docker og dekrypteringsnøkkelen, dekrypter en
   hentet kopi i en privat midlertidig mappe med `umask 077` og
   `gpg --output kopi.dump --decrypt ARKIV`. Kjør
   `sudo bash scripts/restore-check.sh kopi.dump` og fjern klartekstkopien
   etter kontrollen. Første prøve fra det faktiske backupmålet må fullføres før åpning.

- Daglig: sjekk backup, helse og ledig disk. Slett utløpte økter med
  `bash scripts/production.sh exec -T backend python manage.py clearsessions`.
  Automatiser med cron/systemd på valgt server, med varsling ved feil.
- Ukentlig: vurder sikkerhetsoppdateringer og logger. Test nye bilder før
  utrulling; håndter kritiske sikkerhetsoppdateringer raskt.
- Månedlig: prøv ekstern gjenoppretting og kontroller faktura mot budsjettet.
  Kostnadsvarsler er ikke et hardt tak; ingen automatisk kapasitetsøkning.
- PostgreSQL-hovedoppgradering krever egen plan. Ikke bytt hovedversjon over
  eksisterende datavolum, og ikke bruk `down --volumes` i produksjon.

Før offentlig registrering gjenstår også utrulling og kontroll av ratebegrensning, kontosletting,
personvern/avtaler og gjennomgang av OAuth etter ADR 001/003. Overvåking og
ressursbehov må kontrolleres på valgt server. Serverkjøp alene åpner ikke appen.

Grunnlag: [Djangos produksjonskontroll](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/),
[proxy-krav](https://docs.djangoproject.com/en/5.2/ref/settings/#secure-proxy-ssl-header),
[Caddys SPA-mønster](https://caddyserver.com/docs/caddyfile/patterns#single-page-apps-spas)
og [Compose-oppstartsrekkefølge](https://docs.docker.com/compose/how-tos/startup-order/).
