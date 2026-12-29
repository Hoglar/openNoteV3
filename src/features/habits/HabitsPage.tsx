import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import { IncreaseGoal, LogDay, NewHabit } from './HabitForms';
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
  const [raising, setRaising] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const path = id ? '/api/habits/' + encodeURIComponent(id) + '/' + (year ? '?year=' + year : '') : '/api/habits/';
  type Data = { today: string } & ({ habits: Habit[] } | { habit: Detail });
  const { data, error, reload } = useResource<Data>(path);
  const mutation = useMutation();
  const navigate = useNavigate();
  const today = data?.today;
  useEffect(() => {
    if (!today || creating || raising) return;
    const timer = window.setInterval(() => {
      if (localDate.format(new Date()) !== today) {
        setSelection(undefined);
        reload();
      }
    }, 60000);
    return () => window.clearInterval(timer);
  }, [today, creating, raising, reload]);

  if (error) return <><Link to="/habits">← Habits</Link><p role="alert">{error}</p><button onClick={reload}>Try again</button></>;
  if (!data) return <p role="status">Loading habits…</p>;
  const pick: Pick = (habit, day) => setSelection({ habit, day });
  function saved() {
    setSelection(undefined);
    setCreating(false);
    setRaising(false);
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
        <HabitTable habits={data.habits} today={data.today} pick={pick} />
        <p className="habit-hint">Log today or select a past day to view it. Open a habit’s name for statistics.</p>
        <Legend />
      </> : <div className="habit-empty"><h2>Start with one small habit</h2>
        <p>Check off a routine, measure a goal or track days without a slip.</p></div>}
      {creating && <NewHabit today={data.today} close={() => setCreating(false)} saved={saved} />}
    </> : <>
      {raising && <IncreaseGoal habit={data.habit} close={() => setRaising(false)} saved={saved} />}
      <History increase={() => setRaising(true)} habit={data.habit} pick={pick} today={data.today} setYear={setYear} />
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
    {selection && <LogDay locked={selection.day.date !== data.today} {...selection} close={() => setSelection(undefined)} saved={saved} />}
  </>;
}

function Legend() {
  return <div className="habit-legend"><span>✓ Done</span><span>◇ Goal reached</span><span>◒ Recorded</span><span>× Slip</span>
    <span>… In progress</span><span>· Not logged</span><span>– Off</span></div>;
}

function Cell({ habit, day, pick, today }: Selection & { pick: Pick; today: string }) {
  const label = habit.name + ' · ' + prettyDate(day.date) + ' · ' + describeDay(habit, day);
  const symbols = { reached: '◇', marked: '…', empty: '·', done: '✓', slip: '×', pending: '…', recorded: '◒', off: '–' };
  return <button className={'habit-cell ' + day.status} title={label} aria-label={label}
    aria-current={day.date === today ? 'date' : undefined} disabled={day.status === 'off'}
    onClick={() => pick(habit, day)}>{symbols[day.status]}</button>;
}

function HabitTable({ habits, today, pick }: { habits: Habit[]; today: string; pick: Pick }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current!;
    el.scrollLeft = el.scrollWidth;
  }, [today]);
  const days = habits[0].days;
  return <div className="habit-list" ref={scroller}>
    <table aria-label="Last 30 days">
      <thead><tr><th scope="col">Habit</th>{days.map(day =>
        <th scope="col" key={day.date} className={day.date === today ? 'today' : ''}>
          <time dateTime={day.date} title={prettyDate(day.date)}>{day.date.slice(-2)}</time>
        </th>)}</tr></thead>
      <tbody>{habits.map(h => <tr key={h.id} style={tint(h)}>
        <th scope="row"><Link to={'/habits/' + h.id} title={h.name + ' · ' + schedule(h)}>{h.name}</Link></th>
        {h.days.map(day => <td key={day.date}>
          <Cell habit={h} day={day} today={today} pick={pick} />
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function History({ habit: h, today, pick, setYear, increase }: {
  increase: () => void;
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
    {h.goal && <button onClick={increase}>Increase goal</button>}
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
    <p className="habit-hint">Rows run Monday to Sunday. Earlier days are locked at midnight. Oslo time.</p>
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
