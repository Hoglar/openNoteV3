import { useRef, useState } from 'react';
import { TitleEditor } from './TitleEditor';
import type { Subtask, SubtaskChange } from './useTaskList';

export function Subtasks({ name, items, locked, update }: {
  name: string; items: Subtask[]; locked: boolean;
  update: (change: SubtaskChange, done?: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const progress = items.filter(item => item.checked).length + '/' + items.length;
  return <>
    <button className="subtask-toggle" aria-label={`Subtasks for ${name}, ${progress}`} title="Subtasks"
      aria-expanded={open} disabled={locked} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 2 2 4-5M12 6h9M3 13h6m-3-3v6m6-3h9M12 20h9" /></svg>
      {!!items.length && <span>{progress}</span>}
    </button>
    {/* Keep an unfinished edit mounted when the list is collapsed. */}
    {(open || editId !== null) && <div hidden={!open} className="subtasks" onPointerDown={e => e.stopPropagation()}>
      {items.map(item => editId === item.id ?
        <TitleEditor key={item.id} label="Edit subtask" initialTitle={item.title} locked={locked}
          onSave={title => update({ method: 'PATCH', id: item.id, patch: { title } }, () => setEditId(null))}
          onCancel={() => setEditId(null)} /> :
        <div className="subtask" key={item.id}>
          <label><input type="checkbox" checked={item.checked} disabled={locked}
            onChange={e => update({ method: 'PATCH', id: item.id, patch: { checked: e.target.checked } })} /><span>{item.title}</span></label>
          <button disabled={locked || editId !== null} aria-label={`Edit subtask ${item.title}`} onClick={() => setEditId(item.id)}>Edit</button>
          <button disabled={locked} className="todo-delete" aria-label={`Delete subtask ${item.title}`} onClick={() => {
            if (window.confirm(`Delete “${item.title}”?`)) update({ method: 'DELETE', id: item.id });
          }}>×</button>
        </div>)}
      <form className="todo-add" onSubmit={e => {
        e.preventDefault();
        if (title.trim()) update({ method: 'POST', patch: { title: title.trim() } }, () => {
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
