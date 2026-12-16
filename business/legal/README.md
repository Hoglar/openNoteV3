# Juss og personvern

Mandat: [AGENTS.md](AGENTS.md). Mappen samler undersøkelser og utkast;
opprettelsen er ikke en gjennomført juridisk kontroll.

## Grunnlag

- [ADR 001](../../docs/adr/001-innlogging-og-dataminimering.md): dataminimering og åpne personvernspørsmål.
- [ADR 002](../../docs/adr/002-eierskap-og-sletting-av-stjerner.md): eierskap og sletting av stjerner.
- [Innloggingsspec](../../docs/specs/003-auth.md): avtalt konto- og øktoppførsel.
- [Driftsveiledning](../../docs/deployment.md): lagring og planlagt backup.

## Personvernutkast 16. desember 2026

[Utkastet i appen](../../src/features/auth/PrivacyPage.tsx) bygger på dagens
konto-, innholds- og backupflyt. Navn og kontaktadresse er oppgitt i utkastet.
Før offentlig registrering må eieren avklare formål og behandlingsgrunnlag per bruk av data,
oppbevaringsfrister og sletting, leverandøravtaler og eventuelle overføringer
utenfor EØS. Kontroller hvordan brukere kan utøve rettighetene sine i praksis.
Se [ADR 001](../../docs/adr/001-innlogging-og-dataminimering.md) og
[Datatilsynets veiledning](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/informasjon-og-apenhet/hva-skal-virksomheten-gi-informasjon-om/).

### Foreløpig vurdering for Norge og EØS, 16. desember 2026

Grunnlagene er forslag. Fristene er mål for driften og må verifiseres før
de loves i personvernerklæringen.

| Formål | Mulig grunnlag i GDPR | Forslag til sletting |
| --- | --- | --- |
| Gjenkjenne konto, vise brukernavn, publisere på brukerens initiativ og lagre øving | Art. 6 nr. 1 b, dersom hver funksjon er nødvendig for den avtalte tjenesten | Ved sletting av innhold eller konto. Vurder fortsatt behov etter to års inaktivitet. |
| Begrense misbruk og undersøke hendelser | Art. 6 nr. 1 f, etter interesseavveiing | Behold korte tellere. Begrens driftslogger til feilsøking og roter etter størrelse. Vurder behovet på nytt hvis persondata forekommer. |
| Gjenopprette data etter driftsfeil | Art. 6 nr. 1 f, etter egen interesseavveiing | Etter 30 døgn ved neste vellykkede daglige VPS-backup eller manuelle nedlasting på den aktuelle maskinen. Følg opp feil og gamle testkopier separat. |
| Behandle lovpålagte rettighetskrav | Art. 6 nr. 1 c, jf. art. 12–22 der de gjelder | Slett korrespondanse innen 90 dager etter avslutning med mindre videre dokumentasjon er nødvendig og begrunnet. |

Avklar hva brukeren bestiller og forklar offentlig synlighet før lagring.
Vurder særskilt opplysninger om andre som brukere legger ut. Dokumenter behov,
alternativer, ulemper, tiltak og retten til å protestere ved interesseavveiing.
Se Datatilsynet om [avtale](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/om-behandlingsgrunnlag/nodvendig-for-a-oppfylle-en-avtale/)
og [interesseavveiing](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/om-behandlingsgrunnlag/nodvendig-for-a-ivareta-legitime-interesser---interesseavveiing/).

I dag beholdes øving og plassering når en stjerne fjernes fra kartet.
Økter utløper etter sju dager. Kontroller opprydding i utløpte økter.
Docker begrenser loggstørrelse uten fast tidsfrist. [Daglig opprydding](../../docs/deployment.md#daglig-opprydding-klargjort-ikke-aktivert) av utløpte økter er klargjort lokalt. VPS-en rydder kopier etter vellykket daglig backup.
Test sletting også når ingen ny kopi hentes, og gjenta slettinger etter
gjenoppretting før tjenesten åpnes igjen.

### Leverandører

- [One.coms vilkår, punkt 4.2](https://www.one.com/nb-no/juridisk-informasjon/forretningsbetingelser/)
  binder kunden til databehandleravtalen. [Nettversjonen, vedlegg 3](https://www.one.com/en-gb/legal/dpa/)
  oppgir Envia TEL GmbH (datasenter) og Dogado GmbH (systemovervåking),
  begge i Tyskland, for «Unmanaged VPS». Dette passer med egen drift av Cloud Server S.
  [Norsk PDF](https://www.one.com/static/info/data-processing-agreement-no.pdf)
  mangler denne produktinndelingen. Sjekk produktnavnet mot abonnementet ved tvil.
  Listen alene avklarer ikke all supporttilgang. Vurder eventuelle
  [overføringer utenfor EØS](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/overforing-av-personopplysninger-ut-av-eos/)
  separat før deling av brukerdata med support.
- For [Google-innlogging](https://developers.google.com/identity/openid-connect)
  må roller, mottakere og aktuelle [overføringsgrunnlag](https://policies.google.com/privacy/frameworks?hl=no)
  avklares separat. Appen lagrer leverandør og konto-ID for innlogging.
- [Privat Gmail](https://support.google.com/legal-help-center/answer/13885940?hl=en)
  tilbys uten databehandleravtale. Avklar e-postleverandørens rolle og velg
  en tjeneste med egnet avtale for personvernhenvendelser. Unngå ID-kopier på e-post.

## Neste mulige oppgaver

- Konkretisere de åpne personvern- og kontoslettingsspørsmålene i ADR 001.
- Vurdere lisenser og vilkår for innhold som brukere deler eller låner.
