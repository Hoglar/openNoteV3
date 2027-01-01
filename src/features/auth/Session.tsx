import { clearPreviews } from '../../shared/previews';
import { clearStarDrafts } from '../../shared/starDrafts';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

type User = { isModerator?: boolean; id: string; displayName: string; needsDisplayName: boolean };
type Provider = { id: 'google' | 'github'; name: string; enabled: boolean };
type SessionData = { deletionVerified?: boolean; user: User | null; csrfToken: string; providers: Provider[] };
type Session = SessionData & {
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (confirmedId: string) => Promise<void>;
  saveName: (displayName: string) => Promise<void>;
};
const SessionContext = createContext<Session | null>(null);

const accountErrors: Record<string, string> = {
  'Brukernavnet er opptatt. Velg et annet.': 'That username is taken. Choose another.',
  'Brukernavnet er permanent og kan ikke endres.': 'Your username is permanent.',
  'Åpne Min konto på nytt og bekreft slettingen.': 'Reopen My account and confirm deletion.',
};

async function readResponse(response: Response) {
  if (!response.ok) {
    if (response.status === 403) throw new Error('Your session expired or the request was rejected. Reload and try again.');
    if (response.status === 409) {
      const detail = await response.json().catch(() => null);
      throw new Error(typeof detail?.error === 'string' ? (accountErrors[detail.error] ?? detail.error) : 'Could not save your username. Reload and try again.');
    }
    if (response.status === 400) {
      const detail = await response.json().catch(() => null);
      throw new Error(typeof detail?.error === 'string' ? (accountErrors[detail.error] ?? detail.error) : 'Use 2–40 characters without control characters.');
    }
    throw new Error('The service could not complete the request. Try again.');
  }
  return response.json();
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SessionData>({ user: null, csrfToken: '', providers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    clearPreviews();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/session/', { credentials: 'same-origin', cache: 'no-store', signal });
      const result: SessionData = await readResponse(response);
      if (!signal?.aborted) setData(result);
    } catch {
      if (!signal?.aborted) setError('Could not check your sign-in. Check your connection and try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function post(path: string, body?: object) {
    let response: Response;
    try {
      response = await fetch(path, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'X-CSRFToken': data.csrfToken, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : '{}',
      });
    } catch {
      throw new Error('Could not reach the server. Try again.');
    }
    const result = await readResponse(response);
    clearPreviews();
    return result;
  }

  async function signOut() {
    const result = await post('/api/auth/logout/');
    clearStarDrafts();
    setData(current => ({ ...current, deletionVerified: false, user: null, csrfToken: result.csrfToken }));
  }

  async function saveName(displayName: string) {
    const result = await post('/api/auth/profile/', { displayName });
    setData(current => ({ ...current, user: result.user }));
  }

  async function deleteAccount(confirmedId: string) {
    const result = await post('/api/auth/delete/', { confirmAccountId: confirmedId });
    clearStarDrafts();
    setData(current => ({ ...current, deletionVerified: false, user: null, csrfToken: result.csrfToken }));
  }

  return <SessionContext.Provider value={{ ...data, loading, error, refresh, signOut, saveName, deleteAccount }}>
    {children}
  </SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is missing');
  return session;
}
