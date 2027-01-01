import { asIs } from '../../shared/previews';
import { api, useResource, type Comment, type Note, type NoteSummary, type Page, type Send } from '../../shared/api';

const base = '/api/notes/';
const detail = (id: string) => base + encodeURIComponent(id) + '/';
const comments = (id: string) => detail(id) + 'comments/';

export function useNotes(query: URLSearchParams) {
  return useResource<Page<NoteSummary>>(base + '?' + query, query.size ? undefined : asIs);
}

export function useNote(id: string) {
  return useResource<Note>(detail(id));
}

export function useTopics(enabled: boolean) {
  return useResource<string[]>(enabled ? base + 'topics/' : null);
}

export function useComments(noteId: string, page: number) {
  return useResource<Page<Comment>>(comments(noteId) + '?page=' + page);
}

type NoteInput = Pick<Note, 'title' | 'body' | 'tags'> & { star_ids: string[]; book_id: string | null };

export function saveNote(send: Send, id: string | undefined, input: NoteInput) {
  return send<Note>(id ? detail(id) : base, id ? 'PATCH' : 'POST', input);
}

export function recordView(id: string, csrfToken: string) {
  return api(detail(id) + 'views/', { method: 'POST', headers: { 'X-CSRFToken': csrfToken } });
}

export function pinNote(send: Send, id: string, pinned: boolean) {
  return send<{ pinned: boolean }>(detail(id) + 'pin/', 'POST', { pinned });
}

export function deleteNote(send: Send, id: string) {
  return send<void>(detail(id), 'DELETE');
}

export function saveComment(send: Send, noteId: string, body: string, id?: string) {
  const path = comments(noteId);
  return send<Comment>(id ? path + id + '/' : path, id ? 'PATCH' : 'POST', { body });
}

export function deleteComment(send: Send, noteId: string, id: string) {
  return send<void>(comments(noteId) + id + '/', 'DELETE');
}
