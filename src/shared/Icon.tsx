type IconName = 'settings' | 'admin' | 'brand' | 'notes' | 'todo' | 'books' | 'habits' | 'network' | 'login' | 'logout' | 'account';

export function Icon({ name }: { name: IconName }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'settings' && <>
        <path d="M10 2h4l.6 2.8 2 .9 2.5-1.5 2 3.5-2.2 1.9.2 2.4-.2 2.4 2.2 1.9-2 3.5-2.5-1.5-2 .9L14 22h-4l-.6-2.8-2-.9-2.5 1.5-2-3.5 2.2-1.9-.2-2.4.2-2.4-2.2-1.9 2-3.5 2.5 1.5 2-.9Z" />
        <circle cx="12" cy="12" r="3.3" />
      </>}
      {name === 'admin' && <path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8 12l3 3 5-6" />}
      {name === 'brand' && <><path d="m12 2 9 5v10l-9 5-9-5V7Z" /><path d="M8.5 16V8l7 8V8" /></>}
      {name === 'account' && <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>}
      {name === 'notes' && <><path d="M6 3.5h10l3 3V21H6Z" /><path d="M15 3.5V8h4M9 12h7M9 16h5M3 7v12" /></>}
      {name === 'books' && <path d="M12 6v14M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 1-4-2-9-1Z" />}
      {name === 'habits' && <><path d="M20 8a9 9 0 1 1-3-3M20 3v5h-5" /><path d="m8 12 3 3 5-6"/></>}
      {name === 'todo' && <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="m7 12 3.3 3.3L17 8.5" /></>}
      {name === 'network' && <><path d="m6 7 10-2M6 7l5 11M16 5l-5 13M16 5l4 11M11 18l9-2" /><circle cx="6" cy="7" r="2.5" /><circle cx="16" cy="5" r="2" /><circle cx="11" cy="18" r="2.5" /><circle cx="20" cy="16" r="2" /></>}
      {name === 'login' && <><circle cx="15" cy="7" r="3.5" /><path d="M9 20v-1a6 6 0 0 1 12 0v1ZM2 12h7m-3-3 3 3-3 3" /></>}
      {name === 'logout' && <path d="M14 4h6v16h-6M15 12H3m4-4-4 4 4 4" />}
    </svg>
  );
}
