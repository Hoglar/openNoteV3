import { useState } from 'react';
import { useResource } from '../../shared/api';
import { Feedback } from '../../shared/Content';
import './overview.css';

type Day = { date: string; count: number };
type Traffic = { date: string; openings: number; navigations: number };
type Totals = {
  traffic: Traffic[];
  checked: string; accounts: number; growth: Day[]; notes: number; views: number; comments: number;
  stars: number; exercises: number; books: number; habits: number; tasks: number;
};
type Usage = { total: number; used: number };
type Health = {
  checked: string; databaseBytes: number; memory: Usage | null; disk: Usage | null;
  uptimeSeconds: number | null; backup: string | null;
};
const number = (n: number) => n.toLocaleString('en-GB');
const timestamp = (value: string) => new Date(value).toLocaleString('en-GB', {
  timeZone: 'Europe/Oslo', dateStyle: 'medium', timeStyle: 'short',
});
const dayLabel = (day: Day | Traffic) => new Date(day.date).toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short',
});

function Updated({ checked, reload }: { checked: string; reload: () => void }) {
  return <div className="admin-row"><span className="meta">Updated {timestamp(checked)} · Oslo</span>
    <button onClick={reload}>Refresh</button></div>;
}

function Growth({ days }: { days: Day[] | Traffic[] }) {
  const [index, setIndex] = useState(days.length - 1);
  const current = days[index];
  const traffic = 'openings' in current;
  const title = traffic ? 'Site traffic' : 'New accounts';
  const peak = Math.max(1, ...days.map(d => 'count' in d ? d.count : Math.max(d.openings, d.navigations)));
  const height = (n: number) => n ? Math.max(2, n / peak * 100) + '%' : '0';
  const label = dayLabel(current) + ' · ' + ('count' in current
    ? number(current.count) + (current.count === 1 ? ' new account' : ' new accounts')
    : number(current.openings) + ' opens · ' + number(current.navigations) + ' internal views');
  return <section className="admin-panel">
    <div className="admin-row"><h2>{title}</h2><span className="admin-highlight">{label}</span></div>
    {traffic && <div className="traffic-key">
      <span>Opens · {number(days.reduce((sum, d) => sum + ('openings' in d ? d.openings : 0), 0))}</span>
      <span>Internal views · {number(days.reduce((sum, d) => sum + ('navigations' in d ? d.navigations : 0), 0))}</span>
    </div>}
    <div className={traffic ? 'admin-bars traffic-bars' : 'admin-bars'} role="slider" tabIndex={0} aria-label={title + ' by day'}
      aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={index + 1} aria-valuetext={label}
      onKeyDown={event => {
        const next: Record<string, number> = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1,
          ArrowUp: index + 1, Home: 0, End: days.length - 1 };
        if (Object.hasOwn(next, event.key)) {
          event.preventDefault();
          setIndex(Math.max(0, Math.min(days.length - 1, next[event.key])));
        }
      }}>
      {days.map((day, i) => <div key={day.date} className={i === index ? 'selected' : ''}
        onPointerEnter={() => setIndex(i)} onClick={() => setIndex(i)}>
        {'count' in day ? <span style={{ height: height(day.count) }} /> : <>
          <span style={{ height: height(day.openings) }} />
          <span style={{ height: height(day.navigations) }} />
        </>}
      </div>)}
    </div>
    <div className="admin-row meta"><span>{dayLabel(days[0])}</span>{days.length > 1 && <span>{dayLabel(days[days.length - 1])}</span>}</div>
    <p className="meta">{traffic
      ? 'Totals for the dates shown, Oslo time. Opens include reloads. Internal views count page changes within the app. Neither counts unique visitors.'
      : 'Last 30 days including today, Oslo time. Deleted accounts are excluded.'}</p>
  </section>;
}

