import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';

/** Keluar dari akun: hapus sesi di server, bersihkan data lokal, kembali ke halaman masuk. */
export function useLogout(): () => Promise<void> {
  const clear = useAuth((s) => s.clear);
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await api.post('/auth/logout').catch(() => undefined);
    clear();
    qc.clear();
    navigate('/masuk', { replace: true });
  };
}
