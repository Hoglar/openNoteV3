import { Link } from 'react-router';
import { PlaceholderPage } from '../../shared/PlaceholderPage';
import { useSession } from './Session';

export function PrivacyPage() {
  const { user } = useSession();
  return (
    <PlaceholderPage eyebrow="Draft · 16 December 2026" title="Privacy notice">
      <Link className="text-link" to={user ? '/account' : '/login'}>
        {user ? 'Back to my account' : 'Back to sign in'}
      </Link>
      <p className="callout">openNote is in public beta. This notice is a draft.
        We are reviewing the legal bases below, retention practices and international transfers.
        Please avoid sharing sensitive information or personal details about other people.</p>

      <h2>Who is responsible for your data?</h2>
      <p>Martin Høghaug Larsen operates openNote and is the data controller.
        For privacy questions or to exercise your rights, email{' '}
        <a className="text-link" href="mailto:martin.hoglar@gmail.com">martin.hoglar@gmail.com</a>.</p>
      <p>If you contact us by email, we use your email address and message to respond to your request.
        We plan to delete correspondence within 90 days of closing a request unless
        we need to keep a record for longer for a documented reason.</p>

      <h2>What everyone can see</h2>
      <p>Anyone, including visitors without an account, can read your notes, comments,
        stars and maps. Your public username appears with your contributions. You can use
        a pseudonym. Once saved, your username is permanent.</p>
      <p>Only publish material you are comfortable sharing. Anyone can copy it or export
        a star. Deleting a post cannot remove copies other people have saved.</p>

      <h2>Signing in and practising</h2>
      <p>You can read public content without signing in. To publish or save progress, you need
        an account. Your sign-in provider receives your login request. We use the provider’s
        name and account ID to recognise you when you return. We keep your openNote username,
        account creation time and sign-in timestamps. We do not store your provider password,
        email address, profile photo or access tokens as part of your openNote account.</p>
      <p>We track completed exercises, repetition counts and the last time you practised
        so you can continue a round. Other users cannot see your practice history.</p>

      <h2>Cookies and hosting</h2>
      <p>A session cookie keeps you signed in for up to seven days. A second cookie
        protects forms against forged requests and expires 52 weeks after it was last
        set. We use no advertising or analytics cookies.</p>
      <p>One.com hosts the app and database in Europe. The server uses a short-lived
        identifier derived from your IP address to limit repeated requests.</p>
      <p>Google handles sign-in and Gmail receives messages sent to our contact address.
        Google may process data outside the European Economic Area. See{' '}
        <a className="text-link" href="https://policies.google.com/privacy/frameworks">Google’s
        transfer safeguards</a>. Please do not email identity documents.</p>

      <h2>Why we process data</h2>
      <p>We use account details, public contributions and exercise progress to provide
        the features you request (GDPR Article 6(1)(b)). Our legitimate interests in
        preventing abuse, diagnosing faults and recovering lost data support request limits,
        technical logs and backups (Article 6(1)(f)). You can object or ask us about
        this assessment. We handle requests to exercise your rights to meet our legal
        obligations (Article 6(1)(c)).</p>

      <h2>Deleting your data</h2>
      <p>You can edit or delete your notes, comments and original stars. Removing a star
        from your map keeps its position and your practice history for later use.</p>
      <p>Choose <strong>My account → Delete account</strong> to remove your account,
        contributions, map and practice history from the live database. This also removes
        comments on your notes and borrowed links to your stars, including practice on
        those stars in other people’s maps.</p>
      <p>We keep your account until you delete it. We plan to review inactive accounts
        after two years. Inactivity does not automatically delete your account.</p>
      <p>Database backups help us recover from failures. They can contain account data,
        sessions and deleted content. We remove server backups after 30 days
        when the next daily backup succeeds. Encrypted copies downloaded manually
        are cleared after 30 days at the next successful download on that computer
        or during separate cleanup.</p>
      <p>We use limited server logs to diagnose technical problems. Older logs are replaced
        as log files fill up. There is no fixed deletion date.</p>

      <h2>Your rights</h2>
      <p>You can ask for access to your data, corrections or deletion. Depending on the
        circumstances, you can also object to processing, request restrictions or ask
        for a portable copy. You can complain to your local data protection authority
        or Norway’s <a className="text-link" href="https://www.datatilsynet.no/">Datatilsynet</a>.</p>
    </PlaceholderPage>
  );
}
