import type { ReactNode } from 'react';

export function Notice({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border bg-surface px-4 py-3 text-sm ${tone === 'error' ? 'border-alerte text-alerte' : 'border-sauge text-sauge-fort'}`}
    >
      {children}
    </p>
  );
}
