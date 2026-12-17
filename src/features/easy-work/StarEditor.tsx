import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import type { Exercise, Star, Sky, StarSummary } from '../../shared/api';
import { Feedback, MarkdownEditor, useUnsaved, WriteGate } from '../../shared/Content';
import { WorkHeader } from './WorkHeader';

type StarFile = { version: 1; title: string; theory: string; exercises: Exercise[] };
export function parseStarFile(text: string): StarFile {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Object.keys(data).sort().join(',') !== 'exercises,theory,title,version' || data.version !== 1 || typeof data.title !== 'string' || !data.title.trim() || data.title.length > 120 || typeof data.theory !== 'string' || data.theory.length > 50000 || !Array.isArray(data.exercises) || data.exercises.length > 50) throw new Error('This file does not match version 1 of the star template. Use the template below.');
  const seen = new Set<string>();
  for (const exercise of data.exercises) {
    if (!exercise || typeof exercise !== 'object' || Object.keys(exercise).sort().join(',') !== 'answer,id,prompt' || typeof exercise.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(exercise.id) || seen.has(exercise.id) || typeof exercise.prompt !== 'string' || !exercise.prompt.trim() || exercise.prompt.length > 10000 || typeof exercise.answer !== 'string' || exercise.answer.length > 10000) throw new Error('Invalid exercise. Use unique IDs and text fields for prompt and answer (up to 10,000 characters each).');
    seen.add(exercise.id);
  }
  const exerciseBytes = new TextEncoder().encode(JSON.stringify(data.exercises)).byteLength;
  if (exerciseBytes > 150_000) throw new Error('Exercises exceed the 150 kB limit.');
  return data;
}

export function EditStar() {
  const { id } = useParams(); const { user } = useSession(); const resource = useResource<Star>(`/api/stars/${id}/`);
  return <><WorkHeader title="Edit star" /><Feedback resource={resource} />{resource.data && <WriteGate>{resource.data.owner.id === user?.id ? <StarEditor key={resource.data.id} initial={resource.data} /> : <p>Only the owner can edit this star.</p>}</WriteGate>}</>;
}

export function NewStar() {
  const [params] = useSearchParams();
  const id = params.get('connect');
  const sky = useResource<Sky>(id === null ? null : '/api/map/');
  if (id === null) return <StarEditor />;
  if (!sky.data) return <Feedback resource={sky} />;
  const source = sky.data.entries.find(entry => entry.star.id === id)?.star;
  return source ? <StarEditor key={id} source={source} /> :
    <p role="alert">This star is no longer on your map. <Link to="/easy-work">Back to map</Link></p>;
}

