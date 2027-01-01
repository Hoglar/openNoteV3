import { lazy, useState, type ComponentType, type PointerEvent } from 'react';

// Navigation and sidebar intent share one import. Only navigation renders the app.
function appModule(load: () => Promise<{ default: ComponentType }>) {
  const Deferred = lazy(load);
  let ready: ComponentType | undefined;
  function preload() {
    if (!ready) void load().then(module => { ready = module.default; }).catch(() => {
      // An optional preload must not interrupt the current page.
    });
  }
  function Page() {
    // Keep the component stable if the pointer returns while editing.
    const [Component] = useState(() => ready ?? Deferred);
    return <Component />;
  }
  return {
    Page,
    intent: {
      onPointerEnter(event: PointerEvent) {
        const link = event.currentTarget;
        if (event.pointerType === 'mouse') window.setTimeout(() => {
          if (link.matches(':hover')) preload();
        }, 80);
      },
      onFocus: preload,
      onPointerDown: preload,
    },
  };
}

export const notes = appModule(() => import('../features/notes/NotesPage'));
export const easyWork = appModule(() => import('../features/easy-work/EasyWorkPage'));
export const todo = appModule(() => import('../features/todo/TodoPage'));
export const habits = appModule(() => import('../features/habits/HabitsPage'));
export const books = appModule(() => import('../features/books/BooksPage'));
