# Moderering av offentlig innhold

28.12.2026. [Spec 011](../../docs/specs/011-moderation.md) er implementert
lokalt. Ingen produksjonstest.

[Skrivegrensen](../../backend/accounts/middleware.py) virker per adresse og
prosess når den er aktiv. Rapporter begrenses i tillegg per konto i databasen.
Rapportmengde alene endrer aldri synlighet. Ingen ekstern tjeneste mottar tekst.

[Tilgangstestene](../../backend/moderation/tests.py) dekker blant annet
uautorisert lesing, endret innhold, sletting og direkte API-oppslag.
Før publisering må intern administrator-ID bekreftes. Uten konfigurasjon
kan ingen behandle køen. Varsling skjer ikke automatisk.

Stjerner, bokomtaler og brukernavn har foreløpig bare kontakt via e-post.
