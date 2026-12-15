import { useEffect, useRef, type ComponentProps } from 'react';

/** Affiche une image gardée en mémoire, puis libère son adresse temporaire. */
export function BlobImage({
  blob,
  alt,
  ...props
}: Omit<ComponentProps<'img'>, 'src'> & { blob: Blob; alt: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={image} alt={alt} {...props} />;
}
