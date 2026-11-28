/**
 * Semua ikon aplikasi memakai Lucide (garis tipis, konsisten).
 * Nama ekspor lama dipertahankan agar halaman yang sudah ada tidak perlu diubah.
 */
import {
  Award,
  BotMessageSquare,
  ChevronDown,
  ChevronLeft,
  CircleCheck,
  CircleX,
  Clock,
  Compass,
  Copy,
  House,
  Lightbulb,
  ListChecks,
  Lock,
  Puzzle,
  UserRound,
} from 'lucide-react';
import type { LucideIcon, LucideProps } from 'lucide-react';

export type { LucideIcon };

const STROKE = 1.75;

function make(Icon: LucideIcon, size = 24) {
  const Wrapped = (p: LucideProps) => (
    <Icon size={size} strokeWidth={STROKE} aria-hidden={p['aria-label'] ? undefined : true} {...p} />
  );
  Wrapped.displayName = `Icon(${Icon.displayName ?? 'Lucide'})`;
  return Wrapped;
}

export const IconBack = make(ChevronLeft);
export const IconList = make(ListChecks);
export const IconClock = make(Clock);
export const IconMedal = make(Award);
export const IconHint = make(Lightbulb, 16);
export const IconCheck = make(CircleCheck);
export const IconCross = make(CircleX);
export const IconHome = make(House);
export const IconCompass = make(Compass);
export const IconPuzzle = make(Puzzle);
export const IconSyna = make(BotMessageSquare);
export const IconUser = make(UserRound);
export const IconLock = make(Lock, 18);
export const IconChevron = make(ChevronDown, 18);
export const IconCopy = make(Copy, 18);

/** Ikon Lucide dengan ukuran & ketebalan garis seragam. */
export function Icon({ as: As, size = 20, ...p }: { as: LucideIcon } & LucideProps) {
  return <As size={size} strokeWidth={STROKE} aria-hidden={p['aria-label'] ? undefined : true} {...p} />;
}
