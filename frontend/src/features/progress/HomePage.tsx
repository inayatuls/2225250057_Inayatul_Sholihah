import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronRight, Puzzle, Target, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorBox, Spinner, Stars } from '../../components/ui/Basics';
import { Icon, IconLock } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { ModuleSummary } from '../../lib/types';
import BottomNav from '../../app/BottomNav';
import Tutorial from '../onboarding/Tutorial';
import { UserAvatar } from '../profile/avatars';

export default function HomePage() {
  const user = useAuth((s) => s.user);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['modules'],
    queryFn: () => api.get<ModuleSummary[]>('/modules'),
  });
  const done = data?.filter((m) => m.progress.status === 'completed').length ?? 0;
  const total = data?.length ?? 0;

  return (
    <Screen
      title={`Hai, ${user?.display_name.split(' ')[0] ?? ''}`}
      subtitle={user?.class ? `Kelas ${user.class.name} · ${user.class.teacher_name}` : 'Belum bergabung ke kelas'}
      right={
        user && (
          <Link to="/saya" aria-label="Profil saya" className="rounded-full transition hover:scale-105">
            <UserAvatar user={user} size={44} animated />
          </Link>
        )
      }
      nav={<BottomNav />}
    >
      {!user?.class && (
        <Link
          to="/gabung-kelas"
          className="glass mb-3 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink transition hover:-translate-y-0.5"
        >
          <span className="glass-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-700">
            <Icon as={Users} size={18} />
          </span>
          <span className="flex-1">
            Punya kode kelas dari guru? <strong className="font-semibold text-brand-700">Gabung sekarang</strong>
          </span>
          <Icon as={ArrowRight} size={18} className="text-brand-500" />
        </Link>
      )}

      <Link
        to="/latihan"
        className="glass mb-3 flex items-center gap-4 rounded-card p-4 transition hover:-translate-y-0.5"
      >
        <span className="glass-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
          <Icon as={Target} size={22} />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-ink">Latihan Soal</span>
          <span className="block text-sm text-ink-muted">Level Mudah, Sedang, dan Sulit · 36 soal</span>
        </span>
        <span className="glass-soft rounded-xl px-3 py-2 text-sm font-semibold text-brand-700">Mulai</span>
      </Link>

      {/* Pemodel Bebas (sebelumnya di navigasi bawah, tempatnya kini dipakai Syna) */}
      <Link
        to="/pemodel"
        className="glass flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition hover:-translate-y-0.5"
      >
        <span className="glass-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-700">
          <Icon as={Puzzle} size={18} />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-ink">Pemodel Bebas</span>
          <span className="block text-xs text-ink-muted">Ubah soal ceritamu sendiri menjadi model matematika.</span>
        </span>
        <Icon as={ChevronRight} size={18} className="text-brand-300" />
      </Link>
      <div className="mb-5" />

      {data && (
        <div className="mb-4">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-ink">Modul belajar</h2>
            <span className="text-xs text-ink-muted">
              {done} dari {total} modul selesai
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-brand-100"
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label="Progres penyelesaian modul"
          >
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(done / Math.max(1, total)) * 100}%` }}
            />
          </div>
        </div>
      )}
      {isLoading && <Spinner />}
      {error && <ErrorBox message={errorMessage(error)} onRetry={() => void refetch()} />}
      <ul className="space-y-3">
        {data?.map((m) => {
          const locked = m.progress.status === 'locked';
          const completed = m.progress.status === 'completed';
          const pct = completed ? 100 : m.progress.best_score;
          const body = (
            <div
              className={`flex items-center gap-4 rounded-card p-4 transition ${
                locked ? 'hairline bg-white/25 text-ink-soft' : 'glass hover:-translate-y-0.5'
              }`}
            >
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-semibold ${
                  locked ? 'bg-white/40 text-ink-soft' : completed ? 'glass-btn' : 'glass-soft text-brand-700'
                }`}
              >
                {m.code}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-semibold leading-snug ${locked ? 'text-ink-soft' : 'text-ink'}`}>{m.title}</p>
                  {locked ? (
                    <IconLock className="mt-0.5 shrink-0" aria-label="Terkunci" />
                  ) : (
                    <Stars count={m.progress.stars} size="text-sm" />
                  )}
                </div>
                <p className="truncate text-sm text-ink-muted">
                  {locked ? 'Selesaikan modul sebelumnya untuk membuka.' : m.subtitle}
                </p>
                {!locked && (
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-brand-400" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
              {!locked && <Icon as={ChevronRight} size={18} className="shrink-0 text-brand-300" />}
            </div>
          );
          return <li key={m.code}>{locked ? body : <Link to={`/modul/${m.code}`}>{body}</Link>}</li>;
        })}
      </ul>
      {user && !user.onboarding_done && <Tutorial />}
    </Screen>
  );
}
