import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation } from '../../shared/api';
import { describeDay, prettyDate, weekdays, type Habit, type Day } from './types';

const colours = { Teal: '#62cfca', Blue: '#79baff', Violet: '#bc9aff', Rose: '#fb92b5', Amber: '#ffbd69', Green: '#99da83' };
type Controls = { close: () => void; saved: () => void };

function Modal({ close, title, mutation, children }: {
  close: () => void; title: string; mutation: ReturnType<typeof useMutation>; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return <dialog ref={ref} className="habit-modal" aria-labelledby="habit-dialog-title"
    onCancel={event => { event.preventDefault(); if (!mutation.busy) close(); }}>
    <h2 id="habit-dialog-title">{title}</h2>
    <fieldset disabled={mutation.busy}>{children}
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <button className="quiet" type="button" onClick={close}>Cancel</button>
    </fieldset>
  </dialog>;
}

export function NewHabit({ today, close, saved }: Controls & { today: string }) {
  const mutation = useMutation();
  const [kind, setKind] = useState('check');
  const [frequency, setFrequency] = useState('daily');
  const [selected, setSelected] = useState<number[]>([]);
  const [goal, setGoal] = useState('');
  const [color, setColor] = useState(colours.Teal);
  const [name, setName] = useState('');
  const quota = frequency === 'weekly' || frequency === 'monthly';
  return <Modal title="New habit" close={close} mutation={mutation}>
    <form onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const payload = {
        name, kind, frequency, color, start: data.get('start'), target: Number(data.get('target') || 1),
        weekdays: frequency === 'weekdays' ? selected : [],
        unit: data.get('unit') || '', goal: kind === 'measure' && goal ? goal : null, strict: data.has('strict'),
      };
      void mutation.run(async () => { await mutation.send('/api/habits/', 'POST', payload); saved(); });
    }}>
      <label>Name<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Reading" /></label>
      <label>Tracking<select value={kind} onChange={e => setKind(e.target.value)}>
        <option value="check">Check off</option><option value="measure">Measure progress</option>
        <option value="avoid">Avoid a habit</option>
      </select></label>
      {kind === 'measure' && <>
        <div className="habit-pair"><label>Unit<input required name="unit" placeholder="minutes" maxLength={24} /></label>
          <label>Daily goal (optional)<input type="number" min="0.001" step="0.001" value={goal} onChange={e => setGoal(e.target.value)} /></label></div>
        {Number(goal) > 0 && <label className="habit-check"><input name="strict" type="checkbox" />Require goal to complete</label>}
      </>}
      {kind === 'avoid' && <p>Only record slips. Days without a slip count as completed after midnight, starting on the date below.</p>}
      <label>Frequency<select value={frequency} onChange={e => setFrequency(e.target.value)}>
        <option value="daily">Every day</option><option value="weekdays">Selected weekdays</option>
        <option value="weekly">Days per week</option><option value="monthly">Days per month</option>
      </select></label>
      {frequency === 'weekdays' && <div className="habit-options" role="group" aria-label="Weekdays">
        {weekdays.map((label, i) => <button key={label} type="button" aria-pressed={selected.includes(i)}
          onClick={() => setSelected(selected.includes(i) ? selected.filter(d => d !== i) : [...selected, i].sort())}>{label}</button>)}
      </div>}
      <div className="habit-pair">
        {quota && <label>Days per {frequency === 'weekly' ? 'week' : 'month'}
          <input type="number" name="target" required min="1" max={frequency === 'weekly' ? 7 : 31} defaultValue="3" /></label>}
        <label>Start date<input required type="date" name="start" min="2000-01-01" max={today} defaultValue={today} /></label>
      </div>
      <div className="habit-options" role="group" aria-label="Colour">
        {Object.entries(colours).map(([label, value]) => <button type="button" style={{ color: value }} key={value}
          aria-label={label} title={label} aria-pressed={color === value} onClick={() => setColor(value)}>●</button>)}
      </div>
      <button className="primary-button" disabled={!name.trim() || (frequency === 'weekdays' && !selected.length)}>Create habit</button>
    </form>
  </Modal>;
}

