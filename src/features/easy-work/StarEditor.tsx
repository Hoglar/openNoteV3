import { RelationPicker } from './RelationPicker';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource } from '../../shared/api';
import type { Exercise, Relation, Star, Sky } from '../../shared/api';
import { Feedback, Markdown, MarkdownEditor, useUnsaved, WriteGate } from '../../shared/Content';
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
  const star = resource.data;
  const owner = star && star.owner.id === user?.id;
  return <>
    {(!owner || user?.needsDisplayName) && <WorkHeader title="Edit star" />}
    <Feedback resource={resource} />
    {star && <WriteGate>
      {owner ? <StarEditor key={star.id} initial={star} /> : <p>Only the owner can edit this star.</p>}
    </WriteGate>}
  </>;
}

export function NewStar() {
  const [params] = useSearchParams();
  const id = params.get('connect');
  const { user } = useSession();
  return <>
    {(!user || user.needsDisplayName) && <WorkHeader title="New star" />}
    <WriteGate><StarEditor key={id} origin={id} fromMap={params.get('from') === 'map'} /></WriteGate>
  </>;
}

function StarEditor({ initial, origin = null, fromMap }: { initial?: Star; origin?: string | null; fromMap?: boolean }) {
  const back = initial?.id ?? (fromMap ? null : origin);
  const [choosing, setChoosing] = useState(!!origin);
  const [linkedId, setLinkedId] = useState(origin);
  const sky = useResource<Sky>(choosing ? '/api/map/' : null);
  const linked = sky.data?.entries.find(entry => entry.star.id === linkedId)?.star;
  const pendingLink = !!linkedId && !linked;
  const add = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [theoryOpen, setTheoryOpen] = useState(true);
  const [view, setView] = useState<'prompt' | 'answer' | 'preview'>('prompt');
  const [missing, setMissing] = useState('');
  function focusQuestion(id: string) {
    setTheoryOpen(false);
    setActive(id);
    setView('prompt');
    requestAnimationFrame(() => {
      field.current?.focus({ preventScroll: true });
      field.current?.scrollIntoView({ block: 'center' });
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
      focusQuestion(exercises[invalid].id);
      return;
    }
    void mutation.run(async () => {
      const result = await mutation.send<Star>(initial ? `/api/stars/${initial.id}/` : '/api/stars/',
        initial ? 'PATCH' : 'POST', { title, theory, exercises, connect_to: linked?.id, relation: linked ? relation : undefined });
      markSaved();
      navigate(`/easy-work/stars/${result.id}`);
    });
  }}>
    <div className="star-save">
      <WorkHeader title={initial ? 'Edit star' : 'New star'}>
        <div className="actions">
          <Link to={back ? `/easy-work/stars/${back}` : '/easy-work'}>Cancel</Link>
          <button className="primary-button" disabled={mutation.busy || pendingLink || !title.trim()}>
            {mutation.busy ? 'Saving…' : 'Save star'}
          </button>
        </div>
      </WorkHeader>
      {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
    </div>
    {initial && <p className="muted edit-notice">Changes are public on every map using this star.</p>}
    <div className="star-title">
      <label htmlFor="star-title">Title</label>
      {!initial && !choosing && <button type="button" className="link-star" onClick={() => setChoosing(true)}>+ Link star</button>}
      <input id="star-title" required maxLength={120} placeholder="e.g. Mathematics" value={title} onChange={e => setTitle(e.target.value)} />
    </div>
    {!initial && choosing && <div className="star-origin">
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
    </div>}
    <div hidden={!theoryOpen}>
      <MarkdownEditor allowSinglePane label="Theory" value={theory} onChange={setTheory} />
    </div>
    {!theoryOpen && <button type="button" className="exercise-toggle" aria-expanded="false"
      onClick={() => { setActive(null); setTheoryOpen(true); }}>
      Theory{theory.trim() && <span aria-hidden="true">✓</span>}
    </button>}
    <section className="exercise-rows" aria-label="Exercises">
      <div className="section-heading">
        <h2>Exercises <span>{exercises.length}</span></h2>
        <button ref={add} type="button" className="add-exercise" disabled={exercises.length >= 50} onClick={() => {
          const id = crypto.randomUUID();
          setExercises([...exercises, { id, prompt: '', answer: '' }]);
          focusQuestion(id);
        }}>+ Add exercise</button>
      </div>
      {exercises.map((item, i) => <div className="star-row" key={item.id}>
        <button type="button" className="exercise-toggle" aria-expanded={active === item.id}
          onClick={() => active === item.id ? setActive(null) : focusQuestion(item.id)}>
          {i + 1}. {item.prompt.trim().slice(0, 72) || 'New exercise'}
        </button>
        {active === item.id && <div className="exercise-fields">
          <div className="exercise-views" role="group" aria-label="Exercise view">
            {(['prompt', 'answer', 'preview'] as const).map(mode =>
              <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)}>
                {{ prompt: 'Question', answer: 'Answer', preview: 'Preview' }[mode]}
              </button>)}
          </div>
          {view === 'preview' ? <div className="exercise-preview">
            <span className="field-label">Question</span>
            {item.prompt.trim() ? <Markdown text={item.prompt} /> : <p className="muted">No question yet.</p>}
            {item.answer.trim() && <><span className="field-label">Answer</span><Markdown text={item.answer} /></>}
          </div> : <textarea key={view} ref={field} rows={6} maxLength={10000}
            aria-label={view === 'prompt' ? 'Question' : 'Answer (optional)'}
            placeholder={view === 'prompt' ? 'Write a question in Markdown…' : 'Write an optional answer…'}
            value={item[view]} onChange={event => updateExercise(i, view, event.target.value)} />}
          {missing === item.id && !item.prompt.trim() && <p role="alert">Enter a question or remove this exercise.</p>}
          <div className="exercise-footer">
            <span className="muted">Markdown · $x^2$ · $$…$$</span>
            <button type="button" className="danger" onClick={() => {
              if (window.confirm('Remove this exercise? The change will be public when you save the star.')) {
                setExercises(exercises.filter(row => row.id !== item.id));
                setActive(null);
                if (exercises.length === 1) setTheoryOpen(true);
                requestAnimationFrame(() => add.current?.focus());
              }
            }}>Remove exercise</button>
          </div>
        </div>}
      </div>)}
    </section>
    <details className="import-panel"><summary>Import a star</summary><p>Download the template, fill in the Markdown fields and import the JSON file. Review the content before saving.</p>
      <a className="text-link" href="/templates/star-v1.json" download>Download star template (JSON)</a>
      <label>Import star file<input type="file" accept=".json,application/json" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setImportError(''); setImportMessage('');
        if (dirty && !window.confirm('Replace your unsaved changes with the contents of this file?')) return;
        try { if (file.size > 512000) throw new Error('The file must be 500 kB or smaller.'); const data = parseStarFile(await file.text());
          setTitle(data.title); setTheory(data.theory); setExercises(data.exercises); setMissing('');
          setActive(null); setTheoryOpen(true);
          setImportMessage('Imported. Review the star and save when you’re ready.');
        } catch (cause) { setImportError(cause instanceof SyntaxError ? 'Invalid JSON. Check commas, quotation marks and escaped backslashes in formulas.' : (cause as Error).message); }
      }} /></label>{importError && <p role="alert">{importError}</p>}<p role="status">{importMessage}</p>
    </details>
  </form>;
}
