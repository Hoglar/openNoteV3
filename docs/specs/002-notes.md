# Spec 002 — Notater

Status: Publisert på opennote.no. Innlogging følger Spec 003.

## Formål

Brukerne skal kunne skrive læringsnotater, lese hverandres notater, kommentere
og finne innhold etter tema.

## Avklart oppførsel

- Grensesnittet for notater er på engelsk. Brukernes
  innhold beholder sitt språk. I utviklingsvisningen kan man lese et engelsk
  eksempelnotat uten konto.

- Notater skrives direkte i Markdown, med forhåndsvisning av det formaterte
  innholdet. Brukeren kan skrive selv eller lime inn Markdown laget utenfor appen.
- Ved oppretting og redigering av notater starter store skjermer med skrivefelt
  og forhåndsvisning side om side. «Hide preview» gir skrivefeltet hele
  bredden. Skrivefeltet bruker minst halve skjermhøyden i begge visninger
  og vokser med teksten der nettleseren støtter det. Høyden kan justeres
  manuelt. «Show preview» åpner delt visning igjen.
  På mobil bytter brukeren mellom «Write» og «Preview». Den synlige
  forhåndsvisningen kan vente en kort skrivepause før formatering. Notatlisten og
  skjult forhåndsvisning skal ikke kreve lasting av Markdown og KaTeX.
  Hvis formateringsmodulen ikke kan lastes, vises kildeteksten og
  brukeren kan fortsette å skrive.
- Under lagring er skjemaet for notat eller kommentar låst. Ved feil kan
  brukeren fortsette med teksten intakt. Et sent svar fra en forlatt
  editor skal ikke navigere bort fra den nye siden.
- Visningen støtter overskrifter, fet og kursiv tekst, lister, lenker, kodeblokker
  og matematikkformler med LaTeX-syntaks.
- Verktøylinjen setter inn fet eller kursiv tekst, overskrift, liste, kode,
  LaTeX og graf ved markøren eller rundt markert tekst. «?» åpner en
  jukselapp med eksempler. Innsatte eksempler kan redigeres direkte.
- En kodeblokk merket `graph` tegner opptil fire funksjoner av x, én per
  linje, fra −2π til 2π i radianer. Bruk tall, x, pi, e, parenteser,
  +, − (vanlig bindestrek), *, /, ^ og sin, cos, tan, sqrt, abs, exp eller ln.
  Grafen er en tilnærming. Inntil seks blokker per felt tegnes, resten vises
  som kode. Hver funksjon kan ha inntil 160 tegn. Ugyldig uttrykk gir
  forklaring med kildetekst. «Copy Markdown» beholder hele blokken.
- Innholdet er tekstbasert, inkludert kode og matematikk, uten
  bilder eller vedlegg. Dette gjelder både notater og kommentarer.
- Matematikk skal vises tydelig både inne i tekst med `$...$` og på egne linjer
  med `$$...$$`. Brøker, potenser, indekser, greske bokstaver, integraler,
  summer og likninger over flere linjer skal støttes i forhåndsvisning og lesing.
- Alle kan lese notater og kommentarer uten konto. Innlogging kreves for å
  opprette innhold og kommentere. Bare eieren kan endre eller slette eget innhold.
- Nye notater publiseres med «Publish note», og endringer lagres med «Save changes». Når lagringen lykkes, er notatet
  offentlig tilgjengelig. Det finnes ingen privat utkaststatus eller eget
  publiseringssteg.
- Eieren kan åpne et lagret notat, redigere det og lagre på nytt. Andre ser
  den sist lagrede versjonen frem til endringene er lagret.
- Kommentarer og filtrering etter tema inngår i første funksjonelle notatversjon.
- Et notat kan ha flere temaetiketter, for eksempel `matematikk`, `Fourier`
  og `integrasjon`. Notater er ikke begrenset til én kategori eller mappe.
- Notatoversikten viser som standard en tavle med små kort fra venstre mot høyre.
  Høyden varierer med innhold og utdragslengde. Hvert notat beholder sin
  fargetone i den mørke paletten ved søk og ny innlasting.
- Kortet viser tittel, kort tekstutdrag, klikkbare temaer og en bunnlinje
  med forfatter, oppdateringsdato og antall visninger.
- Både fellesoversikten og forfatterlisten kan veksle mellom kort og
  kompakt liste. Listen viser tittel, temaer, forfatter, oppdateringsdato
  og visningstall uten tekstutdrag. Tittelen får opptil to linjer.
  På smale skjermer brytes raden over flere linjer.
