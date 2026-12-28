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

export function LogDay({ habit: h, day, close, saved }: Controls & { habit: Habit; day: Day }) {
  const mutation = useMutation();
  const [amount, setAmount] = useState('');
  const goalReached = h.goal != null && day.amount !== null && day.amount >= Number(h.goal);
  const marked = h.kind === 'avoid' ? day.status === 'slip' : day.status === 'done';
  function record(operation: string, value?: string) {
    void mutation.run(async () => {
      await mutation.send('/api/habits/' + h.id + '/record/', 'POST', { date: day.date, operation, amount: value });
      saved();
    });
  }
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
        ? `Automatically completed at ${Number(h.goal)} ${h.unit}.${h.strict ? '' : ' You can also mark it complete below the goal.'}`
        : 'Measurements and the checkmark are saved separately.'}</p>
    </form>}
    {!h.strict && !goalReached && <button disabled={!!amount} onClick={() => record(marked ? 'unmark' : 'mark')}>
      {h.kind === 'avoid' ? marked ? 'Undo slip' : 'Register slip' : marked ? 'Undo completion' : 'Mark complete'}
    </button>}
    {day.amount !== null && <button disabled={!!amount} onClick={() => record('clear')}>Clear day</button>}
  </Modal>;
}
