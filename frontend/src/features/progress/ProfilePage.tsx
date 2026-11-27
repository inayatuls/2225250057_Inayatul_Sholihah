import { BookOpen, KeyRound, Lightbulb, Settings, UserPen } from 'lucide-react';
import { Icon } from '../../components/ui/Icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BottomNav from '../../app/BottomNav';
import { Button, Card, Spinner } from '../../components/ui/Basics';
import Screen from '../../components/ui/Screen';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { LiteracyProfile } from '../../lib/types';
import InstallApp from '../install/InstallApp';
import LiteracyBars from '../literacy/LiteracyBars';
import Tutorial from '../onboarding/Tutorial';
import { UserAvatar } from '../profile/avatars';

export default function ProfilePage() {
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tutorial, setTutorial] = useState(false);
  const lit = useQuery({ queryKey: ['literacy'], queryFn: () => api.get<LiteracyProfile>('/me/literacy-profile') });

  async function logout() {
    await api.post('/auth/logout').catch(() => undefined);
    clear();
    qc.clear();
    navigate('/masuk', { replace: true });
  }

  return (
    <Screen title={user?.display_name} subtitle={`@${user?.username ?? ''}`} nav={<BottomNav />}>
      {user && (
        <Card className="mb-4 flex items-center gap-4">
          <UserAvatar user={user} size={64} animated />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{user.full_name || user.display_name}</p>
            <p className="text-sm text-ink-muted">Panggilan: {user.display_name}</p>
          </div>
        </Card>
      )}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => navigate('/saya/edit')}>
          <Icon as={UserPen} size={18} /> Edit profil
        </Button>
        <Button variant="ghost" onClick={() => navigate('/pengaturan')}>
          <Icon as={Settings} size={18} /> Pengaturan
        </Button>
      </div>
      <Card>
        <p className="text-sm text-ink-muted">Kelas</p>
        {user?.class ? (
          <p className="font-semibold">
            {user.class.name} · {user.class.teacher_name}
          </p>
        ) : (
          <Link to="/gabung-kelas" className="font-semibold text-brand-600">
            Gabung kelas →
          </Link>
        )}
      </Card>

      <Card className="mt-4">
        <p className="mb-1 font-semibold">Profil Literasi Matematika</p>
        <p className="mb-4 text-xs text-ink-muted">Dihitung dari langkah-langkah di Lab Pemodelan dan soal denah.</p>
        {lit.isLoading && <Spinner />}
        {lit.data && <LiteracyBars processes={lit.data.processes} />}
        {lit.data?.suggestion && <p className="mt-4 flex gap-2 rounded-2xl bg-amber-50/80 p-3 text-sm text-amber-900"><Icon as={Lightbulb} size={16} className="mt-0.5 shrink-0" /> {lit.data.suggestion}</p>}
      </Card>

      <div className="mt-6 space-y-2">
        <Button variant="ghost" className="w-full" onClick={() => setTutorial(true)}>
          <Icon as={BookOpen} size={18} /> Lihat tutorial lagi
        </Button>
        <InstallApp />
        <Button variant="ghost" className="w-full" onClick={() => navigate('/ganti-sandi')}>
          <Icon as={KeyRound} size={18} /> Ganti kata sandi
        </Button>
        <Button variant="danger" className="w-full" onClick={logout}>
          Keluar
        </Button>
      </div>
      {tutorial && <Tutorial forceOpen onClose={() => setTutorial(false)} />}
    </Screen>
  );
}
