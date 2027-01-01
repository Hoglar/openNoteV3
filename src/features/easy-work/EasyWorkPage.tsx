import { PublicProfile } from '../../shared/PublicProfile';
import { appPath, profilePath } from '../../shared/profile';
import { useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useNavigate, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useResource } from '../../shared/api';
import type { Author, Page, Sky, StarSummary } from '../../shared/api';
import { Feedback, Pagination } from '../../shared/Content';
import { StarMap } from './StarMap';
import { StarDetail } from './StarDetail';
import { EditStar, NewStar } from './StarEditor';
import './easy-work.css';

export default function EasyWorkPage() {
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

function publicMap(sky: Sky): Sky {
  return { ...sky, entries: sky.entries.map(({ star, x, y }) => ({ star, x, y })) };
}

function MapPage({ author }: { author?: Author }) {
  const navigate = useNavigate();
  const { user } = useSession(); const [params, setParams] = useSearchParams();
  const owner = author?.id ?? params.get('owner'); const [query, setQuery] = useState('');
  const resource = useResource<Sky>(`/api/map/${owner ? `?owner=${encodeURIComponent(owner)}` : ''}`, owner ? undefined : publicMap);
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
      {!!resource.data?.entries.length && <p>Hover to see connections. Tap a star to open it.{user && resource.data.owner?.id === user.id && ' Practice brightens a star and its neighbours.'}</p>}
      <a href="#star-library">Star library <span aria-hidden="true">↓</span></a>
    </footer>
  </div><MapDirectory /></>;
}

function MapDirectory() {
  const { user } = useSession();
  const directory = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.01) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.01 });
    observer.observe(directory.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={directory} className="map-directory" onFocus={() => setVisible(true)}>
    {!user && <p className="callout"><Link to="/login">Sign in</Link> to build your own map.</p>}
    <div className="discovery-grid">
      <section>
        <h2 id="star-library" tabIndex={-1}>Star library</h2>
        <div><StarLibrary enabled={visible} /></div>
      </section>
      <section>
        <h2>Explore other maps</h2>
        <div><MapOwners enabled={visible} /></div>
      </section>
    </div>
  </div>;
}

function StarLibrary({ enabled }: { enabled: boolean }) {
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1);
  const resource = useResource<Page<StarSummary>>(enabled ? `/api/stars/?q=${encodeURIComponent(query)}&page=${page}` : null);
  return <><label>Search the library<input type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Fourier, Markdown, physics…" /></label><Feedback resource={resource} />
    {resource.data && <><div className="library-list">{resource.data.results.map(star => <Link className="library-item" key={star.id} to={`/easy-work/stars/${star.id}`}><span className="star-glyph" aria-hidden="true">✦</span><span><strong>{star.title}</strong><span className="meta">{star.owner.displayName} · {star.exercise_count} {star.exercise_count === 1 ? 'exercise' : 'exercises'}</span></span><span aria-hidden="true">↗</span></Link>)}</div>
      {!resource.data.count && <p className="muted">No stars found.</p>}<Pagination data={resource.data} page={page} onPage={setPage} /></>}
  </>;
}

function MapOwners({ enabled }: { enabled: boolean }) {
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1);
  const resource = useResource<Page<Author>>(enabled ? `/api/map-owners/?q=${encodeURIComponent(query)}&page=${page}` : null);
  return <><label>Search by username<input type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></label><Feedback resource={resource} />
    {resource.data && <><div className="library-list">{resource.data.results.map(owner => <Link className="library-item" key={owner.id} to={appPath(owner, 'easy-work')}>{owner.displayName}<span aria-hidden="true">↗</span></Link>)}</div>
      {!resource.data.count && <p className="muted">No maps found.</p>}<Pagination data={resource.data} page={page} onPage={setPage} /></>}
  </>;
}
