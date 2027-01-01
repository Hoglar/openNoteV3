# Ytelse og minne i profilene og appene

## Appbytte 01.01.2027

Lokalt produksjonsbygg ved `50b7b3e` og arbeidskopien med raskere appbytte.
[UI-målingen](../../scripts/measure_ui.mjs) bruker Chromium 156, 1440 × 900,
simulert innlogging og 100 ms ventetid per kodefil, stilark og dataforespørsel.
Pekeren hviler 350 ms over ikonet før klikk. Tidene er medianer fra tre
runder, fra klikk til første innholdselement i DOM. Appene åpnes i rekkefølgen
i tabellen og besøkes så på nytt i samme fane.

| App | Første klikk før → etter | Retur før → etter |
| --- | ---: | ---: |
| Notes | 432 → 132 ms | 118 → 14 ms |
| Easy Work | 249 → 127 ms | 118 → 13 ms |
| Books | 238 → 119 ms | 114 → 11 ms |
| Todo | 227 → 117 ms | 113 → 114 ms |
| Habits | 263 → 152 ms | 143 → 145 ms |

Ved retur kan Notes, Easy Work og Books vise en tidligere oversikt mens
nye data hentes. Todo og Habits venter på ferske data og har omtrent
uendret returtid. Målingen dekker verken ferdig oppdatering, bildeinnlasting,
direkte lenker eller raske trykk uten pekerhvile. Notes var alltid først
og må derfor også laste felles kode. Tallene sier lite om faktisk mobilnett.

## Åpning av Easy Work 01.01.2027

Versjon `50b7b3e`, offentlig kart med sju temaer og fem bøker på opennote.no.
Tre ferske Chromium-kontekster og én ny navigasjon til samme adresse i hver.
Fra navigasjonsstart til andre animasjonsramme etter første stjerne i DOM
tok det 695–1 005 ms første gang og 287–445 ms ved gjentakelse. Kartkallet
tok 81–115 ms inkludert nettverk. Første lokale kjøring av
[avstandsberegningen](../../src/shared/spaceMapPoints.ts) i Chromium tok
0,6 ms med de samme punktene. Ingen sammenligning med forrige versjon.

