import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import { LogDay, NewHabit } from './HabitForms';
import { describeDay, prettyDate, schedule, type Day, type Habit, type Detail } from './types';
import './habits.css';

type Selection = { habit: Habit; day: Day };
type Pick = (habit: Habit, day: Day) => void;
const tint = (h: Habit) => ({ '--habit': h.color } as CSSProperties);
const yearOf = (date: string) => Number(date.slice(0, 4));
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' });

export default function HabitsPage() {
  const { user, loading, error, refresh } = useSession();
  const { id } = useParams();
  return <section className="content-page habits">
    {loading ? <p>Checking sign-in…</p> : error ? <><p role="alert">{error}</p>
      <button onClick={() => void refresh()}>Try again</button></> :
      !user || user.needsDisplayName ? <>
        <h1>Habits</h1><p>Track your routines and see your progress. Only you can see your habits.</p>
        <Link className="primary-button" to="/login">{user ? 'Choose a username' : 'Sign in to use Habits'}</Link>
      </> : <Dashboard id={id} key={user.id + '/' + id} />}
  </section>;
}

function Dashboard({ id }: { id?: string }) {
  const [year, setYear] = useState<number>();
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const path = id ? '/api/habits/' + encodeURIComponent(id) + '/' + (year ? '?year=' + year : '') : '/api/habits/';
  type Data = { today: string } & ({ habits: Habit[] } | { habit: Detail });
  const { data, error, reload } = useResource<Data>(path);
  const mutation = useMutation();
  const navigate = useNavigate();
  const today = data?.today;
  useEffect(() => {
    if (!today || selection || creating) return;
    const timer = window.setInterval(() => {
      if (localDate.format(new Date()) !== today) reload();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [today, creating, selection, reload]);

  if (error) return <><Link to="/habits">← Habits</Link><p role="alert">{error}</p><button onClick={reload}>Try again</button></>;
  if (!data) return <p role="status">Loading habits…</p>;
  const pick: Pick = (habit, day) => setSelection({ habit, day });
  function saved() {
    setSelection(undefined);
    setCreating(false);
    reload();
  }
  return <>
    {'habits' in data ? <>
      <header className="habit-heading">
        <div><p className="eyebrow">Private · Last 30 days</p><h1>Habits</h1></div>
        <button className="primary-button" onClick={() => setCreating(true)}>+ New habit</button>
      </header>
      <div className="habit-caption"><span>Today · {prettyDate(data.today)}</span><span>Oslo time</span></div>
      {data.habits.length ? <>
        <div className="habit-list">{data.habits.map(h => <HabitRow key={h.id} habit={h} pick={pick} />)}</div>
        <p className="habit-hint">Select a day to log or correct it. Open a habit’s name for statistics.</p>
        <Legend />
      </> : <div className="habit-empty"><h2>Start with one small habit</h2>
        <p>Check off a routine, measure a goal or track days without a slip.</p></div>}
      {creating && <NewHabit today={data.today} close={() => setCreating(false)} saved={saved} />}
    </> : <>
      <History habit={data.habit} pick={pick} today={data.today} setYear={setYear} />
      <button className="quiet remove-habit" disabled={mutation.busy} onClick={() => {
        if (window.confirm('Delete this habit and all its history? This cannot be undone.')) {
          void mutation.run(async () => {
            await mutation.send('/api/habits/' + data.habit.id + '/', 'DELETE');
            navigate('/habits', { replace: true });
          });
        }
      }}>Delete habit</button>
      {mutation.error && <p role="alert">{mutation.error}</p>}
    </>}
    {selection && <LogDay {...selection} close={() => setSelection(undefined)} saved={saved} />}
  </>;
}

function Legend() {
  return <div className="habit-legend"><span>✓ Done</span><span>◒ Recorded</span><span>× Slip</span>
    <span>… In progress</span><span>· Not logged</span><span>– Off</span></div>;
}

function Cell({ habit, day, pick, today }: Selection & { pick: Pick; today: string }) {
  const label = habit.name + ' · ' + prettyDate(day.date) + ' · ' + describeDay(habit, day);
  const symbols = { empty: '·', done: '✓', slip: '×', pending: '…', recorded: '◒', off: '–' };
  return <button className={'habit-cell ' + day.status} title={label} aria-label={label}
    aria-current={day.date === today ? 'date' : undefined} disabled={day.status === 'off'}
    onClick={() => pick(habit, day)}>{symbols[day.status]}</button>;
}

function HabitRow({ habit: h, pick }: { habit: Habit; pick: Pick }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current!;
    el.scrollLeft = el.scrollWidth;
  }, []);
  const today = h.days[h.days.length - 1];
  return <article className="habit-row" style={tint(h)}>
    <div className="habit-heading">
      <div><Link to={'/habits/' + h.id}>{h.name} <span aria-hidden="true">↗</span></Link>
        <small>{schedule(h)}{h.goal && ' · ' + Number(h.goal) + ' ' + h.unit}
          {h.kind === 'avoid' && ' · Avoid'}</small></div>
      <button className="habit-today" disabled={today.status === 'off'} onClick={() => pick(h, today)}>
        {today.status === 'empty' ? 'Log today' : describeDay(h, today)}
      </button>
    </div>
    <div className="habit-strip" ref={scroller}><div>
      {h.days.map(day => <div key={day.date}><small>{day.date.slice(-2)}</small>
        <Cell habit={h} day={day} today={today.date} pick={pick} /></div>)}
    </div></div>
  </article>;
}

function History({ habit: h, today, pick, setYear }: {
  habit: Detail; today: string; pick: Pick; setYear: (year: number) => void;
}) {
  const year = yearOf(h.days[0].date);
  const period = h.frequency === 'monthly' ? 'months' : h.frequency === 'weekly' ? 'weeks' : 'days';
  const { current, best, completed, rate } = h.stats;
  const offset = (new Date(h.days[0].date).getUTCDay() + 6) % 7;
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current!;
    const current = el.querySelector<HTMLButtonElement>('[aria-current=date]');
    if (current) el.scrollLeft = current.offsetLeft - el.clientWidth * 0.8;
  }, [year]);
  return <div className="habit-history" style={tint(h)}>
    <Link to="/habits" className="back-link">← Habits</Link>
    <h1>{h.name}</h1>
    <p>{schedule(h)} · Since {prettyDate(h.start)}{h.goal && ' · Goal ' + Number(h.goal) + ' ' + h.unit}</p>
    <dl>{[['Current streak', current], ['Best streak', best], ['Success rate', rate === null ? '—' : rate + '%'],
      ['Days completed', completed]].map(([label, value], i) =>
      <div key={label}><dt>{label}</dt><dd>{value}{i < 2 && <small> {value === 1 ? period.slice(0, -1) : period}</small>}</dd></div>)}</dl>
    <p className="habit-hint">Streaks and success rate count {period}. An unfinished period counts only once you reach your goal.</p>
    <header className="habit-heading">
      <h2>{year}</h2><div className="habit-options">
        <button disabled={year <= yearOf(h.start)} onClick={() => setYear(year - 1)} aria-label="Previous year">←</button>
        <button disabled={year >= yearOf(today)} onClick={() => setYear(year + 1)} aria-label="Next year">→</button>
      </div>
    </header>
    <div className="habit-scroll" ref={scroller}>
      <div className="habit-year">
        <div className="habit-months">{Array.from({ length: 12 }, (_, i) =>
          <span key={i}>{new Date(Date.UTC(year, i)).toLocaleString('en', { month: 'short', timeZone: 'UTC' })}</span>)}</div>
        <div className="habit-grid">
          {Array.from({ length: offset }, (_, i) => <span key={i} />)}
          {h.days.map(day => <Cell key={day.date} habit={h} day={day} today={today} pick={pick} />)}
        </div>
        {h.kind === 'measure' && <Chart habit={h} pick={pick} />}
      </div>
    </div>
    <Legend />
    <p className="habit-hint">Rows run Monday to Sunday. Select a day to see or correct its entry. Oslo time.</p>
  </div>;
}

function Chart({ habit: h, pick }: { habit: Habit; pick: Pick }) {
  const peak = Math.max(...h.days.map(day => day.amount ?? 0));
  return <div className="habit-chart">
    <h3>Daily totals · {h.unit} · Peak {peak}</h3>
    <div>{h.days.map(day => {
      const label = prettyDate(day.date) + ' · ' + describeDay(h, day);
      return day.amount === null ? <span key={day.date} /> :
        <button className="habit-bar" key={day.date} aria-label={label} title={label} onClick={() => pick(h, day)}
          style={{ height: Math.max(3, (day.amount / (peak || 1)) * 100) + '%' }} />;
    })}</div>
  </div>;
}
