import type { ReactNode } from 'react';

export function WorkHeader({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="page-heading toolbar"><h1>{title}</h1>{children}</header>;
}
