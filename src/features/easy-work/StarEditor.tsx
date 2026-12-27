import { RelationPicker } from './RelationPicker';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import type { Exercise, Relation, Star, Sky } from '../../shared/api';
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
  return <StarEditor key={id} origin={id} fromMap={params.get('from') === 'map'} />;
}

function StarEditor({ initial, origin = null, fromMap }: { initial?: Star; origin?: string | null; fromMap?: boolean }) {
  const back = initial?.id ?? (fromMap ? null : origin);
  const [choosing, setChoosing] = useState(!!origin);
  const [linkedId, setLinkedId] = useState(origin);
  const sky = useResource<Sky>(choosing ? '/api/map/' : null);
  const linked = sky.data?.entries.find(entry => entry.star.id === linkedId)?.star;
  const pendingLink = !!linkedId && !linked;
  const add = useRef<HTMLButtonElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [missing, setMissing] = useState('');
  const [focusRequest, setFocusRequest] = useState(0);
  function focusQuestion(id: string, index: number) {
    setExpanded(current => current.includes(id) ? current : [...current, id]);
    setFocusRequest(value => value + 1);
    requestAnimationFrame(() => {
      const field = rows.current?.children[index]?.querySelector('textarea');
      field?.focus();
      field?.scrollIntoView({ block: 'center' });
    });
  }
  const navigate = useNavigate(); const mutation = useMutation();
  const [title, setTitle] = useState(initial?.title || ''); const [theory, setTheory] = useState(initial?.theory || '');
  const [exercises, setExercises] = useState<Exercise[]>(initial?.exercises || []); const [importError, setImportError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [relation, setRelation] = useState<Relation>('related');
  const dirty = linkedId !== origin || relation !== 'related' || title !== (initial?.title || '') || theory !== (initial?.theory || '') || JSON.stringify(exercises) !== JSON.stringify(initial?.exercises || []);
  const markSaved = useUnsaved(dirty);
  function updateExercise(index: number, field: 'prompt' | 'answer', value: string) {
    setExercises(exercises.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }
  return <form className="content-form star-form" onSubmit={event => {
    event.preventDefault();
    if (pendingLink) return;
    const invalid = exercises.findIndex(item => !item.prompt.trim());
    if (invalid >= 0) {
      setMissing(exercises[invalid].id);
      focusQuestion(exercises[invalid].id, invalid);
      return;
    }
    void mutation.run(async () => {
      const result = await mutation.send<Star>(initial ? `/api/stars/${initial.id}/` : '/api/stars/',
        initial ? 'PATCH' : 'POST', { title, theory, exercises, connect_to: linked?.id, relation: linked ? relation : undefined });
      markSaved();
      navigate(`/easy-work/stars/${result.id}`);
    });
  }}>
    <label>Title<input required maxLength={120} placeholder="e.g. Mathematics" value={title} onChange={e => setTitle(e.target.value)} /></label>
    {!initial && (choosing ? <div className="star-origin">
      <Feedback resource={sky} />
      {sky.data && !sky.data.entries.length && <span>No stars on your map yet.</span>}
      {sky.data && pendingLink && <span role="alert">This star is no longer on your map.</span>}
      {!!sky.data?.entries.length && <>
        <span>{title.trim() || 'New star'}</span>
        <RelationPicker label="New star relationship" value={relation} change={setRelation} disabled={mutation.busy} />
        <select aria-label="Star on my map" value={linked?.id ?? ''} disabled={mutation.busy}
          onChange={e => setLinkedId(e.target.value || null)}>
          <option value="">Choose a star…</option>
          {sky.data.entries.map(({ star }) => <option key={star.id} value={star.id}>{star.title} · {star.owner.displayName}</option>)}
        </select>
      </>}
      <button type="button" disabled={mutation.busy} onClick={() => {
        setLinkedId(null); setRelation('related'); setChoosing(false);
      }}>{linkedId ? 'Unlink' : 'Close'}</button>
    </div> : <button type="button" className="link-star" onClick={() => setChoosing(true)}>+ Link star</button>)}
    <MarkdownEditor allowSinglePane label="Theory" value={theory} onChange={setTheory} />
    <div ref={rows} className="exercise-rows">
      {exercises.map((item, i) => <div className="star-row" key={item.id}>
        <button type="button" className="exercise-toggle" aria-expanded={expanded.includes(item.id)}
          onClick={() => setExpanded(expanded.includes(item.id) ? expanded.filter(id => id !== item.id) : [...expanded, item.id])}>
          {i + 1}. {item.prompt.trim().slice(0, 72) || 'New exercise'}
        </button>
        {expanded.includes(item.id) && <div className="exercise-fields">
        <MarkdownEditor key={missing === item.id ? focusRequest : 0} allowSinglePane label="Question"
          maxLength={10000} value={item.prompt} onChange={value => updateExercise(i, 'prompt', value)} />
        {missing === item.id && !item.prompt.trim() && <p role="alert">Enter a question or remove this exercise.</p>}
        <MarkdownEditor allowSinglePane maxLength={10000} label="Answer (optional)" value={item.answer} onChange={value => updateExercise(i, 'answer', value)} />
        <button type="button" className="danger" onClick={() => {
          if (window.confirm('Remove this exercise? The change will be public when you save the star.')) {
            setExercises(exercises.filter(row => row.id !== item.id));
            requestAnimationFrame(() => add.current?.focus());
          }
        }}>Remove exercise</button>
        </div>}
      </div>)}
    </div>
    <button ref={add} type="button" className="add-exercise" disabled={exercises.length >= 50} onClick={() => {
      const id = crypto.randomUUID();
      setExercises([...exercises, { id, prompt: '', answer: '' }]);
      focusQuestion(id, exercises.length);
    }}>+ Add exercise</button>
    <details className="import-panel"><summary>Import a star</summary><p>Download the template, fill in the Markdown fields and import the JSON file. Review the content before saving.</p>
      <a className="text-link" href="/templates/star-v1.json" download>Download star template (JSON)</a>
      <label>Import star file<input type="file" accept=".json,application/json" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setImportError(''); setImportMessage('');
        if (dirty && !window.confirm('Replace your unsaved changes with the contents of this file?')) return;
        try { if (file.size > 512000) throw new Error('The file must be 500 kB or smaller.'); const data = parseStarFile(await file.text());
          setTitle(data.title); setTheory(data.theory); setExercises(data.exercises); setMissing('');
          setExpanded([]);
          setImportMessage('Imported. Review the star and save when you’re ready.');
        } catch (cause) { setImportError(cause instanceof SyntaxError ? 'Invalid JSON. Check commas, quotation marks and escaped backslashes in formulas.' : (cause as Error).message); }
      }} /></label>{importError && <p role="alert">{importError}</p>}<p role="status">{importMessage}</p>
    </details>
    <div className="star-save">
      {initial && <p className="muted">Changes are public on every map using this star.</p>}
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
    <div className="actions"><button className="primary-button" disabled={mutation.busy || pendingLink || !title.trim()}>{mutation.busy ? 'Saving…' : 'Save star'}</button><Link to={back ? `/easy-work/stars/${back}` : '/easy-work'}>Cancel</Link></div>
    </div>
  </form>;
}