- Notatoversikten skal ha tekstsøk og filtrering etter temaetiketter. Et valg
  av en etikett gir tilgang til notater med dette temaet. Søk og temafilter
  skal kunne brukes sammen.
- Temaetikettene fungerer uavhengig av stjerner. Kobling til en stjerne er
  valgfri, og det skal være mulig å skrive og organisere notater uten et kart.
- Notater skal kunne kobles til stjerner i Easy Work. For eksempel kan et
  refleksjonsnotat om Fourier-rekker knyttes til Fourier-stjernen. Notatet kan kobles til inntil ti delte stjerner. Koblingen peker på
  originalinnholdet, uavhengig av hvilke kart stjernen ligger i.

På lesesiden samles tittel, forfatter, emner, tekst og handlinger i et
avgrenset panel med lysere bakgrunn. «Edit note» har samme knappestil som
«Copy Markdown». Kommentarer ligger utenfor panelet.

- Et notat kan knyttes til én bok fra Books. «+ Note» åpner vanlig editor
  med boka valgt. Eieren kan også velge eller fjerne boka i editoren for
  eksisterende notater. Lenken går begge veier og kan kombineres med stjerner.

## Kommentarer

- «Add comment» åpner skrivefeltet. Eksisterende kommentarer er synlige
  uavhengig av skrivefeltet. Ved publisering lukkes feltet. Avbryt med
  ulagret tekst krever bekreftelse.

- Kommentarene vises i én flat liste under notatet, med forfatterens navn og
  tidspunkt. Svartråder inngår ikke i første versjon.
- Kommentarer skrives i Markdown og vises formatert, med støtte for kode og
  matematikkformler som i notatene.
- Hver kommentar har «Copy Markdown», som kopierer den opprinnelige teksten
  med formateringstegn, kode og formelsyntaks bevart.
- Innloggede brukere kan legge til kommentarer. Forfatteren kan redigere og
  slette sine egne kommentarer. Alle kan lese og kopiere synlige kommentarer.

Skjulte bøker vises ikke i notater og kan ikke velges. Redigering av
notatteksten bevarer en skjult bokkobling frem til gjenoppretting.

## Akseptansekriterier

1. Markdown-tekst vises formatert i forhåndsvisningen, inkludert kode og matte.
   Grafeksempelet tegnes likt før og etter lagring. Ugyldig graf påvirker ikke
   resten av teksten. Verktøy og hjelp fungerer på mobil og med tastatur.
2. Ett Enter mellom to tekstlinjer i notatet gir synlig linjeskift både
   i forhåndsvisningen og ved lesing. En tom linje skiller avsnitt.
3. Bytte av editorvisning bevarer ulagret Markdown på både stor skjerm og mobil.
   Forhåndsvisningen viser den gjeldende teksten når den åpnes igjen.
4. Ved senere redigering er den opprinnelige Markdown-teksten tilgjengelig.
5. Et notat kan merkes med flere temaetiketter og finnes via hver av dem.
6. Søk og temafiltre kan kombineres. «Back to notes» gjenoppretter søk, filtre
   og sidetall, også hvis leseren har oppfrisket notatet.
7. Et notat kan opprettes og organiseres med etiketter uten kobling til en stjerne.
8. Etter vellykket lagring kan notatet leses uten innlogging, uten et separat
   publiseringssteg.
9. Eieren kan redigere et eksisterende notat. Ulagrede endringer erstatter ikke
   den offentlige versjonen; vellykket lagring gjør den oppdaterte versjonen tilgjengelig.
10. Kommentarer vises under notatet med navn og tidspunkt, uten svartråder.
11. Kommentarer viser Markdown, kode, matematikk og linjeskift som notater. «Copy Markdown»
    kopierer Markdown-kilden, slik at den kan limes inn og brukes videre.
12. Kommentarforfatteren kan redigere og slette egne kommentarer; andre brukere
    har ikke denne tilgangen.
13. Inline-formler og egne formelblokker gjengis riktig i både notater og
    kommentarer. Kontrollen inkluderer brøker, integraler, summer og likninger
    over flere linjer, for eksempel uttrykk fra Fourier-rekker.
14. Brede formelblokker kan leses på mobil, med lokal horisontal rulling ved
    behov, uten at hele siden blir bredere enn skjermen.
15. Notatoversikten begynner med «Notes» og «New note» samlet over søkefeltene.
    Notatsidene bruker én sidetittel uten overtekst.
16. Brødtekst og inntastet tekst vises i minst 1 rem på mobil og desktop. Ved lesing av
    et notat begrenses tekstbredden til 68 ch på store skjermer.
