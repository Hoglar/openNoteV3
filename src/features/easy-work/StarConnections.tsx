import { useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { useMutation, type Sky, type Star, type StarSummary } from '../../shared/api';

type Connection = Sky['connections'][number];

export function StarConnections({ star, sky, picker, replace }: {
  star: Star;
  sky: Sky;
  picker: RefObject<HTMLDialogElement | null>;
  replace: (sky: Sky) => void;
}) {
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const mutation = useMutation();
  const links = new Map<string, Connection>();
  for (const edge of sky.connections) {
    if (edge.source === star.id) links.set(edge.target, edge);
    if (edge.target === star.id) links.set(edge.source, edge);
  }
  const others = sky.entries.map(entry => entry.star).filter(item => item.id !== star.id);
  const neighbours = others.filter(item => links.has(item.id));
  const matches = others.filter(item => item.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(links.has(b.id)) - Number(links.has(a.id)));

  function toggle(item: StarSummary) {
    const edge = links.get(item.id);
    void mutation.run(async () => {
      if (edge) {
        await mutation.send(`/api/connections/${edge.id}/`, 'DELETE');
        replace({ ...sky, connections: sky.connections.filter(c => c.id !== edge.id) });
      } else {
        const added = await mutation.send<Connection>('/api/connections/', 'POST', { source: star.id, target: item.id });
        replace({ ...sky, connections: [...sky.connections, added] });
      }
      setNotice(`${edge ? 'Disconnected from' : 'Connected to'} ${item.title}`);
      picker.current?.close();
    });
  }

  return <>
    {notice && <p role="status" className="meta">{notice}</p>}
    {neighbours.length > 0 && <nav className="star-neighbours" aria-label="Connected on my map">
      <span className="muted">Connected on my map</span>
      {neighbours.slice(0, 4).map(item => <Link key={item.id} to={`/easy-work/stars/${item.id}`}>
        <span aria-hidden="true">✦ </span>{item.title}
      </Link>)}
      {neighbours.length > 4 && <button onClick={() => picker.current?.showModal()}>View all ({neighbours.length})</button>}
    </nav>}
    <dialog ref={picker} className="connect-dialog" aria-labelledby="connect-title"
      onClose={() => setQuery('')} onCancel={event => { if (mutation.busy) event.preventDefault(); }}>
      <div className="section-heading"><h2 id="connect-title">Connect</h2>
        <button disabled={mutation.busy} onClick={() => picker.current?.close()}>Close</button>
      </div>
      <p className="meta">From {star.title} · On your map only</p>
      <label>Find a star on your map
        <input ref={field => { if (field) field.autofocus = true; }} type="search" placeholder="Search by title" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <Link className="text-link" to={`/easy-work/new?connect=${star.id}`}>+ New connected star</Link>
      {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
      {!matches.length && <p className="muted">No matching stars on your map.</p>}
      <ul className="connection-list">{matches.map(item => <li key={item.id}>
        <span><Link to={`/easy-work/stars/${item.id}`}>{item.title}</Link><small>By {item.owner.displayName}</small></span>
        <button disabled={mutation.busy} onClick={() => toggle(item)}>
          {links.has(item.id) ? 'Disconnect' : 'Connect'}<span className="sr-only"> {item.title}</span>
        </button>
      </li>)}</ul>
    </dialog>
  </>;
}