export function IncreaseGoal({ habit, close, saved }: Controls & { habit: Habit }) {
  const mutation = useMutation();
  const [goal, setGoal] = useState('');
  const current = Number(habit.goal);
  return <Modal title="Increase goal" close={close} mutation={mutation}>
    <form onSubmit={event => {
      event.preventDefault();
      void mutation.run(async () => {
        await mutation.send('/api/habits/' + habit.id + '/increase-goal/', 'POST', { goal });
        saved();
      });
    }}>
      <p>{habit.name} · {current} {habit.unit} per day</p>
      <label>New daily goal ({habit.unit})<input type="number" required min={(current + 0.001).toFixed(3)}
        step="0.001" max="999999999.999" value={goal} onChange={e => setGoal(e.target.value)} /></label>
      <p>Applies from today. Earlier days keep their goals. You can’t lower this goal later.</p>
      <button className="primary-button" disabled={Number(goal) <= current}>Save higher goal</button>
    </form>
  </Modal>;
}

export function LogDay({ habit: h, day, locked, close, saved }: Controls & { habit: Habit; day: Day; locked: boolean }) {
  const mutation = useMutation();
  const [amount, setAmount] = useState('');
  const goalReached = h.goal != null && day.amount !== null && day.amount >= Number(h.goal);
  const marked = h.kind === 'avoid' ? day.status === 'slip' : day.status === 'done' || day.status === 'marked';
  if (locked) return <Modal title={h.name} close={close} mutation={mutation}>
    <p>{prettyDate(day.date)} · {describeDay(h, day)}</p>
    {day.goal != null && <p>Daily goal · {day.goal} {h.unit}</p>}
    <p>This day is locked. Only today can be changed (Oslo time).</p>
  </Modal>;
  function record(operation: string, value?: string) {
    void mutation.run(async () => {
      await mutation.send('/api/habits/' + h.id + '/record/', 'POST', { date: day.date, operation, amount: value });
      saved();
    });
  }
  if (day.status === 'rest') return <Modal title={h.name} close={close} mutation={mutation}>
    <p>{prettyDate(day.date)} · Rest day</p>
    <p>Your streak stays intact. This day won’t count as completed.</p>
    <button className="primary-button" onClick={() => record('resume')}>Undo rest day</button>
  </Modal>;
  return <Modal title={h.name} close={close} mutation={mutation}>
    <p>{prettyDate(day.date)} · {describeDay(h, day)}</p>
    {h.kind === 'avoid' && <p>Days without a slip count as done after midnight.</p>}
    {h.kind === 'measure' && <form onSubmit={e => {
      e.preventDefault();
      const button = (e.nativeEvent as SubmitEvent).submitter;
      record(button?.getAttribute('value') || 'add', amount);
    }}>
      <label>Amount ({h.unit})<input required type="number" step="0.001" min="0" max="999999999.999"
        value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <div className="habit-options"><button className="primary-button" value="add">Add amount</button>
        {day.amount !== null && <button value="set">Replace total</button>}</div>
      <p>{h.goal
        ? goalReached ? 'Goal reached. Keep adding until midnight, when the day counts as complete.'
          : `Goal: ${Number(h.goal)} ${h.unit}. Completion counts at midnight.`
        : 'Measurements and the checkmark are saved separately.'}</p>
    </form>}
    {!h.strict && !goalReached && <button disabled={!!amount} onClick={() => record(marked ? 'unmark' : 'mark')}>
      {h.kind === 'avoid' ? marked ? 'Undo slip' : 'Register slip' : marked ? 'Undo completion' : 'Mark complete'}
    </button>}
    {(day.status === 'empty' || day.status === 'pending') && <>
      <button disabled={!!amount} onClick={() => record('rest')}>Rest day</button>
      <p>Keep your streak without counting today as completed.</p>
    </>}
    {day.amount !== null && <button disabled={!!amount} onClick={() => record('clear')}>Clear day</button>}
  </Modal>;
}
