import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource, type Page } from '../../shared/api';
import { PriorityHandle, useRowDrag } from './PriorityHandle';
import './todo.css';

type Subtask = { id: number; title: string; checked: boolean };
type Task = { subtasks: Subtask[]; id: string; title: string; checked: boolean; completed: boolean };
const pageSize = 20;
const endpoint = '/api/todos/';

export default function TodoPage() {
  const { user, loading, error, refresh } = useSession();
  return (
    <section className="content-page todo">
      <header className="page-heading">
        <h1>Todo</h1>
        <span className="todo-private">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="4" y="8" width="12" height="10" rx="2" /><path d="M6.5 8V6a3.5 3.5 0 0 1 7 0v2M10 12v2" />
          </svg>
          Private
        </span>
      </header>
      {loading ? <p>Checking sign-in…</p> : error ? <>
        <p role="alert">{error}</p><button className="primary-button" onClick={() => void refresh()}>Try again</button>
      </> : !user || user.needsDisplayName ? (
        <div className="content-card">
          <h2>Your personal task list</h2>
          <p>Keep track of what to do next. Only you can see your tasks.</p>
          <Link className="primary-button" to="/login">{user ? 'Choose a username' : 'Sign in to use Todo'}</Link>
        </div>
      ) : <TaskList key={user.id} />}
    </section>
  );
}

