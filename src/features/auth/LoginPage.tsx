import { profilePath } from '../../shared/profile';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { PlaceholderPage } from '../../shared/PlaceholderPage';
import { useSession } from './Session';

export function LoginPage({ accountPage = false }: { accountPage?: boolean }) {
  const { user, providers, csrfToken, loading, error, refresh, saveName } = useSession();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => { setName(user?.displayName ?? ''); }, [user?.displayName]);

  if (!accountPage && !loading && !error && user && !user.needsDisplayName) {
    return <Navigate to="/" replace />;
  }

  return (
    <PlaceholderPage eyebrow="Account" title={user ? (accountPage ? 'My account' : 'Choose a username') : 'Sign in'}>
      <p>Anyone can read your notes, comments, stars, maps and bookshelves, including progress, reviews and ratings. Your Todo list, habits and practice history are private.{' '}
        <Link className="text-link" to="/privacy">Privacy notice</Link> · <Link className="text-link" to="/guidelines">Community guidelines</Link>
      </p>
      {loading ? <p role="status">Checking sign-in…</p> : error ? <>
        <p role="alert">{error}</p>
        <button className="primary-button" onClick={() => void refresh()}>Try again</button>
      </> : user ? <>
        {accountPage && <h2>{user.needsDisplayName ? 'Choose a username' : `Signed in as ${user.displayName}`}</h2>}
        {user.needsDisplayName ? <>
        <p>Choose a unique public username (2–40 characters). You can use a pseudonym.</p>
        <p id="username-warning">Your username is permanent once you save it.</p>
        <form className="auth-form" onSubmit={async event => {
          event.preventDefault();
          setSaving(true);
          setSaveError(null);
          try {
            await saveName(name);
            if (accountPage) navigate('/', { replace: true });
          }
          catch (cause) { setSaveError(cause instanceof Error ? cause.message : 'Could not save your username.'); }
          finally { setSaving(false); }
        }}>
          <label htmlFor="display-name">Username</label>
          <input id="display-name" value={name} onChange={event => setName(event.target.value)}
            minLength={2} maxLength={40} required autoComplete="username" aria-describedby="username-warning" disabled={saving} />
          {saveError && <p role="alert">{saveError}</p>}
          <button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save permanent username'}</button>
        </form>
        </> : <p>Your username is permanent and appears on the content you share.</p>}
        {accountPage && !user.needsDisplayName && <p><Link className="text-link" to={profilePath(user)}>View public profile</Link></p>}
        {accountPage && !user.needsDisplayName && <p><Link className="text-link" to="/account/hidden">My hidden content</Link></p>}
        {accountPage && <DeleteAccount key={user.id} accountId={user.id}
          onDeleted={() => navigate('/login', { replace: true, state: { accountDeleted: true } })} />}
      </> : <>
        {location.state?.accountDeleted && <p role="status">Your openNote account has been deleted.</p>}
        <h2>Use an existing account</h2>
        <p>Continue with Google or GitHub. The first time you sign in, you’ll choose a permanent public username.</p>
        <p className="muted">Use the same provider each time. Google and GitHub create separate accounts.</p>
        {params.has('error') && <p role="alert">Sign-in was cancelled or failed. Try again.</p>}
        <div className="provider-buttons">
          {providers.map(provider => <form key={provider.id} method="post" action="/_allauth/browser/v1/auth/provider/redirect">
            <input type="hidden" name="csrfmiddlewaretoken" value={csrfToken} />
            <input type="hidden" name="provider" value={provider.id} />
            <input type="hidden" name="process" value="login" />
            <input type="hidden" name="callback_url" value="/login" />
            <button className="primary-button" disabled={!provider.enabled || !csrfToken}>Continue with {provider.name}</button>
            {!provider.enabled && <p className="muted">{provider.name} sign-in is not configured yet.</p>}
          </form>)}
        </div>
      </>}
    </PlaceholderPage>
  );
}

function DeleteAccount({ accountId, onDeleted }: { accountId: string; onDeleted: () => void }) {
  const { deleteAccount, csrfToken, deletionVerified } = useSession();
  const [params, setParams] = useSearchParams();
  const verified = deletionVerified && params.get('delete') === 'confirm';
  const [confirming, setConfirming] = useState(params.has('delete'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!confirming) return <button type="button" onClick={() => setConfirming(true)}>Delete account…</button>;
  return <section aria-label="Confirm account deletion">
    <h3>Permanently delete your openNote account?</h3>
    <p>Your tasks, habits, habit history, bookshelf, reading history, reviews, ratings, notes, comments, stars, maps and practice history will be deleted, including other people’s comments on your notes.
      Stars others borrowed from you will disappear from their maps along with their practice on those stars.</p>
    <p>This cannot be undone. You will be signed out.</p>
    {params.get('delete') === 'failed' && <p role="alert">Verification failed or was cancelled. Your account is unchanged.</p>}
    <form method="post" action="/accounts/delete/verify/">
      <input type="hidden" name="csrfmiddlewaretoken" value={csrfToken} />
      <input type="hidden" name="confirmAccountId" value={accountId} />
      {verified ? <button disabled={busy} name="cancel" value="1">Cancel</button> : <>
        <p>Choose the same account with your sign-in provider. You’ll confirm deletion here afterwards.</p>
        <button type="button" onClick={() => { setConfirming(false); setError(''); setParams({}, { replace: true }); }}>Cancel</button>
        <button disabled={!csrfToken}>Verify my account</button>
      </>}
    </form>
    {verified && <button type="button" disabled={busy} onClick={async () => {
      setBusy(true);
      setError('');
      try { await deleteAccount(accountId); onDeleted(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not delete your account.'); }
      finally { setBusy(false); }
    }}>{busy ? 'Deleting…' : 'Delete account permanently'}</button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
