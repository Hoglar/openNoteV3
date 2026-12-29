import { useSettledText } from './useSettledText';
import { useState } from 'react';
import { useResource, type Book, type Page } from './api';
import { Feedback, Pagination } from './Content';

export function BookPicker({ select }: { select: (book: Book) => void }) {
  const [query, setQuery] = useState('');
  const search = useSettledText(query.trim());
  const [page, setPage] = useState(1);
  const results = useResource<Page<Book>>(search && search === query.trim() ?
    `/api/books/?q=${encodeURIComponent(search)}&page=${page}` : null);
  return <div>
    <label>Find a book<input type="search" placeholder="Title, author or ISBN" value={query}
      onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
      onChange={e => { setQuery(e.target.value); setPage(1); }} /></label>
    <Feedback resource={results} />
    {results.data && <div className="library-list">
      {!results.data.count && <p>No matching books.</p>}
      {results.data.results.map(book => <button key={book.id} className="library-item" type="button"
        onClick={() => select(book)}>{book.title} · {book.author} {book.isbn}</button>)}
      <Pagination page={page} data={results.data} onPage={setPage} />
    </div>}
  </div>;
}