function TaskList() {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<'open' | 'completed'>('open');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Task | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const input = useRef<HTMLInputElement>(null);
  const list = useResource<Page<Task>>(`${endpoint}?status=${status}&page=${page}`);
  const { busy, error, run, send } = useMutation();
  const [priorityEdit, setPriorityEdit] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const locked = busy || !!edit || !!priorityEdit;
  const drag = useRowDrag();
  const offset = (page - 1) * pageSize;
  const total = list.data?.count ?? 0;

  useEffect(() => {
    if (!focusId || locked || !list.data) return;
    document.getElementById('task-' + focusId)?.querySelector<HTMLButtonElement>('.todo-priority')?.focus();
    setFocusId(null);
  }, [focusId, locked, list.data]);

  function move(task: Task, from: number, priority: number) {
    const data = list.data;
    if (!data || busy) return;
    setPriorityEdit(null);
    setFocusId(task.id);
    if (priority === offset + from + 1) return;
    void run(async () => {
      await send(`${endpoint}${task.id}/move/`, 'POST', { priority });
      const destination = Math.ceil(priority / pageSize);
      if (destination !== page) {
        setChecks({});
        setPage(destination);
      } else {
        const results = [...data.results];
        results.splice(from, 1);
        results.splice(priority - offset - 1, 0, task);
        list.replaceData({ ...data, results });
      }
    });
  }

  const checked = (task: Task) => checks[task.id] ?? task.checked;
  const selected = list.data?.results.filter(checked).map(task => task.id) ?? [];

  function refresh(removed: number) {
    setChecks({});
    if (page > 1 && removed === list.data?.results.length) setPage(page - 1);
    else list.reload();
  }

  function updateSubtasks(task: Task, method: 'POST' | 'PATCH' | 'DELETE', id?: number,
    patch?: Partial<Pick<Subtask, 'checked' | 'title'>>, done?: () => void) {
    const data = list.data;
    if (!data || locked) return;
    void run(async () => {
      const path = `${endpoint}${task.id}/subtasks/${id === undefined ? '' : id + '/'}`;
      const result = await send<Task>(path, method, patch);
      list.replaceData({ ...data, results: data.results.map(row => row.id === task.id ? result : row) });
      done?.();
    });
  }

  function moveChecked() {
    void run(async () => {
      await send(endpoint + 'complete/', 'POST', { ids: selected });
      refresh(selected.length);
    });
  }

  function changeTask(task: Task, patch: Partial<Pick<Task, 'checked' | 'title'>> | null) {
    void run(async () => {
      const path = `${endpoint}${task.id}/`;
      if (status === 'open' && patch?.checked !== undefined) {
        const previous = checks;
        setChecks({ ...checks, [task.id]: patch.checked });
        try {
          await send(path, 'PATCH', patch);
        } catch (cause) {
          setChecks(previous);
          throw cause;
        }
        return;
      }
      await send(path, patch ? 'PATCH' : 'DELETE', patch ?? undefined);
      setEdit(null);
      refresh(!patch || 'checked' in patch ? 1 : 0);
    });
  }

  return <>
    <form className="todo-add" onSubmit={event => {
      event.preventDefault();
      if (!title.trim() || locked) return;
      void run(async () => {
        await send(endpoint, 'POST', { title: title.trim() });
        setChecks({});
        setTitle('');
        setStatus('open');
        setPage(1);
        list.reload();
        input.current?.focus();
      });
    }}>
      <input ref={input} aria-label="New task" placeholder="Add a task…" value={title} autoComplete="off"
        readOnly={locked} maxLength={240} onChange={event => setTitle(event.target.value)} />
      <button className="primary-button" disabled={locked || !title.trim()}><span aria-hidden="true">+</span> Add</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <div className="todo-filters" role="group" aria-label="Show tasks">
      {(['open', 'completed'] as const).map(value => (
        <button key={value} disabled={locked} aria-pressed={status === value}
          onClick={() => { if (value !== status) { setChecks({}); setStatus(value); setPage(1); } }}>
          {value === 'open' ? 'Open' : 'Completed'}
          {status === value && list.data && <span aria-hidden="true">{list.data.count}</span>}
        </button>
      ))}
    </div>
    {list.loading && <p role="status">Loading tasks…</p>}
    {list.error && <div role="alert"><p>{list.error}</p>
      <button className="primary-button" onClick={() => { setPage(1); list.reload(); }}>Try again</button></div>}
    {list.data && (list.data.count === 0 ? (
      <p className="todo-empty">{status === 'open' ? 'No open tasks. Add one above.' : 'Tasks you finish will appear here.'}</p>
    ) : <>
      {status === 'open' && <div className="todo-move">
        <span id="todo-priority-tip">Drag a row with your mouse or use the number.</span>
        <button disabled={locked || !selected.length} onClick={moveChecked}>
          Move to Completed ({selected.length}) <span aria-hidden="true">→</span>
        </button>
      </div>}
      <ul className="todo-list" data-reorder={status === 'open' && !locked && total > 1}>
        {list.data.results.map((task, index) => <li key={task.id} id={'task-' + task.id}
          className={checked(task) ? 'todo-finished' : undefined}
          onPointerDown={event => {
            if (status === 'open' && !locked && total > 1) {
              drag.start(event, target => move(task, index, offset + target + 1));
            }
          }}
          onClickCapture={drag.suppressDragClick}>
          {priorityEdit === task.id ? (
            <form className="todo-edit" onSubmit={event => {
              event.preventDefault();
              move(task, index, Number(new FormData(event.currentTarget).get('priority')));
            }} onKeyDown={event => { if (event.key === 'Escape') setPriorityEdit(null); }}>
              <input autoFocus required type="number" name="priority" aria-label="Set priority"
                min={1} max={total} defaultValue={offset + index + 1} onFocus={event => event.target.select()} />
              <button>Move</button>
              <button type="button" onClick={() => setPriorityEdit(null)}>Cancel</button>
            </form>
          ) : edit?.id === task.id ? (
            <form className="todo-edit" onSubmit={event => {
              event.preventDefault();
              if (edit.title.trim() && !busy) changeTask(task, { title: edit.title.trim() });
            }}>
              <input autoFocus autoComplete="off" aria-label="Edit task" maxLength={240} value={edit.title}
                readOnly={busy} onChange={e => setEdit({ ...edit, title: e.target.value })}
                onKeyDown={e => { if (e.key === 'Escape' && !busy) setEdit(null); }} />
              <button disabled={busy || !edit.title.trim()}>Save</button>
              <button type="button" disabled={busy} onClick={() => setEdit(null)}>Cancel</button>
            </form>
          ) : <>
            {status === 'open' && <PriorityHandle title={task.title} priority={offset + index + 1}
              count={total} disabled={locked} onEdit={() => setPriorityEdit(task.id)}
              onMove={priority => move(task, index, priority)} />}
            <label>
              <input type="checkbox" disabled={locked}
                checked={checked(task)}
                onChange={event => changeTask(task, { checked: event.target.checked })} />
              <span>{task.title}</span>
            </label>
            <Subtasks key={task.id} name={task.title} items={task.subtasks ?? []} locked={locked}
              update={(...args) => updateSubtasks(task, ...args)} />
            <button type="button" disabled={locked} aria-label={`Edit ${task.title}`} title="Edit" onClick={() => setEdit(task)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4" /></svg>
            </button>
            <button type="button" className="todo-delete" disabled={locked} aria-label={`Delete ${task.title}`} title="Delete"
              onClick={() => { if (window.confirm(`Delete “${task.title}”${task.subtasks?.length ? ' and all its subtasks' : ''}?`)) changeTask(task, null); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" /></svg>
            </button>
          </>}
        </li>)}
      </ul>
      {(list.data.previous || list.data.next) && <div className="todo-pages">
        <button disabled={locked || !list.data.previous} onClick={() => { setChecks({}); setPage(page - 1); }}>Previous</button>
        <span>Page {page}</span>
        <button disabled={locked || !list.data.next} onClick={() => { setChecks({}); setPage(page + 1); }}>Next</button>
      </div>}
    </>)}
  </>;
}

function Subtasks({ name, items, locked, update }: {
  name: string; items: Subtask[]; locked: boolean;
  update: (method: 'POST' | 'PATCH' | 'DELETE', id?: number, patch?: Partial<Pick<Subtask, 'checked' | 'title'>>, done?: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [edit, setEdit] = useState<Subtask | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const progress = items.filter(item => item.checked).length + '/' + items.length;
  return <>
    <button className="subtask-toggle" aria-label={`Subtasks for ${name}, ${progress}`} title="Subtasks"
      aria-expanded={open} disabled={locked} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 2 2 4-5M12 6h9M3 13h6m-3-3v6m6-3h9M12 20h9" /></svg>
      {!!items.length && <span>{progress}</span>}
    </button>
    {open && <div className="subtasks" onPointerDown={e => e.stopPropagation()}>
      {items.map(item => edit?.id === item.id ?
        <form key={item.id} className="todo-edit" onSubmit={e => {
          e.preventDefault();
          update('PATCH', item.id, { title: edit.title.trim() }, () => setEdit(null));
        }}>
          <input autoFocus aria-label="Edit subtask" required readOnly={locked} maxLength={240}
            value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} />
          <button disabled={locked || !edit.title.trim()}>Save</button>
          <button type="button" disabled={locked} onClick={() => setEdit(null)}>Cancel</button>
        </form> :
        <div className="subtask" key={item.id}>
          <label><input type="checkbox" checked={item.checked} disabled={locked}
            onChange={e => update('PATCH', item.id, { checked: e.target.checked })} /><span>{item.title}</span></label>
          <button disabled={locked || !!edit} aria-label={`Edit subtask ${item.title}`} onClick={() => setEdit(item)}>Edit</button>
          <button disabled={locked} className="todo-delete" aria-label={`Delete subtask ${item.title}`} onClick={() => {
            if (window.confirm(`Delete “${item.title}”?`)) update('DELETE', item.id);
          }}>×</button>
        </div>)}
      <form className="todo-add" onSubmit={e => {
        e.preventDefault();
        if (title.trim()) update('POST', undefined, { title: title.trim() }, () => {
          setTitle(''); input.current?.focus();
        });
      }}>
        <input ref={input} autoComplete="off" aria-label="New subtask" placeholder="New subtask…" maxLength={240}
          value={title} readOnly={locked} onChange={e => setTitle(e.target.value)} />
        <button disabled={locked || !title.trim()}>Add subtask</button>
      </form>
    </div>}
  </>;
}
