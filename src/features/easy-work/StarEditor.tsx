import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import type { Exercise, Star } from '../../shared/api';
import { Feedback, MarkdownEditor, useUnsaved, WriteGate } from '../../shared/Content';
import { WorkHeader } from './WorkHeader';

type StarFile = { version: 1; title: string; theory: string; exercises: Exercise[] };
export function parseStarFile(text: string): StarFile {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Object.keys(data).sort().join(',') !== 'exercises,theory,title,version' || data.version !== 1 || typeof data.title !== 'string' || !data.title.trim() || data.title.length > 120 || typeof data.theory !== 'string' || !data.theory.trim() || data.theory.length > 50000 || !Array.isArray(data.exercises) || data.exercises.length > 50) throw new Error('This file does not match version 1 of the star template. Use the template below.');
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

export function StarEditor({ initial }: { initial?: Star }) {
  const navigate = useNavigate(); const mutation = useMutation();
  const [title, setTitle] = useState(initial?.title || ''); const [theory, setTheory] = useState(initial?.theory || '');
  const [exercises, setExercises] = useState<Exercise[]>(initial?.exercises || []); const [index, setIndex] = useState(0); const [importError, setImportError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const dirty = title !== (initial?.title || '') || theory !== (initial?.theory || '') || JSON.stringify(exercises) !== JSON.stringify(initial?.exercises || []);
  const markSaved = useUnsaved(dirty); const current = exercises[index];
  function updateExercise(field: 'prompt' | 'answer', value: string) { setExercises(exercises.map((exercise, i) => i === index ? { ...exercise, [field]: value } : exercise)); }
  return <form className="content-form" onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
    const result = await mutation.send<Star>(initial ? `/api/stars/${initial.id}/` : '/api/stars/', initial ? 'PATCH' : 'POST', { title, theory, exercises });
    markSaved(); navigate(`/easy-work/stars/${result.id}`);
  }); }}><p className="callout">Saved stars are public. {initial ? 'Everyone who added this star to their map will see your changes.' : 'This star will be added to your map.'}</p>
    <details className="import-panel"><summary>Import a star</summary><p>Download the template, fill in the Markdown fields and import the JSON file. Review the content before saving.</p>
      <a className="text-link" href="/templates/star-v1.json" download>Download star template (JSON)</a>
      <label>Import star file<input type="file" accept=".json,application/json" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setImportError(''); setImportMessage('');
        if (dirty && !window.confirm('Replace your unsaved changes with the contents of this file?')) return;
        try { if (file.size > 512000) throw new Error('The file must be 500 kB or smaller.'); const data = parseStarFile(await file.text());
          setTitle(data.title); setTheory(data.theory); setExercises(data.exercises); setIndex(0); setImportMessage('Imported. Review the star and save when you’re ready.');
        } catch (cause) { setImportError(cause instanceof SyntaxError ? 'Invalid JSON. Check commas, quotation marks and escaped backslashes in formulas.' : (cause as Error).message); }
      }} /></label>{importError && <p role="alert">{importError}</p>}<p role="status">{importMessage}</p>
    </details>
    <label>Title<input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /></label>
    <MarkdownEditor label="Theory" value={theory} onChange={setTheory} />
    <div className="section-heading"><h2>Exercises</h2><button type="button" disabled={exercises.length >= 50} onClick={() => { setExercises([...exercises, { id: crypto.randomUUID(), prompt: '', answer: '' }]); setIndex(exercises.length); }}>Add exercise</button></div>
    {!exercises.length && <p className="muted">You can start with theory and add exercises later.</p>}
    {current && <section className="exercise-editor"><div className="actions"><label>Choose an exercise<select value={index} onChange={e => setIndex(Number(e.target.value))}>{exercises.map((exercise, i) => <option key={exercise.id} value={i}>Exercise {i + 1}</option>)}</select></label>
      <button className="danger" type="button" onClick={() => { if (window.confirm('Remove this exercise? The change will be public when you save the star.')) { setExercises(exercises.filter((_, i) => i !== index)); setIndex(Math.max(0, index - 1)); } }}>Remove exercise</button></div>
      <MarkdownEditor label="Exercise prompt" value={current.prompt} onChange={value => updateExercise('prompt', value)} maxLength={10000} />
      <MarkdownEditor label="Answer (optional)" value={current.answer} onChange={value => updateExercise('answer', value)} maxLength={10000} />
    </section>}
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
    <div className="actions"><button className="primary-button" disabled={mutation.busy || !theory.trim() || exercises.some(e => !e.prompt.trim())}>{mutation.busy ? 'Saving…' : 'Save star'}</button><Link to={initial ? `/easy-work/stars/${initial.id}` : '/easy-work'}>Cancel</Link></div>
  </form>;
}
