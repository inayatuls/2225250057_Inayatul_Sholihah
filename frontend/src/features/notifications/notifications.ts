import { NOTIF } from '../../content/menu';
import type { ModuleSummary } from '../../lib/types';

export type NotificationKind = 'class' | 'module-open' | 'module-done' | 'level-open' | 'level-done' | 'syna';

export interface NotificationItem {
  /** ID stabil dari keadaan data, dipakai untuk menandai "sudah dibaca". */
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  to: string;
}

export interface NotificationInput {
  userClass: { id: string; name: string; teacher_name: string } | null;
  modules?: ModuleSummary[];
  levels?: ModuleSummary[];
  syna?: { available: boolean; reason: string | null };
}

const byOrderDesc = (a: ModuleSummary, b: ModuleSummary) => b.order_index - a.order_index;

/**
 * Fungsi murni: susun notifikasi dari data yang SUDAH ada (kelas, progres modul & latihan, status Syna).
 * Tidak ada data baru yang disimpan di server. Urutan: Syna → modul → latihan → kelas.
 */
export function buildNotifications(input: NotificationInput): NotificationItem[] {
  const out: NotificationItem[] = [];

  if (input.syna?.reason === 'disabled_by_teacher') {
    out.push({ id: `syna-off-${input.userClass?.id ?? 'x'}`, kind: 'syna', ...NOTIF.synaOff, to: '/syna' });
  } else if (input.syna?.available) {
    out.push({ id: 'syna-on', kind: 'syna', ...NOTIF.synaOn, to: '/syna' });
  }

  for (const m of [...(input.modules ?? [])].sort(byOrderDesc)) {
    if (m.progress.status === 'completed') {
      out.push({
        id: `module-done-${m.code}`,
        kind: 'module-done',
        ...NOTIF.moduleDone(m.code, m.progress.best_score, m.progress.stars),
        to: `/modul/${m.code}`,
      });
    } else if (m.progress.status === 'not_started') {
      out.push({
        id: `module-open-${m.code}`,
        kind: 'module-open',
        ...NOTIF.moduleOpen(m.code, m.title),
        to: `/modul/${m.code}`,
      });
    }
  }

  for (const l of [...(input.levels ?? [])].sort(byOrderDesc)) {
    if (l.progress.status === 'completed') {
      out.push({
        id: `level-done-${l.code}`,
        kind: 'level-done',
        ...NOTIF.levelDone(l.title, l.progress.best_score),
        to: '/latihan',
      });
    } else if (l.progress.status === 'not_started') {
      out.push({ id: `level-open-${l.code}`, kind: 'level-open', ...NOTIF.levelOpen(l.title), to: '/latihan' });
    }
  }

  if (input.userClass) {
    out.push({
      id: `class-${input.userClass.id}`,
      kind: 'class',
      ...NOTIF.inClass(input.userClass.name, input.userClass.teacher_name),
      to: '/saya',
    });
  } else {
    out.push({ id: 'join-class', kind: 'class', ...NOTIF.joinClass, to: '/gabung-kelas' });
  }
  return out;
}
