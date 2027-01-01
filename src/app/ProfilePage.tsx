import { spaceMapPoints } from '../shared/spaceMapPoints';
import { closestStar } from '../shared/closestStar';
import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useSession } from '../features/auth/Session';
import { Cover } from '../features/books/common';
import '../features/books/books.css';
import { Icon } from '../shared/Icon';
import { ProfileNav, PublicProfile, ShareLink } from '../shared/PublicProfile';
import { useMutation, type Author, type NoteSummary, type Book } from '../shared/api';
import { appPath, type PublicApp } from '../shared/profile';
import './profile.css';

type Point = { id: string; bookId?: string; title: string; x: number; y: number };
type Portfolio = {
  bio: string;
  counts: { notes: number; stars: number; books: number };
  notes: NoteSummary[];
  stars: Point[];
  edges: [string, string][];
  reading: Pick<Book, 'id' | 'title' | 'author' | 'isbn' | 'cover_id'>[];
  activity: { kind: 'book' | 'note' | 'star'; id: string; title: string; updated: string }[];
};

export default function ProfilePage({ tab }: { tab: PublicApp | '' }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const legacySearch = ['q', 'tag', 'sort', 'star', 'page', 'book'].some(key => params.has(key));
  return <section className="content-page feature-page portfolio">
    {tab || legacySearch
      ? <PublicProfile>{author => <Navigate replace to={{ pathname: appPath(author, tab || 'notes'), search }} />}</PublicProfile>
      : <PublicProfile<Author & { overview: Portfolio }> overview>{(author, replace) =>
          <Overview key={author.id} author={author} data={author.overview}
            saveBio={bio => replace({ ...author, overview: { ...author.overview, bio } })} />}
        </PublicProfile>}
  </section>;
}

function Overview({ author, data, saveBio }: { author: Author; data: Portfolio; saveBio: (bio: string) => void }) {
  const { user } = useSession();
  const notes = appPath(author, 'notes');
  const sky = appPath(author, 'easy-work');
  const books = appPath(author, 'books');
  const own = user?.id === author.id;
  return <>
    <header className="toolbar">
      <h1>{author.displayName}</h1>
      <div className="profile-actions">
        <ShareLink />
        {own && <Link className="profile-settings" to="/account" aria-label="Account settings" title="Account settings">
          <Icon name="settings" />
        </Link>}
      </div>
    </header>
    <ProfileNav author={author} />
    <div className="profile-intro">
      <div>
        {own ? <Bio text={data.bio} saved={saveBio} />
          : data.bio && <p className="profile-bio">{data.bio}</p>}
        <div className="profile-totals">
          <Link to={notes}><strong>{data.counts.notes}</strong>Notes</Link>
          <Link to={sky}><strong>{data.counts.stars}</strong>Stars</Link>
          <Link to={books}><strong>{data.counts.books}</strong>Books</Link>
        </div>
      </div>
      <MiniMap data={data} path={sky} />
    </div>
    <section>
      <div className="section-heading"><h2>{data.notes[0]?.pinned ? 'Featured notes' : 'Latest notes'}</h2>
        <Link className="text-link" to={notes}>View all →</Link></div>
      <div className="profile-notes">{data.notes.map(note =>
        <Link key={note.id} to={'/notes/' + note.id + '?profile=1'}>
          <strong>{note.title}</strong><p>{note.excerpt}</p>
        </Link>)}</div>
      {!data.counts.notes && <p className="muted">No public notes yet.</p>}
    </section>
    <div className="profile-bottom">
      <section>
        <div className="section-heading"><h2>Currently reading</h2><Link className="text-link" to={books}>Books →</Link></div>
        <div className="profile-reading">{data.reading.map(book =>
          <Link key={book.id} to={'/books/' + book.id}><Cover book={book} /><span>{book.title}</span></Link>)}</div>
        {!data.reading.length && <p className="muted">No books in progress.</p>}
      </section>
      <section>
        <h2>Recent activity</h2>
        {data.activity.map(item => <Link className="profile-event" key={item.kind + item.id}
          to={{ note: '/notes/', star: '/easy-work/stars/', book: '/books/' }[item.kind] + item.id}>
          <small>{item.kind}</small><span>{item.title}</span>
          <time dateTime={item.updated}>{new Date(item.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</time>
        </Link>)}
        {!data.activity.length && <p className="muted">No public activity yet.</p>}
      </section>
    </div>
  </>;
}

function Bio({ text, saved }: { text: string; saved: (bio: string) => void }) {
  const [editing, setEditing] = useState(false);
  const mutation = useMutation();
  if (!editing) return <>
    {text && <p className="profile-bio">{text}</p>}
    <button onClick={() => setEditing(true)}>{text ? 'Edit bio' : 'Add bio'}</button>
  </>;
  return <form onSubmit={event => {
    event.preventDefault();
    const bio = new FormData(event.currentTarget).get('bio');
    void mutation.run(async () => {
      const result = await mutation.send<{ bio: string }>('/api/auth/bio/', 'PATCH', { bio });
      saved(result.bio);
      setEditing(false);
    });
  }}>
    <label>Public bio (up to 280 characters)
      <textarea name="bio" defaultValue={text} maxLength={280} rows={4} disabled={mutation.busy} autoFocus />
    </label>
    <div className="actions"><button disabled={mutation.busy}>Save bio</button>
      <button type="button" disabled={mutation.busy} onClick={() => setEditing(false)}>Cancel</button></div>
    {mutation.error && <p role="alert">{mutation.error}</p>}
  </form>;
}

function MiniMap({ data, path }: { data: Portfolio; path: string }) {
  const [active, setActive] = useState<Point>();
  const stars = useMemo(() => spaceMapPoints(data.stars), [data.stars]);
  const points = new Map(stars.map(p => [p.id, p]));
  return <section className="profile-sky">
    <div className="profile-field">
      <svg aria-hidden="true" className="constellations">
        {data.edges.map(([a,b]) => {
          const start = points.get(a), end = points.get(b);
          return start && end && <line key={a+b} x1={start.x+'%'} y1={start.y+'%'} x2={end.x+'%'} y2={end.y+'%'} />;
        })}
      </svg>
      {stars.map(p => <Link key={p.id} data-star-id={p.id} className={p.bookId ? 'sky-star book-star' : 'sky-star'}
        aria-label={p.bookId ? 'Book: ' + p.title : p.title}
        style={{ left: p.x + '%', top: p.y + '%' }} to={p.bookId ? '/books/' + p.bookId : '/easy-work/stars/' + p.id}
        onClick={event => {
          if (!event.detail || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const nearest = closestStar(event.currentTarget, event.clientX, event.clientY);
          if (nearest !== event.currentTarget) {
            event.preventDefault();
            nearest.click();
          }
        }}
        onFocus={() => setActive(p)} onBlur={() => setActive(undefined)}
        onMouseMove={event => {
          const nearest = closestStar(event.currentTarget, event.clientX, event.clientY);
          setActive(points.get(nearest.dataset.starId!));
        }} onMouseLeave={() => setActive(undefined)}>
        <span className="star-dot" />
      </Link>)}
      {!points.size && <span className="muted">No stars yet</span>}
    </div>
    <Link className="profile-sky-link" to={path}><span>{active?.title || 'Knowledge map'}</span> ↗</Link>
  </section>;
}
