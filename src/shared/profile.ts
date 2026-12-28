import type { Author } from './api';

const reserved = new Set(['notes', 'books', 'habits', 'easy-work', 'todo', 'login', 'account', 'privacy',
  'api', 'auth', 'accounts', 'assets', 'static', 'admin', 'guidelines', 'u']);

export function profilePath(author: Author) {
  const name = author.displayName;
  return /^[\p{L}\p{M}\p{N}_ -]+$/u.test(name) && !reserved.has(name.toLowerCase())
    ? '/' + encodeURIComponent(name) : '/u/' + author.id;
}
