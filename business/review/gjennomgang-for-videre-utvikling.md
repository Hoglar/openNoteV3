# Gjennomgang før videre utvikling

Vurdert 7. desember 2026 i arbeidskopien med HEAD `464cf3f`, inkludert lokale dokumentasjonsendringer. Gjennomgangen dekker mappestrukturen og utvalgte flyter for notater, stjerner og brukernavn.

## Easy Work 27. desember 2026

Arbeidskopi med HEAD `1f32efc` og lokale endringer. Gjennomgangen gjelder
utkast, kart og øving i [spec 004, kriterium 4, 16 og 17](../../docs/specs/004-easy-work.md#akseptansekriterier).

1. **Høy alvorlighet – et sent lagringssvar kan slette et nyere utkast.**
   Start lagring av stjerne A, gå til kartet via sidemenyen og bekreft at du
   vil forlate siden. Skriv så stjerne B i «New star» før svaret for A kommer.
   Da A fikk svar, ble B slettet fra fanelagringen selv om jeg avviste den
   nye forespørselen om å forlate siden. Ved omlasting var tittelen tom.
   Begge skjemaene bruker samme nøkkel. La bare den aktive editoren rydde
   sitt eget utkast og navigere etter lagring.
   [Lagringssvar](../../src/features/easy-work/StarEditor.tsx#L106) · [Utkastnøkkel](../../src/shared/starDrafts.ts#L11)
2. **Middels alvorlighet – trykk på en stjerne kan velge naboen på mobil.**
   Ved 360 piksler og 100 % zoom valgte et trykk midt på «Integrasjon»
   i stedet «Fourier-rekker». Punktene lå på (40, 50) og (46, 50) i prosent,
   en tillatt plassering med 18,2 piksler mellom sentrene på skjermen.
   Treffområdene er 44 piksler brede. Velg nærmeste punkt ved overlapp
   og test begge punktene med berøring. Samme plassering fungerte på desktop.
   [Plassering](../../backend/easywork/services.py#L33) · [Treffområde](../../src/styles.css#L311) · [Valg](../../src/features/easy-work/EasyWorkPage.tsx#L115)
3. **Middels alvorlighet – «Try again» kan røpe neste fasit.**
   Ved feil under henting av fremdrift kunne jeg åpne fasiten til oppgave 1.
   Etter nytt forsøk viste serverens svar at oppgave 1 var fullført.
   Appen gikk til oppgave 2 med fasiten åpen. Knytt synlig fasit til
   oppgavens ID slik at også automatiske bytter skjuler den.
   [Valg av oppgave](../../src/features/easy-work/StarDetail.tsx#L62) · [Fasit](../../src/features/easy-work/StarDetail.tsx#L84)

TypeScript, produksjonsbygg og alle 78 eksisterende Playwright-kjøringer besto.
Tre ekstra scenarier i en midlertidig kopi ga fem avvik på seks kjøringer.
Funn 1 og 3 ble gjenskapt ved både 360 og 1440 piksler. Alle nettleserkontroller
brukte Chromium og simulerte API-svar. Backend og produksjon ble ikke kjørt.
Legg scenariene inn som faste tester ved retting.

**Oppfølging 27. desember 2026.** Alle tre funn er rettet lokalt.
Et sent lagringssvar sjekker at samme skjema fremdeles er aktivt.
Ved overlapp velges nærmeste stjerne, og fasit følger oppgavens ID.
De faste regresjonstestene for [stjerneredigering](../../tests/content/star-editor.spec.ts) og [kart og øving](../../tests/content/star-map.spec.ts) gjenskapte
fem avvik på seks kjøringer før retting. Etter retting besto TypeScript,
produksjonsbygg og alle 84 Playwright-kjøringer med simulerte API-svar
i Chromium ved 360 og 1440 piksler. Produksjon ble ikke endret.

## Ny gjennomgang 16. desember 2026

Arbeidskopi med HEAD `d09687a`. Produksjonsbygget bestod.

**Oppfølging 16. desember.** Funn 1 er rettet lokalt. Nettlesertesten bekrefter
på mobil og desktop at Enter beholder utkastet i søket og publiserer fra
«Publish note». For funn 2 bestod en separat engangstest med begrenset approlle
fra Parrot-kopien. Den faste gjenopprettingstesten bruker fortsatt administratorrollen.

1. **Rett før offentlig åpning.** Enter i «Search stars» sendte én
   publiseringsforespørsel med et ferdig utfylt notatutkast, både ved 360 og
   1440 piksler i Chromium med simulert API. Søkefeltet ligger i
   notatskjemaet. La Enter i søkefeltet beholde utkastet og legg dette til
   nettlesertesten for utilsiktet publisering. [Stjernesøk](../../src/features/notes/StarPicker.tsx#L12) og [notatskjema](../../src/features/notes/NotesPage.tsx#L72).
2. **Prøv ved første eksterne backup.** Gjenopprettingstesten laster arkivet
   inn som `postgres` og teller rader som samme rolle. Den kan bestå selv om
   appbrukeren mangler tilgang til de gjenopprettede tabellene. Prøv også
   lesing og skriving med appens begrensede rolle i testdatabasen. Dette
   funnet bygger på lesing av [testskriptet](../../scripts/restore-check.sh#L30).
3. **Ta ved vekst i kartene.** Den genererte SQL-spørringen for kartoversikten
   henter full teori og alle oppgaver for hver stjerne. API-et bruker bare
   oppgavene til å telle dem. Hent oppsummeringsfeltene og tell oppgavene
   i databasen. Mål med et fylt kart før og etter. Produksjonslast er ikke målt.
   [Kartoppslag](../../backend/easywork/views.py#L102) og [oppsummering](../../backend/easywork/serializers.py#L50).

## Prioriterte funn

**Oppfølging 15. desember 2026.** Funn 1 og 2 er rettet i arbeidskopien.
Nettlesertestene bekrefter at nytt stjernesøk bevarer notatutkastet og sender
null publiseringsforespørsler. Både importen og API-et godtok 150 000 byte og
avviste 150 001 byte med norske tegn i oppgavelisten.

For funn 3 er [databasekontrollen](../../README.md#kjør-lokalt) dokumentert og
prøvd med PostgreSQL 17. Kontrollen for norske bokstaver bestod med
`C.UTF-8` og avdekket avviket med `C`. Produksjonsdatabasens locale er
fortsatt uverifisert. `WorkHeader` er flyttet til en egen fil, og rotens
README peker til gjeldende driftsstatus. Produksjonsbygget, 33 backendtester
og 32 nettlesertester bestod etter rettingene.

1. **Høy alvorlighet – nytt forsøk på stjernesøk kan publisere et notat.** Når en innlogget bruker har fylt ut tittel og tekst og stjernesøket feiler, ligger «Try again» inne i notatskjemaet. Knappen mangler `type="button"`. På både mobil og desktop sendte klikket `POST /api/notes/` og åpnet det lagrede notatet i en nettlesertest med simulert API. Spec 002 legger publisering til «Publish note». Sett eksplisitt knappetype i `Feedback` og legg til en test som krever at søket gjentas, teksten beholdes og ingen lagringsforespørsel sendes. [Knapp, linje 78](../../src/shared/Content.tsx#L78) · [Stjernesøk, linje 12](../../src/features/notes/StarPicker.tsx#L12) · [Publiseringsskjema, linje 72](../../src/features/notes/NotesPage.tsx#L72) · [Spec 002](../../docs/specs/002-notes.md)
2. **Middels alvorlighet – stjerneimporten godtar oppgaver som er for store til å lagres.** En fil med 16 oppgaver à 9 500 ASCII-tegn i oppgaveteksten passerte importfunksjonen. Den samme oppgavelisten ble avvist av backendens serializer ved grensen på 150 kB. Brukeren får dermed beskjed om vellykket import og må forkorte innholdet ved lagring. Bruk samme beregningsregel ved import og lagring, også for ikke-ASCII-tegn. Test et tilfelle på hver side av grensen. [Import, linje 18](../../src/features/easy-work/StarEditor.tsx#L18) · [Backendvalidering, linje 25](../../backend/easywork/serializers.py#L25) · [Spec 004](../../docs/specs/004-easy-work.md)
3. **Middels alvorlighet ved alternativt databaseoppsett – brukernavn kan få en dublett.** I en tom PostgreSQL 17.11-database med UTF-8-koding og locale `C` godtok profil-API-et en variant av «Månestjerne» med stor Å. Den eksisterende testen forventer avvisning. Det samme testsettet besto med `C.UTF-8`. Den unike indeksen bruker databasens `lower()`. Dokumenter og verifiser hvilken locale prosjektet støtter ved separat databaseoppsett. Produksjonsdatabasens innstilling er ikke kontrollert. [Indeks, linje 28](../../backend/accounts/models.py#L28) · [Eksisterende test, linje 128](../../backend/accounts/tests/test_auth.py#L128) · [Spec 003](../../docs/specs/003-auth.md)

## Mappestruktur og arkitektur

Behold hovedinndelingen. Det er lett å følge en notatendring fra `src/features/notes` til `backend/notes`, og `backend/easywork` eier kart og øving. Fagmappene har egne mandater og peker tilbake til felles specs. To små grep vil gjøre prosjektet lettere å orientere seg i. [Arkitekturbeskrivelsen](../../docs/architecture.md)

- Flytt `WorkHeader` til en egen fil i `src/features/easy-work` neste gang disse komponentene endres. I dag importerer rutefilen detaljsiden og editoren, og begge importerer overskriften tilbake fra rutefilen. Dette gir en sirkulær import for å dele én presentasjonskomponent. Bygget består. [Rutefil, linje 8](../../src/features/easy-work/EasyWorkPage.tsx#L8) · [Detaljside, linje 7](../../src/features/easy-work/StarDetail.tsx#L7) · [Editor, linje 7](../../src/features/easy-work/StarEditor.tsx#L7)
- Kort ned driftsstatusen i rotens README og lenk til Spec 006. README sier både at produksjonsinnlogging gjenstår og at ingen server er valgt. Spec 006 registrerer publisering og bekreftet Google-innlogging for testnettverket. [Innlogging, linje 63](../../README.md#L63) · [Hosting, linje 166](../../README.md#L166) · [Spec 006](../../docs/specs/006-production.md)

## Utførte kontroller

Produksjonsbygg med TypeScript-kontroll besto. Alle 28 eksisterende Playwright-kjøringer besto på mobil og desktop med simulerte API-svar. To ekstra kjøringer i en midlertidig kopi bekreftet publiseringsfeilen. Importfunksjonen og backendens serializer ble prøvd separat med samme oppgavedata. Django-systemkontrollen besto. På to isolerte PostgreSQL-instanser besto henholdsvis 31 av 32 backend-tester med `C` og 32 av 32 med `C.UTF-8`. Ekte OAuth og produksjonsdrift lå utenfor gjennomgangen.
