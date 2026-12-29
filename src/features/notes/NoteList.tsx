import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { dateLabel, type Author, type NoteSummary } from '../../shared/api';
import { Feedback, Pagination } from '../../shared/Content';
import { ProfileNav, ShareLink } from '../../shared/PublicProfile';
import { profilePath } from '../../shared/profile';
import { noteAppearance } from './notePresentation';
import { useNotes } from './notesApi';

export function NoteList({ author }: { author?: Author }) {
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = new URLSearchParams(params);
  query.delete('owner');
  query.delete('profile');
  const detailParams = new URLSearchParams(query);
  if (author) {
    query.set('owner', author.id);
    detailParams.set('profile', '1');
  }
  const resource = useNotes(query);
  return <>{author ? <>
    <header className="page-heading toolbar"><h1>{author.displayName}’s notes</h1><ShareLink /></header>
    <ProfileNav author={author} current="notes" />
    <Link className="text-link all-notes" to="/notes">All notes</Link>
  </> : <header className="page-heading toolbar">
      <h1>Notes</h1>
      <Link className="primary-button" to={{ pathname: "new", search }}>New note</Link>
    </header>}
    <form key={params.toString()} className="filter-bar" onSubmit={event => {
      event.preventDefault(); const form = new FormData(event.currentTarget); const next = new URLSearchParams();
      if (form.get('q')) next.set('q', String(form.get('q')));
      for (const tag of String(form.get('tags') || '').split(',').map(t => t.trim()).filter(Boolean)) next.append('tag', tag);
      if (form.get('sort') === 'views') next.set('sort', 'views');
      if (params.get('star')) next.set('star', params.get('star')!);
      setParams(next);
    }}><label>Search notes<input name="q" defaultValue={params.get('q') || ''} placeholder="Title or text" /></label>
      <label>Topics<input name="tags" defaultValue={params.getAll('tag').join(', ')} placeholder="math, integration" /></label>
      <label>Sort by<select name="sort" defaultValue={params.get('sort') || 'latest'}>
        <option value="latest">{author ? 'Pinned, then latest' : 'Latest'}</option>
        <option value="views">Most viewed</option>
      </select></label>
      <button type="submit">Search</button>
      {params.size > 0 && <button type="button" onClick={() => setParams({})}>Clear</button>}
    </form>
    {params.get('star') && <p className="callout">Showing notes linked to <Link to={`/easy-work/stars/${params.get('star')}`}>this star</Link>.</p>}
    <Feedback resource={resource} />
    {resource.data && <><NoteBoard notes={resource.data.results} search={detailParams.toString()} onTopic={tag => {
      const next = new URLSearchParams(params);
      next.delete('page');
      next.set('tag', tag);
      setParams(next);
    }} />{!resource.data.count && <div className="empty-state"><h2>{params.size ? 'No matching notes' : 'No notes yet'}</h2>
        {import.meta.env.DEV && !author && !params.size && <Link className="text-link" to="example">Read an example note</Link>}</div>}
      <Pagination data={resource.data} page={page} onPage={n => { const next = new URLSearchParams(params); next.set('page', String(n)); setParams(next); }} /></>}
  </>;
}

function NoteBoard({ notes, search, onTopic }: { notes: NoteSummary[]; search: string; onTopic: (tag: string) => void }) {
  const board = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const grid = board.current!;
    // Use short grid rows to pack different heights while keeping DOM and tab order.
    const row = 4;
    const gap = 16;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        card.style.gridRowEnd = `span ${Math.ceil((entry.borderBoxSize[0].blockSize + gap) / row)}`;
      }
      grid.style.gridAutoRows = `${row}px`;
    });
    for (const card of grid.children) observer.observe(card, { box: 'border-box' });
    return () => observer.disconnect();
  }, [notes]);

  return <div className="note-board" ref={board}>
    {notes.map(note => <NoteCard key={note.id} note={note} search={search} onTopic={onTopic} />)}
  </div>;
}

const cardDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function NoteCard({ note, search, onTopic }: { note: NoteSummary; search: string; onTopic: (tag: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const { seed, tone } = noteAppearance(note.id);
  const topics = expanded ? note.tags : note.tags.slice(0, 2);
  return <article className="note-card" data-tone={tone}>
    {note.pinned && new URLSearchParams(search).has('profile') && <span className="eyebrow">Pinned</span>}
    <h2><Link to={{ pathname: '/notes/' + note.id, search }}>{note.title}</Link></h2>
    {note.excerpt && <p style={{ WebkitLineClamp: 3 + (seed % 5) }}>{note.excerpt}</p>}
    {topics.length > 0 && <div className="note-topics">
      {topics.map(tag => <button key={tag} onClick={() => onTopic(tag)}>{tag}</button>)}
      {note.tags.length > 2 && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        aria-label={expanded ? 'Show fewer topics' : `Show ${note.tags.length - 2} more topics`}>
        {expanded ? 'Less' : `+${note.tags.length - 2}`}
      </button>}
    </div>}
    <footer>
      <Link className="note-author" to={profilePath(note.owner)} title={note.owner.displayName}>{note.owner.displayName}</Link>
      <time dateTime={note.updated_at} title={dateLabel(note.updated_at, 'en')}>{cardDate.format(new Date(note.updated_at))}</time>
      <span className="note-views">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {note.view_count.toLocaleString('en')}<span className="sr-only">{note.view_count === 1 ? ' view' : ' views'}</span>
      </span>
    </footer>
  </article>;
}
