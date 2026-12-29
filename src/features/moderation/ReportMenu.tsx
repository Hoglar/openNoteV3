import './report.css';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation } from '../../shared/api';
import { bookReasons, textReasons } from './reasons';

type Props = { target: string } & ({ kind: 'note' | 'comment'; owner: string } | { kind: 'book'; owner?: never });

export function ReportMenu({ kind, target, owner }: Props) {
  const { user } = useSession();
  if (!user || user.needsDisplayName || user.id === owner) return null;
  return <ReportForm key={user.id + target} kind={kind} target={target} />;
}

function ReportForm({ kind, target }: Omit<Props, 'owner'>) {
  const book = kind === 'book';
  const reasons = book ? bookReasons : textReasons;
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const mutation = useMutation();
  const [sent, setSent] = useState(false);
  if (sent) return <span className="meta" role="status">Report sent for review.</span>;
  return <>
    <details className="report-menu" ref={menu}>
      <summary aria-label={'More options for this ' + kind}>•••</summary>
      <button type="button" onClick={() => {
        menu.current!.open = false;
        menu.current!.querySelector('summary')?.focus();
        dialog.current!.showModal();
      }}>{book ? 'Report incorrect information' : 'Report'}</button>
    </details>
    <dialog className="report-dialog" ref={dialog} aria-label={'Report ' + kind}
      onCancel={event => { if (mutation.busy) event.preventDefault(); }}>
      <form onSubmit={event => {
        event.preventDefault();
        const reason = new FormData(event.currentTarget).get('reason');
        void mutation.run(async () => {
          await mutation.send('/api/moderation/reports/', 'POST', { kind, target, reason });
          dialog.current?.close();
          setSent(true);
        });
      }}>
        <h2>Report {kind}</h2>
        <p>{book ? 'Which detail needs correcting?' : `Choose the closest reason. A moderator will review this ${kind}.`}</p>
        <label>Reason<select name="reason" required defaultValue="">
          <option value="" disabled>Select a reason</option>
          {Object.entries(reasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <p><Link className="text-link" to="/guidelines" target="_blank" rel="noopener">Community guidelines ↗</Link></p>
        {mutation.error && <p role="alert">{mutation.error}</p>}
        <div className="actions">
          <button type="button" disabled={mutation.busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary-button" disabled={mutation.busy}>Send report</button>
        </div>
      </form>
    </dialog>
  </>;
}
