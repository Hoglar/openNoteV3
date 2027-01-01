import { clearPreviews, publicPreview } from './previews';
import { useEffect, useRef, useState } from 'react';
import { contentText, useContentText } from './contentLanguage';
import { useSession } from '../features/auth/Session';

export type Author = { id: string; displayName: string };
export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };
export type StarSummary = { id: string; title: string; owner: Author; exercise_count: number; updated_at: string };
export type Exercise = { id: string; prompt: string; answer: string };
export type Star = Omit<StarSummary, 'exercise_count'> & { theory: string; exercises: Exercise[] };
type NoteBase = { pinned?: boolean; id: string; title: string; owner: Author; tags: string[]; updated_at: string };
export type NoteSummary = NoteBase & { excerpt: string; view_count: number };
export type Book = { cover_id?: number | null; id: string; title: string; author: string; isbn: string; pages: number | null };
export type Note = NoteBase & { book?: Book | null; body: string; stars: StarSummary[] };
export type Comment = { id: string; body: string; owner: Author; created_at: string; updated_at: string };
export type Relation = 'related' | 'builds_on' | 'foundation_for';
export type BookPoint = Pick<Book, "id" | "title"> & { x: number; y: number; topics: string[] };
export type Sky = { owner: Author | null; entries: { star: StarSummary; x: number; y: number; light?: number }[];
  books?: BookPoint[];
  connections: { id: number; source: string; target: string; relation: Relation }[] };
export type Practice = { completed: string[]; repetitions: number; last_practiced: string | null };

function describe(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(describe).join(' ');
  if (value && typeof value === 'object') return Object.entries(value).map(([key, item]) => `${key === 'detail' ? '' : key + ': '}${describe(item)}`).join(' ');
  return '';
}

export async function api<T>(path: string, options: RequestInit = {}, copy = contentText.nb): Promise<T> {
  let response: Response;
  try { response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options }); }
  catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new Error(copy.network);
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error(copy.missing);
    if (response.status === 403) throw new Error(copy.forbidden);
    if (response.status === 409 && path.startsWith('/api/books/')) throw new Error('This book changed. Refresh before editing.');
    if (response.status === 409 && path.startsWith("/api/moderation/")) throw new Error("Content changed. Refresh before reviewing.");
    if (response.status === 429 && path.startsWith("/api/moderation/")) throw new Error("Too many requests. Please try again later.");
    const detail = await response.json().catch(() => null);
    throw new Error(response.status === 400 ? describe(detail) || copy.invalid : copy.server);
  }
  if (options.method && options.method !== 'GET' && !path.endsWith('/views/')) clearPreviews();
  return response.status === 204 ? undefined as T : response.json();
}

export function useResource<T>(path: string | null, preview?: (data: T) => T) {
  const copy = useContentText();
  const pending = useRef<AbortController | null>(null);
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null; loading: boolean }>({ path, data: null, error: null, loading: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    pending.current = controller;
    const snapshot = path && preview ? publicPreview(path, preview) : null;
    const previous = snapshot?.data ?? null;
    setState({ path, data: previous, error: null, loading: !!path && !previous });
    if (path) void api<T>(path, { signal: controller.signal }, copy).then(data => {
      if (controller.signal.aborted) return;
      snapshot?.save(data);
      setState({ path, data, error: null, loading: false });
    }).catch(cause => {
      if (controller.signal.aborted) return;
      snapshot?.forget();
      setState({ path, data: null, error: cause.message, loading: false });
    });
    return () => controller.abort();
  }, [path, revision, copy, preview]);
  function replaceData(data: T) {
    // A slow background refresh must not overwrite an edit.
    if (preview) pending.current?.abort();
    setState(current => current.path === path ? { ...current, data } : current);
  }
  return { replaceData, ...(state.path === path ? state : { data: null, error: null, loading: !!path }), reload: () => setRevision(n => n + 1) };
}

export type Send = ReturnType<typeof useMutation>['send'];

export function useMutation() {
  const copy = useContentText();
  const { csrfToken } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send<T>(path: string, method: string, body?: unknown): Promise<T> {
    return api<T>(path, { method, headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken }, body: body === undefined ? undefined : JSON.stringify(body) }, copy);
  }
  async function run(task: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await task(); } catch (cause) { setError(cause instanceof Error ? cause.message : copy.failed); }
    finally { setBusy(false); }
  }
  return { busy, error, run, send };
}

export function dateLabel(value: string, locale = 'nb-NO') { return new Date(value).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }); }
