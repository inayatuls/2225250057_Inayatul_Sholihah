import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBack } from './Icons';
import MenuButton from './MenuButton';

interface ScreenProps {
  tone?: 'light' | 'brand';
  title?: ReactNode;
  subtitle?: ReactNode;
  back?: string | boolean;
  right?: ReactNode;
  footer?: ReactNode;
  nav?: ReactNode;
  /** Tombol menu (hamburger) di kiri atas. Bawaan: tampil di halaman utama (ada `nav`, tanpa `back`). */
  menu?: boolean;
  children: ReactNode;
}

/**
 * Kerangka layar (struktur tetap sama, gaya glassmorphism lavender):
 * - tone "light": panel kaca transparan di atas gradasi lavender (beranda, info)
 * - tone "brand": panel deep purple (layar soal & hasil)
 * Footer = tombol aksi utama selebar layar.
 */
export default function Screen({
  tone = 'light',
  title,
  subtitle,
  back,
  right,
  footer,
  nav,
  menu,
  children,
}: ScreenProps) {
  const showMenu = !back && (menu ?? !!nav);
  const navigate = useNavigate();
  const brand = tone === 'brand';
  return (
    <div className="min-h-[100dvh] sm:py-6">
      {/*
        overflow-clip (bukan overflow-hidden): sudut membulat tetap terpotong, tetapi panel ini tidak menjadi
        wadah gulir sendiri, sehingga navigasi bawah & tombol footer "sticky" menempel di dasar layar.
      */}
      <div
        className={`mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col overflow-clip sm:min-h-[calc(100dvh-3rem)] sm:rounded-[30px] ${
          brand
            ? 'surface-purple text-white sm:shadow-card'
            : // Panel transparan TANPA backdrop-filter, agar kartu kaca di dalamnya memburamkan cahaya latar
              'text-ink sm:border sm:border-white/60 sm:bg-white/10 sm:shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_30px_70px_-40px_rgba(76,52,170,0.45)]'
        }`}
      >
        {(title || back || right || showMenu) && (
          <header className="px-5 pb-3 pt-[max(1.25rem,env(safe-area-inset-top))]">
            <div className="flex min-h-[44px] items-center justify-between">
              {back ? (
                <button
                  type="button"
                  aria-label="Kembali"
                  onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
                  className={`-ml-2 flex h-11 w-11 items-center justify-center rounded-full transition ${
                    brand ? 'hover:bg-white/10' : 'hover:bg-white/50'
                  }`}
                >
                  <IconBack />
                </button>
              ) : showMenu ? (
                <MenuButton />
              ) : (
                <span />
              )}
              {right}
            </div>
            {title && <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>}
            {subtitle && <p className={`mt-1 text-sm ${brand ? 'text-white/70' : 'text-ink-muted'}`}>{subtitle}</p>}
          </header>
        )}
        <main className="flex-1 px-5 pb-6">{children}</main>
        {footer && <div className="sticky bottom-0 z-10">{footer}</div>}
        {nav}
      </div>
    </div>
  );
}

interface FooterButtonProps {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  form?: string;
}

/** Tombol aksi utama di bagian bawah layar (deep purple, sudut membulat di atas panel kaca). */
export function FooterButton({ children, onClick, disabled, type = 'button', form }: FooterButtonProps) {
  return (
    <div className="glass rounded-t-[26px] border-b-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      <button
        type={type}
        form={form}
        onClick={onClick}
        disabled={disabled}
        className="glass-btn w-full rounded-2xl py-4 text-base font-semibold active:scale-[0.99]"
      >
        {children}
      </button>
    </div>
  );
}
