import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { dateLabel, useMutation, useResource } from '../../shared/api';
import type { Practice, Sky, Star } from '../../shared/api';
import { Feedback, Markdown } from '../../shared/Content';
import { StarConnections } from './StarConnections';
import { WorkHeader } from './WorkHeader';

export function StarDetail() {
  const { id } = useParams(); const { user } = useSession(); const navigate = useNavigate(); const mutation = useMutation();
  const resource = useResource<Star>(`/api/stars/${id}/`); const sky = useResource<Sky>(user ? `/api/map/?owner=${user.id}` : null);
  const star = resource.data; const inMap = sky.data?.entries.some(e => e.star.id === id) || false; const canWrite = !!user && !user.needsDisplayName;
  const picker = useRef<HTMLDialogElement>(null);
  const isOwner = canWrite && star?.owner.id === user?.id;
  return <><Link className="back-link" to="/easy-work">← Easy Work</Link><Feedback resource={resource} />{star && <>
    <WorkHeader title={star.title} />
    <p className="meta">By {star.owner.displayName} · Public star · Updated {dateLabel(star.updated_at, 'en')}</p>
    <div className="actions star-tools">
      {star.exercises.length > 0 && <a className="primary-button" href="#practice">Practice</a>}
      {isOwner && <Link className="star-edit" to="edit">Edit</Link>}
      {canWrite && inMap && <button onClick={() => picker.current?.showModal()}>Connect</button>}
      {canWrite && !inMap && <button disabled={mutation.busy || sky.loading || !!sky.error} onClick={() => void mutation.run(async () => {
        await mutation.send('/api/map/', 'POST', { star: id });
        sky.reload();
      })}>Add to my map</button>}
      <details className="star-more"><summary>More</summary><div className="actions">
      {canWrite && inMap && <button disabled={mutation.busy} onClick={() => {
        if (!window.confirm('Remove this star and its connections from your map? The original star and your practice history will be kept.')) return;
        void mutation.run(async () => { await mutation.send(`/api/map/${id}/`, 'DELETE'); sky.reload(); });
      }}>Remove from my map</button>}
      <button onClick={() => {
        const blob = new Blob([JSON.stringify({ version: 1, title: star.title, theory: star.theory, exercises: star.exercises }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'stjerne.json'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Export</button>
      </div></details>
    </div>
    {!canWrite && <p className="callout"><Link to="/login">{user ? 'Choose a username' : 'Sign in'}</Link> to add this star to your map and track your practice.</p>}
    {user && <Feedback resource={sky} />}{mutation.error && <p className="error-box" role="alert">{mutation.error}</p>}
    {canWrite && inMap && sky.data && <StarConnections key={star.id} star={star} sky={sky.data}
      picker={picker} replace={sky.replaceData} />}
    {isOwner && !star.theory && !star.exercises.length &&
      <Link className="text-link" to="edit">+ Add theory or exercises</Link>}
    {star.theory && <section className="reading-content"><h2>Theory</h2><Markdown text={star.theory} /></section>}
    {star.exercises.length > 0 && <Exercises key={`${star.id}-${user?.id || 'guest'}`} star={star} canPractice={canWrite && inMap} />}
    <section className="related"><h2>Related notes</h2><Link to={`/notes?star=${star.id}`}>View linked notes →</Link></section>
    {user?.id === star.owner.id && <details className="delete-original"><summary>Delete the original star</summary><p>Deleting the original removes the star, its connections and practice data from every map that uses it. Linked notes and other stars are kept.</p>
      <button className="danger" disabled={mutation.busy} onClick={() => { if (window.confirm('Delete the original star from all maps, including its connections and practice data? This cannot be undone.')) void mutation.run(async () => { await mutation.send(`/api/stars/${id}/`, 'DELETE'); navigate('/easy-work'); }); }}>Delete original star</button>
    </details>}
  </>}</>;
}

function Exercises({ star, canPractice }: { star: Star; canPractice: boolean }) {
  const { user } = useSession(); const [index, setIndex] = useState(0); const [showAnswer, setShowAnswer] = useState(false);
  const [notice, setNotice] = useState(''); const mutation = useMutation();
  const progress = useResource<Practice>(user ? `/api/stars/${star.id}/practice/` : null); const [saved, setSaved] = useState<Practice | null>(null);
  const data = saved || progress.data; const current = star.exercises[index];
  function move(next: number) { setIndex(next); setShowAnswer(false); setNotice(''); }
  return <section className="practice-section"><div className="section-heading"><h2 id="practice" tabIndex={-1}>Practice</h2>{data && <span className="meta">{data.repetitions} completions recorded</span>}</div>
    {user && <Feedback resource={progress} />}{data?.last_practiced && <p className="meta">Last practised: {dateLabel(data.last_practiced, 'en')}</p>}
    {current ? <div className="exercise-card"><p className="eyebrow">Exercise {index + 1} of {star.exercises.length}{data?.completed.includes(current.id) ? ' · Completed this round' : ''}</p><Markdown text={current.prompt} />
      {current.answer && <><button onClick={() => setShowAnswer(!showAnswer)} aria-expanded={showAnswer}>{showAnswer ? 'Hide answer' : 'Show answer'}</button>{showAnswer && <div className="answer"><Markdown text={current.answer} /></div>}</>}
      <div className="exercise-navigation"><button disabled={index === 0 || mutation.busy} onClick={() => move(index - 1)}>Previous exercise</button>
        <button className="primary-button" disabled={!canPractice || mutation.busy || progress.loading || !!progress.error || data?.completed.includes(current.id)} onClick={() => void mutation.run(async () => {
          const result = await mutation.send<Practice>(`/api/stars/${star.id}/practice/`, 'POST', { exercise_id: current.id, revision: star.updated_at }); setSaved(result); setShowAnswer(false);
          const next = star.exercises.findIndex((e, i) => i > index && !result.completed.includes(e.id));
          const remaining = star.exercises.findIndex(e => !result.completed.includes(e.id));
          if (next >= 0) setIndex(next); else if (remaining >= 0) setIndex(remaining);
          setNotice(result.completed.length === star.exercises.length ? 'You’ve completed every exercise in this round.' : 'Practice saved.');
        })}>{mutation.busy ? 'Saving…' : 'Complete and continue'}</button>
        <button disabled={index === star.exercises.length - 1 || mutation.busy} onClick={() => move(index + 1)}>Next exercise</button></div>
      {!canPractice && user && <p className="muted">Add this star to your map to record practice.</p>}
    </div> : <p className="muted">This star has no exercises yet.</p>}
    {canPractice && data && data.completed.length > 0 && <button disabled={mutation.busy} onClick={() => { if (window.confirm('Start a new round? Your completion marks will reset and your practice history will be kept.')) void mutation.run(async () => {
      setSaved(await mutation.send<Practice>(`/api/stars/${star.id}/practice/`, 'POST', { reset: true })); move(0);
    }); }}>Start new round</button>}
    <p role="status">{notice}</p>{mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}
  </section>;
}
