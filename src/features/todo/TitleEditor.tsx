import { useState } from 'react';

type Props = {
  label: string;
  initialTitle: string;
  locked: boolean;
  onSave: (title: string) => void;
  onCancel: () => void;
};

export function TitleEditor({ label, initialTitle, locked, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const trimmed = title.trim();
  return <form className="todo-edit" onSubmit={event => {
    event.preventDefault();
    if (trimmed && !locked) onSave(trimmed);
  }}>
    <input autoFocus autoComplete="off" aria-label={label} maxLength={240} value={title}
      readOnly={locked} onChange={event => setTitle(event.target.value)}
      onKeyDown={event => { if (event.key === 'Escape' && !locked) onCancel(); }} />
    <button disabled={locked || !trimmed}>Save</button>
    <button type="button" disabled={locked} onClick={onCancel}>Cancel</button>
  </form>;
}
