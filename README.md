# openNote

[openNote](https://opennote.no) er en læringsportal med React, Django og PostgreSQL.
Notes, Easy Work og Books gir offentlige notater, kunnskapskart og bokhyller.
Todo og Habits er private. [Spesifikasjonene](docs/specs/) beskriver appene,
og [arkitekturen](docs/architecture.md) forklarer hvordan de henger sammen.
[Kvalitetskravene](docs/non-functional-requirements.md) samler mål og kontroller på tvers av modulene.
[Kodekartet](docs/code-map.md) viser hvor du finner kode og tester for hver modul.

## Kjør lokalt

Krever Node.js 20.19+ eller 22.12+, Python 3.13 og Docker med Compose
(eller en separat PostgreSQL 17-installasjon). Kommandoene er for Linux/macOS.

Første oppsett, fra prosjektroten:

```sh
python3 scripts/init_local.py
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
docker compose up -d --wait db
backend/.venv/bin/python backend/manage.py migrate
npm ci
```

Start backend i én terminal og frontend i en annen:

```sh
backend/.venv/bin/python backend/manage.py runserver 127.0.0.1:8000
```

```sh
npm run dev
```

Åpne http://127.0.0.1:5173. Vite videresender API og innlogging til backend.
Bruk samme vertsnavn gjennom hele OAuth-flyten; ikke bytt mellom localhost
og 127.0.0.1. API-status finnes på `/api/health/` gjennom Vite.

`.env` er ignorert av Git. Oppstartsskriptet lager tilfeldige lokale hemmeligheter
og overskriver aldri en eksisterende fil. Med separat PostgreSQL tilpasses
`POSTGRES_*` i `.env`; databasen og brukeren må opprettes på forhånd.
`docker compose stop` stopper databasen uten å fjerne data.

Ved separat PostgreSQL-oppsett, bruk UTF-8 og for eksempel `C.UTF-8`
som locale. Kjør denne spørringen i appens database før migrering. Begge
kolonnene skal vise `true`. Med locale `C` behandler brukernavnindeksen
«MÅNE» og «Måne» som ulike navn.

```sql
SELECT current_setting('server_encoding') = 'UTF8' AS utf8,
       lower('ÆØÅ') = 'æøå' AS norske_bokstaver;
```

## Google og GitHub lokalt

Vi begynner med Google. Følg [stegvis oppsett av lokal Google-innlogging](docs/google-login-local.md).

Registrer en Google OAuth-klient av typen webapplikasjon og en GitHub OAuth App.
Bruk separate leverandørapper/nøkler for lokal testing og senere produksjon.
Callback-adresser for lokal utvikling er:

- Google: `http://127.0.0.1:5173/accounts/google/login/callback/`
- GitHub: `http://127.0.0.1:5173/accounts/github/login/callback/`

GitHub Homepage URL og eventuell Google JavaScript origin settes til
`http://127.0.0.1:5173`. Fyll inn `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GITHUB_CLIENT_ID` og `GITHUB_CLIENT_SECRET` i `.env`, og start backend på nytt.
Behold Google-prosjektet i testmodus under lokal utvikling; se veiledningen over.
Nøklene skal aldri settes i `VITE_*` eller deles i chat/Git.

Appen ber om Google `openid` og ingen ekstra GitHub-scopes. Etter første
innlogging velger brukeren et brukernavn. Profilnavn og e-post importeres ikke.
Innlogging kan testes uten nøklene med backend-testene, som erstatter svarene
fra eksterne leverandører. Brukeren har bekreftet ekte Google-innlogging lokalt.

## Prøv appene

Kjør `backend/.venv/bin/python backend/manage.py migrate` etter oppdateringer.
Logg inn og velg brukernavn for å skrive.

- **Notes** støtter Markdown, matematikk, emner og kommentarer. Lagrede
  notater blir offentlige med én gang.
- **Easy Work** starter med et tomt kart. Opprett en stjerne med tittel,
  legg til teori og oppgaver senere eller lån en stjerne fra biblioteket.
- **Books** lar deg registrere bøker, følge lesingen og knytte bøker til
  notater og stjerner. Bokhyllen og kartet kan leses uten konto.
- **Todo** samler oppgaver og delmål. **Habits** viser vaner og historikk.
  Bare du kan se dine egne oppgaver og vaner.

### Stjerner og øving

Stjerneeditoren tilbyr [en nedlastbar JSON-mal](public/templates/star-v1.json).
Den inneholder `version: 1`, `title`, `theory` og `exercises` med `id`, `prompt`
og `answer`. Teori, oppgavetekst og fasit er Markdown. Bruk stabile, unike
oppgave-ID-er når du oppdaterer eksisterende innhold. I JSON må bakstreker
skrives dobbelt, for eksempel `\\int`, og linjeskift som `\n`. Import fyller
editoren; kontroller og lagre. Eksport bruker samme format og kan importeres igjen.

Bruk `$...$` for inline-matte og `$$` på separate linjer før og etter en formelblokk.
En stjerne viser én oppgave om gangen. «Complete and continue» registrerer
øvingen og gir stjernen og naboene lys i ditt kart. «Start new round»
bevarer antall fullføringer og siste tidspunkt.

## Kontroller

```sh
backend/.venv/bin/python backend/manage.py check
backend/.venv/bin/python backend/manage.py test accounts notes easywork moderation books habits todos
npm run build
npx playwright install chromium
npm run test:e2e
```

Bygget kjører TypeScript-kontroll og lager `dist/`. Nettlesertestene starter selv
en produksjonsforhåndsvisning på port 4173 og tester desktop og mobil.
`npm run typecheck` kjører bare typekontrollen.
Nettlesertestene isolerer API-svar for å teste grensesnittet. Backend-testene
kjører migrasjoner og innloggingsflyten mot en ekte PostgreSQL-testdatabase,
med simulerte eksterne OAuth-svar. Databasebrukeren trenger `CREATEDB` for testene;
brukeren i det lokale Compose-oppsettet har dette. Ikke gi appens produksjonsbruker
slike rettigheter.

På Linux kan Chromium også trenge systembiblioteker. Installer dem ved behov med
`npx playwright install-deps chromium` (krever administratortilgang).

## CI på GitHub

[CI-workflowen](.github/workflows/ci.yml) kjører ved push til `main` og pull
requests mot `main`. Under repositoryets **Actions → CI** vises to jobber:
**Frontend** (bygg og nettlesertester) og **Backend** (Django, migrasjoner og
PostgreSQL-tester). Kjøringen kan også startes manuelt når workflowen ligger
på standardgrenen. Ingen Google-/GitHub-nøkler må legges inn som Actions-secrets.

Ved feil: åpne den røde jobben og det feilede steget. Feilede nettlesertester
gir en nedlastbar rapport med spor og skjermbilder, oppbevart i sju dager.
Grønn status betyr at disse kontrollene består; appen blir ikke publisert.
GitHubs branch-regler må konfigureres separat dersom grønn CI skal være et
krav før fletting. Se [Spec 005](docs/specs/005-ci.md) for omfang og begrensninger.

Brukeren har bekreftet at CI fungerer etter push til GitHub. Serveroppsettet
har i tillegg en manuelt startet **Production check**; se driftsveiledningen under.

## Spesifikasjon og struktur

- [Arbeidsavtale for AI-agenter](AGENTS.md)
- [Oversikt over fagmappene](business/README.md)
- [Designarbeid med tilbakemeldinger fra bruk av appen](business/design/README.md)
- [Publiser en oppdatering av opennote.no fra driftsmappen](business/operations/README.md)
- [Spec 001: applikasjonsramme](docs/specs/001-app-shell.md)
- [Spec 002: Notater](docs/specs/002-notes.md)
- [Spec 003: innlogging og lokal backend](docs/specs/003-auth.md)
- [Spec 004: Easy Work](docs/specs/004-easy-work.md)
- [Spec 005: kontinuerlig integrasjon](docs/specs/005-ci.md)
- [Spec 006: forberedelse til serverdrift](docs/specs/006-production.md)
- [Spec 007: fagmapper og overordnet utviklingsarbeid](docs/specs/007-workspaces.md)
- [Utrulling, oppdatering og backup](docs/deployment.md)
- [Arkitektur og videre produktretning](docs/architecture.md)
- [ADR 001: innlogging og dataminimering (vedtatt)](docs/adr/001-innlogging-og-dataminimering.md)
- [ADR 002: eierskap og sletting av stjerner (vedtatt)](docs/adr/002-eierskap-og-sletting-av-stjerner.md)
- [ADR 003: backend, database og driftsretning (lokalt grunnlag implementert)](docs/adr/003-backend-database-og-drift.md)
- `src/app`: ruter og fast layout.
- `src/features`: separate funksjonsområder for notater, Easy Work og innlogging.
- `src/shared`: felles komponenter.
- `backend/config`: Django-oppsett og ruter.
- `backend/accounts`: brukermodell, innlogging, profildata og tester.
- `backend/notes`: notater, etiketter, kommentarer og koblinger til stjerner.
- `backend/easywork`: stjerner, kart, forbindelser og personlig øving.
- `backend/common`: felles API-validering og tilgangskontroll.

Vi jobber spec-anchored: oppdater forventet oppførsel i specen når vi avtaler
endringer, implementer, kontroller og evaluer resultatet.

Prosjektroten er det overordnede arbeidsområdet for utvikling. `business/`
samler faglige instrukser og vurderinger som kan bruke hele prosjektet som
grunnlag. Du kan arbeide fra en fagmappe eller be om det aktuelle fagfokuset her
i roten; [oversikten](business/README.md) forklarer begge arbeidsmåtene.

## Drift

Google-innlogging på opennote.no er bekreftet fra testnettverket.
Se [Spec 006](docs/specs/006-production.md) for aktiv versjon og status før
offentlig åpning. Publisering og gjenoppretting er beskrevet i
[driftsveiledningen](docs/deployment.md).

## Moderering

[Spec 011](docs/specs/011-moderation.md) beskriver rapporter og skjuling.
Kjør migrasjonene ved oppdatering. Sett `OPENNOTE_ADMIN_ID` til bekreftet
intern UUID for operatørens konto i det aktuelle miljøets `.env` eller
`.env.production`. Innlogget bruker finner sin egen ID i `user.id` fra
`/api/auth/session/`. Ikke kopier hele øktsvaret. Start backend med den
nye konfigurasjonen og last siden på nytt. Tom verdi gir ingen administrator.
Kontroller /admin med både administrator og vanlig konto. Køen må sjekkes
manuelt. Den sender ingen varsler.

## Lokale ytelsesmålinger

Kjør fra prosjektroten etter installasjon av avhengigheter. Begge målinger
bruker syntetiske data. Kjør dem hver for seg på en ellers ledig maskin.

```sh
backend/.venv/bin/python scripts/measure_api.py
npm run build
node scripts/measure_ui.mjs
```

API-testen krever Linux, PostgreSQL 17 med `initdb` og `pg_ctl` i PATH og
en vanlig bruker uten root. Den starter og fjerner en egen database og
Gunicorn med private Unix-sokler. Beregn litt over to minutter. UI-testen
bruker Playwright Chromium og port 4281 på loopback. Den måler også
appbytte med simulert innlogging og 100 ms forsinkelse. Les
[målemetoden og resultatene](business/review/ytelse-og-minne.md) før sammenligning.
