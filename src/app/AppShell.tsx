import * as apps from './appModules';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useSession } from '../features/auth/Session';
import { ContentLanguage } from '../shared/contentLanguage';
import { profilePath } from '../shared/profile';
import { Icon } from '../shared/Icon';

const titles: Record<string, string> = {
  '/admin': 'Admin', '/account/hidden': 'My hidden content', '/guidelines': 'Community guidelines',
  '/books': 'Books',
  '/habits': 'Habits',
  '/todo': 'Todo',
  '/privacy': 'Privacy notice',
  '/': 'Home', '/notes': 'Notes', '/easy-work': 'Easy Work', '/login': 'Sign in', '/account': 'My account',
};

export function AppShell() {
  const { user, signOut, csrfToken } = useSession();
  const profileLabel = user?.needsDisplayName ? 'My account' : 'My profile';
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { pathname } = useLocation();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    if (!csrfToken || lastPath.current === pathname) return;
    const action = lastPath.current === null ? 'open' : 'navigate';
    lastPath.current = pathname;
    void fetch('/api/traffic/' + action + '/', {
      method: 'POST', headers: { 'X-CSRFToken': csrfToken }, referrerPolicy: 'origin', keepalive: true,
    }).catch(() => {}); // Counting is best effort and must never interrupt navigation.
  }, [pathname, csrfToken]);
  const app = pathname.split('/')[1];
  const isProfile = /^\/(?:u\/)?[^/]+(?:\/(?:notes|books|easy-work))?\/?$/.test(pathname);
  const title = titles[pathname] ?? (['books', 'habits', 'notes', 'easy-work'].includes(app)
    ? titles['/' + app] : isProfile ? 'Profile' : 'Siden finnes ikke');
  const language = title === 'Siden finnes ikke' ? 'nb' : 'en';
  const navigate = useNavigate();
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `${title} · openNote`;
    workspace.current?.scrollTo(0, 0);
  }, [pathname, title, language]);

  return (
    <div className="app-shell">
      <a lang="en" className="skip-link" href="#workspace">Skip to content</a>
      <aside lang="en" className="sidebar" aria-label="Sidebar">
        <Link to="/" onClick={() => workspace.current?.scrollTo(0, 0)} className="brand nav-item" aria-label="openNote – home">
          <span className="brand-icon"><Icon name="brand" /></span>
          <span className="brand-name">open<span>Note</span></span>
          <span className="nav-tooltip" aria-hidden="true">Home</span>
        </Link>
        <div className="sidebar-divider" />
        <nav className="app-nav" aria-label="Apps">
          <p className="nav-caption">Workspace</p>
          <NavLink {...apps.notes.intent} to="/notes" className="nav-item" aria-label="Notes">
            <Icon name="notes" /><span className="nav-label">Notes</span>
            <span className="nav-tooltip" aria-hidden="true">Notes</span>
          </NavLink>
          <NavLink {...apps.easyWork.intent} to="/easy-work" className="nav-item" aria-label="Easy Work">
            <Icon name="network" /><span className="nav-label">Easy Work</span>
            <span className="nav-tooltip" aria-hidden="true">Easy Work</span>
          </NavLink>
          <NavLink {...apps.todo.intent} to="/todo" className="nav-item" aria-label="Todo">
            <Icon name="todo" /><span className="nav-label">Todo</span>
            <span className="nav-tooltip" aria-hidden="true">Todo</span>
          </NavLink>
          <NavLink {...apps.habits.intent} to="/habits" className="nav-item" aria-label="Habits">
            <Icon name="habits" /><span className="nav-label">Habits</span>
            <span className="nav-tooltip" aria-hidden="true">Habits</span>
          </NavLink>
          <NavLink {...apps.books.intent} to="/books" className="nav-item" aria-label="Books">
            <Icon name="books" /><span className="nav-label">Books</span>
            <span className="nav-tooltip" aria-hidden="true">Books</span>
          </NavLink>
        </nav>
        <div className="session-nav">
          <div className="sidebar-divider" />
          {user?.isModerator && <NavLink to="/admin" className="nav-item" aria-label="Admin">
            <Icon name="admin" /><span className="nav-tooltip" aria-hidden="true">Admin</span>
          </NavLink>}
          {user && <NavLink to={user.needsDisplayName ? '/account' : profilePath(user)} className="nav-item" aria-label={profileLabel}>
            <Icon name="account" /><span className="nav-tooltip" aria-hidden="true">{profileLabel}</span>
          </NavLink>}
          {user ? (
            <button className="nav-item session-control" aria-label="Sign out" disabled={signingOut} onClick={async () => {
              setSigningOut(true);
              setLogoutError(null);
              try { await signOut(); navigate('/'); }
              catch (cause) { setLogoutError(cause instanceof Error ? cause.message : 'Could not sign out.'); }
              finally { setSigningOut(false); }
            }}>
              <Icon name="logout" /><span className="nav-label">Sign out</span>
              <span className="nav-tooltip" aria-hidden="true">Sign out</span>
            </button>
          ) : (
            <NavLink to="/login" className="nav-item session-control" aria-label="Sign in">
              <Icon name="login" /><span className="nav-label">Sign in</span>
              <span className="nav-tooltip" aria-hidden="true">Sign in</span>
            </NavLink>
          )}
        </div>
      </aside>
      {logoutError && <div className="session-error" role="alert">{logoutError}</div>}
      <main id="workspace" className="workspace" ref={workspace} tabIndex={-1}>
        <ContentLanguage.Provider value={language}><Outlet /></ContentLanguage.Provider>
      </main>
      <span className="sr-only" role="status">{title}</span>
    </div>
  );
}
