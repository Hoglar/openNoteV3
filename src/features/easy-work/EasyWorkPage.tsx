import { PublicProfile } from '../../shared/PublicProfile';
import { appPath, profilePath } from '../../shared/profile';
import { Fragment, memo, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link, Route, Routes, useNavigate, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useResource } from '../../shared/api';
import type { Author, Page, Sky, StarSummary } from '../../shared/api';
import { Feedback, Pagination } from '../../shared/Content';
import { useSkyView } from './useSkyView';
import { BookLinks } from './BookLinks';
import { StarDetail } from './StarDetail';
import { EditStar, NewStar } from './StarEditor';

export function EasyWorkPage() {
  return <section className="content-page feature-page easy-work-page"><Routes>
    <Route index element={<MapPage />} />
    {[':username', 'u/:profileId'].map(path => <Route key={path} path={path} element={
      <PublicProfile>{author => <MapPage key={author.id} author={author} />}</PublicProfile>
    } />)}
    <Route path="new" element={<NewStar />} />
    <Route path="stars/:id/edit" element={<EditStar />} />
    <Route path="stars/:id" element={<StarDetail />} />
    <Route path="*" element={<p>Page not found. <Link to="/easy-work">Back to Easy Work</Link></p>} />
  </Routes></section>;
}

function MapPage({ author }: { author?: Author }) {
  const navigate = useNavigate();
  const { user, loading } = useSession(); const [params, setParams] = useSearchParams();
  const owner = author?.id ?? params.get('owner'); const [query, setQuery] = useState('');
  const resource = useResource<Sky>(loading ? null : `/api/map/${owner ? `?owner=${encodeURIComponent(owner)}` : ''}`);
  return <><div className="map-screen">
    <header className="map-tools">
      <div className="map-title"><h1>Easy Work</h1>
        <p>{author ? <Link className="text-link" to={profilePath(author)}>{author.displayName}’s map</Link> : resource.data?.owner ? `${resource.data.owner.displayName}’s map` : 'Your star map'}</p>
      </div>
      <label className="map-search"><span className="sr-only">Search this map</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this map" />
      </label>
      <div className="map-actions">
        {owner && user && <button onClick={() => { if (author) navigate('/easy-work'); else setParams({}); setQuery(''); }}>My map</button>}
        <Link className="primary-button" to="/easy-work/new">New star</Link>
      </div>
    </header>
    <Feedback resource={resource} />
    {resource.data && <StarMap key={owner || user?.id || 'empty'} sky={resource.data} query={query.trim()} replace={resource.replaceData} />}
    <footer className="map-footer">
      {!!resource.data?.entries.length && <p>Select a star to see its connections.{user && resource.data.owner?.id === user.id && ' Practice brightens a star and its neighbours.'}</p>}
      <a href="#star-library">Star library <span aria-hidden="true">↓</span></a>
    </footer>
  </div><div className="map-directory">
    {!user && <p className="callout"><Link to="/login">Sign in</Link> to build your own map.</p>}
    <div className="discovery-grid">
      <section>
        <h2 id="star-library" tabIndex={-1}>Star library</h2>
        <div><StarLibrary /></div>
      </section>
      <section>
        <h2>Explore other maps</h2>
        <div><MapOwners /></div>
      </section>
    </div>
  </div></>;
}

// Keep full touch targets, resolving overlaps in screen pixels at the current zoom.
function closestStar(button: HTMLButtonElement, x: number, y: number) {
  let nearest = button;
  let best = Infinity;
  for (const hit of document.elementsFromPoint(x, y)) {
    if (!(hit instanceof HTMLButtonElement) || !hit.dataset.starId || hit.parentElement !== button.parentElement) continue;
    const rect = hit.getBoundingClientRect();
    const distance = Math.hypot(x - rect.left - rect.width / 2, y - rect.top - rect.height / 2);
    if (distance < best) {
      best = distance;
      nearest = hit;
    }
  }
  return nearest;
}

type SetStar = Dispatch<SetStateAction<string | null>>;

type MapPoint = {
  star: { id: string; title: string };
  x: number; y: number; light?: number; bookId?: string;
};

function pointPath(entry: MapPoint) {
  return entry.bookId ? `/books/${entry.bookId}` : `/easy-work/stars/${entry.star.id}`;
}

