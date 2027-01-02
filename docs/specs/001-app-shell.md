# Spec 001 — Applikasjonsramme og startside

Status: Implementert applikasjonsramme. Innlogging følger nå Spec 003;
Notater, Easy Work, Todo, Habits og Books følger Spec 002, 004, 008, 009 og 010.

## Formål

En klikkbar prototype av en læringsportal med **Notater**, **Easy Work**, **Todo**, **Habits** og **Books**.
Rammen gjør det mulig å vurdere utseende, navigasjon og plassbruk mens
funksjonene bygges gradvis.

## Utseende og oppførsel

Sidemenyen bruker engelske navn, inkludert «Notes».
Easy Work bruker også engelsk i kartet, stjerneeditoren og øvingen.

- Fast, vertikal venstremeny og ett stort arbeidsområde til høyre.
- Mørk, EVE-inspirert stil: mørke flater, tynne panelkanter og diskrete lysende
  aksenter. Ingen flyttbare eller skalerbare vinduer.
- Startsiden viser **openNote**, sentrert vannrett og loddrett i arbeidsområdet.
  En diskret pil med «Explore openNote» nederst leder til guiden. Ingen app er valgt.
- Man kan rulle fritt gjennom Notes, Easy Work, Books, Todo og Habits,
  følge pilene eller åpne en app. Sidemenyen beholder vanlig funksjon.
  Grafen bruker samme visning som Notes. Kart, bokhylle, oppgaver og vaner
  har interaktive eksempler uten appdata eller lagring. Nederst finnes
  vei til innlogging eller nytt notat og tilbake til toppen.
- Når musepekeren beveges over openNote, lysner teksten lokalt rundt pekeren med
  en svak cyan glød. Effekten forsvinner når pekeren forlater teksten. På
  berøringsskjermer vises teksten med streken, uten pekereffekten.
- Menyen er 56 px bred og viser bare ikoner på både desktop og mobil. Valgt app
  markeres. Dette gjelder også startsiden og inn-/utlogging.
- På stjernekartet i Easy Work fortsetter himmelbakgrunnen bak menyen.
  En svak skillelinje og markeringen av valgt app holder ikonene tydelige.
- Kontrollene har tilgjengelige navn. Ved musepeker eller tastaturfokus vises
  navnet i en liten etikett til høyre for ikonet, over arbeidsområdet. Etiketten
  forsvinner når peker/fokus flyttes bort. Menyen utvides ikke og innholdet flyttes ikke.
- **Sign in** viser en pil inn mot en person. **Sign out** viser en pil ut av en dør.
- **Sign in** ligger nederst når brukeren er utlogget. **Sign out** vises på samme
  plass når brukeren er innlogget, med **My profile** rett over.
  Profilikonet åpner egen profil. Før brukernavn er valgt, åpner det
  **My account** med navnevalg.
  På lave skjermer komprimeres menyen for å holde kontoknappene tilgjengelige.
- Appbytte oppdaterer URL og arbeidsområde uten full sideinnlasting. Menyen blir
  stående. Lange sider ruller i arbeidsområdet uten å flytte menyen.
- Ved kort pekerhvile, tastaturfokus eller trykk på et appikon kan
  nettleseren hente appkoden. Ingen appdata hentes før navigasjon.
- Ved retur innen 15 sekunder kan den ufiltrerte notatlisten, eget kart
  uten øvingslys og første side av «Reading» på egen bokhylle vises mens
  nye data hentes. Kopiene brukes bare i den åpne fanen. Lagring og
  utlogging tømmer dem. Todo og Habits hentes alltid på nytt.
- Logoen øverst i menyen gir en vei tilbake til startsiden.

## Sider og tekniske rammer

React, TypeScript og Vite, med React Router for navigasjon. Separat Django-backend
og PostgreSQL brukes nå for kontoer og økter, beskrevet i [Spec 003](003-auth.md).

