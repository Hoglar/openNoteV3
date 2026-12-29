# Spec 011 – Moderering

## Formål og avgrensning

Innloggede med brukernavn kan rapportere andres notater og kommentarer
og melde feil i felles bokdata.
Retningslinjene på /guidelines åpnes fra innlogging, konto og rapportering.
Vanlig banning alene og saklige diskusjoner gir ingen automatisk reaksjon.
Ingen eksterne filtre, kontosperring, stjerner, bokomtaler eller private data inngår.

## Oppførsel og akseptanse

1. Velg «…», «Report» og én kategori (hat/rasisme, trakassering, spam/reklame,
   grovt upassende eller annet). Én åpen rapport per konto og objekt.
   Maks ti nye rapporter som fortsatt er åpne fra siste time per konto.
2. Rapporter peker på originalen. De lagrer kategori, tidspunkt og rapportørens
   konto-ID uten fritekst. Ved sletting av kontoen forsvinner åpne rapporter fra den.
3. Kun kontoen utpekt med OPENNOTE_ADMIN_ID får Admin i sidemenyen og tilgang
   til køen på /admin. Backend håndhever rollen ved lesing og handling.
   Ingen rapportøridentitet vises. Vis dagens tekst og merk senere endringer.
4. Avvisning sletter én rapport. Skjuling fjerner alle åpne rapporter om objektet
   og beholder en markering uten rapportør. Antall rapporter skjuler aldri noe.
   Hvis teksten endres under vurderingen, må administrator lese den på nytt.
5. Skjult innhold er borte fra offentlige lister, tellinger, søk og direkte API.
   Skjulte notater skjuler også kommentarer. Gjenoppretting fjerner bare den
   valgte markeringen. Sletting av innhold fjerner tilhørende rapporter.
   Eieren kan finne og slette egne skjulte notater og kommentarer fra My account.
6. Feil i bokdata rapporteres uten fritekst med én kategori for tittel,
   forfatter, ISBN, sidetall eller annen bokfeil. Køen viser gjeldende data
   og lenke til boka for retting. Skjulte bøker kan gjenopprettes via Hidden
   content. Bare admin styrer katalogen, også ved direkte API-kall.
