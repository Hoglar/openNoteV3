# Spec 012 – Admin

## Formål og avgrensning

Eieren av openNote skal kunne følge bruk og drift fra /admin. Bare kontoen
med administratorrollen i [Spec 011](011-moderation.md) har tilgang, også
ved direkte API-kall. Ingen individsporing, eksterne analyseverktøy eller brukeroppslag.

## Oppførsel og akseptansekriterier

1. Dashboard åpnes først. Open reports og Hidden content beholder eksisterende
   moderering og inkluderer bøker med innmeldte feil eller skjuling. System hentes når fanen åpnes. Hver oversikt kan oppdateres.
2. Dashboard viser antall kontoer, nye siste 7 og 30 kalenderdager og en graf
   per dag i Oslo-tid, inkludert i dag. Bare kontoer som fortsatt finnes teller.
3. Vis synlige notater, visninger og kommentarer, stjerner og oppgaver,
   synlige bøker i katalogen, vaner og hovedoppgaver i Todo. Bare summer vises,
   uten innhold, identifikatorer eller fordeling per bruker.
4. System viser tidspunkt, svar fra app og database, databasestørrelse,
   oppetid og minne fra Linux, filsystemet appen ser og siste kontrollerte
   lokale databasearkiv. Manglende målinger vises som utilgjengelige.
5. Arkiv eldre enn 26 timer markeres. Tiden gjelder fullført dump med
   kontrollert arkivliste. Ekstern kopi og gjenoppretting må sjekkes separat.
   System er en øyeblikksvisning, uten uavhengig overvåking eller varsling.
6. «Site traffic» viser to serier per Oslo-døgn i de siste 30 dagene fra
   første måling. Innlasting og oppfriskning teller som åpninger. Bytte
   av sti i appen teller som intern navigasjon. Filtre, søkeparametre og
   anker alene teller ikke. Grafen viser begge dagstall og summer for
   perioden. Første måledag kan være ufullstendig.
7. Både innloggede og gjester telles. Telleren lagrer kun dato og to summer.
   Ingen IP, rute, konto eller besøks-ID lagres i statistikken. Det telles
   ikke unike personer. Manglende eller avviste kall skal ikke hindre bruk.
