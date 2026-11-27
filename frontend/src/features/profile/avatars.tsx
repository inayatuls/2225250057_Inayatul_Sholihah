import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { fetchBlobUrl } from '../../lib/api';
import type { AvatarCharacter } from '../../lib/types';

/**
 * Avatar karakter orisinal Kartesia (SVG buatan sendiri, palet lavender).
 * Animasi halus: tubuh mengapung & mata berkedip (kelas av-body / av-eyes di index.css),
 * otomatis mati bila perangkat meminta gerak dikurangi.
 */
export const AVATARS: { id: AvatarCharacter; name: string }[] = [
  { id: 'kiko', name: 'Kiko si Kucing' },
  { id: 'bulan', name: 'Bulan' },
  { id: 'robo', name: 'Robo' },
  { id: 'tupi', name: 'Tupi si Burung Hantu' },
  { id: 'awan', name: 'Awan' },
  { id: 'titik', name: 'Titik' },
];

const Eyes = ({ y = 52, gap = 14, r = 4.5, color = '#2D2163' }: { y?: number; gap?: number; r?: number; color?: string }) => (
  <g className="av-eyes">
    <circle cx={50 - gap} cy={y} r={r} fill={color} />
    <circle cx={50 + gap} cy={y} r={r} fill={color} />
  </g>
);
const Smile = ({ y = 62, w = 8 }: { y?: number; w?: number }) => (
  <path d={`M${50 - w} ${y} Q50 ${y + 7} ${50 + w} ${y}`} stroke="#2D2163" strokeWidth={3} strokeLinecap="round" fill="none" />
);
const Cheeks = ({ y = 60 }: { y?: number }) => (
  <g fill="#F5A3C7" opacity={0.55}>
    <ellipse cx={28} cy={y} rx={5} ry={3} />
    <ellipse cx={72} cy={y} rx={5} ry={3} />
  </g>
);

const BODIES: Record<AvatarCharacter, ReactNode> = {
  kiko: (
    <g className="av-body">
      <path d="M24 40 L30 16 L44 32 Z M76 40 L70 16 L56 32 Z" fill="#8F7BE5" />
      <circle cx={50} cy={54} r={28} fill="#A08CEA" />
      <ellipse cx={50} cy={66} rx={14} ry={9} fill="#D9CFF8" />
      <Eyes y={50} />
      <Cheeks />
      <path d="M46 60 Q50 64 54 60" stroke="#2D2163" strokeWidth={2.5} strokeLinecap="round" fill="none" />
    </g>
  ),
  bulan: (
    <g className="av-body">
      <circle cx={50} cy={52} r={29} fill="#F6E7B0" />
      <circle cx={36} cy={38} r={4} fill="#E9D58C" />
      <circle cx={66} cy={66} r={5} fill="#E9D58C" />
      <circle cx={68} cy={40} r={3} fill="#E9D58C" />
      <Eyes y={50} gap={12} />
      <Cheeks y={59} />
      <Smile y={60} w={7} />
    </g>
  ),
  robo: (
    <g className="av-body">
      <line x1={50} y1={14} x2={50} y2={24} stroke="#5440AE" strokeWidth={3} strokeLinecap="round" />
      <circle cx={50} cy={13} r={4} fill="#F5A3C7" />
      <rect x={22} y={24} width={56} height={52} rx={16} fill="#7F68DC" />
      <rect x={30} y={36} width={40} height={28} rx={10} fill="#EBE5FC" />
      <Eyes y={48} gap={10} r={4} color="#5440AE" />
      <path d="M44 56 H56" stroke="#5440AE" strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  tupi: (
    <g className="av-body">
      <path d="M28 30 L34 18 L40 30 Z M72 30 L66 18 L60 30 Z" fill="#8F7BE5" />
      <ellipse cx={50} cy={56} rx={28} ry={30} fill="#BFAFF2" />
      <ellipse cx={50} cy={68} rx={15} ry={14} fill="#EBE5FC" />
      <circle cx={38} cy={48} r={10} fill="#fff" />
      <circle cx={62} cy={48} r={10} fill="#fff" />
      <Eyes y={48} gap={12} r={5} />
      <path d="M46 57 L50 63 L54 57 Z" fill="#F2B84B" />
    </g>
  ),
  awan: (
    <g className="av-body">
      <g fill="#FFFFFF" stroke="#D9CFF8" strokeWidth={2}>
        <circle cx={36} cy={56} r={16} />
        <circle cx={64} cy={56} r={16} />
        <circle cx={50} cy={44} r={20} />
        <rect x={30} y={52} width={40} height={20} rx={10} stroke="none" />
      </g>
      <Eyes y={52} gap={10} r={4} />
      <Cheeks y={59} />
      <Smile y={60} w={6} />
    </g>
  ),
  titik: (
    <g className="av-body">
      <line x1={50} y1={16} x2={50} y2={86} stroke="#DC2626" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
      <line x1={14} y1={52} x2={86} y2={52} stroke="#2563EB" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
      <circle cx={50} cy={52} r={24} fill="#5B45C2" />
      <Eyes y={49} gap={9} r={4} color="#FFFFFF" />
      <path d="M43 58 Q50 64 57 58" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" />
    </g>
  ),
};

export function CharacterAvatar({ id, size = 48, animated = true }: { id: AvatarCharacter; size?: number; animated?: boolean }) {
  const name = AVATARS.find((a) => a.id === id)?.name ?? 'Avatar';
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={name} className={animated ? 'av-anim' : undefined}>
      <defs>
        <linearGradient id={`avbg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F5F2FE" />
          <stop offset="1" stopColor="#D9CFF8" />
        </linearGradient>
      </defs>
      <circle cx={50} cy={50} r={50} fill={`url(#avbg-${id})`} />
      {BODIES[id]}
    </svg>
  );
}

// ------------------------------------------------------------ foto (butuh login) dengan cache

const photoCache = new Map<string, Promise<string | null>>();

function usePhotoUrl(userId: string | undefined, version: number): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!userId || version <= 0) {
      setUrl(null);
      return;
    }
    const key = `${userId}:${version}`;
    if (!photoCache.has(key)) photoCache.set(key, fetchBlobUrl(`/users/${userId}/photo?v=${version}`));
    let alive = true;
    void photoCache.get(key)!.then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [userId, version]);
  return url;
}

export interface AvatarOwner {
  id: string;
  display_name: string;
  avatar_kind?: 'character' | 'photo';
  avatar_character?: AvatarCharacter | null;
  photo_version?: number;
}

/** Avatar pengguna: foto (bila dipilih) → karakter → inisial nama. */
export function UserAvatar({ user, size = 40, animated = false }: { user: AvatarOwner; size?: number; animated?: boolean }) {
  const wantsPhoto = user.avatar_kind === 'photo' && (user.photo_version ?? 0) > 0;
  const photo = usePhotoUrl(wantsPhoto ? user.id : undefined, user.photo_version ?? 0);
  const ring = 'rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.85),0_6px_16px_-8px_rgba(76,52,170,0.5)]';
  if (wantsPhoto && photo) {
    return <img src={photo} alt={`Foto ${user.display_name}`} width={size} height={size} className={`${ring} object-cover`} style={{ width: size, height: size }} />;
  }
  if (user.avatar_character) {
    return (
      <span className={`inline-block ${ring}`} style={{ width: size, height: size }}>
        <CharacterAvatar id={user.avatar_character} size={size} animated={animated} />
      </span>
    );
  }
  return (
    <span
      className={`glass-soft inline-flex items-center justify-center font-semibold text-brand-700 ${ring}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-label={user.display_name}
    >
      {user.display_name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
