// Only opt in public landing pages. Never store session details, drafts or private lists.
type Preview = { data: unknown; expires: number };
let previews = new Map<string, Preview>();

export function clearPreviews() {
  // Pending reads still reference the old map and cannot repopulate this one.
  previews = new Map();
}

export function publicPreview<T>(path: string, prepare: (data: T) => T) {
  const store = previews;
  const saved = store.get(path);
  return {
    data: saved && saved.expires > Date.now() ? saved.data as T : null,
    save(data: T) {
      if (store.size >= 3 && !store.has(path)) store.clear();
      store.set(path, { data: prepare(data), expires: Date.now() + 15_000 });
    },
    forget() { store.delete(path); },
  };
}

export function asIs<T>(data: T) { return data; }
