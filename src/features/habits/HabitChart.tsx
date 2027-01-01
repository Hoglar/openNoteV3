import { useState } from 'react';
import { describeDay, prettyDate, type Day, type Detail } from './types';

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function goalPath(days: Day[], scale: number) {
  let path = '';
  days.forEach(({ goal }, index) => {
    if (goal == null) return;
    const y = 100 - goal / scale * 100;
    const previous = days[index - 1]?.goal;
    if (previous == null) path += `M${index} ${y}`;
    else if (previous !== goal) path += `V${y}`;
    if (days[index + 1]?.goal !== goal) path += `H${index + 1}`;
  });
  return path;
}

export function HabitChart({ habit, year, pick }: {
  habit: Detail; year: number; pick: (habit: Detail, day: Day) => void;
}) {
  const [recent, setRecent] = useState(!!habit.recent);
  const days = recent && habit.recent ? habit.recent : habit.days;
  const peak = Math.max(...days.map(day => day.amount ?? 0));
  const goals = days.flatMap(day => day.goal == null ? [] : [day.goal]);
  const scale = Math.max(peak, ...goals) || 1;
  const first = goals[0], last = goals[goals.length - 1];
  return <section className="habit-progress">
    <header className="habit-heading">
      <h3>Daily totals · {habit.unit}</h3>
      {habit.recent && <div className="habit-options" role="group" aria-label="Chart range">
        <button aria-pressed={recent} onClick={() => setRecent(true)}>Last 30 days</button>
        <button aria-pressed={!recent} onClick={() => setRecent(false)}>{year}</button>
      </div>}
    </header>
    <div className="habit-legend">
      <span>Peak {peak}</span>
      {goals.length > 0 && <span className="habit-goal-key">Daily goal {first}{first !== last && ' → ' + last}</span>}
    </div>
    <div className="habit-chart">
      {days.map(day => {
        const label = prettyDate(day.date) + ' · ' + describeDay(habit, day) +
          (day.goal == null ? '' : ' · Daily goal ' + day.goal + ' ' + habit.unit);
        if (day.amount === null && day.status !== 'rest') return <span key={day.date} title={label} />;
        return <button className="habit-bar" key={day.date} title={label} aria-label={label}
          onClick={() => pick(habit, day)}>
          {day.status === 'rest' ? <span className="rest-mark">Ⅱ</span> :
            <span style={{ height: (day.amount ?? 0) / scale * 100 + '%' }} />}
        </button>;
      })}
      {goals.length > 0 && <svg viewBox={`0 0 ${days.length} 100`} preserveAspectRatio="none" aria-hidden="true">
        <path d={goalPath(days, scale)} vectorEffect="non-scaling-stroke" />
      </svg>}
    </div>
    <div className="habit-axis">{[0, 0.5, 1].map(fraction =>
      <span key={fraction}>{shortDate.format(new Date(days[Math.floor((days.length - 1) * fraction)].date))}</span>)}</div>
  </section>;
}
