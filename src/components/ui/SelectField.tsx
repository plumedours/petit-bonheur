import { useId, type ComponentProps } from 'react';

export function SelectField({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <select
        id={id}
        className="min-h-12 w-full rounded-xl border border-trait bg-surface px-3 text-base"
        {...props}
      />
    </div>
  );
}
