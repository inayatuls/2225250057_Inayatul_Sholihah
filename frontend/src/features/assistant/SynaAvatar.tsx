import { useId } from 'react';

export type SynaMood = 'idle' | 'talking' | 'thinking';

/**
 * Maskot Syna: robot mungil lavender dengan pita, pipi merona, dan antena bertitik oranye
 * (titik oranye = "titik aktif" di bidang Kartesius). Animasi mati bila pengguna memilih gerak dikurangi.
 */
export default function SynaAvatar({
  size = 96,
  mood = 'idle',
  animated = true,
}: {
  size?: number;
  mood?: SynaMood;
  animated?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const body = `syna-body-${id}`;
  const glow = `syna-glow-${id}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Syna"
      className={`shrink-0 ${animated ? 'syna-anim' : ''} ${mood === 'thinking' ? 'syna-thinking' : ''}`}
    >
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B9A8F5" />
          <stop offset="1" stopColor="#6650C9" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#FDBA74" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FDBA74" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="syna-body">
        {/* antena */}
        <path d="M60 27 V14" stroke="#7F68DC" strokeWidth="3.5" strokeLinecap="round" />
        <circle className="syna-antenna" cx="60" cy="11" r="10" fill={`url(#${glow})`} />
        <circle cx="60" cy="11" r="5" fill="#F97316" />

        {/* earphone */}
        <rect x="13" y="54" width="12" height="22" rx="6" fill="#D9CFF8" />
        <rect x="95" y="54" width="12" height="22" rx="6" fill="#D9CFF8" />

        {/* kepala */}
        <rect x="20" y="26" width="80" height="76" rx="34" fill={`url(#${body})`} />
        <ellipse cx="42" cy="38" rx="14" ry="6" fill="#fff" opacity="0.35" transform="rotate(-18 42 38)" />

        {/* pita */}
        <g transform="translate(86 30) rotate(18)">
          <path d="M0 0 L-11 -7 L-11 7 Z M0 0 L11 -7 L11 7 Z" fill="#F472B6" />
          <circle r="3.2" fill="#EC4899" />
        </g>

        {/* wajah */}
        <rect x="30" y="46" width="60" height="44" rx="21" fill="#FBF9FF" />
        <g className="syna-eyes">
          <ellipse cx="48" cy="64" rx="5.5" ry="7" fill="#2D2163" />
          <ellipse cx="72" cy="64" rx="5.5" ry="7" fill="#2D2163" />
          <circle cx="50" cy="61" r="2" fill="#fff" />
          <circle cx="74" cy="61" r="2" fill="#fff" />
        </g>
        <ellipse cx="39" cy="76" rx="5" ry="3" fill="#F9A8D4" opacity="0.85" />
        <ellipse cx="81" cy="76" rx="5" ry="3" fill="#F9A8D4" opacity="0.85" />
        {mood === 'talking' ? (
          <ellipse className="syna-mouth" cx="60" cy="79" rx="5" ry="4" fill="#2D2163" />
        ) : (
          <path d="M53 77 Q60 84 67 77" stroke="#2D2163" strokeWidth="3" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
}
