import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/Session';
import { Subtasks } from './Subtasks';
import { TitleEditor } from './TitleEditor';
import { useTaskList } from './useTaskList';
import { PriorityHandle, useRowDrag } from './PriorityHandle';
import './todo.css';

type Edit = { id: string; field: 'title' | 'priority' };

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
  const [edit, setEdit] = useState<Edit | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const tasks = useTaskList();
  const { list, busy, error, status, page, offset, selectedCount } = tasks;
  const [focusId, setFocusId] = useState<string | null>(null);
  const locked = busy || !!edit;
  const drag = useRowDrag();
  const total = list.data?.count ?? 0;

  useEffect(() => {
    if (!focusId || locked || !list.data) return;
    document.getElementById('task-' + focusId)?.querySelector<HTMLButtonElement>('.todo-priority')?.focus();
    setFocusId(null);
  }, [focusId, locked, list.data]);

  function move(index: number, priority: number) {
    const task = list.data?.results[index];
    if (!task || busy) return;
    setEdit(null);
    setFocusId(task.id);
    void tasks.move(task, index, priority);
  }

  return <>
    <form className="todo-add" onSubmit={event => {
      event.preventDefault();
      if (!title.trim() || locked) return;
      void tasks.add(title.trim(), () => {
        setTitle('');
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
          onClick={() => { if (value !== status) tasks.show(value); }}>
          {value === 'open' ? 'Open' : 'Completed'}
          {status === value && list.data && <span aria-hidden="true">{list.data.count}</span>}
        </button>
      ))}
    </div>
    {list.loading && <p role="status">Loading tasks…</p>}
    {list.error && <div role="alert"><p>{list.error}</p>
      <button className="primary-button" onClick={() => tasks.show(status)}>Try again</button></div>}
    {list.data && (list.data.count === 0 ? (
      <p className="todo-empty">{status === 'open' ? 'No open tasks. Add one above.' : 'Tasks you finish will appear here.'}</p>
    ) : <>
      {status === 'open' && <div className="todo-move">
        <span id="todo-priority-tip">Drag a row with your mouse or use the number.</span>
        <button disabled={locked || !selectedCount} onClick={tasks.moveChecked}>
          Move to Completed ({selectedCount}) <span aria-hidden="true">→</span>
        </button>
      </div>}
      <ul className="todo-list" data-reorder={status === 'open' && !locked && total > 1}>
        {list.data.results.map((task, index) => <li key={task.id} id={'task-' + task.id}
          className={task.checked ? 'todo-finished' : undefined}
          onPointerDown={event => {
            if (status === 'open' && !locked && total > 1) {
              drag.start(event, target => move(index, offset + target + 1));
            }
          }}
          onClickCapture={drag.suppressDragClick}>
          {edit?.id === task.id && edit.field === 'priority' ? (
            <form className="todo-edit" onSubmit={event => {
              event.preventDefault();
              move(index, Number(new FormData(event.currentTarget).get('priority')));
            }} onKeyDown={event => { if (event.key === 'Escape') setEdit(null); }}>
              <input autoFocus required type="number" name="priority" aria-label="Set priority"
                min={1} max={total} defaultValue={offset + index + 1} onFocus={event => event.target.select()} />
              <button>Move</button>
              <button type="button" onClick={() => setEdit(null)}>Cancel</button>
            </form>
          ) : edit?.id === task.id ? (
            <TitleEditor label="Edit task" initialTitle={task.title} locked={busy}
              onSave={title => tasks.rename(task, title, () => setEdit(null))}
              onCancel={() => setEdit(null)} />
          ) : <>
            {status === 'open' && <PriorityHandle title={task.title} priority={offset + index + 1}
              count={total} disabled={locked} onEdit={() => setEdit({ id: task.id, field: 'priority' })}
              onMove={priority => move(index, priority)} />}
            <label>
              <input type="checkbox" disabled={locked}
                checked={task.checked}
                onChange={event => tasks.check(task, event.target.checked)} />
              <span>{task.title}</span>
            </label>
            <Subtasks key={task.id} name={task.title} items={task.subtasks ?? []} locked={locked}
              update={(...args) => tasks.updateSubtask(task, ...args)} />
            <button type="button" disabled={locked} aria-label={`Edit ${task.title}`} title="Edit" onClick={() => setEdit({ id: task.id, field: 'title' })}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4" /></svg>
            </button>
            <button type="button" className="todo-delete" disabled={locked} aria-label={`Delete ${task.title}`} title="Delete"
              onClick={() => { if (window.confirm(`Delete “${task.title}”${task.subtasks?.length ? ' and all its subtasks' : ''}?`)) void tasks.remove(task); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" /></svg>
            </button>
          </>}
        </li>)}
      </ul>
      {(list.data.previous || list.data.next) && <div className="todo-pages">
        <button disabled={locked || !list.data.previous} onClick={() => tasks.setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button disabled={locked || !list.data.next} onClick={() => tasks.setPage(page + 1)}>Next</button>
      </div>}
    </>)}
  </>;
}
