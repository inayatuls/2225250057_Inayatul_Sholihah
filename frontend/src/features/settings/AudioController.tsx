import { Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icons';
import { audio } from '../../lib/audio/engine';
import { alreadyGreeted, greetingText, markGreeted, speakIndonesian, ttsSupported } from '../../lib/audio/greeting';
import { usePrefs } from '../../lib/audio/prefs';
import { useAuth } from '../../lib/auth';

const INTERACTIVE = 'button, a, [role="button"], [role="radio"], [role="tab"], [role="switch"], summary, select';

/**
 * Pengendali audio global (dipasang sekali di App, khusus siswa):
 * - membuka kunci audio pada interaksi pertama (kebijakan autoplay browser),
 * - memutar musik latar bila diaktifkan, efek klik pada tombol,
 * - sapaan suara sekali per sesi berdasarkan nama panggilan,
 * - menjeda musik saat tab disembunyikan.
 */
export default function AudioController() {
  const user = useAuth((s) => s.user);
  const prefs = usePrefs((s) => s.prefs);
  const loadFromServer = usePrefs((s) => s.loadFromServer);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const isStudent = user?.role === 'student';
  const [toast, setToast] = useState<{ text: string; spoken: boolean } | null>(null);
  const pendingGreeting = useRef<string | null>(null);

  // Muat pengaturan dari akun saat login
  useEffect(() => {
    if (user) loadFromServer(user.preferences);
    // hanya saat pengguna berganti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Terapkan volume / bisukan setiap kali pengaturan berubah
  useEffect(() => {
    if (!isStudent) return;
    audio.setLevels({ muted: prefs.muted, music: prefs.music_volume, sfx: prefs.sfx_enabled ? prefs.sfx_volume : 0 });
    if (!prefs.music_enabled || prefs.muted) audio.stopMusic();
  }, [isStudent, prefs]);

  // Siswa keluar → hentikan musik
  useEffect(() => {
    if (!isStudent) audio.stopMusic();
  }, [isStudent]);

  // Sapaan: sekali per sesi, hanya bila diaktifkan & tidak dibisukan
  useEffect(() => {
    if (!isStudent || !user) return;
    const p = prefsRef.current;
    if (!p.voice_greeting || p.muted || alreadyGreeted(user.id)) return;
    markGreeted(user.id); // tandai sekarang agar berpindah halaman tidak memicu ulang
    const text = greetingText(user.display_name.split(' ')[0] || user.display_name);
    const activated = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (activated && ttsSupported()) {
      void speakIndonesian(text);
      setToast({ text, spoken: true });
    } else {
      pendingGreeting.current = text; // diputar pada ketukan pertama
      setToast({ text, spoken: !ttsSupported() });
    }
    // sekali per pengguna
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStudent, user?.id]);

  // Notifikasi sapaan tertutup sendiri setelah beberapa detik
  const toastText = toast?.text;
  useEffect(() => {
    if (!toastText) return;
    const t = window.setTimeout(() => setToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [toastText]);

  // Interaksi pertama: buka kunci audio, mulai musik, putar sapaan tertunda
  useEffect(() => {
    if (!isStudent) return;
    const onFirst = () => {
      audio.unlock();
      const p = prefsRef.current;
      audio.setLevels({ muted: p.muted, music: p.music_volume, sfx: p.sfx_enabled ? p.sfx_volume : 0 });
      if (p.music_enabled && !p.muted) audio.startMusic(p.music_volume);
      if (pendingGreeting.current && !p.muted) {
        void speakIndonesian(pendingGreeting.current);
        setToast((t) => (t ? { ...t, spoken: true } : t));
      }
      pendingGreeting.current = null;
    };
    window.addEventListener('pointerdown', onFirst, { once: true, capture: true });
    window.addEventListener('keydown', onFirst, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', onFirst, { capture: true });
      window.removeEventListener('keydown', onFirst, { capture: true });
    };
  }, [isStudent]);

  // Efek klik lembut pada tombol & tautan
  useEffect(() => {
    if (!isStudent) return;
    const onClick = (e: MouseEvent) => {
      const p = prefsRef.current;
      if (!p.sfx_enabled || p.muted) return;
      const el = (e.target as Element | null)?.closest(INTERACTIVE);
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
      audio.unlock();
      audio.click();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [isStudent]);

  // Jeda saat tab tidak terlihat
  useEffect(() => {
    const onVis = () => audio.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (!toast || !isStudent) return null;
  return (
    // Di bawah, tepat di atas navigasi bawah: tidak menutupi tombol Menu & judul di header.
    // z-30: di atas konten & navigasi (z-10), di bawah menu samping (z-40) dan modal (z-50).
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      <div className="glass-strong pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-2xl p-3 text-sm text-ink">
        <span className="glass-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <Icon as={Volume2} size={18} />
        </span>
        <div className="flex-1">
          <p>{toast.text}</p>
          {!toast.spoken && <p className="mt-1 text-xs text-ink-muted">Ketuk di mana saja untuk mendengar sapaan.</p>}
        </div>
        <button type="button" aria-label="Tutup sapaan" onClick={() => setToast(null)} className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-white/60">
          <Icon as={X} size={16} />
        </button>
      </div>
    </div>
  );
}
