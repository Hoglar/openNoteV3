const prefix = 'openNote:star-draft:';

export function clearStarDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch { /* Browser storage may be disabled. */ }
}

export function starDraftKey(userId: string, origin: string | null, editId?: string, revision?: string) {
  return prefix + JSON.stringify([userId, origin, editId, revision]);
}
