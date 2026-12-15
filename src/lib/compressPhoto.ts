/** Limite du serveur : 512 000 octets. On garde une petite marge. */
const MAX_BYTES = 500_000;
const COMFORT_BYTES = 250_000;
const MAX_SIDE = 1600;

export type CompressedPhoto = {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
};

export class PhotoError extends Error {
  readonly key: string;
  constructor(key: string) {
    super(key);
    this.key = key;
  }
}

export function fitWithin(width: number, height: number, maxSide: number) {
  const ratio = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

type Source = { image: CanvasImageSource; width: number; height: number; release: () => void };

/** Décode en appliquant l'orientation EXIF. */
async function decode(file: File): Promise<Source> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      image: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    };
  } catch {
    // Certains Safari lisent par <img> des formats que createImageBitmap refuse, dont HEIC.
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      URL.revokeObjectURL(url);
      const isHeic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
      throw new PhotoError(isHeic ? 'errors.photoHeic' : 'errors.photoUnreadable');
    }
    return {
      image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  }
}

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoError('errors.photoUnreadable');
  // Fond blanc : une image transparente deviendrait noire en JPEG.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Réduit une photo avant l'envoi. Redessiner l'image fait disparaître toutes ses métadonnées,
 * dont la position GPS. La qualité baisse par paliers, sans descendre bas pour un simple objectif
 * de poids : seule la limite du serveur justifie d'aller plus loin.
 */
export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const source = await decode(file);
  try {
    let { width, height } = fitWithin(source.width, source.height, MAX_SIDE);
    // Réduire en deux temps donne une image plus nette qu'une seule grande réduction.
    const half = fitWithin(source.width, source.height, MAX_SIDE * 2);
    const intermediate = draw(source.image, half.width, half.height);

    for (let attempt = 0; attempt < 5; attempt++) {
      const canvas = draw(intermediate, width, height);
      let best: Blob | null = null;
      for (const quality of [0.82, 0.75, 0.68]) {
        let blob = await encode(canvas, 'image/webp', quality);
        // Safari ne sait pas créer de WebP et renvoie un PNG à la place.
        if (blob?.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', quality);
        if (!blob) throw new PhotoError('errors.photoUnreadable');
        best = blob;
        if (blob.size <= COMFORT_BYTES) break;
      }
      if (best && best.size <= MAX_BYTES) {
        const mimeType = best.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        return { blob: best, mimeType, width, height };
      }
      width = Math.max(1, Math.round(width * 0.8));
      height = Math.max(1, Math.round(height * 0.8));
    }
    throw new PhotoError('errors.photoTooBig');
  } finally {
    source.release();
  }
}
