import { useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { relationFrom, relationLabels, RelationPicker } from './RelationPicker';
import { useMutation, type Relation, type Sky, type Star, type StarSummary } from '../../shared/api';

const pageSize = 3;

type Connection = Sky['connections'][number];

export function StarConnections({ star, sky, picker, replace }: {
  star: Star;
  sky: Sky;
  picker: RefObject<HTMLDialogElement | null>;
  replace: (sky: Sky) => void;
}) {
  const [query, setQuery] = useState('');
  const [showConnected, setShowConnected] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const [notice, setNotice] = useState('');
  const mutation = useMutation();
  const [choices, setChoices] = useState<Record<string, Relation>>({});
  const links = new Map<string, Connection>();
  for (const edge of sky.connections) {
    if (edge.source === star.id) links.set(edge.target, edge);
    if (edge.target === star.id) links.set(edge.source, edge);
  }
  const others = sky.entries.map(entry => entry.star).filter(item => item.id !== star.id);
  const neighbours = others.filter(item => links.has(item.id));
  const term = query.trim().toLowerCase();
  const matches = term
    ? others.filter(item => item.title.toLowerCase().includes(term))
      .sort((a, b) => Number(links.has(b.id)) - Number(links.has(a.id)))
    : showConnected ? neighbours : [];

  function save(item: StarSummary, relation?: Relation) {
    const edge = links.get(item.id);
    void mutation.run(async () => {
      const remaining = sky.connections.filter(c => c.id !== edge?.id);
      if (relation) {
        const updated = await mutation.send<Connection>('/api/connections/', 'POST',
          { source: star.id, target: item.id, relation });
        replace({ ...sky, connections: [...remaining, updated] });
        setNotice(`${star.title} · ${relationLabels[relation]} · ${item.title}`);
      } else if (edge) {
        await mutation.send(`/api/connections/${edge.id}/`, 'DELETE');
        replace({ ...sky, connections: remaining });
        setNotice(`Disconnected from ${item.title}`);
      }
      picker.current?.close();
    });
  }

  return <>
    {notice && <p role="status" className="meta">{notice}</p>}
    {neighbours.length > 0 && <nav className="star-neighbours" aria-label="Connected on my map">
      <span className="muted">Connected on my map</span>
      {neighbours.slice(0, 4).map(item => <span key={item.id}>
        <span className="muted">{relationLabels[relationFrom(links.get(item.id)!, star.id)]} </span>
        <Link to={`/easy-work/stars/${item.id}`}>{item.title}</Link>
      </span>)}
      <button onClick={() => { setShowConnected(true); picker.current?.showModal(); }}>
        View all ({neighbours.length})
      </button>
    </nav>}
    <dialog ref={picker} className="connect-dialog" aria-labelledby="connect-title"
      onClose={() => { setQuery(''); setChoices({}); setShowConnected(false); setLimit(pageSize); }} onCancel={event => { if (mutation.busy) event.preventDefault(); }}>
      <div className="section-heading"><h2 id="connect-title">Connect</h2>
        <button disabled={mutation.busy} onClick={() => picker.current?.close()}>Close</button>
      </div>
      <p className="meta">From {star.title} · On your map only</p>
      <label>Find a star on your map
        <input ref={field => { if (field) field.autofocus = true; }} type="search" placeholder="Search by title" value={query} onChange={e => {
          setQuery(e.target.value);
          setLimit(pageSize);
        }} />
      </label>
      <Link className="text-link" to={`/easy-work/new?connect=${star.id}`}>+ New connected star</Link>
      {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
      {term && !matches.length && <p role="status" className="muted">No matching stars on your map.</p>}
      {matches.length > 0 && <ul className="connection-list">{matches.slice(0, limit).map(item => {
        const edge = links.get(item.id);
        const current = edge && relationFrom(edge, star.id);
        const choice = choices[item.id] ?? current ?? 'related';
        return <li key={item.id}>
          <span><Link to={`/easy-work/stars/${item.id}`}>{item.title}</Link><small>By {item.owner.displayName}</small></span>
          <RelationPicker label={`${star.title} relationship to ${item.title}`} value={choice}
            change={value => setChoices({ ...choices, [item.id]: value })} disabled={mutation.busy} />
          {edge && current === choice ?
            <button disabled={mutation.busy} onClick={() => save(item)}>Disconnect<span className="sr-only"> {item.title}</span></button> :
            <button disabled={mutation.busy} onClick={() => save(item, choice)}>
              {edge ? 'Save' : 'Connect'}<span className="sr-only"> {item.title}</span>
            </button>}
        </li>;
      })}</ul>}
      {matches.length > limit && <button onClick={() => setLimit(limit + pageSize)}>Show more ({matches.length - limit})</button>}
    </dialog>
  </>;
}
