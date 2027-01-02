import { GuideArrow } from './GuideArrow';
import { useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../features/auth/Session';
import { FunctionGraph } from '../shared/FunctionGraph';
import { graphExample } from '../shared/graphExample';
import { Icon } from '../shared/Icon';
import './intro-guide.css';

function NoteExample() {
  return <article className="paper-stack" aria-label="Example note">
    <div className="paper">
      <h3>Building a square wave</h3>
      <p>Add quieter odd harmonics to a sine wave. The corners get sharper.</p>
      <FunctionGraph source={graphExample} illustration />
      <span className="tag">math</span> <span className="tag">fourier</span>
      <div className="meta"><span>Ada</span><span>2 comments</span></div>
    </div>
  </article>;
}

const stars = [
  { name: 'Fourier series', x: 46, y: 45, links: [1, 2, 3, 4] },
  { name: 'Sine waves', x: 21, y: 12, links: [0, 2, 3] },
  { name: 'Integration', x: 80, y: 25, links: [0, 1] },
  { name: 'Signals', x: 17, y: 74, links: [0, 1, 4] },
  { name: 'Wave theory', x: 72, y: 78, links: [0, 3], book: true },
];

function SkyExample() {
  const [active, setActive] = useState(stars[0]);
  return <figure>
    <div className="sky" role="group" aria-label="Example map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {active.links.map(i => <line key={i} x1={active.x} y1={active.y} x2={stars[i].x} y2={stars[i].y}
          vectorEffect="non-scaling-stroke" />)}
      </svg>
      {stars.map(star => <button key={star.name} className={star.book ? 'point book' : 'point'}
        style={{ left: star.x + '%', top: star.y + '%' }} aria-pressed={star === active}
        onClick={() => setActive(star)}><span>{star.name}</span></button>)}
    </div>
    <figcaption>Select a star to see its connections. Gold marks a book.
      <span className="sr-only" role="status">{active.name} connects to {active.links.map(i => stars[i].name).join(', ')}.</span>
    </figcaption>
  </figure>;
}

const books = [
  { name: 'Signals', author: 'A. Bell', page: 96, total: 220 },
  { name: 'Wave theory', author: 'N. Vale', page: 148, total: 240 },
  { name: 'Calculus', author: 'E. Holm', page: 57, total: 328 },
];

function CoverArt({ index }: { index: number }) {
  return <svg viewBox="0 0 100 92" aria-hidden="true">
    {Array.from({ length: 16 }, (_, i) => {
      if (index === 0) return <path key={i} d={`M0 ${i*4+26}Q26 ${i*5-32} 50 46 T100 ${66-i*4}`} />;
      if (index === 1) return <path key={i} d={`M0 ${i*3+27}C30 ${120-i*5} 70 ${i*5-28} 100 ${i*3+19}`} />;
      return <path key={i} d="M50 5 92 46 50 87 8 46Z"
        transform={`rotate(${i*6} 50 46) translate(${i*2} ${i*1.84}) scale(${1-i*.04})`} />;
    })}
  </svg>;
}

function BooksExample() {
  const [selected, select] = useState(books[1]);
  return <figure>
    <div className="shelf" role="group" aria-label="Example bookshelf">
      {books.map((book, i) => <button className="cover" key={book.name} aria-pressed={selected === book} onClick={() => select(book)}>
        <strong>{book.name}</strong><CoverArt index={i} /><small>{book.author}</small>
      </button>)}
    </div>
    <div className="reading" aria-live="polite">
      <div className="meta"><span className="book-title">{selected.name}</span>
        <span>Page {selected.page} of {selected.total}</span></div>
      <progress aria-label="Reading progress" value={selected.page} max={selected.total} />
    </div>
    <figcaption>Choose a book to see the saved page.</figcaption>
  </figure>;
}

const tasks = [
  ['01', 'Build a square wave'], ['', 'Sketch the first sine wave'], ['', 'Add three harmonics'],
  ['02', 'Read chapter 6 of Wave theory'], ['03', 'Review integration by parts'],
];

