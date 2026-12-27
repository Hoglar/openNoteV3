import type { Exercise, Relation } from '../../shared/api';

export type StarDraft = {
  title: string;
  theory: string;
  exercises: Exercise[];
  relation: Relation;
  linkedId: string | null;
};

export function readDraft(key: string): StarDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (typeof draft?.title !== 'string' || typeof draft.theory !== 'string' ||
        !Array.isArray(draft.exercises) || draft.exercises.length > 50 ||
        !draft.exercises.every((e: Exercise) => typeof e?.id === 'string' &&
          typeof e.prompt === 'string' && typeof e.answer === 'string') ||
        !['related', 'builds_on', 'foundation_for'].includes(draft.relation) ||
        !(draft.linkedId === null || typeof draft.linkedId === 'string')) return null;
    return draft;
  } catch { return null; }
}

export function writeDraft(key: string, draft: StarDraft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch { return false; }
}
