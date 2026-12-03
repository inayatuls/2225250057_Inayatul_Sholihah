import { create } from 'zustand';

/** Pengaturan Tampilan (disimpan di perangkat): ukuran teks, kurangi animasi, efek kaca. */
export interface DisplayPrefs {
  textSize: 'normal' | 'large';
  reduceMotion: boolean;
  glass: 'full' | 'lite';
}

export const DEFAULT_DISPLAY: DisplayPrefs = { textSize: 'normal', reduceMotion: false, glass: 'full' };

const KEY = 'kartesia-display';

export function readDisplay(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    const p = raw ? (JSON.parse(raw) as Partial<DisplayPrefs>) : {};
    return {
      textSize: p.textSize === 'large' ? 'large' : 'normal',
      reduceMotion: p.reduceMotion === true,
      glass: p.glass === 'lite' ? 'lite' : 'full',
    };
  } catch {
    return DEFAULT_DISPLAY;
  }
}

/** Terapkan ke <html> sebagai atribut data-*; gaya ada di index.css. */
export function applyDisplay(p: DisplayPrefs, root: HTMLElement = document.documentElement): void {
  root.dataset.text = p.textSize;
  root.dataset.motion = p.reduceMotion ? 'reduce' : 'full';
  root.dataset.glass = p.glass;
}

interface DisplayState {
  display: DisplayPrefs;
  update: (patch: Partial<DisplayPrefs>) => void;
}

export const useDisplay = create<DisplayState>((set, get) => ({
  display: readDisplay(),
  update: (patch) => {
    const next = { ...get().display, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* penyimpanan perangkat tidak tersedia: tetap berlaku sampai halaman ditutup */
    }
    applyDisplay(next);
    set({ display: next });
  },
}));
