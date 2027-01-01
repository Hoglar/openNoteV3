import { CoverImage } from './CoverImage';
import { Link } from 'react-router';
import type { Author, Book } from '../../shared/api';

export const statuses = { reading: 'Reading', want: 'Want to read', finished: 'Finished' };
export type Status = keyof typeof statuses;
type Reading = { id: number; started: string; finished: string | null; page: number };
export type Shelf = {
  book: Book; page_count?: number | null; owner: Author; status: Status; readings: Reading[];
  rating: number | null; review: string;
};
export type Detail = Book & {
  management?: { version: string; inUse: boolean };
  reading: number; finished: number; notes: number; ratings: number;
  average: number | null; mine: Shelf | null;
};

export function Cover({ book }: { book: Pick<Book, 'id' | 'title' | 'author' | 'isbn' | 'cover_id'> }) {
  const seed = [...book.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  return <div aria-hidden="true" className={'book-cover cover-' + seed % 6}>
    <small>{book.author}</small><strong>{book.title}</strong>
    <svg viewBox="0 0 100 48" fill="none" stroke="currentColor" strokeWidth=".7">
      {Array.from({ length: 8 }, (_, i) => seed % 2
        ? <ellipse key={i} cx="50" cy="24" rx="39" ry="14" transform={`rotate(${(i - 3.5) * 8} 50 24)`} />
        : <path key={i} d={`M4 ${41-i*2} L35 ${8+i*3} L55 ${31-i*2} L72 ${4+i*3} L96 ${41-i*2}`} />)}
    </svg>
    <CoverImage key={book.id} book={book} />
  </div>;
}

export function Progress({ row }: { row: Shelf }) {
  const page = row.readings[0]?.page ?? 0;
  const pages = row.page_count ?? row.book.pages;
  if (row.status !== 'reading') return <span>{statuses[row.status]}</span>;
  return <div className="book-progress">Page {page}{pages && <> of {pages} · {Math.round(100 * page / pages)}%
    <progress aria-label="Reading progress" value={page} max={pages} /></>}</div>;
}

export type StatusChange = { action: 'status'; previous: Status; status: Status; reading: number | null };

export function ReadingStatus({ row, change, disabled }: {
  row: Shelf; change: (data: StatusChange) => void; disabled?: boolean;
}) {
  const latest = row.readings[0];
  return <select className="reading-status" aria-label={'Reading status for ' + row.book.title}
    value={row.status} disabled={disabled} onChange={e => change({
      action: 'status', previous: row.status, status: e.target.value as Status, reading: latest?.id ?? null,
    })}>
    <option value="reading">{latest?.finished ? 'Read again' : 'Reading'}</option>
    <option value="want">Want to read</option>
    <option value="finished">Finished</option>
  </select>;
}

export function Card({ book, row, children }: { book: Book; row?: Shelf; children?: React.ReactNode }) {
  return <article className="book-card">
    <Link to={'/books/' + book.id}><Cover book={book} /><strong>{book.title}</strong></Link>
    <span>{book.author}</span>
    {children}
    {row && (row.status === 'reading' || !children) && <Progress row={row} />}
    {row?.rating && <span className="book-stars">{'★'.repeat(row.rating)}</span>}
  </article>;
}

export function PublicNotice() {
  return <p className="muted">Your shelf, progress, reading dates, ratings and reviews are public.</p>;
}
