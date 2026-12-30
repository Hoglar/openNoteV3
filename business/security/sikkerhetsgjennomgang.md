# Sikkerhetsgjennomgang av openNote

29.12.2026 · Git `401bbdd` · Forslag til videre arbeid

**Sikre dekrypteringsnøkkelen og følg opp ekstern backup.** Det er dokumentert at gjenoppretting har virket, men vi kjenner ikke alderen på siste kopi utenfor serveren.

Vurderingen dekker versjonert kode, tester og driftsbeskrivelser. Produksjon, Google-kontoer og hemmeligheter er ikke undersøkt. Prioritetene angir foreslått arbeidsrekkefølge.

## Oppfølging 30.12.2026

Kontosletting med nytt kontovalg er publisert i `16c8a98`. Brukeren meldte at Google-kontrollen så ut til å virke frem til avbrudd.

De tolv [Dependabot-varslene](https://github.com/Hoglar/openNoteV3/security/dependabot) gjaldt fem pakker. Versjonene i prosjektet er oppdatert etter GitHubs oppgitte rettelser.

| Pakke | Før → etter | Bruk |
| --- | --- | --- |
| [Django](https://docs.djangoproject.com/en/5.2/releases/5.2.20/) | 5.2.19 → 5.2.20 | Backend, sju varsler inkludert ett kritisk |
| [Vite](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) | 7.3.7 → 7.3.8 | Utvikling og bygg, ett kritisk varsel |
| React Router | 7.18.4 → 7.18.8 | Navigasjon, to varsler |
| KaTeX | 0.16.47 → 0.18.2 | Matematikk i Markdown |
| parse5 | 8.1.0 → 8.1.1 | Indirekte via rehype-katex |

I tillegg varslet npm om [semver](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) i byggeverktøyene. Etter oppdatering fra 6.3.1 til 6.3.2 ga `npm audit` ingen funn. Varslene gjelder pakkeversjoner. Gjennomgangen fastslår ikke om feilene kunne utnyttes i openNote.

En midlertidig `overrides` i package.json gjør at rehype-katex og micromark-extension-math også bruker prosjektets KaTeX. Fjern den når begge støtter oppdatert versjon direkte. Kontroller med `npm ls katex` og nettlesertestene for Notes og Easy Work.

[Gjenopprettingsprøven](../../docs/deployment.md#manuell-nedlasting) av kopien fra 29. desember bestod med originalnøkkelen. Publiseringskontrollen bekreftet at begge fristene er oppfylt. En separat, testet nøkkelkopi gjenstår.

## Oppfølging 29.12.2026

- **Backup** · Ny kryptert kopi hentet til utviklingsmaskinen. [Publiseringsvarsel og nøkkelrutine](../../docs/deployment.md#kontroll-ved-publisering) er klare. Etter avtale kommer påminnelsen bare ved publisering eller forhåndsvisning. Nøkkelrutinen er prøvd med syntetisk nøkkel. Separat kopi av den virkelige nøkkelen og gjenopprettingsprøve av den nye dumpen gjenstår.
- **Kontosletting** · [Lokal kontroll](../../backend/accounts/deletion.py) krever nytt OAuth-svar fra samme konto og separat bekreftelse innen fem minutter. [Google](https://developers.google.com/identity/protocols/oauth2/web-server) og [GitHub](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) støtter kontovalg. En åpen leverandørøkt kan fortsatt brukes uten nytt passord. Ekte leverandørflyt og utrulling gjenstår.
- **Avhengigheter** · Dependabot-varsler aktivert og kontrollert via GitHub API (HTTP 204). GitHubs avhengighetsgraf leser begge filene. Ukentlig oppfølging ligger i driftsveiledningen. Personlig levering av varsler er ikke testet.

Etter endringene besto produksjonsbygget, 96 backend-tester, 134 nettlesertester og fire tester av backupvarsel og oppbevaring. Resten av rapporten beskriver utgangspunktet i `401bbdd`.

## Kontroller i koden

| Område og spec | Hva som beskytter dataene | Kontrollgrunnlag |
| --- | --- | --- |
| Private data · 008, 009 | API-et avgrenser oppgaver og vaner til innlogget eier. | [Todo](../../backend/todos/views.py#L68), [Habits](../../backend/habits/views.py#L76) og eierskapstestene i [Todo](../../backend/todos/tests.py) og [Habits](../../backend/habits/tests.py) |
| Bøker og moderering · 010–012 | Aktiv konto må ha konfigurert intern administrator-ID for å redigere felles bokdata. Katalogen kontrollerer koblinger før sletting. | [Rollesjekk](../../backend/moderation/permissions.py), [katalog](../../backend/books/catalogue.py), [tester av roller og sletting](../../backend/books/tests.py#L208), [modereringstester](../../backend/moderation/tests.py) |
| Notes og Easy Work · 002, 004 | Felles Markdown-visning hopper over rå HTML, blokkerer bilder og begrenser KaTeX. | [Visningskode](../../src/shared/MarkdownRenderer.tsx#L10), [nettlesertest av Markdown](../../tests/content/notes.spec.ts) |
| Innlogging og drift · 003, 006 | Økter ligger i databasen. Produksjon krever HTTPS for økt- og CSRF-informasjonskapsler. Allauth lagrer ikke leverandørtokens. Bare webtjenesten publiserer porter. | [Django](../../backend/config/settings.py#L63), [Compose](../../compose.production.yaml), [Caddy](../../deploy/Caddyfile), [driftstest](../../scripts/production-smoke.py) |

## Verifisert lokalt

- Alle 94 Django-tester besto mot en isolert PostgreSQL-database med syntetiske data.
- 12 utvalgte Playwright-tester besto på mobil og desktop med simulert API. De dekket blant annet Markdown, anonym lesing og moderering.
- [Djangos produksjonssjekk](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/) med testverdier ga ingen aktive varsler. [Innstillingene](../../backend/config/settings.py#L90) demper tre varsler om sosial innlogging og HSTS.

Kontrollene bekrefter ikke hvordan den kjørende serveren er konfigurert.

## Foreslåtte tiltak

### 1. Høy prioritet · Følg opp eksterne sikkerhetskopier

[Spec 006](../../docs/specs/006-production.md#L16) beskriver daglig backup på VPS-en og manuell nedlasting. Hvis hele VPS-en går tapt, kan alle endringer siden siste nedlasting gå tapt. [Status for lokal backup](../../docs/specs/006-production.md#L165) sier ingenting om den eksterne kopien.

[Driftsloggen](../../docs/deployment.md#L294) beskriver vellykket gjenoppretting fra Parrot 16. desember. En separat kopi av dekrypteringsnøkkelen gjensto. Hvis eneste nøkkel går tapt, blir de krypterte kopiene ubrukelige. Avklar med drift om nøkkelen er sikret siden sist. Se [NCSCs råd om gjenoppretting](https://www.ncsc.gov.uk/collection/disruptive-cyber-attacks/preparing/3-prepare-technical-recovery).

**Ferdig når** en separat, beskyttet nøkkelkopi er testet, driftsansvarlig får beskjed hvis ekstern kopi mangler eller er eldre enn sju dager, og har dokumentert en månedlig prøve med [gjenoppretting](../../scripts/restore-check.sh) i et isolert miljø. Start med en kalenderpåminnelse og kontroll av dato. Bruk syntetiske data for å teste rutinen.

### 2. Middels prioritet · Bekreft identitet på nytt ved kontosletting

[Slettefunksjonen](../../backend/accounts/views.py#L58) sjekker at bekreftelsen gjelder riktig konto. En person med tilgang til en allerede innlogget nettleser kan likevel bekrefte sletting uten ny identitetskontroll. [OWASP anbefaler ny autentisering ved sensitive handlinger](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#require-re-authentication-for-sensitive-features).

**Ferdig når** serveren krever fersk autentisering av samme identitet før sletting. Test avbrudd, kontobytte, utløpt bekreftelse og vellykket sletting. Behold CSRF-kontrollen. Avklar først hva innloggingsleverandøren kan bekrefte.

### 3. Middels prioritet · Avklar hvem som følger opp avhengigheter

[Arbeidsflytene](../../.github/workflows) viser ingen periodisk kontroll av avhengigheter. En lesesjekk av [GitHubs varslingsstatus](https://docs.github.com/en/rest/repos/repos#check-if-vulnerability-alerts-are-enabled-for-a-repository) ga HTTP 404. Aktivering er dermed ikke bekreftet. Kontroller tilgang og innstillingene for Dependabot i GitHub. Uten oppfølging kan sikkerhetsoppdateringer bli liggende når det er stille i prosjektet.

**Ferdig når** eieren har verifisert varsling for [Python](../../backend/requirements.txt) og [JavaScript](../../package-lock.json), og dokumentert ukentlig gjennomgang og håndtering av hastevarsler. Se [OWASP om overvåking av avhengigheter](https://cheatsheetseries.owasp.org/cheatsheets/Software_Supply_Chain_Security_Cheat_Sheet.html).
