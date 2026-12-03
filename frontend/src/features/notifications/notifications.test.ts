import { describe, expect, it } from 'vitest';
import type { ModuleStatus, ModuleSummary } from '../../lib/types';
import { buildNotifications } from './notifications';

const mod = (code: string, order: number, status: ModuleStatus, best = 0, stars = 0): ModuleSummary => ({
  code,
  title: `Judul ${code}`,
  subtitle: '',
  order_index: order,
  minutes: 10,
  question_count: 5,
  progress: { status, best_score: best, stars, last_segment_index: 0 },
});

describe('buildNotifications', () => {
  it('tanpa kelas: ajakan gabung kelas', () => {
    const n = buildNotifications({ userClass: null });
    expect(n.map((x) => x.id)).toEqual(['join-class']);
    expect(n[0].to).toBe('/gabung-kelas');
  });

  it('modul selesai & terbuka (terbaru dulu), terkunci & sedang dikerjakan diabaikan', () => {
    const n = buildNotifications({
      userClass: { id: 'c1', name: 'VIII-A', teacher_name: 'Bu Rina' },
      modules: [
        mod('M1', 1, 'completed', 90, 3),
        mod('M2', 2, 'not_started'),
        mod('M3', 3, 'locked'),
        mod('M4', 4, 'in_progress'),
      ],
    });
    expect(n.map((x) => x.id)).toEqual(['module-open-M2', 'module-done-M1', 'class-c1']);
    expect(n[1].body).toBe('Skor terbaik 90 · 3 bintang.');
    expect(n[2].title).toContain('VIII-A');
  });

  it('status Syna: tersedia vs dimatikan guru vs belum dikonfigurasi', () => {
    const cls = { id: 'c1', name: 'VIII-A', teacher_name: 'Bu Rina' };
    expect(buildNotifications({ userClass: cls, syna: { available: true, reason: null } })[0].id).toBe('syna-on');
    expect(
      buildNotifications({ userClass: cls, syna: { available: false, reason: 'disabled_by_teacher' } })[0].id,
    ).toBe('syna-off-c1');
    expect(
      buildNotifications({ userClass: cls, syna: { available: false, reason: 'not_configured' } }).some(
        (x) => x.kind === 'syna',
      ),
    ).toBe(false);
  });

  it('level latihan', () => {
    const n = buildNotifications({
      userClass: null,
      levels: [mod('L1', 1, 'completed', 80), mod('L2', 2, 'not_started')],
    });
    expect(n.slice(0, 2).map((x) => x.id)).toEqual(['level-open-L2', 'level-done-L1']);
    expect(n.every((x) => x.kind !== 'level-open' || x.to === '/latihan')).toBe(true);
  });
});
