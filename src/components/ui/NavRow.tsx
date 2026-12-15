import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function NavList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-bordure border-y border-bordure">{children}</ul>;
}

export function NavRow({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex min-h-13 items-center justify-between gap-3">
        {children}
        <ChevronRight aria-hidden className="size-5 shrink-0 text-doux" />
      </Link>
    </li>
  );
}