17. Kort står ved siden av hverandre når det er plass og i én kolonne på
    smal mobil. Tastaturet følger resultatorden. Både notat og temaer kan
    åpnes uten mus, også når titler og etiketter er lange.
18. Åpning eller ny innlasting av lesesiden teller én visning for gjester
    og andre brukere. Innlogget forfatter teller aldri, heller ikke ved API-kall. Oversikt, søk og åpning av editoren teller ikke.
    Visninger endrer ikke oppdateringsdato eller standardsortering.
19. Bytte av visning med mus, berøring eller tastatur beholder søk,
    filtre, sortering og side uten å hente notatene på nytt. Listevisning
    følger lenken med `view=list` og beholdes ved «Back to notes».

## Konkret oppførsel og avgrensning

- Søk dekker tittel og Markdown-tekst, uten forskjell på store/små bokstaver.
  Flere valgte etiketter krever treff på alle. Søk og filtre ligger i URL-en.
- Brukeren skriver etiketter separert med komma; mellomrom normaliseres,
  navn lagres med små bokstaver og duplikater fjernes. Maks ti etiketter,
  40 tegn per etikett. Tittel har maks 160 tegn, tekst 50 000 og kommentar 10 000.
- Visningstallet starter på null også for eksisterende notater. Det er en
  samlet teller uten leserhistorikk. Hvis telling feiler, kan notatet fortsatt leses.
- Oversikter og kommentarer har paginering med 20 resultater per side.
- «Topics» står til høyre for tittelen, under den på mobil. Ved skriving
  foreslås tidligere brukte temaer fra egne synlige notater, mest brukte først.
  Forslag velges med trykk eller piltaster og Enter uten å lagre. Komma
  skiller temaer. Nye temaer er fortsatt tillatt.
- «Links» samler stjerne- og bokkoblinger og åpnes ved eksisterende stjernekoblinger.
- Ved publiseringsknappen står det at alle kan lese notatet. Lagringsfeil bevarer teksten.
  Enter i stjernesøket beholder utkastet uten å publisere eller lagre endringer.
  Ulagrede redigeringer varsles ved navigasjon og lukking av fanen så langt
  nettleseren støtter dette. Ingen lokal automatisk utkastlagring.
- Et notat kan lenke til flere offentlige stjerner, også uten at de er i eget kart.
  Stjernens side lenker til filtrert notatoversikt. Fjerning fra et kart påvirker
  ikke notatet; sletting av originalstjernen fjerner bare koblingen.
- Sletting av et notat krever bekreftelse og sletter også kommentarene.
- HTML og bilder gjengis ikke. Lenker valideres, og matematikk kjøres uten
  tillit til HTML/eksterne ressurser. Brede kodeblokker, tabeller og formler ruller lokalt.
- Kopiering viser kvittering eller feil dersom nettleseren nekter utklippstavlen.
- Import av Markdown-fil, vedlegg, svartråder og private notater inngår ikke.
  Markdown kan limes direkte inn i editoren.

[Spec 004](004-easy-work.md) beskriver stjerner og kart. Backend håndhever
innlogging, valgt brukernavn og eierskap; skjulte knapper er ikke tilgangskontroll.

## Verifikasjon

Se [kontrollene](../../README.md#kontroller) for bygg, backend og
nettlesertester. En tidligere nettleserkontroll med to isolerte
brukere mot ekte Vite/Django/PostgreSQL verifiserte opprettelse, notatkobling,
kommentar, lån, oppdatering, øving, kartfjerning og sletting av originalen.
Testkontoer og testinnhold ble ryddet bort. Live Google/GitHub krever egne nøkler.

## Delbare notatlister

- /notes viser alle. Forfatternavnet åpner den offentlige profilen med
  utvalgte notater. /notes/hoglar viser hele listen for Hoglar. Søk, temaer, sortering og side kan deles med «Copy link» på forfatterens notatliste.
  «Back to notes» gjenoppretter også riktig forfatterliste.
- «Latest» bruker sist oppdatert. «Most viewed» sorterer etter visningstall
  og deretter sist oppdatert. Begge sorterer før paginering.
- Bare eieren kan feste og løsne notater fra lesesiden. Festede notater
  kommer først i forfatterlistens standardvisning. Festing påvirker ikke dato,
  felleslisten eller eksplisitt sortering etter visninger.

[Spec 011](011-moderation.md) gjelder rapportering og skjuling. Bare
synlige notater og kommentarer er offentlig tilgjengelige.