function TodoExample() {
  const [checked, setChecked] = useState([1]);
  return <figure>
    <div className="tasks demo">
      <div className="meta"><strong>This week</strong><span role="status">{checked.length} of {tasks.length} checked</span></div>
      {tasks.map(([number, task], i) => <label key={task} className={number ? '' : 'sub'}>
        {number && <b>{number}</b>}
        <input type="checkbox" checked={checked.includes(i)} onChange={e =>
          setChecked(e.target.checked ? [...checked, i] : checked.filter(id => id !== i))} />
        <span>{task}</span>
      </label>)}
    </div>
    <figcaption>Try checking off a step. This example won’t be saved.</figcaption>
  </figure>;
}

function HabitsExample() {
  const [today, checkIn] = useState(false);
  return <figure>
    <div className="habit-example demo">
      <div className="meta"><strong>Read every day</strong><span>Last 16 weeks</span></div>
      <div className="heat" aria-hidden="true">
        {Array.from({ length: 112 }, (_, i) => {
          if ([67, 86, 98].includes(i)) return <i key={i} className="rest">Ⅱ</i>;
          const done = i === 111 ? today : i > 102 || (i < 102 && (i + 8) * 47 % 79 < 26 + i * .35);
          return <i key={i} className={done ? 'filled' : ''} />;
        })}
      </div>
      <div className="habit-actions">
        <div><b role="status">{today ? 9 : 8} days</b><br /><small>Current streak</small></div>
        <button className="action" onClick={() => checkIn(!today)}>{today ? 'Undo check-in' : 'Check in today'}</button>
      </div>
    </div>
    <figcaption>Try a check-in. This example won’t be saved.</figcaption>
  </figure>;
}

const chapters = [
  { id: 'notes', name: 'Notes', title: 'Write it in your own words.', Example: NoteExample,
    description: 'Write public notes in Markdown. Add formulas and graphs, group notes by topic and share a link so others can comment.',
    path: '/notes', link: 'Explore notes' },
  { id: 'easy-work', name: 'Easy Work', title: 'Watch your sky grow.', Example: SkyExample,
    description: 'Start with an empty sky. Give each topic a star and connect it to what you already know. Add a short explanation and a few exercises to keep it fresh.',
    path: '/easy-work', link: 'Explore the map' },
  { id: 'books', name: 'Books', title: 'Pick up where you left off.', Example: BooksExample,
    description: 'Save your page on a public shelf. Write a note about a chapter or link the book to a star. Browse other readers’ shelves for your next read.',
    path: '/books/explore', link: 'Browse books' },
  { id: 'todo', name: 'Todo', title: 'What comes next?', Example: TodoExample,
    description: 'Split a study plan into steps on a private list. Drag tasks to set priorities. Check them off and archive them when you’re ready.',
    path: '/todo', link: 'Open your list' },
  { id: 'habits', name: 'Habits', title: 'See the days add up.', Example: HabitsExample,
    description: 'Log a study session or count pages read. Track your streak on a private calendar and keep it through rest days.',
    path: '/habits', link: 'Open your calendar' },
];

export default function IntroGuide() {
  const { user } = useSession();
  return <div className="intro-guide">
    {chapters.map(({ id, name, title, description, path, link, Example }, i) => {
      const next = chapters[i + 1];
      return <section key={id} id={'intro-' + id} tabIndex={-1} aria-label={name} className={i % 2 ? 'reverse' : ''}>
        <div className="spread">
          <div className="copy">
            <div className="label" data-number={'0' + (i + 1)}>{name}</div>
            <h2>{title}</h2>
            <p>{description}</p>
            <Link className="open" to={path}>{link} <span aria-hidden="true">↗</span></Link>
          </div>
          <Example />
        </div>
        <GuideArrow to={next?.id ?? 'start'} label={next?.name ?? 'Get started'} />
      </section>;
    })}
    <footer id="intro-start" tabIndex={-1}>
      <Icon name="brand" />
      <h2>What are you learning?</h2>
      <p>Start with one note, one star or one small habit.</p>
      <Link className="action" to={!user ? '/login' : user.needsDisplayName ? '/account' : '/notes/new'}>
        {!user ? 'Get started' : user.needsDisplayName ? 'Choose a username' : 'Write a note'} ↗
      </Link>
      <button className="top" onClick={() => document.getElementById('intro-home')?.focus()}>Back to top ↑</button>
    </footer>
  </div>;
}
