import { encode } from 'uqr';

/** QR code généré sur l'appareil : le lien n'est transmis à aucun service. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { data, size } = encode(value, { ecc: 'M', border: 3 });
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="mx-auto w-56 rounded-xl"
    >
      {/* Toujours sombre sur clair, sinon certains téléphones ne le lisent pas. */}
      <rect width={size} height={size} fill="#fffcf6" />
      <path d={path} fill="#2b2118" />
    </svg>
  );
}
