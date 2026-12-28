import type { Author } from './api';

const reserved = new Set(['notes', 'books', 'habits', 'easy-work', 'todo', 'login', 'account', 'privacy',
  'api', 'auth', 'accounts', 'assets', 'static', 'admin', 'guidelines', 'u']);

export function profilePath(author: Author) {
  const name = author.displayName;
  return /^[\p{L}\p{M}\p{N}_ -]+$/u.test(name) && !reserved.has(name.toLowerCase())
    ? '/' + encodeURIComponent(name) : '/u/' + author.id;
}

export type PublicApp = 'notes' | 'books' | 'easy-work';
export const contentId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function appPath(author: Author, app: PublicApp) {
  const name = author.displayName.toLowerCase();
  const conflicts = { notes: ['new', 'example'], books: ['readers', 'explore', 'add'], 'easy-work': ['new'] };
  const suffix = contentId.test(name) || conflicts[app].includes(name) ? '/u/' + author.id : profilePath(author);
  return '/' + app + suffix;
}
