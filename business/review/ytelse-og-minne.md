# Ytelse og minne i profilene og appene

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
