import { useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';
import { NoteList } from '../features/notes/NotesPage';
import { useResource, type Author } from '../shared/api';
import { Feedback } from '../shared/Content';
import { useContentText } from '../shared/contentLanguage';
import { PlaceholderPage } from '../shared/PlaceholderPage';
import { profilePath } from '../shared/profile';

export default function ProfilePage({ tab }: { tab: string }) {
  const { search } = useLocation();
  const { username, profileId } = useParams();
  const params = new URLSearchParams(profileId ? { id: profileId } : { name: username! });
  const resource = useResource<Author>('/api/profiles/?' + params);
  const copy = useContentText();
  const author = resource.data;
  if (resource.error === copy.missing) return <PlaceholderPage eyebrow="404" title="Siden finnes ikke">
    <Link className="primary-button" to="/">Til startsiden</Link>
  </PlaceholderPage>;
  if (!author) return <section className="content-page"><Feedback resource={resource} /></section>;
  if (tab === 'books') return <Navigate replace to={'/books/readers/' + author.id} />;
  if (tab === 'easy-work') return <Navigate replace to={'/easy-work?owner=' + author.id} />;
  const path = profilePath(author);
  return <section className="content-page feature-page notes-page">
    <header className="page-heading toolbar">
      <h1>{author.displayName}</h1>
      <ShareLink key={path + search} url={window.location.origin + path + search} />
    </header>
    <nav className="profile-tabs" aria-label="Public profile">
      <Link aria-current="page" to={path}>Notes</Link>
      <Link to={path + '/easy-work'}>Easy Work</Link>
      <Link to={path + '/books'}>Books</Link>
      <Link to="/notes">All notes</Link>
    </nav>
    <NoteList author={author} />
  </section>;
}

function ShareLink({ url }: { url: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  return <div className="share-profile">
    <button type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setStatus('copied'); }
      catch { setStatus('manual'); }
    }}>Copy link</button>
    <span role="status">{status === 'copied' && 'Copied'}</span>
    {status === 'manual' && <input aria-label="Link to notes" readOnly value={url} onFocus={e => e.target.select()} />}
  </div>;
}
