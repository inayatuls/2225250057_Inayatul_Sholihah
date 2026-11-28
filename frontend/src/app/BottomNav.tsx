import { NavLink } from 'react-router-dom';
import { IconCompass, IconHome, IconList, IconSyna, IconUser } from '../components/ui/Icons';

const ITEMS = [
  { to: '/beranda', label: 'Beranda', Icon: IconHome },
  { to: '/latihan', label: 'Latihan', Icon: IconList },
  { to: '/eksplor', label: 'Eksplor', Icon: IconCompass },
  { to: '/syna', label: 'Syna', Icon: IconSyna },
  { to: '/saya', label: 'Saya', Icon: IconUser },
];

/** Navigasi bawah siswa: ikon selalu disertai label (W-4). */
export default function BottomNav() {
  return (
    <nav
      className="glass sticky bottom-0 z-10 grid grid-cols-5 rounded-t-[26px] border-b-0 px-1 pb-[env(safe-area-inset-bottom)]"
      aria-label="Navigasi utama"
    >
      {ITEMS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex min-h-[62px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
              isActive ? 'text-brand-700' : 'text-ink-soft hover:text-ink-muted'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-8 w-12 items-center justify-center rounded-full border transition ${isActive ? 'glass-soft !border-white/80' : 'border-transparent'}`}
              >
                <Icon size={20} />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