I disse målingene kom kartkallet etter økt og profil. [Kartet](../../src/features/easy-work/EasyWorkPage.tsx#L31)
venter på økten og bruker profilens ID ved åpning via brukernavn.
Via sidemenyen slipper eget kart profiloppslaget, men henter kartet på nytt
og inkluderer privat øvingslys. Mål innlogget navigasjon før tiltak.

## Lokalt sammenligningsgrunnlag 01.01.2027

Arbeidskopi ved `910c221` med lokale Habits-endringer. Se
[kvalitetskravene](../../docs/non-functional-requirements.md) og
[kommandoene](../../README.md#lokale-ytelsesmålinger). Bruk samme maskin,
datasett og versjoner ved sammenligning. P95 er tiden som minst 95 % av
målingene var innenfor.

### API med innloggede økter

| Endepunkt | P95 ved 1 økt | P95 ved 20 | P95 ved 100 | Median ved 100 |
| --- | ---: | ---: | ---: | ---: |
| Notes | 13,1 ms | 16,2 ms | 31,2 ms | 13,5 ms |
| Kart | 15,1 ms | 17,2 ms | 35,3 ms | 13,1 ms |
| Books | 7,6 ms | 8,5 ms | 24,9 ms | 7,3 ms |
| Todo | 6,4 ms | 9,0 ms | 26,6 ms | 7,5 ms |
| Habits | 13,1 ms | 16,2 ms | 30,7 ms | 11,2 ms |

Alle 7 300 lesinger bestod. Med 100 økter målte vi 98 lesinger per sekund.
Høyeste P95 var 19,4 ms i forrige forsøk og 35,3 ms i dette. Begge lå
under målet på 300 ms. Gjenta ved avvik før vi konkluderer om en endring.
Dette er lokal HTTP over Unix-sokkel uten nettverk, TLS, skriving eller
eksterne tjenester. Kapasiteten i produksjon er fortsatt ukjent.

[API-testen](../../scripts/measure_api.py) varmer opp hvert endepunkt én gang.
Én økt leser 100 ganger uten pause. Ved 20 og 100 økter leser hver økt
60 ganger med ett sekund mellom svar og neste kall. Hvert endepunkt får
henholdsvis 20, 240 og 1 200 målinger. Testen kontrollerer HTTP-status
og antall elementer i hvert svar.

Linux x86_64, Python 3.13.5, Django 5.2.20, Gunicorn 26.2.0 med to
prosesser og to tråder per prosess, PostgreSQL 17.11. De 100 testkontoene
deler 2 000 notater, 500 bøker og 50 stjerner uten koblinger. Hver konto
har 30 oppgaver og 10 vaner med 15 registreringer per vane.

### Nettleser

| Visning | Brukt JS-minne | HTML-elementer |
| --- | ---: | ---: |
| Notes, 20 kort | 2,95 MiB | 377 |
| Easy Work, 50 stjerner | 2,90 MiB | 324 |
| Books, 20 bøker uten omslag | 3,40 MiB | 434 |
| Todo, 20 oppgaver | 2,82 MiB | 415 |
| Habits, 10 vaner over 30 dager | 2,98 MiB | 790 |
| Notes-editor, 100 synlige matteuttrykk | 5,56 MiB | 2 424 |

[Nettlesertesten](../../scripts/measure_ui.mjs) bruker produksjonsbygget med
simulerte API-svar i Chromium 156.0.8078.4 ved 1440 × 900. Tabellen viser
medianen fra tre ferske nettleserkontekster etter tvungen minneopprydding.
Den dekker hele sidens JavaScript-heap. Bilder, grafikk og øvrig prosessminne
er utelatt. En slik måling kan ikke påvise eller utelukke en minnelekkasje.

I editoren var P95 **31,9 ms** fra tastetrykk til andre
`requestAnimationFrame` (3 × 55 tegn med 45 ms mellomrom). Dette anslår
responsen under skriving. Det måler verken faktisk skjermoppdatering eller
ferdig forhåndsvisning. For NFR-002 gjenstår også kartsøk og avkryssing i Todo.

## Skriving og bokomslag 29.12.2026

Utgangspunkt `fe4198a`. Lokalt produksjonsbygg, Chromium på PC, simulerte API-svar.
I Notes med synlig forhåndsvisning og 100 avsnitt med matte tok 11 tastetrykk
med Playwright `pressSequentially` 400–582 ms (median 431 ms). Etter 150 ms
ventetid før ny formatering tok de 79–89 ms (median 87 ms). Tre forsøk per
versjon. Dette måler inntasting, ikke tiden til ferdig forhåndsvisning.
Med 45 ms mellom tegnene i «integration» gikk Books fra 11 til ett nytt søk
utover første sidelasting. Se [søketesten](../../tests/books.spec.ts).

Én måling fra utviklingsmaskinen mot offentlig katalog tok 193 ms. Tre
sekvensielle forespørsler til Open Library for mellomstore omslag ga to
bilder på ca. 18 kB etter 3,8 og 11,7 sekunder og én HTTP-feil. Begge bildene
hadde `max-age=10800`. Dette kan forklare sen bildevisning. Det påviser
ingen generell regresjon i knapper eller tastatur etter forrige publisering.

## Lastekostnad og lagring 29.12.2026

Lokal arbeidskopi fra `23401d7`. Før og etter er summen av JavaScript for
inngangsfilen og hver visnings statiske avhengigheter i Vite-bygget.
Hver fil er gzip-komprimert separat på nivå 6. Tallene gjelder kald åpning
uten CSS, fonter eller API-svar. Nettverkstid og minnebruk er ikke målt her.

| Visning | Før | Etter |
| --- | ---: | ---: |
| Notatliste | 255,4 kB | 122,9 kB |
| Stjernekart | 259,9 kB | 127,4 kB |

- **Middels**. Begge oversiktene lastet KaTeX uten formatert innhold.
  [Markdown](../../src/shared/Markdown.tsx#L15) laster nå formateringen
  ved behov. Skjult forhåndsvisning slipper å formatere ved hvert tastetrykk.
  Ved nedlastingsfeil vises kildetekst til siden lastes på nytt.
- **Middels**. Ved treg lagring av notater sendte svaret brukeren tilbake
  til notatet etter navigasjon til kartet. Gjenskapt før retting på mobil
  og desktop. [Notes](../../src/features/notes/NoteEditor.tsx), [Books](../../src/features/books/AddBook.tsx)
  og Easy Work låser skjemaet under lagring. [Felles lagring](../../src/shared/useEditorSave.ts)
  sjekker at det fortsatt er åpent før navigasjon. Forespørselen
  kan fortsatt fullføres på serveren. Samme låsing gjelder kommentarer.
- Regresjonstester i [delte visninger](../../tests/content/shared.spec.ts) og [Notes](../../tests/content/notes.spec.ts)
  og [books.spec.ts](../../tests/books.spec.ts) bruker simulerte API-svar.

## Profil og kart 28.12.2026

Lokal arbeidskopi fra `5bb7022` med ny profil og appadresser.
Produksjonsbygg, syntetiske data, ingen trafikk mot opennote.no.

## Etter refaktorering 28.12.2026

Kartgrensen er [200 aktive stjerner](../../backend/easywork/services.py#L23).
500 er en syntetisk stresstest med direkte opprettede kartpunkter.

| Lokal måling | Før | Etter |
| --- | ---: | ---: |
| Kart, gjest, 200 stjerner | 46,1 ms / 6,06 MiB | 10,0 ms / 0,57 MiB |
| Kart, eier, 200 stjerner | 49,2 ms / 6,04 MiB | 12,9 ms / 0,57 MiB |
| Kart, gjest, 20 stjerner | 8,6 ms / 0,64 MiB | 5,0 ms / 0,11 MiB |
| Kart, gjest, 500 stjerner | 119,4 ms / 14,70 MiB | 18,2 ms / 1,29 MiB |
| Søk og layout, 20 / 500 treff | 3 / 24 ms | 3 / 23 ms |
| Direkte profil, JS i minnet | 3,22 MiB | 2,14 MiB |
| Profil uten festede notater, API-kall / SQL | 2 / 13 | 1 / 9 |
| JS etter 100 runder | 4,80 MiB | 4,78 MiB |

- [Kartet](../../backend/easywork/views.py#L116) gjenbruker én serializer og
  [sammendrag](../../backend/easywork/models.py#L8) med oppgaveantall fra PostgreSQL.
  Ved 200 punkter ble den gamle visningen og serializeren fra `5bb7022` kjørt
  mot samme data som den nye. JSON var identisk for hver av de to rollene.
- [Søket](../../src/features/easy-work/EasyWorkPage.tsx#L109) gjenbruker posisjoner
  og treff med oppslag på ID. Ingen sikker tidsgevinst ved første søk.
  Alle treff rendres fortsatt. Endret markering krever ikke nytt søk.
- Direkte profil lastet ikke [Markdown](../../src/shared/Markdown.tsx) i Chromium.
  Summen av gzip-størrelsene for de seks innlastede JS-filene falt fra
  ca. 250,7 til 117,4 kB. Etter 100 runder var antall DOM-noder og lyttere
  stabilt på 243 og 198 etter første runde.
- [Profilen](../../backend/common/portfolio.py#L19) inkluderer navneoppslag og
  oversikt i ett svar. Ved 500 elementer tok det 13,2 ms uten festede notater
  og 13,4 ms med ett festet. Tidligere krevde sistnevnte to kall og 12 SQL.
  Vindusfunksjoner teller før avgrensning. Testene dekker synlighet og antall.
- Produksjonsbygg, 74 backend-tester og 96 nettlesertester besto lokalt.

## Utgangspunkt og metode før refaktorering

Django APIClient, anonym leser, isolert PostgreSQL 17 på lokal socket,
DEBUG av. Median av fem kall uten minnesporing. Topp for Python-allokeringer
målt separat med tracemalloc. Ingen nettverkstid, samtidighet, prosessminne
eller databasebuffer i målene. Hvert notat hadde 3 500 tegn. Hver stjerne
hadde 4 900 teoritegn og ti oppgaver med 1 000 teksttegn hver. Ingen
kartkoblinger i databasetesten.

| Endepunkt | 20 elementer, ms / MiB | 500 elementer, ms / MiB |
| --- | ---: | ---: |
| Profiloversikt uten festede, uten navneoppslag | 12,0 / 0,14 | 13,3 / 0,16 |
| Første side med notater | 7,1 / 0,24 | 8,7 / 0,24 |
| Offentlig kart | 8,6 / 0,64 | 119,4 / 14,70 |

Med 500 stjerner og tom teori og oppgaveliste falt kartet til 84,8 ms
og 6,15 MiB. JSON-svaret var omtrent 111 KiB i begge tilfeller.
Dette isolerer innholdsmengden, ikke gevinsten fra en bestemt kodeendring.

Lokal Chromium med simulerte API-svar. 100 runder fra profilen via Habits
(12 vaner), Easy Work (20 stjerner), Notes (20 notater) og tilbake.
Etter tvungen minneopprydding var det 242 DOM-noder og 198 lyttere ved
alle kontrollpunkter etter første runde. JS-minne var 3,80 MiB etter én
runde, 4,60 etter 25, 4,70 etter 50 og 4,80 etter 100. Ingen tydelig
vedvarende lekkasje i denne flyten. En første måling der testverktøyet
beholdt elementreferanser, ble forkastet. Bruk sidens egne DOM-oppslag
uten å returnere elementer til testdriveren ved gjentakelse.

Ved søk på «s» med treff på alle stjerner og én forbindelse mellom hvert
nabopar i listen var medianen 3 ms for 20 og 24 ms for 500 stjerner
(12 repetisjoner, fra input-hendelse til beregnet layout, uten skjermtegning).
Målingen skiller ikke mellom søkelogikk, React og layout. Faktisk mobil,
produksjonslast og lange redigeringsøkter er ikke målt.