| URL | Innhold |
| --- | --- |
| `/` | openNote med rullbar introduksjon. |
| `/notes` | Notatoversikt, søk og temafiltrering etter Spec 002. |
| `/:brukernavn` | Offentlig profil med bio, notater, kart, bøker og siste aktivitet etter Spec 003. |
| `/easy-work` | Stjernekart og offentlig stjernebibliotek etter Spec 004. |
| `/books` og undersider | Offentlige bokhyller, bøker og lesere etter Spec 010. |
| `/habits` og `/habits/:id` | Private vaner og statistikk etter Spec 009. |
| `/todo` | Privat oppgaveliste eller lenke til innlogging etter Spec 008. |
| `/login` | Google/GitHub-innlogging, navnevalg og feiltilstander etter Spec 003. |
| `/account` | My account, tilgjengelig via tannhjulet på egen profil eller direkte fra menyen før navnevalg. |
| `/privacy` | Offentlig personverninformasjon på engelsk etter Spec 003. |
| `/guidelines` og `/admin` | Offentlige retningslinjer og adminoversikt, moderering og systemstatus etter Spec 011 og 012. |
| Ukjent URL | «Siden finnes ikke» i arbeidsområdet med lenke til startsiden. |

- Serverøkten avgjør om menyen viser Sign in eller Sign out.
- Vellykket utlogging avslutter serverøkten og sender brukeren til `/`.
  Ved feil beholdes menytilstanden og brukeren får en feilmelding.
- Gyldig innlogging bevares ved full sideinnlasting. Alle sider kan fortsatt
  åpnes uten innlogging. Endringer i kontoer kontrolleres av backend.
- Direkte lenker og nettleserens frem- og tilbakeknapper fungerer. Hosting må sende
  frontendruter til `index.html`.
- Felles layout, sideinnhold og innlogging holdes adskilt. Notater,
  Easy Work, Todo, Habits og Books har egne funksjonsmapper.

## Akseptansekriterier

1. `/` viser venstremenyen og openNote sentrert i høyrepanelet, med en diskret
   understrek og lokal lysning som følger musepekeren over teksten.
   «Explore openNote» er synlig på mobil og desktop. Tastatur og berøring
   fører til guiden, som også kan brukes med redusert bevegelse.
   Eksemplene endrer ingen ekte data og appene åpnes uten full sidelasting.
2. Appvalg viser riktig appside, URL og aktiv markering uten full sideinnlasting.
3. Direkte URL-er, oppfriskning og frem/tilbake viser riktig side.
4. Inn-/utlogging følger Spec 003; oppfriskning gjenoppretter tilstanden fra serveren.
5. Ikonmenyen er 56 px bred på desktop og mobil, uten horisontal rulling ved
   360 px. Navn vises ved peker/fokus uten å flytte arbeidsområdet.
6. Navigasjonen kan brukes med tastatur og har synlig fokus. Tekst og kontroller har lesbar kontrast.
7. Ukjente URL-er viser feilsiden innenfor den samme rammen.
8. Typekontroll og produksjonsbygg passerer. Navigasjon og innloggingsgrensesnitt
   kontrolleres med nettlesertester; utseendet vurderes på mobil og desktop.
9. Fokus på et appikon starter ingen dataforespørsel til appen.
   Et nytt svar erstatter forhåndsvisningen. Ved feil fjernes den og
   brukeren får mulighet til å prøve igjen.

## Avgrensning og designvalg

Notatredigering, kommentarer, filtrering, import og kunnskapskart beskrives
i egne spesifikasjoner og vises innenfor denne rammen. Kontoer og serverøkter er innført separat i Spec 003.

Utgangspunktet er nesten svart bakgrunn, mørkegrå paneler, lys tekst, dempet cyan,
systemfont og 56 px venstremeny på både desktop og mobil. Innholdets avstander
tilpasses under 640 px. Disse verdiene kan justeres etter visuell evaluering.

Vi jobber spec-anchored: avklar ønsket oppførsel, oppdater specen, implementer,
kontroller og evaluer. Avtalte endringer i oppførsel skal følges av endringer i
specen og relevante tester. Nye funksjonsområder får egne spesifikasjoner.

## Verifikasjon av første implementasjon

- TypeScript-kontroll og produksjonsbygg bestått.
- Åtte Playwright-tester bestått: fire scenarier på både 1440 × 900 og 360 × 800.
- Startside og plassholderside visuelt kontrollert med skjermbilder.
- Testmiljøets manglende Chromium-biblioteker ble hentet til `/tmp` og lastet via
  `LD_LIBRARY_PATH`; ingen endring av systeminstallasjonen eller appens kjøremiljø.
- Brukeren har godkjent den visuelle retningen. Understrek og lokal pekerglød
  er lagt til som første lille justering.
