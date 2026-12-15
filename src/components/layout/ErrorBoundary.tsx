import { Component, type ReactNode } from 'react';
import i18n from '@/lib/i18n';

type State = { failed: boolean };

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="mx-auto grid min-h-dvh max-w-sm content-center gap-4 p-6">
        <h1 className="font-titre text-2xl">{i18n.t('error.title')}</h1>
        <p>{i18n.t('error.body')}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-12 rounded-full bg-sauge-fort px-6 font-semibold text-sur-sauge"
        >
          {i18n.t('error.reload')}
        </button>
      </main>
    );
  }
}
