import { useId, useState } from 'react';
import { useResource } from '../../shared/api';

export function TopicField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const id = useId();
  const [started, setStarted] = useState(false);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(-1);
  const { data } = useResource<string[]>(started ? '/api/notes/topics/' : null);
  const parts = value.split(',');
  const query = parts[index]?.trim().toLowerCase();
  const used = parts.filter((_, i) => i !== index).map(part => part.trim().toLowerCase());
  // Keep suggesting a familiar topic after an accidental double keystroke.
  const simplify = (text: string) => text.replace(/(.)\1+/gu, '$1');
  const options = open && query && used.filter(Boolean).length < 10
    ? (data ?? []).filter(tag => !used.includes(tag) && tag !== query &&
        simplify(tag).startsWith(simplify(query))).slice(0, 6) : [];

  function choose(tag: string) {
    onChange(parts.map((part, i) => i === index ? tag : part.trim()).join(', '));
    setOpen(false);
    setActive(-1);
  }

  return <div className="topic-field">
    <label>Topics<input role="combobox" aria-autocomplete="list" autoComplete="off" value={value}
      placeholder="math, integration" aria-describedby={id + '-hint'} aria-controls={id} aria-expanded={!!options.length}
      aria-activedescendant={options[active] ? id + '-' + active : undefined}
      onFocus={() => setStarted(true)} onBlur={() => setOpen(false)}
      onChange={event => {
        const { value, selectionStart } = event.target;
        setIndex(value.slice(0, selectionStart ?? value.length).split(',').length - 1);
        onChange(value);
        setActive(-1);
        setOpen(true);
      }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          if (options[active]) choose(options[active]);
        } else if (event.key === 'Escape') setOpen(false);
        else if (options.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          setActive(event.key === 'ArrowDown' ? (active + 1) % options.length :
            active <= 0 ? options.length - 1 : active - 1);
        }
      }} /></label>
    <span className="muted" id={id + '-hint'}>Separate up to 10 topics with commas.</span>
    <div role="listbox" aria-label="Your topics" id={id} hidden={!options.length}>
      {options.map((tag, i) => <div key={tag} id={id + '-' + i} role="option" aria-selected={active === i}
        onMouseDown={e => e.preventDefault()} onClick={() => choose(tag)}>{tag}</div>)}
    </div>
  </div>;
}
