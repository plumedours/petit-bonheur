import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

type ConfirmButtonProps = {
  children: ReactNode;
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  pending?: boolean;
  compact?: boolean;
};

/** Demande une confirmation sur place, sans fenêtre modale. */
export function ConfirmButton({
  children,
  question,
  confirmLabel,
  onConfirm,
  pending = false,
  compact = false,
}: ConfirmButtonProps) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return compact ? (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="min-h-11 px-1 text-sm font-semibold text-alerte underline"
      >
        {children}
      </button>
    ) : (
      <Button variant="secondary" className="text-alerte" onClick={() => setAsking(true)}>
        {children}
      </Button>
    );
  }
  return (
    <div role="group" aria-label={question} className="w-full rounded-xl border border-alerte p-4">
      <p className="mb-3 text-sm">{question}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" autoFocus onClick={() => setAsking(false)} disabled={pending}>
          {t('common.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
