/**
 * Suara Syna lewat Web Speech API (text-to-speech bawaan browser/perangkat).
 *
 * Browser tidak memberi tahu jenis kelamin atau usia sebuah suara, jadi pemilihan memakai nama suara
 * yang dikenal. Urutan: suara perempuan bahasa Indonesia yang dikenal → suara bahasa Indonesia lain
 * yang tidak diketahui jenisnya. Suara laki-laki yang dikenal TIDAK dipakai.
 * Karakter "remaja" didekati dengan nada sedikit lebih tinggi; hasil akhirnya tergantung perangkat.
 */

export type VoiceLike = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

export type VoicePick<V extends VoiceLike = SpeechSynthesisVoice> =
  { status: 'female' | 'unknown'; voice: V } | { status: 'no-tts' | 'no-indonesian' | 'male-only'; voice: null };

/** Suara perempuan bahasa Indonesia yang dikenal (Chrome, Edge/Windows, macOS/iOS). */
const FEMALE = /gadis|damayanti|google bahasa indonesia|\bfemale\b|perempuan|wanita/i;
/** Suara laki-laki bahasa Indonesia yang dikenal. */
const MALE = /andika|ardi|\bmale\b|laki|pria/i;
/** Suara "neural/natural" terdengar lebih alami. */
const NATURAL = /natural|neural|online|enhanced|premium/i;

/** id-ID, atau kode lama Android "in-ID"/"in_ID". */
export const isIndonesian = (v: VoiceLike) => /^(id|in)([-_]|$)/i.test(v.lang);

/** Fungsi murni: pilih suara terbaik untuk Syna dari daftar suara yang tersedia. */
export function pickSynaVoice<V extends VoiceLike>(voices: readonly V[]): VoicePick<V> {
  const indo = voices.filter(isIndonesian);
  if (indo.length === 0) return { status: 'no-indonesian', voice: null };
  const score = (v: V) => (NATURAL.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  const female = indo.filter((v) => FEMALE.test(v.name)).sort((a, b) => score(b) - score(a));
  if (female[0]) return { status: 'female', voice: female[0] };
  const unknown = indo.filter((v) => !MALE.test(v.name)).sort((a, b) => score(b) - score(a));
  if (unknown[0]) return { status: 'unknown', voice: unknown[0] };
  return { status: 'male-only', voice: null };
}

/** Siapkan teks untuk diucapkan: "Syna" dibaca "Sina", tanda minus dibaca, emoji dibuang. */
export function speechText(text: string): string {
  return text
    .replace(/\bSyna\b/g, 'Sina')
    .replace(/[−-](?=\d)/g, ' minus ')
    .replace(/\p{Extended_Pictographic}|️/gu, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Pecah menjadi kalimat agar suara online tidak terpotong pada teks panjang. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=(?<!\d)[.!?])\s+|\n+/) // "3. Tiga" (daftar bernomor) tidak dipecah
    .map((s) => s.trim())
    .filter(Boolean);
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Daftar suara (Chrome memuatnya secara asinkron), tunggu maksimal ±1,5 detik. */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    window.setTimeout(done, 1500);
  });
}

export async function getSynaVoice(): Promise<VoicePick> {
  if (!ttsSupported()) return { status: 'no-tts', voice: null };
  return pickSynaVoice(await loadVoices());
}

/** Sudah pernah ada interaksi pengguna (syarat browser agar suara boleh diputar). */
export function userHasInteracted(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua?.hasBeenActive === true;
}

/**
 * Ucapkan teks dengan suara Syna. Mengembalikan false bila tidak ada suara yang cocok.
 * `onEnd` dipanggil saat selesai, dihentikan, atau gagal.
 */
export async function speakAsSyna(text: string, onEnd?: () => void): Promise<boolean> {
  const pick = await getSynaVoice();
  if (!pick.voice) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const parts = splitSentences(speechText(text));
  if (parts.length === 0) return false;
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    u.voice = pick.voice;
    u.lang = pick.voice.lang;
    u.rate = 1; // kecepatan normal
    // Nada sedikit lebih tinggi agar terdengar muda & ceria, tetapi tetap natural
    u.pitch = pick.status === 'female' ? 1.2 : 1.15;
    if (i === parts.length - 1) {
      u.onend = () => onEnd?.();
      u.onerror = () => onEnd?.();
    }
    synth.speak(u);
  });
  return true;
}

export function stopSyna(): void {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

const greetKey = (userId: string) => `kartesia-syna-greeted-${userId}`;

/** Sapaan Syna hanya sekali per sesi per pengguna. */
export function synaGreeted(userId: string): boolean {
  try {
    return sessionStorage.getItem(greetKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markSynaGreeted(userId: string): void {
  try {
    sessionStorage.setItem(greetKey(userId), '1');
  } catch {
    /* abaikan */
  }
}
