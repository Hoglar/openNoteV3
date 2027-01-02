# Kodekart for openNote

Finn området i tabellen og les specen. Følg lenkene etter behov.
[Arkitektur](architecture.md) forklarer valgene og [driftsveiledningen](deployment.md) beskriver publisering.

| Område og spec | Start i React | Start i Django | Nettlesertest |
| --- | --- | --- | --- |
| [Appskall](specs/001-app-shell.md) | [Ruter](../src/app/App.tsx), [appmoduler](../src/app/appModules.tsx) og [navigasjon](../src/app/AppShell.tsx) | [API-ruter](../backend/config/urls.py) | [app-shell](../tests/app-shell.spec.ts) |
| [Innlogging](specs/003-auth.md) | [Session](../src/features/auth/Session.tsx) | [accounts](../backend/accounts/views.py) og [slettekontroll](../backend/accounts/deletion.py) | [app-shell](../tests/app-shell.spec.ts) |
| [Profil](architecture.md#offentlige-profiler) | [ProfilePage](../src/app/ProfilePage.tsx) og [profiladresser](../src/shared/profile.ts) | [portfolio](../backend/common/portfolio.py) | [profile](../tests/profile.spec.ts) |
| [Notes](specs/002-notes.md) | [Ruter](../src/features/notes/NotesPage.tsx) og [API](../src/features/notes/notesApi.ts) | [notes](../backend/notes/views.py) | [notes](../tests/content/notes.spec.ts) |
| [Easy Work](specs/004-easy-work.md) | [Kart](../src/features/easy-work/StarMap.tsx), [navnevisning](../src/features/easy-work/MapNames.tsx) og [editor](../src/features/easy-work/StarEditor.tsx) | [easywork](../backend/easywork/views.py) og [kartlogikk](../backend/easywork/services.py) | [kart og øving](../tests/content/star-map.spec.ts) og [editor](../tests/content/star-editor.spec.ts) |
| [Todo](specs/008-todo.md) | [Liste](../src/features/todo/TodoPage.tsx), [lagring og prioritet](../src/features/todo/useTaskList.ts) og [delmål](../src/features/todo/Subtasks.tsx) | [todos](../backend/todos/views.py) | [todo](../tests/todo.spec.ts) |
| [Habits](specs/009-habit-tracker.md) | [HabitsPage](../src/features/habits/HabitsPage.tsx) og [graf](../src/features/habits/HabitChart.tsx) | [habits](../backend/habits/views.py) og [statistikk](../backend/habits/calendar.py) | [habits](../tests/habits.spec.ts) |
| [Books](specs/010-books.md) | [Hylle](../src/features/books/BooksPage.tsx), [bokside og statusvalg](../src/features/books/BookDetail.tsx) og [ny bok](../src/features/books/AddBook.tsx) | [books](../backend/books/views.py) og [oppslag](../backend/books/lookup.py) | [books](../tests/books.spec.ts) |
| [Moderering](specs/011-moderation.md) | [ReportMenu](../src/features/moderation/ReportMenu.tsx) og [kø](../src/features/moderation/ModerationPage.tsx) | [moderation](../backend/moderation/views.py) | [moderation](../tests/moderation.spec.ts) |
| [Admin](specs/012-admin.md) | [Overview](../src/features/moderation/Overview.tsx) | [statistikk](../backend/moderation/overview.py) | [moderation](../tests/moderation.spec.ts) |

## Når en endring berører flere deler

- Todo og Habits krever innlogging og valgt brukernavn via [HasUsername](../backend/common/api.py).
  Hver modul filtrerer fortsatt spørringene på eier. Oppgaver og delmål
  deler [tittelredigering](../src/features/todo/TitleEditor.tsx).
- I [Notes](../src/features/notes/) ligger liste og filtrering i `NoteList`, lesing i
  `NoteDetail`, skriving i `NoteEditor` og kommentarer i `Comments`. Notatet eier
  koblingene til stjerner og bok. Easy Work og profilkartet deler
  [bokoppslag](../backend/easywork/services.py), [avstand i kartet](../src/shared/spaceMapPoints.ts) og [valg ved overlapp](../src/shared/closestStar.ts).
  [BookMenu](../src/features/books/BookMenu.tsx) og [katalogregler](../backend/books/catalogue.py)
  styrer bokrettelser. Feilmeldinger vises i modereringskøen.
  [BookTopics](../src/features/books/BookTopics.tsx) viser og fjerner koblinger fra boksiden.
- [Guiden på forsiden](../src/app/IntroGuide.tsx) deler [grafvisning](../src/shared/FunctionGraph.tsx)
  med [Markdown](../src/shared/MarkdownRenderer.tsx). [Uttrykk](../src/shared/graphExpression.ts)
  beregnes i nettleseren.
- Notes og Easy Work deler [Markdown-editor](../src/shared/Markdown.tsx)
  og [verktøylinje](../src/shared/MarkdownTools.tsx).
  De deler også [skjemalagring](../src/shared/useEditorSave.ts) med Books.
  [API-klienten](../src/shared/api.ts) håndterer felles forespørsler og feil.
  [Forhåndsvisning](../src/shared/previews.ts) gjelder utvalgte offentlige oversikter.
- Se først etter CSS i modulmappen. [Felles stiler](../src/styles.css) brukes
  på tvers, blant annet av både profilens stjernehimmel og kartet.

Kjør `npm run build` før nettlesertestene. For Notes og Easy Work kan du starte
med `npm run test:e2e -- tests/content/`. De deler [testdata og API-simulering](../tests/content/fixture.ts).
[Tester på tvers](../tests/content/shared.spec.ts) dekker anonym lesing og utsatt lasting.
Django-testene ligger i hver
backend-modul. Se [README](../README.md) for lokalt oppsett.
