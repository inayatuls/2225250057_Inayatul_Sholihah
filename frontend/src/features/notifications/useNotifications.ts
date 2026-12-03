import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { ModuleSummary } from '../../lib/types';
import { buildNotifications, type NotificationItem } from './notifications';

const readKey = (userId: string) => `kartesia-notif-read-${userId}`;
const listeners = new Set<() => void>();
const cache = new Map<string, string>();

function getRaw(userId: string): string {
  if (!cache.has(userId)) {
    let raw = '[]';
    try {
      raw = localStorage.getItem(readKey(userId)) ?? '[]';
    } catch {
      /* abaikan */
    }
    cache.set(userId, raw);
  }
  return cache.get(userId)!;
}

function saveRead(userId: string, ids: string[]) {
  const raw = JSON.stringify(ids.slice(-200));
  cache.set(userId, raw);
  try {
    localStorage.setItem(readKey(userId), raw);
  } catch {
    /* tetap berlaku sampai halaman ditutup */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Notifikasi siswa + status "sudah dibaca" (disimpan di perangkat). */
export function useNotifications(): {
  items: (NotificationItem & { read: boolean })[];
  unread: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
} {
  const user = useAuth((s) => s.user);
  const userId = user?.id ?? 'anon';
  const enabled = user?.role === 'student';
  const modules = useQuery({ queryKey: ['modules'], queryFn: () => api.get<ModuleSummary[]>('/modules'), enabled });
  const levels = useQuery({
    queryKey: ['practice-levels'],
    queryFn: () => api.get<ModuleSummary[]>('/practice-levels'),
    enabled,
  });
  const syna = useQuery({
    queryKey: ['assistant-status'],
    queryFn: () => api.get<{ available: boolean; reason: string | null }>('/assistant/status'),
    enabled,
    staleTime: 5 * 60_000,
  });

  const raw = useSyncExternalStore(subscribe, () => getRaw(userId));
  const readIds = useMemo(() => new Set(JSON.parse(raw) as string[]), [raw]);

  const items = useMemo(
    () =>
      buildNotifications({
        userClass: user?.class ?? null,
        modules: modules.data,
        levels: levels.data,
        syna: syna.data,
      }).map((n) => ({ ...n, read: readIds.has(n.id) })),
    [user?.class, modules.data, levels.data, syna.data, readIds],
  );

  const markRead = useCallback(
    (id: string) => {
      if (!readIds.has(id)) saveRead(userId, [...readIds, id]);
    },
    [readIds, userId],
  );
  const markAllRead = useCallback(
    () => saveRead(userId, [...new Set([...readIds, ...items.map((n) => n.id)])]),
    [readIds, items, userId],
  );

  return { items, unread: items.filter((n) => !n.read).length, markRead, markAllRead };
}
