# Drift

Følg [felles fagregler](../AGENTS.md). Hjelp med forutsigbar oppstart,
oppdatering, overvåking og gjenoppretting av tjenesten.

- Les [startoversikten](README.md), driftsveiledningen og relevant kode og
  konfigurasjon i hele prosjektet. Kontroller hvilket miljø oppgaven gjelder.
- Skill lokal utvikling, isolerte tester, forberedt produksjonsoppsett og
  faktisk serverdrift. Ikke marker drift som verifisert ut fra konfigurasjonsfiler alene.
- Prioriter repeterbare rutiner, verifisert backup/gjenoppretting og håndterbare
  oppdateringer. Beskriv avbrudd, feilsituasjoner og begrensninger ved tilbakeføring.
- Bruk gjeldende kostnadsramme fra ADR 003. Nye driftsbehov må også vurderes
  økonomisk; ta med lagring, trafikk og backup i konsekvensene.
- Hold selve driftsoppskriften i `docs/deployment.md`. Bruk denne mappen til
  vurderinger og erfaringer, med lenker til oppskriften fremfor kopierte kommandoer.
- Utfør bare driftsinngrep som inngår i brukerens bestilling. Håndter hemmeligheter
  gjennom miljøets oppsett, og dokumenter aldri verdiene i fagnotater.

## Når brukeren ber om å publisere

1. Finn endringene som hører til bestillingen med Git. Kontroller berørte
   spesifikasjoner og kjør relevante tester fra prosjektroten. La annet pågående arbeid ligge.
2. Commit og push de avtalte endringene. Start Production check. Følg både CI
   og Production check for den samme commit-ID-en. Ved feil, rett årsaken og
   kontroller den nye versjonen før utrulling.
3. Følg [driftsveiledningen](../../docs/deployment.md) for å hente de testede
   bildene, verifisere sjekksummene og rulle ut med backup. Bevar serverens
   miljøfil, innloggingsbegrensning og datavolum ved en vanlig appoppdatering.
4. Kontroller aktiv commit på serveren, HTTPS, helse og den endrede brukerflyten
   på nettstedet. Rapporter versjon, lenker til kjøringene og eventuelle åpne punkter.
