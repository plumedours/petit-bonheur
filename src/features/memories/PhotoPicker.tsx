import { ArrowLeft, ArrowRight, ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { compressPhoto, PhotoError } from '@/lib/compressPhoto';
import type { DraftPhoto } from './depositMemory';

export const MAX_PHOTOS = 5;

type PhotoPickerProps = {
  photos: DraftPhoto[];
  onChange: (update: (photos: DraftPhoto[]) => DraftPhoto[]) => void;
  onBusyChange: (busy: boolean) => void;
  disabled: boolean;
  storageFull: boolean;
};

export function PhotoPicker({
  photos,
  onChange,
  onBusyChange,
  disabled,
  storageFull,
}: PhotoPickerProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const add = async (files: File[]) => {
    setBusy(true);
    onBusyChange(true);
    const failures: string[] = [];
    // Une à la fois : décoder cinq grandes photos ensemble peut saturer la mémoire d'un téléphone.
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
      try {
        const photo = { ...(await compressPhoto(file)), id: crypto.randomUUID() };
        onChange((current) => [...current, photo].slice(0, MAX_PHOTOS));
      } catch (error) {
        const key = error instanceof PhotoError ? error.key : 'errors.photoUnreadable';
        failures.push(t(key, { name: file.name }));
      }
    }
    setProblems(failures);
    setBusy(false);
    onBusyChange(false);
  };

  const move = (index: number, offset: number) =>
    onChange((current) => {
      const next = [...current];
      const [photo] = next.splice(index, 1);
      if (photo) next.splice(index + offset, 0, photo);
      return next;
    });

  return (
    <fieldset disabled={disabled} className="grid gap-3">
      <legend className="mb-2 font-semibold">{t('deposit.photos')}</legend>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className="overflow-hidden rounded-xl border border-bordure bg-surface"
            >
              <Thumbnail blob={photo.blob} label={t('deposit.photo', { number: index + 1 })} />
              <div className="flex justify-between">
                <IconButton
                  label={t('deposit.movePhotoBack', { number: index + 1 })}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowLeft aria-hidden className="size-5" />
                </IconButton>
                <IconButton
                  label={t('deposit.removePhoto', { number: index + 1 })}
                  onClick={() => onChange((current) => current.filter((p) => p.id !== photo.id))}
                >
                  <X aria-hidden className="size-5 text-alerte" />
                </IconButton>
                <IconButton
                  label={t('deposit.movePhotoForward', { number: index + 1 })}
                  disabled={index === photos.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowRight aria-hidden className="size-5" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {storageFull ? (
        <Notice tone="error">{t('deposit.storageFull')}</Notice>
      ) : (
        photos.length < MAX_PHOTOS && (
          <>
            <input
              ref={input}
              type="file"
              accept="image/*"
              multiple
              hidden
              data-testid="photos"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                if (files.length > 0) void add(files);
              }}
            />
            <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
              <ImagePlus aria-hidden className="size-5" />
              {t(busy ? 'deposit.preparing' : 'deposit.addPhotos')}
            </Button>
          </>
        )
      )}
      {problems.map((problem) => (
        <Notice key={problem} tone="error">
          {problem}
        </Notice>
      ))}
      <p className="text-sm text-doux">{t('deposit.photoLimit')}</p>
    </fieldset>
  );
}

function IconButton({ label, ...props }: React.ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-11 place-items-center disabled:opacity-30"
      {...props}
    />
  );
}

function Thumbnail({ blob, label }: { blob: Blob; label: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={image} alt={label} className="aspect-square w-full object-cover" />;
}
