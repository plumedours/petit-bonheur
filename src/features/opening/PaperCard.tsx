import type { ReactNode } from 'react';
import { formatDay } from '@/utils/dates';
import { PhotoGallery } from './PhotoGallery';
import type { Memory } from './useMemories';

/** Contenu d'un souvenir, sur son papier. */
export function PaperCard({
  memory,
  large = false,
  signature,
}: {
  memory: Memory;
  large?: boolean;
  signature: ReactNode;
}) {
  return (
    <div
      style={{ background: `var(--papier-${memory.paper_color}, var(--papier-creme))` }}
      className="rounded-lg p-6 text-[#3d3327] shadow-md"
    >
      {memory.content && (
        <p
          className={`font-titre wrap-anywhere whitespace-pre-line ${large ? 'text-3xl leading-snug' : 'text-xl leading-relaxed'}`}
        >
          {memory.content}
        </p>
      )}
      {memory.photos.length > 0 && <PhotoGallery photos={memory.photos} />}
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span>{formatDay(memory.memory_date)}</span>
        {signature}
      </footer>
    </div>
  );
}
