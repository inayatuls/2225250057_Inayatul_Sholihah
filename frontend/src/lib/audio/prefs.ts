import { create } from 'zustand';
import { api } from '../api';
import type { Preferences } from '../types';

export const DEFAULT_PREFS: Preferences = {
  music_enabled: false,
  music_volume: 0.35,
  sfx_enabled: true,
  sfx_volume: 0.5,
  muted: false,
  voice_greeting: true,
  syna_voice: true,
};

const KEY = 'kartesia-audio';

function readLocal(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Preferences>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function writeLocal(p: Preferences) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* penyimpanan perangkat tidak tersedia — server tetap menyimpan */
  }
}

let syncTimer: number | null = null;

interface PrefsState {
  prefs: Preferences;
  /** Muat dari akun saat login (server = sumber utama). */
  loadFromServer: (p: Preferences | undefined) => void;
  /** Ubah pengaturan: langsung berlaku, tersimpan di perangkat, lalu dikirim ke server. */
  update: (patch: Partial<Preferences>, sync?: boolean) => void;
}

/** Pengaturan audio & sapaan, tetap berlaku saat aplikasi dibuka kembali. */
export const usePrefs = create<PrefsState>((set, get) => ({
  prefs: readLocal(),
  loadFromServer: (p) => {
    if (!p) return;
    const merged = { ...DEFAULT_PREFS, ...p };
    writeLocal(merged);
    set({ prefs: merged });
  },
  update: (patch, sync = true) => {
    const next = { ...get().prefs, ...patch };
    writeLocal(next);
    set({ prefs: next });
    if (!sync) return;
    if (syncTimer !== null) window.clearTimeout(syncTimer);
    // Debounce: penggeser volume tidak mengirim permintaan di setiap gerakan
    syncTimer = window.setTimeout(() => {
      void api.put('/me/preferences', get().prefs).catch(() => undefined);
    }, 600);
  },
}));
