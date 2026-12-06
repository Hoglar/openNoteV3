import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PlaceholderPage } from '../../shared/PlaceholderPage';
import { useSession } from './Session';

export function LoginPage() {
  const { user, providers, csrfToken, loading, error, refresh, saveName } = useSession();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => { setName(user?.displayName ?? ''); }, [user?.displayName]);

  return (
    <PlaceholderPage eyebrow="Tilgang / Konto" title={user ? 'Min konto' : 'Logg inn'}>
      {loading ? <p role="status">Henter innlogging …</p> : error ? <>
        <p role="alert">{error}</p>
        <button className="primary-button" onClick={() => void refresh()}>Prøv igjen</button>
      </> : user ? <>
        <h2>{user.needsDisplayName ? 'Velg brukernavn' : `Innlogget som ${user.displayName}`}</h2>
        {user.needsDisplayName ? <>
        <p>Velg et unikt, offentlig brukernavn på 2–40 tegn. Du kan bruke et pseudonym.</p>
        <p id="username-warning">Brukernavnet er permanent og kan ikke endres etter at du har lagret det.</p>
        <form className="auth-form" onSubmit={async event => {
          event.preventDefault();
          setSaving(true);
          setSaveError(null);
          try { await saveName(name); navigate('/'); }
          catch (cause) { setSaveError(cause instanceof Error ? cause.message : 'Kunne ikke lagre navnet.'); }
          finally { setSaving(false); }
        }}>
          <label htmlFor="display-name">Brukernavn</label>
          <input id="display-name" value={name} onChange={event => setName(event.target.value)}
            minLength={2} maxLength={40} required autoComplete="username" aria-describedby="username-warning" disabled={saving} />
          {saveError && <p role="alert">{saveError}</p>}
          <button className="primary-button" disabled={saving}>{saving ? 'Lagrer …' : 'Velg permanent brukernavn'}</button>
        </form>
        </> : <p>Brukernavnet ditt er permanent og vises på innholdet du deler.</p>}
        <DeleteAccount key={user.id} accountId={user.id} onDeleted={() => setDeleted(true)} />
      </> : <>
        {deleted && <p role="status">openNote-kontoen din er slettet.</p>}
        <h2>Fortsett med en konto du allerede har.</h2>
        <p>Bruk Google eller GitHub. Etter første innlogging velger du et permanent, offentlig brukernavn.</p>
        <p className="muted">Bruk samme leverandør hver gang. Google og GitHub oppretter separate kontoer.</p>
        {params.has('error') && <p role="alert">Innloggingen ble avbrutt eller mislyktes. Prøv igjen.</p>}
        <div className="provider-buttons">
          {providers.map(provider => <form key={provider.id} method="post" action="/_allauth/browser/v1/auth/provider/redirect">
            <input type="hidden" name="csrfmiddlewaretoken" value={csrfToken} />
            <input type="hidden" name="provider" value={provider.id} />
            <input type="hidden" name="process" value="login" />
            <input type="hidden" name="callback_url" value="/login" />
            <button className="primary-button" disabled={!provider.enabled || !csrfToken}>Fortsett med {provider.name}</button>
            {!provider.enabled && <p className="muted">{provider.name}-innlogging er ikke satt opp ennå.</p>}
          </form>)}
        </div>
      </>}
    </PlaceholderPage>
  );
}

function DeleteAccount({ accountId, onDeleted }: { accountId: string; onDeleted: () => void }) {
  const { deleteAccount } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!confirming) return <button type="button" onClick={() => setConfirming(true)}>Slett konto …</button>;
  return <section aria-label="Bekreft kontosletting">
    <h3>Slette openNote-kontoen permanent?</h3>
    <p>Dine notater, kommentarer, stjerner, kart og øvingshistorikk slettes. Kommentarer fra andre på dine notater slettes også.
      Stjerner andre har lånt fra deg, forsvinner fra kartene deres sammen med øvingen på disse stjernene.</p>
    <p>Dette kan ikke angres. Du blir logget ut.</p>
    <button type="button" disabled={busy} onClick={() => { setConfirming(false); setError(''); }}>Avbryt</button>
    <button type="button" disabled={busy} onClick={async () => {
      setBusy(true);
      setError('');
      try { await deleteAccount(accountId); onDeleted(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Kunne ikke slette kontoen.'); }
      finally { setBusy(false); }
    }}>{busy ? 'Sletter …' : 'Slett kontoen permanent'}</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
