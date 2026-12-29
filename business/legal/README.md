# Juss og personvern

Mandat: [AGENTS.md](AGENTS.md). Mappen samler undersøkelser og utkast;
opprettelsen er ikke en gjennomført juridisk kontroll.

## Grunnlag

- [ADR 001](../../docs/adr/001-innlogging-og-dataminimering.md): dataminimering og åpne personvernspørsmål.
- [ADR 002](../../docs/adr/002-eierskap-og-sletting-av-stjerner.md): eierskap og sletting av stjerner.
- [Innloggingsspec](../../docs/specs/003-auth.md): avtalt konto- og øktoppførsel.
- [Driftsveiledning](../../docs/deployment.md): lagring og planlagt backup.

## Personvernerklæring for offentlig beta, 16. desember 2026

[Erklæringen](../../src/features/auth/PrivacyPage.tsx) gjelder openNote i Norge
og EØS med Google som eneste aktive innlogging. Kontrollert mot modeller,
API, produksjonsinnstillinger, backup og leverandørkilder. Vurder på nytt
ved endret målgruppe, analyseverktøy eller nye leverandører.
Se [ADR 001](../../docs/adr/001-innlogging-og-dataminimering.md) og
[Datatilsynets krav til informasjon](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/informasjon-og-apenhet/hva-skal-virksomheten-gi-informasjon-om/).

| Formål | Grunnlag i GDPR | Rutine |
| --- | --- | --- |
| Gjenkjenne konto, vise brukernavn, publisere på brukerens initiativ og lagre øving | Art. 6 nr. 1 b, dersom hver funksjon er nødvendig for den avtalte tjenesten | Ved sletting av innhold eller konto. Vurder fortsatt behov etter to års inaktivitet. |
| Begrense misbruk og undersøke hendelser | Art. 6 nr. 1 f, etter interesseavveiing | Behold korte tellere. Begrens driftslogger til feilsøking og roter etter størrelse. Vurder behovet på nytt hvis persondata forekommer. |
| Gjenopprette data etter driftsfeil | Art. 6 nr. 1 f, etter egen interesseavveiing | Etter 30 døgn ved neste vellykkede daglige VPS-backup eller manuelle nedlasting på den aktuelle maskinen. Følg opp feil og gamle testkopier separat. |
| Behandle lovpålagte rettighetskrav | Art. 6 nr. 1 c, jf. art. 12–22 der de gjelder | Se rutinen nedenfor. |
| Besvare øvrige spørsmål og meldinger om innhold | Art. 6 nr. 1 f | Se rutinen nedenfor. |

### Nødvendighet og interesseavveiing

Lesing krever ingen konto. ID gir tilgang til rett konto og avgrenser
eierskap. Publisering og øvingshistorikk følger funksjonene brukeren ber om.
Avtalegrunnlaget omfatter ikke uten videre opplysninger brukere legger ut om andre.
Vurder konkrete klager og fjern uberettiget deling.

- Misbruk og feil kan ramme alle. En ren kontogrense beskytter ikke før innlogging.
  Korte IP-baserte tellere kan ramme delte nettverk, men utløper etter omtrent
  ett minutt. Feilsøking bruker begrensede logger uten ordinær besøkslogg.
- Uten backup kan brukere miste eget arbeid. Kopier kan forsinke endelig sletting.
  Begrens tilgang, krypter nedlastinger og kontroller gamle kopier på alle maskiner.
  Gjenta slettinger før gjenåpning etter gjenoppretting.
- Svar på henvendelser krever returadresse. Be bare om nødvendig kontekst.
  Meldingene kan inneholde private detaljer. Begrens tilgang og lagring.
  Vurder innsigelser konkret, særlig for barn og andre sårbare brukere.

Se Datatilsynet om [avtale](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/om-behandlingsgrunnlag/nodvendig-for-a-oppfylle-en-avtale/)
og [interesseavveiing](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/om-behandlingsgrunnlag/nodvendig-for-a-ivareta-legitime-interesser---interesseavveiing/).

### Eierens oppfølging

- Bekreft identitet forholdsmessig ved tvil. Et offentlig navn alene beviser
  ikke eierskap. Unngå ID-dokumenter i Gmail. Vurder andres rettigheter
  før utlevering og bruk en trygg kanal. Svar uten ugrunnet opphold, normalt
  innen én måned. Ved nødvendig forlengelse gi grunn og ny frist innen første
  måned. Begrunn avslag og opplys om klage og domstolsprøving.
  Se [GDPR artikkel 12–22](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng).
- Slett e-post, sendte svar og vedlegg også fra papirkurven innen 90 dager
  etter avslutning. Dokumenter unntak for tvist eller lovkrav og revurder behovet.
- Gjennomgå kontoer etter to års inaktivitet. Bruk siste innlogging eller
  opprettelse som startpunkt. Ingen automatisk sletting av brukernes innhold.
- [Daglig opprydding](../../docs/deployment.md#daglig-opprydding) av utløpte
  økter er aktiv på VPS-en. Kontroller feil og kopier på frakoblede enheter.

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
- [Google-innlogging](https://developers.google.com/identity/openid-connect)
  ber bare om `openid`. [Privat Gmail](https://support.google.com/legal-help-center/answer/13885940?hl=en)
  omfattes av Googles egne vilkår uten databehandleravtale. Vurder en egen
  e-posttjeneste med egnet avtale før håndtering av mer omfattende saker.
- Google beskriver [overføringer](https://policies.google.com/privacy/frameworks?hl=no)
  under EU–US Data Privacy Framework og standardkontraktsklausuler.
  [EU-kommisjonens beslutning](https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en)
  gjelder bare dekkede overføringer til deltakende virksomheter. Det konkrete
  grunnlaget kan variere. Ikke lov at all behandling foregår i EØS.

## Neste mulige oppgaver

- Vurdere lisenser og vilkår for innhold som brukere deler eller låner.

### Omslag fra Open Library, vurdert 29. desember 2026

For den offentlige norske bokhyllen anbefales fortsatt direkte bildelenking.
[Omslags-API-et](https://openlibrary.org/dev/docs/api/covers) ber offentlige
nettsider bruke covers.openlibrary.org. [Generelle API-råd](https://openlibrary.org/developers/api)
oppfordrer til mellomlagring, men [lisensinformasjonen](https://openlibrary.org/developers/licensing)
tar forbehold om eksisterende rettigheter. Ingen generell tillatelse til å
lagre og vise egne kopier av alle omslag ble funnet. Dette avklarer ikke
rettighetene for enkeltbilder eller om en kortvarig mellomtjener er tillatt.
Avklar vilkår og rettighetsgrunnlag før eventuell egen bildedistribusjon.
For å redusere ventetid kan Books prioritere lagring av bekreftede omslags-ID-er.
