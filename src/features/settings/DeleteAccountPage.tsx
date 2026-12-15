import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { errorKey } from '@/lib/errors';
import { deleteAccount } from './deleteAccount';

export function DeleteAccountPage() {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<'keep' | 'erase'>('keep');
  const [confirmed, setConfirmed] = useState(false);
  const remove = useMutation({ mutationFn: () => deleteAccount(choice === 'erase') });

  return (
    <Screen title={t('deleteAccount.title')} backTo="/reglages">
      <p className="font-semibold">{t('deleteAccount.intro')}</p>
      <p className="mt-2">{t('deleteAccount.jars')}</p>
      <fieldset disabled={remove.isPending} className="mt-6 grid gap-3">
        <legend className="mb-3 font-semibold">{t('deleteAccount.choice')}</legend>
        {(['keep', 'erase'] as const).map((value) => (
          <label
            key={value}
            className="flex gap-3 rounded-xl border-2 border-bordure bg-surface p-4 has-checked:border-sauge-fort"
          >
            <input
              type="radio"
              name="souvenirs"
              checked={choice === value}
              onChange={() => setChoice(value)}
              className="mt-1 size-4 shrink-0 accent-sauge-fort"
            />
            <span>
              <span className="block font-semibold">{t(`deleteAccount.${value}`)}</span>
              <span className="block text-sm text-doux">{t(`deleteAccount.${value}Hint`)}</span>
            </span>
          </label>
        ))}
        <label className="mt-3 flex min-h-11 items-start gap-3">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-sauge-fort"
          />
          {t('deleteAccount.confirm')}
        </label>
      </fieldset>
      <div className="mt-6 grid gap-4">
        {remove.error && <Notice tone="error">{t(errorKey(remove.error))}</Notice>}
        <Button
          variant="danger"
          disabled={!confirmed || remove.isPending}
          onClick={() => remove.mutate()}
        >
          {t(remove.isPending ? 'deleteAccount.working' : 'deleteAccount.submit')}
        </Button>
      </div>
    </Screen>
  );
}
