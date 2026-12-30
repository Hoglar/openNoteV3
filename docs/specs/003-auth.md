# Spec 003 — Innlogging og lokal backend

Status: Implementert lokalt. Brukeren har bekreftet vellykket ekte Google-innlogging
og retur til appen. GitHub krever fortsatt egne leverandørnøkler. ADR 001 og 003 gjelder.
Google er også konfigurert på `opennote.no`; brukeren har bekreftet ekte innlogging.
Oppfriskning og gjentatt innlogging på serveren gjenstår å bekrefte. Offentlig beta åpner
Google-innlogging fra alle nettverk etter Spec 006. GitHub er utsatt.
Unike, permanente brukernavn er rullet ut på serveren 2026-11-30 i `a5bad60`.
Kontosletting er rullet ut på `opennote.no` 2026-12-06 i `7e8aae9`.
Kontomenyen og avbryt ble kontrollert på nettstedet med en simulert økt. Automatiske tester dekker
avbrutt og bekreftet sletting, CSRF, økter og konsekvenser for andres innhold.

[Oppsett og kontrolliste](../google-login-local.md) beskriver registrering og
testing. Manuell bekreftelse av oppfriskning, utlogging og gjentatt innlogging
med samme konto og innhold gjenstår; disse flytene er dekket av automatiserte tester.

## Formål og omfang

Erstatt demo-innlogging med en backend-verifisert konto og økt, og etabler
Django og PostgreSQL for videre utvikling. Notater og Easy Work bygger på dette
grunnlaget i Spec 002 og 004. Ingen hosting eller betalte tjenester opprettes.

## Oppførsel

- «Privacy notice» åpner `/privacy` fra innlogging, navnevalg og «My account».
  Før innlogging fremgår det at notater, kommentarer, stjerner, kart og bokhyller med fremdrift, omtaler og vurderinger er offentlige, mens Todo, vaner og øving er private.
  Siden forklarer databruk, synlighet, informasjonskapsler, sletting og rettigheter.
  Vaner, planer, målinger og avvik er private og slettes med vanen eller kontoen.
  For Todo beskrives privat tilgang, oppgavetekst, delmål, opprettelsestid, prioritet, status og sletting.
  Den oppgir behandlingsansvarlig med navn og klikkbar e-postadresse.
  Erklæringen har oppdateringsdato uten utkastmerking. Offentlig beta gjelder appen.
  Forklar offentlig openNote-ID, privat leverandør-ID, Google, Gmail, One.com,
  mulige overføringer utenfor EØS, grunnlag per formål, rett til å protestere
  og klage, normal svarfrist og daglig sletting av utløpte økter.
  Forklar opprydding etter 30 døgn ved neste vellykkede daglige backup
  på VPS-en eller manuelle nedlasting på den aktuelle maskinen, og manuell
  sletting av e-post innen 90 dager etter avslutning med unntak for pågående
  tvist eller lovkrav. Kontoer skal vurderes
  manuelt etter to års inaktivitet. Ingen automatisk kontosletting.
  Personvernsiden forklarer formålet med driftslogger og størrelsesbasert
  rotasjon uten fast slettefrist.

Innlogging, navnevalg og den delte kontovisningen bruker engelsk.

- Alle kan fortsatt besøke sidene uten innlogging. `/login` tilbyr Google og
  GitHub. En ukonfigurert leverandør vises deaktivert med forklaring.
- OAuth startes med CSRF-beskyttet POST, med `state` og PKCE via allauth.
  Returen går alltid til `/login`. Med valgt brukernavn sendes brukeren videre til
  startsiden (`/`). Ved første innlogging vises navnevalget, og
  vellykket lagring åpner samme startside.
- Første godkjente leverandørinnlogging oppretter en lokal konto. Brukeren velger
  deretter et offentlig, permanent brukernavn på 2–40 tegn. Navnet trimmes;
  kontrolltegn tillates ikke. Brukernavnet må være unikt uten hensyn til store/små
  bokstaver. Det velges én gang, med tydelig beskjed før lagring om at det låses.
  Etterpå vises navnet uten redigeringsfelt. Backend avviser endringer også ved
  direkte API-kall. Gjentatt lagring av nøyaktig samme navn er ufarlig.
  Identitet og eierskap følger intern ID. Konto uten brukernavn kan ikke publisere.
  Navnet brukes på notater, kommentarer, stjerner og kart; eget visningsnavn inngår ikke.
- Google og GitHub gir separate kontoer. Kontokobling, passord, e-postinnlogging,
  passkeys og gjenoppretting uten leverandøren inngår ikke i denne leveransen.
- Brukeren identifiseres med leverandør og stabil ID. Ingen e-post, profilnavn,
  profilbilder, komplette leverandørprofiler eller leverandørtokens lagres varig.
  Filtrering skjer før allauth kan oppdatere en eksisterende konto.
- Økten lagres i PostgreSQL og varer maksimalt sju dager fra innlogging.
  Sideoppfriskning bevarer en gyldig økt. Cookie er HttpOnly og SameSite=Lax;
  Secure og HTTPS kreves i produksjon. Lokal HTTP tillates bare i lokal modus.
