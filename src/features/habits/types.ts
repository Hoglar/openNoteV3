export type Day = {
  date: string;
  amount: number | null;
  goal?: number | null;
  status: 'rest' | 'reached' | 'marked' | 'empty' | 'done' | 'recorded' | 'slip' | 'pending' | 'off';
};

export type Habit = {
  id: string;
  name: string;
  color: string;
  start: string;
  frequency: 'daily' | 'weekdays' | 'weekly' | 'monthly';
  target: number;
  weekdays: number[];
  kind: 'check' | 'measure' | 'avoid';
  strict: boolean;
  goal: string | null;
  unit: string;
  days: Day[];
};

export type Detail = Habit & {
  recent?: Day[];
  stats: { current: number; best: number; completed: number; rate: number | null };
};
export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const prettyDate = (date: string) => new Date(date).toLocaleDateString('en-GB', {
  day: 'numeric', weekday: 'short', month: 'short', year: 'numeric', timeZone: 'UTC',
});
export function schedule(h: Habit) {
  if (h.frequency === 'daily') return 'Every day';
  if (h.frequency === 'weekdays') return h.weekdays.map(index => weekdays[index]).join(' · ');
  return h.target + (h.target === 1 ? ' day' : ' days') + (h.frequency === 'weekly' ? ' / week' : ' / month');
}
export function describeDay(h: Habit, day: Day) {
  const status = { rest: 'Rest day', off: 'Not scheduled', empty: 'Not logged', pending: 'In progress', done: 'Done',
    reached: 'Goal reached', marked: 'Marked for midnight', recorded: 'Recorded', slip: 'Slip' }[day.status];
  return [status, day.amount !== null && day.amount + ' ' + h.unit].filter(Boolean).join(' · ');
}
