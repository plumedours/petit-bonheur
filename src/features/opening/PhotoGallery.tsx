import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, RotateCw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BlobImage } from '@/components/ui/BlobImage';
import { photoQuery, type Memory } from './useMemories';

type Photos = Memory['photos'];

export function PhotoGallery({ photos }: { photos: Photos }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className={`mt-4 grid gap-3 ${photos.length > 1 ? 'grid-cols-2' : ''}`}>
        {photos.map((photo, index) => (
          <li key={photo.id} className="first:odd:last:col-span-full">
            <Photo
              photo={photo}
              label={t('reading.openPhoto', { number: index + 1 })}
              single={photos.length === 1}
              onOpen={() => setOpen(index)}
            />
          </li>
        ))}
      </ul>
      {open !== null && (
        <FullScreen photos={photos} index={open} onChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Photo({
  photo,
  label,
  single,
  onOpen,
}: {
  photo: Photos[number];
  label: string;
  single: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { data, error, refetch } = useQuery(photoQuery(photo.storage_path));
  // La place est réservée d'avance : le texte ne saute pas quand la photo arrive.
  const style = { aspectRatio: single ? `${photo.width} / ${photo.height}` : '1' };
  if (error) {
    return (
      <button
        type="button"
        onClick={() => void refetch()}
        style={style}
        className="grid w-full place-content-center justify-items-center gap-2 rounded-lg bg-black/10 p-3 text-sm"
      >
        <RotateCw aria-hidden className="size-5" />
        {t('reading.photoFailed')}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!data}
      onClick={onOpen}
      style={style}
      className="block w-full overflow-hidden rounded-lg bg-black/10"
    >
      {data && <BlobImage blob={data} alt="" className="size-full object-cover" />}
    </button>
  );
}

function FullScreen({
  photos,
  index,
  onChange,
  onClose,
}: {
  photos: Photos;
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const { data } = useQuery(photoQuery(photos[index]!.storage_path));
  useEffect(() => dialog.current?.showModal(), []);
  const button =
    'grid size-12 place-items-center rounded-full bg-black/60 text-white disabled:opacity-30';

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={t('reading.photo', { number: index + 1, total: photos.length })}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0"
    >
      {data && (
        <BlobImage
          blob={data}
          alt={t('reading.photo', { number: index + 1, total: photos.length })}
          className="size-full object-contain"
        />
      )}
      <button
        type="button"
        autoFocus
        aria-label={t('reading.closePhoto')}
        onClick={() => dialog.current?.close()}
        className={`${button} absolute top-[max(1rem,env(safe-area-inset-top))] right-4`}
      >
        <X aria-hidden className="size-6" />
      </button>
      {photos.length > 1 && (
        <div className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] flex justify-between">
          <button
            type="button"
            aria-label={t('reading.previousPhoto')}
            disabled={index === 0}
            onClick={() => onChange(index - 1)}
            className={button}
          >
            <ArrowLeft aria-hidden className="size-6" />
          </button>
          <button
            type="button"
            aria-label={t('reading.nextPhoto')}
            disabled={index === photos.length - 1}
            onClick={() => onChange(index + 1)}
            className={button}
          >
            <ArrowRight aria-hidden className="size-6" />
          </button>
        </div>
      )}
    </dialog>
  );
}
