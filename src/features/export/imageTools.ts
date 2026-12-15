import type { ExportPhoto } from './collectJar';

export const PAPER_HEX: Record<string, string> = {
  rose: '#dda5a5',
  jaune: '#dcc68b',
  lavande: '#c5b5d9',
  sauge: '#a9bda9',
  creme: '#f1e4cb',
};

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('Lecture impossible'));
    reader.readAsDataURL(blob);
  });
}

/** Copie JPEG réduite : le PDF ne connaît pas le WebP. */
export async function toJpeg(photo: ExportPhoto, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(photo.blob);
  const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.84),
  );
  // Libère tout de suite la mémoire graphique, précieuse sur téléphone.
  canvas.width = 0;
  if (!blob) throw new Error('Conversion impossible');
  return blob;
}
