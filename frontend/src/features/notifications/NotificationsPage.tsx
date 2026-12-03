import {
  BookOpenCheck,
  BotMessageSquare,
  CheckCheck,
  ChevronRight,
  PartyPopper,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import BottomNav from '../../app/BottomNav';
import { Icon } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { NOTIF } from '../../content/menu';
import type { NotificationKind } from './notifications';
import { useNotifications } from './useNotifications';

const ICONS: Record<NotificationKind, LucideIcon> = {
  class: Users,
  'module-open': BookOpenCheck,
  'module-done': PartyPopper,
  'level-open': Target,
  'level-done': Trophy,
  syna: BotMessageSquare,
};

export default function NotificationsPage() {
  const { items, unread, markRead, markAllRead } = useNotifications();
  return (
    <Screen back title={NOTIF.title} subtitle={NOTIF.subtitle} nav={<BottomNav />}>
      {unread > 0 && (
        <button
          type="button"
          onClick={markAllRead}
          className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-brand-700 hover:bg-white/50"
        >
          <Icon as={CheckCheck} size={18} /> {NOTIF.markAll}
        </button>
      )}
      {items.length === 0 && <p className="glass rounded-card p-5 text-center text-sm text-ink-muted">{NOTIF.empty}</p>}
      <ul className="space-y-2.5">
        {items.map((n) => (
          <li key={n.id}>
            <Link
              to={n.to}
              onClick={() => markRead(n.id)}
              className={`flex items-center gap-3 rounded-card p-3.5 transition hover:-translate-y-0.5 ${
                n.read ? 'glass opacity-80' : 'glass-strong'
              }`}
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  n.read ? 'glass-soft text-brand-600' : 'glass-btn'
                }`}
              >
                <Icon as={ICONS[n.kind]} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                {/* Judul boleh turun ke baris berikutnya; label BARU tetap di kanan atas */}
                <span className="flex items-start gap-2">
                  <span
                    className={`min-w-0 flex-1 text-[15px] leading-snug ${
                      n.read ? 'font-medium text-ink' : 'font-semibold text-ink'
                    }`}
                  >
                    {n.title}
                  </span>
                  {!n.read && (
                    <span className="mt-px shrink-0 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {NOTIF.unread}
                    </span>
                  )}
                </span>
                <span className="block truncate text-sm text-ink-muted">{n.body}</span>
              </span>
              <Icon as={ChevronRight} size={18} className="shrink-0 text-brand-300" />
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
