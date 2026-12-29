import { Link } from 'react-router';
import { PlaceholderPage } from '../../shared/PlaceholderPage';
import { useSession } from './Session';

export function PrivacyPage() {
  const { user } = useSession();
  return (
    <PlaceholderPage eyebrow="Last updated · 29 December 2026" title="Privacy notice">
      <Link className="text-link" to={user ? '/account' : '/login'}>
        {user ? 'Back to my account' : 'Back to sign in'}
      </Link>
      <p className="callout">openNote is in public beta. Anyone can read your published notes,
        comments, stars, maps and bookshelves, including progress, reviews and ratings. Your Todo list, habits and practice history are private. You can read without an account.</p>

      <h2>Who is responsible for your data?</h2>
      <p>Martin Høghaug Larsen operates openNote in Norway and is the data controller.
        For privacy questions, requests or concerns about a post, email{' '}
        <a className="text-link" href="mailto:martin.hoglar@gmail.com">martin.hoglar@gmail.com</a>.
        Please do not send passwords, identity documents or sensitive details.</p>

      <h2>What everyone can see</h2>
      <p>Your optional bio, featured notes, map preview, current books and recent public edits appear on your profile. You can edit or clear your bio at any time.</p>
      <p>Saving a note, comment, star or map change makes it public. This includes tags, links, star positions
        and connections on your map. The public API also shows your username, openNote
        account ID and publication or edit times. Your Google ID stays private.
        You can choose a pseudonym. Your username is permanent once saved.</p>
      <p>Avoid posting sensitive information or personal details about others. Anyone can
        copy a post or export a star. Deleting the original cannot remove those copies.</p>

      <h2>Signing in and practising</h2>
      <p>To use Todo or Habits, publish or save progress you need an account. When you choose Google,
        Google receives your sign-in request and gives us an account identifier.
        We store it with the provider name, your openNote ID, username, creation date
        and sign-in timestamps. We do not keep your Google password, email address,
        profile photo or access tokens in your openNote account.</p>
      <p>We save exercise completion, repetition counts and the last completion time
        per exercise so you can continue practising. Other users cannot see this history.
        We use these records and your account and content to provide the features you
        request under our agreement with you (GDPR Article 6(1)(b)).</p>

      <h2>Public bookshelves</h2>
      <p>Adding a book makes your reading status, page, reading dates and any review or rating public
        under your username. Removing it from your shelf or deleting your account removes these records.
        Shared catalogue details remain. Removing a book from your shelf keeps your notes.</p>
      <p>When adding a book, catalogue searches are optional. Our server sends your search text to the provider you choose
        (Open Library or Biblioteksentralen) without your account details. When you browse
        editions, we send the work ID and results page to Open Library. Results are cached for up to
        15 minutes. You can also add books manually.</p>
      <p>Book covers load automatically from the Internet Archive via <a className="text-link" href="https://openlibrary.org/dev/docs/api/covers">Open Library</a>.
        Your browser shares your IP address and the ISBN or cover ID with the image provider,
        without sending the address of the openNote page. For books without a cover ID or ISBN, our server
        searches Open Library using the public title and author and saves a matching cover ID
        in the shared catalogue.</p>

      <h2>Private tasks</h2>
      <p>Only you can access your Todo list through openNote. We store each task’s text,
        creation time, priority, checkmark, subtasks and list status with your account to provide your list across
        devices (Article 6(1)(b)). Completed tasks stay until you delete the task or your account.</p>

      <h2>Private habits</h2>
      <p>Only you can access your habits through openNote. We store names, colours, schedules,
        goals, units, dates, checkmarks, slips and daily totals with your account to show your
        history and calculate statistics. Deleting a habit removes its history from the live database.
        Avoid entering sensitive personal information.</p>

      <h2>Star drafts</h2>
      <p>While you edit a star, this browser tab keeps a temporary draft in session storage
        so you can recover it after a reload. Saving or discarding clears that draft.
        Signing out or deleting your account clears drafts in this tab. Drafts are not
        uploaded or synced across devices.</p>

      <h2>Site traffic</h2>
      <p>To understand site usage, we count page loads and navigation between pages.
        We store two totals per day without account IDs, IP addresses, page addresses
        or individual visit records. We do not use these counts to identify visitors.</p>

      <h2>Cookies and security</h2>
      <p>We use two necessary cookies. <strong>sessionid</strong> keeps your session
        for up to seven days. <strong>csrftoken</strong> protects forms from forged requests
        and expires 52 weeks after it was last set. We use no advertising or analytics cookies.</p>
      <p>Our server uses your IP address to handle requests. To limit repeated sign-in
        attempts and changes, we count requests under a temporary identifier derived
        from that address. Counters expire in about a minute.</p>
      <h2>Community reports</h2>
      <p>To review catalogue corrections and prevent abuse, we store the reporter’s account ID, reason, time and a reference to the
        note, comment or book. Moderators review the current content. The review screen does not show who reported it.
        Dismissal, deletion of the reported item or deletion of the reporting account removes the open report.
        Hiding an item removes all reporter IDs and keeps one reason and timestamp until restoration or deletion.
        You can find and delete your own hidden notes and comments from My account.</p>
      <p>We rely on our legitimate interests in preventing abuse, diagnosing faults and
        recovering lost data for moderation, request limits, technical logs and backups
        (Article 6(1)(f)). You can ask how we weighed those interests against your privacy.</p>

      <h2>Who handles your data and where?</h2>
      <p>One.com hosts the app and database for us in Europe. Its{' '}
        <a className="text-link" href="https://www.one.com/en-gb/legal/dpa/">list of service providers</a>{' '}
        identifies German providers for the data centre and monitoring of our server type.
        The operator also keeps encrypted backup copies on separate computers.</p>
      <p>Google handles sign-in and provides Gmail for our contact address under its{' '}
        <a className="text-link" href="https://policies.google.com/privacy">privacy policy</a>.
        Google may process data outside the European Economic Area, including in the US.
        For covered transfers to certified US organisations, the European Commission
        recognises the EU–US Data Privacy Framework as providing adequate protection.
        Google also uses standard contractual clauses where applicable. See{' '}
        <a className="text-link" href="https://policies.google.com/privacy/frameworks">Google’s
        transfer safeguards</a> or contact us for details or a copy of applicable safeguards.</p>

      <h2>Deleting your data</h2>
      <p>We keep your account and progress until you delete your account or the relevant
        content is deleted. Inactivity does not automatically delete your account.
        We review the need to keep accounts after two years of inactivity.</p>
      <p>You can edit or delete your notes, comments and original stars. Removing a star
        from your map removes its connections but keeps its position and your progress
        in case you add it again. Deleting the original removes it and its practice
        records from every map. Deleting a note also deletes comments on it.</p>
      <p>Use <strong>My account → Delete account</strong> to remove your account,
        tasks, habits, habit history, bookshelf, reading history, reviews, ratings, contributions, map and practice history from the live database. Other sessions
        lose access. A daily job removes expired session records.</p>
      <p>Database backups may still contain deleted content and session data. We remove
        server backups after 30 days when the next daily backup succeeds. Encrypted
        downloads are removed after 30 days at the next successful download on that
        computer or a separate cleanup. Failed backups or offline computers can delay removal.</p>
      <p>Older logs are replaced as log files fill up. Each openNote container keeps
        up to two 1 MB files. How long entries remain depends on the volume of messages.</p>

      <h2>Your rights</h2>
      <p><strong>You can object to processing based on legitimate interests because of
        your particular situation.</strong> You can also request access, correction,
        deletion, restriction or a portable copy of your data where applicable.</p>
      <p>Email us with your public username or a link to the relevant post.
        We may need to verify your identity. We normally respond within one month.
        You can complain to your local data protection authority or Norway’s{' '}
        <a className="text-link" href="https://www.datatilsynet.no/">Datatilsynet</a>.</p>
      <p>We use your email address and message to handle rights requests as required by law
        (Articles 6(1)(c) and 12–22). For other enquiries we rely on our legitimate
        interest in responding and resolving problems (Article 6(1)(f)). We delete
        correspondence within 90 days of closing the matter unless we need a record
        for an ongoing dispute or a legal obligation.</p>
    </PlaceholderPage>
  );
}
