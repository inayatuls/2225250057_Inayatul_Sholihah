import { Bell, CircleHelp, House, Info, LogOut, Palette, ShieldCheck, UserPen, Volume2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../components/ui/Icons';
import { MENU } from '../content/menu';
import { useAuth } from '../lib/auth';
import { useDrawer } from '../lib/drawer';
import { useLogout } from '../lib/useLogout';
import { useNotifications } from '../features/notifications/useNotifications';
import Tutorial from '../features/onboarding/Tutorial';
import { UserAvatar } from '../features/profile/avatars';

type Item = { label: string; icon: LucideIcon; to?: string; action?: 'guide'; badge?: number };

const DURATION = 300;

/**
 * Menu samping (hamburger) siswa. Satu komponen global, dibuka dari MenuButton di header halaman utama.
 * Ditutup dengan tombol X, ketukan di luar, tombol Esc, atau memilih menu.
 * Tidak menduplikasi navigasi bawah (Latihan, Eksplor, Syna, Saya tidak ada di sini).
 */
export default function AppDrawer() {
  const user = useAuth((s) => s.user);
  const open = useDrawer((s) => s.open);
  const setOpen = useDrawer((s) => s.setOpen);
  const setUnread = useDrawer((s) => s.setUnread);
  const { unread } = useNotifications();
  const logout = useLogout();
  const loc = useLocation();
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [guide, setGuide] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => setUnread(unread), [unread, setUnread]);

  // Animasi: pasang dulu, lalu geser masuk; saat ditutup geser keluar, lalu lepas
  useEffect(() => {
    if (open) {
      opener.current = document.activeElement as HTMLElement | null;
      setMounted(true);
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(raf);
    }
    setShown(false);
    setConfirmLogout(false);
    const t = window.setTimeout(() => setMounted(false), DURATION);
    opener.current?.focus?.();
    return () => window.clearTimeout(t);
  }, [open]);

  // Fokus ke tombol tutup, kunci gulir halaman, Esc menutup, Tab tetap di dalam menu
  useEffect(() => {
    if (!shown) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key !== 'Tab' || !panelRef.current) return;
      const els = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [shown, setOpen]);

  // Pindah halaman → menu tertutup
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname, setOpen]);

  if (!user) return null;

  const groups: { title: string; items: Item[] }[] = [
    {
      title: MENU.groups.nav,
      items: [
        { label: MENU.items.home, icon: House, to: '/beranda' },
        { label: MENU.items.guide, icon: CircleHelp, action: 'guide' },
        { label: MENU.items.notifications, icon: Bell, to: '/notifikasi', badge: unread },
      ],
    },
    {
      title: MENU.groups.settings,
      items: [
        { label: MENU.items.profile, icon: UserPen, to: '/saya/edit' },
        { label: MENU.items.audio, icon: Volume2, to: '/pengaturan#suara' },
        { label: MENU.items.display, icon: Palette, to: '/tampilan' },
        { label: MENU.items.security, icon: ShieldCheck, to: '/ganti-sandi' },
      ],
    },
    { title: MENU.groups.info, items: [{ label: MENU.items.about, icon: Info, to: '/tentang' }] },
  ];

  const rowClass = (active: boolean) =>
    `flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-2.5 text-left text-[15px] font-medium transition ${
      active
        ? 'bg-white/80 text-brand-800 shadow-[inset_0_0_0_1px_rgba(127,104,220,0.25)]'
        : 'text-ink hover:bg-white/55'
    }`;

  const row = (it: Item) => {
    const path = it.to?.split('#')[0];
    const active = !!path && loc.pathname === path;
    const inner = (
      <>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'glass-btn' : 'glass-soft text-brand-700'}`}
        >
          <Icon as={it.icon} size={18} />
        </span>
        <span className="flex-1">{it.label}</span>
        {!!it.badge && (
          <span
            className="rounded-full bg-pink-500 px-2 py-0.5 text-[11px] font-bold text-white"
            aria-label={`${it.badge} baru`}
          >
            {it.badge > 9 ? '9+' : it.badge}
          </span>
        )}
      </>
    );
    return (
      <li key={it.label}>
        {it.to ? (
          <Link
            to={it.to}
            onClick={() => setOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={rowClass(active)}
          >
            {inner}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setGuide(true);
            }}
            className={rowClass(false)}
          >
            {inner}
          </button>
        )}
      </li>
    );
  };

  return (
    <>
      {mounted && (
        <div className="fixed inset-0 z-40">
          <div
            aria-hidden
            onClick={() => setOpen(false)}
            className={`absolute inset-0 bg-brand-900/30 backdrop-blur-[2px] transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`}
          />
          <aside
            id="app-drawer"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu Kartesia"
            className={`glass-strong absolute inset-y-0 left-0 flex w-[86vw] max-w-[320px] flex-col rounded-r-[28px] border-l-0 pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              shown ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <span className="text-lg font-bold tracking-tight text-brand-800">Kartesia</span>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={MENU.close}
                className="-mr-2 flex h-12 w-12 items-center justify-center rounded-full text-ink-muted transition hover:bg-white/60"
              >
                <Icon as={X} size={22} />
              </button>
            </div>

            <div className="glass-soft mx-4 mb-2 flex items-center gap-3 rounded-2xl p-3">
              <UserAvatar user={user} size={44} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{user.display_name}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {user.class ? `Kelas ${user.class.name}` : MENU.noClass}
                </span>
              </span>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Menu samping">
              {groups.map((g) => (
                <section key={g.title} className="mt-3">
                  <h2 className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
                    {g.title}
                  </h2>
                  <ul className="space-y-0.5">{g.items.map(row)}</ul>
                </section>
              ))}
            </nav>

            <div className="border-t border-white/70 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {confirmLogout ? (
                <div className="rounded-2xl bg-bad-50/80 p-3">
                  <p className="mb-2 text-sm font-medium text-bad-700">{MENU.logoutConfirm}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(false)}
                      className="glass-soft min-h-[48px] rounded-xl text-sm font-semibold text-ink"
                    >
                      {MENU.logoutNo}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void logout();
                      }}
                      className="min-h-[48px] rounded-xl bg-bad-500 text-sm font-semibold text-white transition hover:bg-bad-700"
                    >
                      {MENU.logoutYes}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-2.5 text-[15px] font-semibold text-bad-700 transition hover:bg-bad-50/80"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bad-50">
                    <Icon as={LogOut} size={18} />
                  </span>
                  {MENU.items.logout}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
      {guide && <Tutorial forceOpen onClose={() => setGuide(false)} />}
    </>
  );
}