const StarButton = memo(function StarButton({ entry, highlighted, matched, isSelected, setHovered, setSelected }: {
  entry: MapPoint; highlighted: boolean; matched: boolean; isSelected: boolean;
  setHovered: SetStar; setSelected: SetStar;
}) {
  const { id, title } = entry.star;
  return <button data-star-id={id} className={`sky-star ${entry.bookId ? 'book-star' : ''} ${highlighted ? 'highlighted' : ''} ${matched ? 'matched' : ''}`}
    style={{ left: `${entry.x}%`, top: `${entry.y}%` }} aria-label={entry.bookId ? `Book: ${title}` : title} aria-pressed={isSelected}
    onMouseMove={event => setHovered(closestStar(event.currentTarget, event.clientX, event.clientY).dataset.starId!)}
    onMouseLeave={() => setHovered(null)}
    onFocus={() => setHovered(id)} onBlur={() => setHovered(null)}
    onClick={event => {
      // Keyboard and assistive technology clicks target the focused button directly.
      const button = event.detail === 0 ? event.currentTarget :
        closestStar(event.currentTarget, event.clientX, event.clientY);
      const chosen = button.dataset.starId!;
      button.focus({ preventScroll: true });
      setHovered(chosen);
      setSelected(previous => previous === chosen ? null : chosen);
    }}>
    <span className="star-dot">{!entry.bookId && <span className="practice-glow" style={{ opacity: entry.light ?? 0 }} />}</span>{!isSelected && <span className="star-name">{entry.bookId && 'Book · '}{title}</span>}
  </button>;
});

function StarMap({ sky, query, replace }: { sky: Sky; query: string; replace: (sky: Sky) => void }) {
  const [selected, setSelected] = useState<string | null>(null); const [hovered, setHovered] = useState<string | null>(null);
  const active = hovered || selected;
  const entries = useMemo<MapPoint[]>(() => [
    ...sky.entries,
    ...(sky.books ?? []).map(book => ({
      x: book.x, y: book.y, bookId: book.id, star: { id: 'book-' + book.id, title: book.title },
    })),
  ], [sky.entries, sky.books]);
  const points = useMemo(() => new Map(entries.map(e => [e.star.id, e])), [entries]);
  const connections = useMemo(() => [
    ...sky.connections,
    ...(sky.books ?? []).flatMap(book => book.topics.map(topic => ({
      id: book.id + topic, source: topic, target: 'book-' + book.id, relation: 'related' as const,
    }))),
  ], [sky.connections, sky.books]);
  const matches = useMemo(() => {
    if (!query) return [];
    const term = query.toLocaleLowerCase();
    return entries.filter(e => e.star.title.toLocaleLowerCase().includes(term));
  }, [entries, query]);
  const matchIds = useMemo(() => new Set(matches.map(e => e.star.id)), [matches]);
  const { user } = useSession();
  const ownMap = user && !user.needsDisplayName && user.id === sky.owner?.id;
  const { zoom, zoomBy, center, reset, handlers } = useSkyView();
  const list = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    setHovered(null);
    setSelected(null);
    if (list.current) list.current.open = false;
  }, [query]);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    popup.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);
  const results = query && <details ref={list} className="search-results"
    onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.open = false; }}>
    <summary aria-live="polite">{matches.length}<span> {matches.length === 1 ? 'match' : 'matches'}</span></summary>
    {!!matches.length && <div>{matches.map(entry => <span key={entry.star.id}>
      <Link to={pointPath(entry)}>{entry.bookId ? 'Book · ' : '✦ '}{entry.star.title}</Link>
      <button aria-label={`Locate ${entry.star.title}`} onClick={() => {
        if (list.current) list.current.open = false;
        setHovered(null); center(entry); setSelected(entry.star.id);
      }}>Locate</button>
    </span>)}</div>}
  </details>;
  if (!sky.entries.length) return <div className="sky-viewport"><div className="star-sky">
    <div className="sky-empty"><span aria-hidden="true">✧</span><h3>No stars on this map yet</h3><p>Create a star or find one in the library.</p></div>
  </div></div>;
  return <>
    <div className="sky-toolbar">
    {results}
    <div className="sky-controls" role="group" aria-label="Map zoom">
      <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => zoomBy(0.8)}>−</button>
      <span>{Math.round(zoom * 100)}%</span>
      <button aria-label="Zoom in" disabled={zoom >= 5} onClick={() => zoomBy(1.25)}>+</button>
      <button onClick={() => { reset(); setSelected(null); setHovered(null); }}>Overview</button>
    </div>
    </div>
    <div className="sky-frame">
    <div {...handlers} className={`sky-viewport${zoom > 1 ? ' zoomed' : ''}`} aria-label="Star map" tabIndex={0}>
    <div className="star-sky" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
    <svg className="constellations" viewBox="0 0 1000 650" preserveAspectRatio="none" aria-hidden="true">
      <defs><marker id="foundation-arrow" markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto">
        <path d="M1 1 L9 5 L1 9 L3 5 Z" fill="#9af4f6" />
      </marker></defs>
      {connections.filter(edge => edge.source === active || edge.target === active).map(edge => {
      const source = points.get(edge.source); const target = points.get(edge.target);
      if (!source || !target) return null;
      if (!edge.relation || edge.relation === 'related') {
        return <line key={edge.id} x1={source.x * 10} y1={source.y * 6.5} x2={target.x * 10} y2={target.y * 6.5} />;
      }
      const [base, next] = edge.relation === 'builds_on' ? [target, source] : [source, target];
      const middle = `${(base.x + next.x) * 5},${(base.y + next.y) * 3.25}`;
      return <polyline key={edge.id} markerMid="url(#foundation-arrow)"
        points={`${base.x * 10},${base.y * 6.5} ${middle} ${next.x * 10},${next.y * 6.5}`} />;
    })}</svg>
    {entries.map(entry => {
      const { id, title } = entry.star;
      const isSelected = selected === id;
      return <Fragment key={id}>
        <StarButton entry={entry} highlighted={active === id} isSelected={isSelected}
          matched={matchIds.has(id)} setHovered={setHovered} setSelected={setSelected} />
        {isSelected && <div ref={popup} className="star-popup"
          style={{
            left: `clamp(.5rem, calc(${entry.x}% - 5.5rem), calc(100% - 11.5rem))`,
            ...(entry.y > 50 ? { bottom: `calc(${100 - entry.y}% + 22px)` } : { top: `calc(${entry.y}% + 22px)` }),
          }}>
          <Link to={pointPath(entry)}><strong>{title}</strong><span>{entry.bookId ? 'Open book' : 'Open star'} <span aria-hidden="true">→</span></span></Link>
          {sky.connections.some(c => (c.source === id || c.target === id) && (c.relation === 'builds_on' || c.relation === 'foundation_for')) &&
            <small>Foundation → Topic</small>}
          {ownMap && !entry.bookId && <>
            <Link to={`/easy-work/new?connect=${id}&from=map`}>+ Add linked star</Link>
            <BookLinks topic={id} sky={sky} replace={updated => { replace(updated); setSelected(null); }} />
          </>}
        </div>}
      </Fragment>;
    })}
    </div></div></div>
  </>;
}

