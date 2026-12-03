import { Menu } from 'lucide-react';
import { MENU } from '../../content/menu';
import { useDrawer } from '../../lib/drawer';
import { Icon } from './Icons';

/** Tombol hamburger di pojok kiri atas halaman utama (ikon + label, W-4). */
export default function MenuButton() {
  const open = useDrawer((s) => s.open);
  const setOpen = useDrawer((s) => s.setOpen);
  const unread = useDrawer((s) => s.unread);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={unread ? `${MENU.openLabel}, ${unread} notifikasi baru` : MENU.openLabel}
      aria-expanded={open}
      aria-controls="app-drawer"
      className="glass-soft relative -ml-1 flex min-h-[48px] items-center gap-2 rounded-2xl pl-3 pr-3.5 text-sm font-semibold text-brand-800 transition hover:bg-white/70 active:scale-[0.97]"
    >
      <Icon as={Menu} size={20} />
      {MENU.open}
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-pink-500 px-1 text-[11px] font-bold text-white shadow-[0_2px_6px_rgba(236,72,153,0.5)]"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  );
}
