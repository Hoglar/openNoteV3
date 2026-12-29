import { Link } from 'react-router';
import { PlaceholderPage } from '../../shared/PlaceholderPage';

export function Guidelines() {
  return <PlaceholderPage eyebrow="openNote" title="Community guidelines">
    <p>Share what you learn. Ask questions, disagree with ideas and give people room to make mistakes.</p>
    <h2>Respect people</h2>
    <p>Do not post racist attacks, hateful content, threats or harassment. Never share someone else’s private information without permission.</p>
    <h2>Keep it useful</h2>
    <p>No spam, unsolicited advertising or graphic material posted to shock others.
      Swearing alone is allowed. You can quote or discuss difficult material for learning. Explain the context.</p>
    <h2>Report a problem</h2>
    <p>Sign in and choose <strong>••• → Report</strong> on a note or comment.
      For a catalogue correction, choose <strong>••• → Report incorrect information</strong> on the book.
      A moderator can dismiss the report, hide the item or restore it. Reports alone never hide content.</p>
    <p>For other content or to ask us to review a decision, send the link or title to
      {' '}<a className="text-link" href="mailto:martin.hoglar@gmail.com">martin.hoglar@gmail.com</a>.</p>
    <Link className="text-link" to="/privacy">Privacy notice</Link>
  </PlaceholderPage>;
}