- Vellykket utlogging og kontosletting fjerner lokale stjerneutkast i den
  aktive fanen. Personvernsiden beskriver denne midlertidige lagringen.
- Utlogging krever CSRF-beskyttet POST og avslutter serverøkten før frontend
  viser utlogget tilstand. Ved feil beholdes tilstanden og en feilmelding vises.
- Nettverksfeil gir en forståelig melding og mulighet til å prøve igjen.
  Avbrutt/feilet leverandørinnlogging gir ingen lokal innlogging.
- Ingen ekte innlogging simuleres i appen. Tester kan bruke isolerte testkontoer.
- Fra **My account** (`/account`) kan brukeren slette sin egen openNote-konto, også før
  navnevalg. Før bekreftelsen vises konsekvensene og en mulighet til å avbryte.
  Sletting omfatter leverandørkoblingen, egne oppgaver, notater, kommentarer, kart,
  originale stjerner og øving. Kommentarer på slettede notater og andres lån
  og øving på slettede originaler forsvinner også. Selvstendige notater og
  stjerner hos andre består. Alle økter mister tilgang til kontoen.
  Slettingen gjelder den aktive databasen. Eksisterende backupkopier følger
  egen oppbevaringsrutine. En senere innlogging oppretter en ny konto.

## API og lokal kjøring

- `GET /api/health/`: sjekker databaseforbindelse; 200 eller 503 uten feildetaljer.
- `GET /api/auth/session/`: konto eller null, tilgjengelige leverandører og
  CSRF-token. Svar skal ikke mellomlagres.
- `POST /api/auth/profile/`: innlogget bruker velger eget brukernavn én gang.
  Opptatt navn eller forsøk på navnebytte gir 409 med forståelig melding.
  Eksisterende API-felter `displayName`/`needsDisplayName` beholdes for kompatibilitet,
  men representerer nå brukernavn og behov for å velge det.
- `POST /api/auth/logout/`: avslutter økten, også trygt når allerede utlogget.
- `POST /accounts/delete/verify/` krever CSRF og starter nytt kontovalg hos
  kontoens leverandør. Samme tilknyttede identitet må bekreftes innen fem
  minutter. Leverandøren kan bruke eksisterende innlogging uten nytt passord.
  Avbrudd, feil konto og utløp gir ingen sletting eller ny konto.
- `POST /api/auth/delete/` krever innlogging, CSRF, godkjent kontroll i samme
  økt de siste fem minuttene og separat eksplisitt bekreftelse
  for kontoen som vises. Slettingen skjer i én transaksjon.
- `POST /_allauth/browser/v1/auth/provider/redirect`: starter valgt leverandør.
- `/accounts/google/login/callback/` og `/accounts/github/login/callback/`
  håndteres av allauth. Andre allauth-kontofunksjoner eksponeres ikke.
- Vite videresender backend-ruter lokalt. PostgreSQL 17 kjøres med Docker Compose
  eller separat installasjon. Databaseporten bindes kun til loopback i Compose.
  Tilkobling, hemmeligheter og OAuth-nøkler settes lokalt via `.env`.

## Akseptansekriterier

1. Migrasjoner og backend-tester kjører mot PostgreSQL.
2. Anonyme API-svar røper ikke provider-ID, e-post eller token.
3. Første og gjentatt innlogging testes med leverandørsvar som inneholder
   ekstra persondata; bare tillatte felter blir liggende i database/økt.
4. CSRF mangler/er feil, ugyldig OAuth-state og ukjent leverandør avvises.
5. Navnevalg uten innlogging avvises; valgt navn kan ikke endres. Samtidige
   forespørsler kan verken ta samme navn for to kontoer eller overskrive et valgt navn.
