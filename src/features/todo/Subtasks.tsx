import { useRef, useState } from 'react';

export type Subtask = { id: number; title: string; checked: boolean };

export function Subtasks({ name, items, locked, update }: {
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