function StarLibrary() {
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1);
  const resource = useResource<Page<StarSummary>>(`/api/stars/?q=${encodeURIComponent(query)}&page=${page}`);
  return <><label>Search the library<input type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Fourier, Markdown, physics…" /></label><Feedback resource={resource} />
    {resource.data && <><div className="library-list">{resource.data.results.map(star => <Link className="library-item" key={star.id} to={`/easy-work/stars/${star.id}`}><span className="star-glyph" aria-hidden="true">✦</span><span><strong>{star.title}</strong><span className="meta">{star.owner.displayName} · {star.exercise_count} {star.exercise_count === 1 ? 'exercise' : 'exercises'}</span></span><span aria-hidden="true">↗</span></Link>)}</div>
      {!resource.data.count && <p className="muted">No stars found.</p>}<Pagination data={resource.data} page={page} onPage={setPage} /></>}
  </>;
}

function MapOwners() {
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1);
  const resource = useResource<Page<Author>>(`/api/map-owners/?q=${encodeURIComponent(query)}&page=${page}`);
  return <><label>Search by username<input type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></label><Feedback resource={resource} />
    {resource.data && <><div className="library-list">{resource.data.results.map(owner => <Link className="library-item" key={owner.id} to={appPath(owner, 'easy-work')}>{owner.displayName}<span aria-hidden="true">↗</span></Link>)}</div>
      {!resource.data.count && <p className="muted">No maps found.</p>}<Pagination data={resource.data} page={page} onPage={setPage} /></>}
  </>;
}