6. Økt varer over sideoppfriskning; utlogging ugyldiggjør gammel serverøkt.
7. Brukernavn valideres i backend og unikhet håndheves av databasen.
   PostgreSQL skal bruke UTF-8 og en locale som gjør blant annet Æ, Ø og Å
   til små bokstaver med `lower()`. Separat databaseoppsett er testet med
   `C.UTF-8`. Se [kontrollen før lokal oppstart](../../README.md#kjør-lokalt).
   Frontend forklarer at navnet låses og viser feil for opptatt navn og nettverksfeil.
8. Innloggingssiden og menyen kontrolleres på mobil og desktop, inkludert
   manglende konfigurasjon, navnevalg, bevart økt og feil ved utlogging.
9. Første og gjentatt innlogging ender på startsiden etter fullført navnevalg.
   «Delete account…» vises bare når brukeren åpner «My account».
10. Personvernsiden kan åpnes med tastatur og lastes direkte uten innlogging.
    Den er lesbar også når oppslag av brukerøkten feiler. Test oppdateringsdato,
    offentlig og privat ID, øktopprydding, overføringsinformasjon og protestrett.

## Før offentlig drift

Innloggingsstart og leverandørretur deler en grense på 20 forespørsler per
kalenderminutt, tilkoblingsadresse og backendprosess. Skrivende API-kall har
en egen grense på 60. Trafikktelleren har separat grense på 120, slik at
sidebytter ikke bruker skrivekvoten. Overskridelse gir HTTP 429 med sekunder til neste vindu
i `Retry-After`. Offentlig lesing bruker ingen av disse kvotene. Caddy
overskriver adresseheaderen før videresending til privat backend. Tellerne
bruker nøklede adressehasher i prosessminne. Med to prosesser kan samlet
kvote bli dobbelt så stor. Omstart eller full cache kan nullstille tellere.

Live OAuth med begge leverandører og produksjons-HTTPS må testes separat.
Opprydding i utløpte økter (`clearsessions`) og sikkerhetsoppdateringer må
følges opp. Daglig VPS-backup og manuell henting er beskrevet i spec 006. Personvern, kontosletting, innsyn og
misbruksvern for offentlig registrering må være avklart før offentlig åpning.

## Verifikasjon av lokal leveranse

- Brukernavn, 2026-11-24: produksjonsbygg og 26 nettlesertester består.
  Alle 29 backend-tester består mot PostgreSQL, inkludert låst navn, unikhet
  på tvers av store/små bokstaver og samtidige navnevalg. Migrasjonen brukes
  ved opprettelse av testdatabasen; ingen modellendringer mangler migrasjon.
  `accounts.0002_unique_username` er også kjørt på lokal utviklingsdatabase.
  Ingen egen overgangslogikk for tidligere visningsnavn er innført.

- Django-systemkontroll, migrasjoner og sju backend-tester mot PostgreSQL 17.11
  består. Testene dekker begge leverandørers callback-flyt med erstattede eksterne
  svar, dataminimering ved gjentatt innlogging, separate kontoer, CSRF, OAuth-state,
  profilvalidering og ugyldiggjøring av økt. Ingen migrasjoner mangler.
- TypeScript-kontroll, produksjonsbygg og 14 Playwright-tester består.
  Nettlesertestene isolerer API-svar og dekker mobil og desktop.
- Ekte lokal kjede fra Vite til Django og PostgreSQL er kontrollert i nettleser:
  helsesjekk, anonym økt, avvist POST uten CSRF og godkjent POST med CSRF.
  Innloggingssiden er visuelt kontrollert på mobil uten horisontal overløp.
- Docker manglet i arbeidsmiljøet. PostgreSQL og Chromium-biblioteker ble hentet
  til `/tmp` for kontrollene; Compose-filen er ikke kjørt her.
- Google-nøkler er nå lagt i lokal, Git-ignorert `.env`. Database, innloggingsside
  og videresending med riktig callback, `openid`, state og PKCE er kontrollert.
  Brukeren har bekreftet ekte Google-innlogging og retur til appen. Dette bekrefter
  ikke alene alle økt- og personvernkontrollene. GitHub er ikke konfigurert.

allauths kontroll `account.W001` er eksplisitt stilnet: den sammenligner
passordinnlogging med registreringsfelter selv om bare sosial innlogging er
aktivert. Ingen passord-, e-post- eller kontokoblingsruter er eksponert.

## Offentlig profil

«My profile» i sidemenyen åpner egen profil, for eksempel /hoglar.
På egen profil åpner tannhjulet «Account settings» /account med mus,
berøring eller tastatur. Andre besøkende ser ikke tannhjulet. Før
navnevalg går profilknappen direkte til /account. Forfatternavn og
«View public profile» i My account fører fortsatt til offentlig profil.
Bare eieren kan lagre, endre eller tømme en valgfri offentlig bio på opptil
280 tegn ren tekst. Den slettes med kontoen. Oppslag følger navnets
unikhetsregel. Ukjent, deaktivert eller navnløs bruker gir ingen profil.

- Vis antall synlige notater, aktive kartstjerner og bøker på hyllen.
  Lenker åpner /notes/hoglar, /easy-work/hoglar og /books/hoglar.
- Vis inntil tre festede notater, et interaktivt utsnitt av kartet og
  inntil tre bøker under lesing. Uten festede notater vises de nyeste.
- Profilkartet viser opptil 40 temaer og de synlige bokstjernene knyttet
  til disse. Hver bok vises én gang på lagret plass med linjer til temaene.
  Gylne bokstjerner åpner boksiden og påvirker ikke antall temaer eller
  bøker på hyllen. «Currently reading» følger fortsatt lesestatus.
- «Recent activity» viser fem nylig oppdaterte offentlige notater, egne
  stjerner og hylleoppføringer. Skjult innhold, privat øving, Todo og
  Habits inngår aldri. Ingen egen hendelseslogg lagres.
- Behold /hoglar/notes, /hoglar/books og /hoglar/easy-work som videresendinger.
  Gamle notatsøk på /hoglar skal fortsatt åpne riktig filtrert liste.
  Faste appadresser og innholds-ID-er har prioritet. Bruk /u/:id ved
  reserverte eller URL-uegnede navn, også under appenes egne adresser.

My account viser lenker til retningslinjer og eget skjult innhold.
Administratorrettigheter kontrolleres per forespørsel etter
[Spec 011](011-moderation.md). Offentlige profiler viser ingen rolle.
