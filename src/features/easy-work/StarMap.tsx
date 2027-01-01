import { spaceMapPoints } from '../../shared/spaceMapPoints';
import { closestStar } from '../../shared/closestStar';
import { Fragment, memo, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Sky } from '../../shared/api';
import { useSession } from '../auth/Session';
import { useSkyView } from './useSkyView';
import { BookLinks } from './BookLinks';

type SetStar = Dispatch<SetStateAction<string | null>>;

type MapPoint = {
  star: { id: string; title: string };
  x: number; y: number; light?: number; bookId?: string; diameter?: number;
};

function foundationId({ source, target, relation }: Pick<Sky['connections'][number], 'source' | 'target' | 'relation'>) {
  if (relation === 'builds_on') return target;
  if (relation === 'foundation_for') return source;
  return null;
}

function pointPath(entry: MapPoint) {
  return entry.bookId ? `/books/${entry.bookId}` : `/easy-work/stars/${entry.star.id}`;
}

const StarButton = memo(function StarButton({ entry, highlighted, matched, isSelected, setHovered, setSelected }: {
  entry: MapPoint; highlighted: boolean; matched: boolean; isSelected: boolean;
  setHovered: SetStar; setSelected: SetStar;
}) {
  const { id, title } = entry.star;
  const navigate = useNavigate();
  const pressing = useRef(false);
  return <button data-star-id={id} className={`sky-star ${entry.bookId ? 'book-star' : ''} ${highlighted ? 'highlighted' : ''} ${matched ? 'matched' : ''}`}
    style={{ left: `${entry.x}%`, top: `${entry.y}%` }} aria-label={entry.bookId ? `Book: ${title}` : title} data-path={pointPath(entry)}
    onMouseMove={event => setHovered(closestStar(event.currentTarget, event.clientX, event.clientY).dataset.starId!)}
    onMouseLeave={() => setHovered(null)}
    onPointerDown={() => { pressing.current = true; }}
    onPointerUp={() => { pressing.current = false; }}
    onPointerCancel={() => { pressing.current = false; }}
    onFocus={() => {
      if (!pressing.current) { setHovered(null); setSelected(id); }
    }}
    onClick={event => {
      // Keyboard and assistive technology clicks target the focused button directly.
      const button = event.detail === 0 ? event.currentTarget :
        closestStar(event.currentTarget, event.clientX, event.clientY);
      navigate(button.dataset.path!);
    }}>
    <span className="star-dot" style={{ width: entry.diameter, height: entry.diameter }}>
      {!entry.bookId && <span className="practice-glow" style={{ opacity: entry.light ?? 0 }} />}
    </span>
    {!isSelected && <span className="star-name">{entry.bookId && 'Book · '}{title}</span>}
  </button>;
});

export function StarMap({ sky, query, replace }: { sky: Sky; query: string; replace: (sky: Sky) => void }) {
  const [selected, setSelected] = useState<string | null>(null); const [hovered, setHovered] = useState<string | null>(null);
  const active = hovered ?? selected;
  const topics = useMemo(() => {
    const foundations = new Map<string, number>();
    const related = new Map<string, number>();
    for (const edge of sky.connections) {
      const base = foundationId(edge);
      if (base) foundations.set(base, (foundations.get(base) ?? 0) + 1);
      else for (const id of [edge.source, edge.target]) related.set(id, (related.get(id) ?? 0) + 1);
    }
    return sky.entries.map(entry => {
      const id = entry.star.id;
      const dependants = foundations.get(id) ?? 0;
      const extraNeighbours = Math.max(0, (related.get(id) ?? 0) - 1);
      return { ...entry, diameter: Math.min(16, 6 + 3 * dependants + 2 * extraNeighbours) };
    });
  }, [sky.entries, sky.connections]);
  const entries = useMemo(() => spaceMapPoints<MapPoint>([
    ...topics,
    ...(sky.books ?? []).map(book => ({
      x: book.x, y: book.y, bookId: book.id, star: { id: 'book-' + book.id, title: book.title },
    })),
  ]), [topics, sky.books]);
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
    <div className="sky-frame" onKeyDown={event => {
      if (event.key === 'Escape' && !popup.current?.querySelector('dialog[open]')) setSelected(null);
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setSelected(null);
    }}>
    <div {...handlers} className={`sky-viewport${zoom > 1 ? ' zoomed' : ''}`} aria-label="Star map" tabIndex={0}>
    <div className="star-sky" onPointerDown={event => {
      if (!(event.target as HTMLElement).closest('.star-popup')) setSelected(null);
    }} style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
    <svg className="constellations" viewBox="0 0 1000 650" preserveAspectRatio="none" aria-hidden="true">
      <defs><marker id="foundation-arrow" markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto">
        <path d="M1 1 L9 5 L1 9 L3 5 Z" fill="#9af4f6" />
      </marker></defs>
      {connections.filter(edge => edge.source === active || edge.target === active).map(edge => {
      const source = points.get(edge.source); const target = points.get(edge.target);
      if (!source || !target) return null;
      const foundation = foundationId(edge);
      if (!foundation) {
        return <line key={edge.id} x1={source.x * 10} y1={source.y * 6.5} x2={target.x * 10} y2={target.y * 6.5} />;
      }
      const [base, next] = foundation === edge.source ? [source, target] : [target, source];
      const middle = `${(base.x + next.x) * 5},${(base.y + next.y) * 3.25}`;
      return <polyline key={edge.id} markerMid="url(#foundation-arrow)"
        points={`${base.x * 10},${base.y * 6.5} ${middle} ${next.x * 10},${next.y * 6.5}`} />;
    })}</svg>
    {entries.map(entry => {
      const { id, title } = entry.star;
      const isSelected = selected === id && !!ownMap && !entry.bookId;
      return <Fragment key={id}>
        <StarButton entry={entry} highlighted={active === id} isSelected={isSelected}
          matched={matchIds.has(id)} setHovered={setHovered} setSelected={setSelected} />
        {isSelected && <div ref={popup} className="star-popup"
          style={{
            left: `clamp(.5rem, calc(${entry.x}% - 5.5rem), calc(100% - 11.5rem))`,
            ...(entry.y > 50 ? { bottom: `calc(${100 - entry.y}% + 22px)` } : { top: `calc(${entry.y}% + 22px)` }),
          }}>
          <strong>{title}</strong>
          {sky.connections.some(c => (c.source === id || c.target === id) && (c.relation === 'builds_on' || c.relation === 'foundation_for')) &&
            <small>Foundation → Topic</small>}
          <Link to={`/easy-work/new?connect=${id}&from=map`}>+ Add linked star</Link>
          <BookLinks topic={id} sky={sky} replace={updated => { replace(updated); setSelected(null); }} />
        </div>}
      </Fragment>;
    })}
    </div></div></div>
  </>;
}