export function Dashboard() {
  const resource = useResource<Totals>('/api/moderation/dashboard/');
  const d = resource.data;
  if (!d) return <Feedback resource={resource} />;
  const total = (days: number) => d.growth.slice(-days).reduce((sum, day) => sum + day.count, 0);
  const metrics = { Notes: d.notes, Comments: d.comments, 'Note views': d.views,
    Stars: d.stars, Exercises: d.exercises, Books: d.books, Habits: d.habits, 'Todo tasks': d.tasks };
  return <div className="admin-overview">
    <Updated checked={d.checked} reload={resource.reload} />
    <dl className="admin-counts">
      <div><dt>Accounts</dt><dd>{number(d.accounts)}</dd></div>
      <div><dt>New · 7 days</dt><dd>{number(total(7))}</dd></div>
      <div><dt>New · 30 days</dt><dd>{number(total(30))}</dd></div>
    </dl>
    {d.traffic.length ? <Growth days={d.traffic} /> :
      <section className="admin-panel"><h2>Site traffic</h2><p>Waiting for the first visit.</p></section>}
    <Growth days={d.growth} />
    <section className="admin-panel">
      <h2>Across openNote</h2>
      <dl className="admin-totals">{Object.entries(metrics).map(([name, n]) =>
        <div key={name}><dt>{name}</dt><dd>{number(n)}</dd></div>)}</dl>
      <p className="meta">Hidden content and Todo subtasks are excluded. Views can include repeat visits.</p>
    </section>
  </div>;
}

function bytes(n: number) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(n, 1)) / 10));
  return (n / 1024 ** index).toFixed(index ? 1 : 0) + ' ' + units[index];
}

function Capacity({ title, usage }: { title: string; usage: Usage | null }) {
  if (!usage?.total) return <div><h2>{title}</h2><p>Unavailable</p></div>;
  const percent = Math.round(usage.used / usage.total * 100);
  return <div>
    <div className="admin-row"><h2>{title}</h2><strong>{percent}%</strong></div>
    <progress aria-label={title} value={usage.used} max={usage.total} />
    <span className="meta">{bytes(usage.used)} used of {bytes(usage.total)}</span>
  </div>;
}

export function System() {
  const resource = useResource<Health>('/api/moderation/system/');
  const data = resource.data;
  if (!data) return <Feedback resource={resource} />;
  const up = data.uptimeSeconds;
  const overdue = data.backup && Date.parse(data.checked) - Date.parse(data.backup) > 26 * 3600000;
  return <div className="admin-overview">
    <Updated checked={data.checked} reload={resource.reload} />
    <section className="admin-panel">
      <div className="admin-row"><h2>App &amp; database</h2><strong className="admin-highlight">● Responding</strong></div>
      <dl className="admin-totals">
        <div><dt>Linux uptime</dt><dd>{up === null ? 'Unavailable' :
          Math.floor(up / 86400) + 'd ' + Math.floor(up / 3600 % 24) + 'h ' + Math.floor(up / 60 % 60) + 'm'}</dd></div>
        <div><dt>PostgreSQL</dt><dd>{bytes(data.databaseBytes)}</dd></div>
      </dl>
    </section>
    <section className="admin-panel">
      <div className="admin-capacity">
        <Capacity title="Linux memory" usage={data.memory} />
        <Capacity title="App filesystem" usage={data.disk} />
      </div>
      <p className="meta">Memory and uptime come from Linux as seen by the backend. Disk usage covers its root filesystem.</p>
    </section>
    <section className="admin-panel">
      <div className="admin-row"><h2>Last local backup</h2>
        <strong className={overdue || !data.backup ? 'admin-warning' : 'admin-highlight'}>
          {data.backup ? (overdue ? 'Over 26 hours old' : 'Archive checked') : 'Unavailable'}
        </strong></div>
      {data.backup && <p>{timestamp(data.backup)} · Oslo</p>}
      <p className="meta">Tracks local database dumps with a verified archive listing. Restore tests and off-site copies are separate.</p>
    </section>
  </div>;
}
