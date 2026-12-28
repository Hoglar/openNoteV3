import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router';
import { AppShell } from './AppShell';
import { HomePage } from './HomePage';
import { SessionProvider } from '../features/auth/Session';
import { LoginPage } from '../features/auth/LoginPage';
import { PrivacyPage } from '../features/auth/PrivacyPage';
import { PlaceholderPage } from '../shared/PlaceholderPage';

import { Guidelines } from '../features/moderation/Guidelines';

const ModerationPage = lazy(() => import('../features/moderation/ModerationPage'));
const ProfilePage = lazy(() => import('./ProfilePage'));
const BooksPage = lazy(() => import('../features/books/BooksPage'));
const HabitsPage = lazy(() => import('../features/habits/HabitsPage'));
const TodoPage = lazy(() => import('../features/todo/TodoPage'));
const NotesPage = lazy(() => import('../features/notes/NotesPage').then(module => ({ default: module.NotesPage })));
const EasyWorkPage = lazy(() => import('../features/easy-work/EasyWorkPage').then(module => ({ default: module.EasyWorkPage })));

export function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="notes/*" element={<Suspense fallback={<p className="content-page" role="status">Opening notes…</p>}><NotesPage /></Suspense>} />
          <Route path="easy-work/*" element={<Suspense fallback={<p className="content-page" role="status">Opening Easy Work…</p>}><EasyWorkPage /></Suspense>} />
          <Route path="books/*" element={<Suspense fallback={<p className="content-page" role="status">Opening Books…</p>}><BooksPage /></Suspense>} />
          <Route path="habits/:id?" element={<Suspense fallback={<p className="content-page" role="status">Opening Habits…</p>}><HabitsPage /></Suspense>} />
          <Route path="todo" element={<Suspense fallback={<p className="content-page" role="status">Opening Todo…</p>}><TodoPage /></Suspense>} />
          <Route path="guidelines" element={<Guidelines />} />
          <Route path="admin" element={<Suspense fallback={<p role="status">Loading…</p>}><ModerationPage /></Suspense>} />
          <Route path="account/hidden" element={<Suspense fallback={<p role="status">Loading…</p>}><ModerationPage mine /></Suspense>} />
          <Route path="account" element={<LoginPage accountPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          {[':username', 'u/:profileId'].flatMap(base => (['', 'notes', 'easy-work', 'books'] as const).map(tab =>
            <Route key={base + tab} path={tab ? base + '/' + tab : base} element={
              <Suspense fallback={<p role="status">Opening profile…</p>}><ProfilePage tab={tab} /></Suspense>
            } />
          ))}
          <Route path="*" element={
            <PlaceholderPage eyebrow="404 / Ukjent adresse" title="Siden finnes ikke">
              <p>Vi finner ikke siden du leter etter.</p>
              <Link className="primary-button" to="/">Til startsiden<span aria-hidden="true">↗</span></Link>
            </PlaceholderPage>
          } />
        </Route>
      </Routes>
    </SessionProvider>
  );
}
