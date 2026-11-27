import { ChevronLeft, LogOut } from 'lucide-react';
import { Icon } from '../../components/ui/Icons';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';

export default function TeacherLayout({ children, title, back }: { children: ReactNode; title: string; back?: string }) {
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const navigate = useNavigate();
  const qc = useQueryClient();
  async function logout() {
    await api.post('/auth/logout').catch(() => undefined);
    clear();
    qc.clear();
    navigate('/masuk', { replace: true });
  }
  return (
    <div className="min-h-[100dvh] text-ink">
      <header className="glass sticky top-0 z-20 rounded-none border-x-0 border-t-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/guru" className="flex items-center gap-2 font-semibold text-brand-800">
            <img src="/icons/favicon.svg" alt="" className="h-8 w-8 rounded-lg" /> Kartesia Guru
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-muted sm:inline">{user?.display_name}</span>
            <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-xl border border-brand-100 bg-white/70 px-3 py-2 font-semibold text-brand-700 hover:bg-white">
              <Icon as={LogOut} size={16} />
              Keluar
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {back && (
          <Link to={back} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
            <Icon as={ChevronLeft} size={16} /> Kembali
          </Link>
        )}
        <h1 className="mb-5 mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  );
}