function StarEditor({ initial, source }: { initial?: Star; source?: StarSummary }) {
  const [panel, setPanel] = useState(initial?.theory ? 'Theory' : '');
  const back = initial || source;
  const invalid = (items: Exercise[]) => items.findIndex(item => !item.prompt.trim());
  const navigate = useNavigate(); const mutation = useMutation();
  const [title, setTitle] = useState(initial?.title || ''); const [theory, setTheory] = useState(initial?.theory || '');
  const [exercises, setExercises] = useState<Exercise[]>(initial?.exercises || []); const [index, setIndex] = useState(0); const [importError, setImportError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const dirty = title !== (initial?.title || '') || theory !== (initial?.theory || '') || JSON.stringify(exercises) !== JSON.stringify(initial?.exercises || []);
  const markSaved = useUnsaved(dirty); const current = exercises[index];
  function updateExercise(field: 'prompt' | 'answer', value: string) { setExercises(exercises.map((exercise, i) => i === index ? { ...exercise, [field]: value } : exercise)); }
  return <form className="content-form star-form" onSubmit={event => {
    event.preventDefault();
    const missing = invalid(exercises);
    if (missing >= 0) {
      setIndex(missing);
      setPanel('Exercises');
      return;
    }
    void mutation.run(async () => {
    const result = await mutation.send<Star>(initial ? `/api/stars/${initial.id}/` : '/api/stars/', initial ? 'PATCH' : 'POST', { title, theory, exercises, connect_to: source?.id });
    markSaved(); navigate(`/easy-work/stars/${result.id}`);
  }); }}>
    {source && <p className="star-origin">✦ Connected to <strong>{source.title}</strong></p>}
    <label>Title<input required maxLength={120} placeholder="e.g. Mathematics" value={title} onChange={e => setTitle(e.target.value)} /></label>
    <div className="star-sections">
      {['Theory', 'Exercises'].map(name => {
        const count = name === 'Exercises' ? exercises.length : theory.trim().length;
        return <button key={name} type="button" aria-expanded={panel === name}
          onClick={() => setPanel(panel === name ? '' : name)}>
          <span aria-hidden="true">{panel === name ? '−' : '+'}</span> {name}{name === 'Exercises' && count > 0 ? ` (${count})` : ''}
          {name === 'Theory' && count > 0 && <span aria-label="added"> ✓</span>}
        </button>;
      })}
    </div>
    {panel === 'Theory' && <MarkdownEditor label="Theory" value={theory} onChange={setTheory} allowSinglePane />}
    {panel === 'Exercises' && <div>
    <div className="section-heading"><h2>Exercises</h2><button type="button" disabled={exercises.length >= 50} onClick={() => { setExercises([...exercises, { id: crypto.randomUUID(), prompt: '', answer: '' }]); setIndex(exercises.length); }}>Add exercise</button></div>
    {!exercises.length && <p className="muted">Add a question and an optional answer.</p>}
    {current && <section className="exercise-editor"><div className="actions"><label>Choose an exercise<select value={index} onChange={e => setIndex(Number(e.target.value))}>{exercises.map((exercise, i) => <option key={exercise.id} value={i}>Exercise {i + 1}</option>)}</select></label>
      <button className="danger" type="button" onClick={() => { if (window.confirm('Remove this exercise? The change will be public when you save the star.')) { setExercises(exercises.filter((_, i) => i !== index)); setIndex(Math.max(0, index - 1)); } }}>Remove exercise</button></div>
      {!current.prompt.trim() && <p className="muted">Enter a prompt or remove this exercise before saving.</p>}
      <MarkdownEditor key={current.id} label="Exercise prompt" value={current.prompt} onChange={value => updateExercise('prompt', value)} maxLength={10000} />
      <MarkdownEditor key={current.id + '-answer'} label="Answer (optional)" value={current.answer} onChange={value => updateExercise('answer', value)} maxLength={10000} />
    </section>}
    </div>}
    <div className="star-save">
      <p className="muted">{initial ? 'Changes are public on every map using this star.' : 'Only a title is required. Saving makes this star public and adds it to your map.'}</p>
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
    <div className="actions"><button className="primary-button" disabled={mutation.busy || !title.trim()}>{mutation.busy ? 'Saving…' : 'Save star'}</button><Link to={back ? `/easy-work/stars/${back.id}` : '/easy-work'}>Cancel</Link></div>
    </div>
    <details className="import-panel"><summary>Import a star</summary><p>Download the template, fill in the Markdown fields and import the JSON file. Review the content before saving.</p>
      <a className="text-link" href="/templates/star-v1.json" download>Download star template (JSON)</a>
      <label>Import star file<input type="file" accept=".json,application/json" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setImportError(''); setImportMessage('');
        if (dirty && !window.confirm('Replace your unsaved changes with the contents of this file?')) return;
        try { if (file.size > 512000) throw new Error('The file must be 500 kB or smaller.'); const data = parseStarFile(await file.text());
          setTitle(data.title); setTheory(data.theory); setExercises(data.exercises); setIndex(0); setPanel(data.theory ? 'Theory' : data.exercises.length ? 'Exercises' : ''); setImportMessage('Imported. Review the star and save when you’re ready.');
        } catch (cause) { setImportError(cause instanceof SyntaxError ? 'Invalid JSON. Check commas, quotation marks and escaped backslashes in formulas.' : (cause as Error).message); }
      }} /></label>{importError && <p role="alert">{importError}</p>}<p role="status">{importMessage}</p>
    </details>
  </form>;
}
