import { useId, type ComponentProps } from 'react';

type TextFieldProps = ComponentProps<'input'> & { label: string; hint?: string; error?: string };

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {/* 16 px minimum : en dessous, iOS zoome sur le champ. */}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className="min-h-12 w-full rounded-xl border border-trait bg-surface px-4 text-base aria-invalid:border-alerte"
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-alerte' : 'text-doux'}`}>
          {note}
        </p>
      )}
    </div>
  );
}
