/**
 * Sapaan suara (text-to-speech bahasa Indonesia bawaan browser).
 * Diputar paling banyak sekali per sesi per pengguna, dan hanya setelah ada interaksi
 * pengguna (kebijakan autoplay browser).
 */

export const greetingText = (nickname: string) =>
  `Halo, ${nickname}! Selamat datang di Kartesia. Apakah kamu siap belajar bersama Kartesia?`;

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

const sessionKey = (userId: string) => `kartesia-greeted-${userId}`;

export function alreadyGreeted(userId: string): boolean {
  try {
    return sessionStorage.getItem(sessionKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markGreeted(userId: string): void {
  try {
    sessionStorage.setItem(sessionKey(userId), '1');
  } catch {
    /* abaikan */
  }
}

/** Tunggu daftar suara siap (Chrome memuatnya secara asinkron), maksimal ±1 detik. */
function voicesReady(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    window.setTimeout(done, 1000);
  });
}

/** Ucapkan teks dalam bahasa Indonesia. Mengembalikan false bila TTS tidak tersedia. */
export async function speakIndonesian(text: string): Promise<boolean> {
  if (!ttsSupported()) return false;
  const synth = window.speechSynthesis;
  const voices = await voicesReady();
  const voice =
    voices.find((v) => v.lang.toLowerCase() === 'id-id') ?? voices.find((v) => v.lang.toLowerCase().startsWith('id'));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.05;
  synth.cancel();
  synth.speak(u);
  return true;
}
