import { motion, useReducedMotion } from 'motion/react';

const COLORS = ['rose', 'jaune', 'lavande', 'sauge', 'creme'];
// Valeurs fixes : réparties comme au hasard, mais identiques à chaque affichage.
const PIECES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 90) / 100,
  duration: 2.4 + ((i * 29) % 14) / 10,
  drift: ((i * 47) % 80) - 40,
  turn: ((i * 71) % 540) - 270,
  color: COLORS[i % COLORS.length],
}));

export function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {PIECES.map((piece, i) => (
        <motion.span
          key={i}
          className="absolute -top-4 h-3 w-2 rounded-[2px]"
          style={{ left: `${piece.left}%`, background: `var(--papier-${piece.color})` }}
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: '105vh', x: piece.drift, rotate: piece.turn, opacity: [0, 1, 1, 0] }}
          transition={{ duration: piece.duration, delay: piece.delay, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}
