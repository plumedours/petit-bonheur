import { motion } from 'motion/react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { isJarTheme } from '@/utils/jarThemes';
import { MAX_PAPERS, paperColors, splitLabel, visiblePaperCount } from '@/utils/jarVisual';

const COLORS = ['rose', 'jaune', 'lavande', 'sauge', 'creme'] as const;
const PER_ROW = 6;

// Positions fixes : le bocal ne se réorganise pas quand un papier s'ajoute.
const PAPERS = Array.from({ length: MAX_PAPERS }, (_, i) => {
  const row = Math.floor(i / PER_ROW);
  // Multiplier par 5 modulo 6 répartit chaque rangée au lieu de la remplir de gauche à droite.
  const column = ((i % PER_ROW) * 5 + row * 2) % PER_ROW;
  return {
    x: 52 + column * 27 + (row % 2) * 5 + ((i * 7) % 5) - 2,
    y: 254 - row * 23 - ((i * 5) % 7),
    angle: ((i * 47) % 64) - 32,
    color: COLORS[(column + row * 2) % COLORS.length] ?? 'creme',
  };
});

const BODY =
  'M74 58H166C166 80 208 84 208 118V238A36 36 0 0 1 172 274H68A36 36 0 0 1 32 238V118C32 84 74 80 74 58Z';

type JarProps = {
  name: string;
  count: number;
  theme?: string;
  /** Couleurs des derniers papiers. Sans elles, un mélange décoratif. */
  colors?: string[];
  open?: boolean;
  className?: string;
};

export function Jar({ name, count, theme, colors, open = false, className }: JarProps) {
  const { t } = useTranslation();
  const id = useId();
  const lines = splitLabel(name);
  const chosen = colors && paperColors(colors, count);
  const lid = isJarTheme(theme) ? theme : 'bois';
  return (
    <svg
      viewBox="0 0 240 296"
      role="img"
      aria-label={t('jar.description', { name, count })}
      className={className}
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={BODY} />
        </clipPath>
        <linearGradient id={`${id}-glass`} x1="0" x2="1">
          <stop offset="0" stopColor="var(--verre)" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="var(--verre)" stopOpacity="0.08" />
          <stop offset="1" stopColor="var(--verre)" stopOpacity="0.28" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="279" rx="92" ry="9" fill="#2b2118" opacity="0.13" />
      <path d={BODY} fill="var(--verre)" opacity="0.28" />

      <g clipPath={`url(#${id}-clip)`}>
        {PAPERS.slice(0, visiblePaperCount(count)).map((paper, i) => (
          <g
            key={i}
            data-testid="paper"
            transform={`translate(${paper.x} ${paper.y}) rotate(${paper.angle})`}
          >
            <rect
              x="-17"
              y="-12"
              width="34"
              height="24"
              rx="3"
              fill={`var(--papier-${chosen?.[i] ?? paper.color}, var(--papier-creme))`}
              stroke="#4a3f32"
              strokeOpacity="0.16"
            />
            <path d="M-17 -9L0 3L17 -9" fill="none" stroke="#4a3f32" strokeOpacity="0.2" />
          </g>
        ))}
      </g>

      <path
        d={BODY}
        fill={`url(#${id}-glass)`}
        stroke="var(--verre-trait)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M47 126V222"
        stroke="#fff"
        strokeOpacity="0.65"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M47 236V242"
        stroke="#fff"
        strokeOpacity="0.65"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M192 112C197 118 197 126 197 134"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="4"
        strokeLinecap="round"
      />

      <motion.g
        initial={false}
        animate={open ? { x: 74, y: -18, rotate: 38 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.45 }}
      >
        <rect x="64" y="22" width="112" height="34" rx="9" fill={`var(--couvercle-${lid})`} />
        <rect x="64" y="22" width="112" height="12" rx="6" fill="#fff" fillOpacity="0.16" />
        <path
          d="M80 40V50M96 40V50M112 40V50M128 40V50M144 40V50M160 40V50"
          stroke="#000"
          strokeOpacity="0.16"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </motion.g>

      <g transform="rotate(-2 120 168)">
        <rect x="62" y="140" width="116" height="56" rx="6" fill="#fffcf6" />
        <rect
          x="66.5"
          y="144.5"
          width="107"
          height="47"
          rx="3"
          fill="none"
          stroke="#dda5a5"
          strokeDasharray="3 3"
        />
        <text
          textAnchor="middle"
          fill="#4a3f32"
          fontSize="14"
          fontWeight="560"
          className="font-titre"
        >
          {lines.map((line, i) => (
            <tspan key={i} x="120" y={172.5 + (i - (lines.length - 1) / 2) * 17}>
              {line}
            </tspan>
          ))}
        </text>
      </g>
    </svg>
  );
}
