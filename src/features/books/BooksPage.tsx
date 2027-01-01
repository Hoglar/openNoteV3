import { asIs } from '../../shared/previews';
import { useSettledText } from '../../shared/useSettledText';
import { appPath } from '../../shared/profile';
import { preconnect } from 'react-dom';
import { ProfileNav, PublicProfile } from '../../shared/PublicProfile';
import { useState } from 'react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useResource, type Author, type Book, type Page } from '../../shared/api';
import { Feedback, Pagination, WriteGate } from '../../shared/Content';
import { Card, statuses, type Shelf } from './common';
import { AddBook } from './AddBook';
import { BookDetail } from './BookDetail';
import './books.css';

export default function BooksPage() {
  preconnect('https://covers.openlibrary.org', { crossOrigin: 'anonymous' });
  const { user } = useSession();
  return <section className="content-page feature-page books">
    <header className="toolbar"><h1>Books</h1>
      {user && !user.needsDisplayName && <Link className="primary-button" to="/books/add">+ Add book</Link>}
    </header>
    <nav className="book-tabs" aria-label="Books">
      <NavLink to="/books" end>My library</NavLink>
      <NavLink to="/books/explore">Explore</NavLink>
      <NavLink to="/books/readers">Readers</NavLink>
    </nav>
    <Routes>
      <Route index element={<WriteGate>{user && <Library key={user.id} owner={user.id} mine />}</WriteGate>} />
      <Route path="readers/:owner" element={<Reader />} />
      <Route path="readers" element={<Directory key="readers" readers />} />
      <Route path="explore" element={<Directory key="catalogue" />} />
      <Route path="add" element={<WriteGate><AddBook /></WriteGate>} />
      {[':id', 'u/:profileId'].map(path => <Route key={path} path={path} element={
        <PublicProfile detail={<BookDetail />}>{author => <>
          <ProfileNav author={author} current="books" />
          <Library key={author.id} owner={author.id} />
        </>}</PublicProfile>
      } />)}
    </Routes>
  </section>;
}

function Reader() {
  const { owner } = useParams();
  return <Library key={owner} owner={owner!} />;
}

function Library({ owner, mine = false }: { owner: string; mine?: boolean }) {
  const { user } = useSession();
  const [filter, setFilter] = useState(mine ? 'reading' : '');
  const [query, setQuery] = useState('');
  const search = useSettledText(query.trim());
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ owner, status: filter, page: String(page), q: search });
  const resource = useResource<Page<Shelf> & { owner: Author }>(
    '/api/books/library/?' + params, mine && filter === 'reading' && !search && page === 1 ? asIs : undefined);
  return <>
    <div className="toolbar">
      <div className="book-filters" role="group" aria-label="Filter shelf">
        {Object.entries({ ...statuses, '': 'All' }).map(([value, name]) =>
          <button key={value} aria-pressed={value === filter}
            onClick={() => { setFilter(value); setPage(1); }}>{name}</button>)}
      </div>
      <input className="book-search" type="search" aria-label="Search shelf" placeholder="Search shelf" value={query}
        onChange={e => { setQuery(e.target.value); setPage(1); }} />
    </div>
    <Feedback resource={resource} />
    {resource.data && <>
      <p className="meta">{resource.data.owner.displayName}’s public shelf · {resource.data.count} {resource.data.count === 1 ? 'book' : 'books'}
        {user?.id === owner && ' · Progress is public'}</p>
      {!resource.data.count && <div className="empty-state"><h2>{mine && filter === 'reading' && !search
        ? 'No books in progress' : query || filter ? 'No matching books' : 'This shelf is empty'}</h2>
        <Link className="text-link" to="/books/explore">Explore the catalogue →</Link></div>}
      <div className="book-grid">{resource.data.results.map(row =>
        <Card key={row.book.id} book={row.book} row={row} />)}</div>
      <Pagination data={resource.data} page={page} onPage={setPage} />
    </>}
  </>;
}

function Directory({ readers = false }: { readers?: boolean }) {
  const [query, setQuery] = useState('');
  const search = useSettledText(query.trim());
  const [page, setPage] = useState(1);
  const resource = useResource<Page<Author | Book>>(`/api/books/${readers ? 'readers/' : ''}?q=${encodeURIComponent(search)}&page=${page}`);
  return <>
    <label>{readers ? 'Find a reader' : 'Search the shared catalogue'}
      <input type="search" placeholder={readers ? 'Username' : 'Title, author or ISBN'} value={query}
        onChange={e => { setQuery(e.target.value); setPage(1); }} /></label>
    <Feedback resource={resource} />
    {resource.data && <>
      <div className={readers ? 'library-list' : 'book-grid'}>{resource.data.results.map(item =>
        'title' in item ? <Card key={item.id} book={item} /> :
          <Link className="library-item" key={item.id} to={appPath(item, 'books')}>{item.displayName} →</Link>)}</div>
      {!resource.data.count && <p className="muted">No {readers ? 'readers' : 'books'} found.</p>}
      <Pagination data={resource.data} page={page} onPage={setPage} />
    </>}
  </>;
}
