import { useQuery } from '@tanstack/react-query';
import { Info, SendHorizontal, Sparkles, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import BottomNav from '../../app/BottomNav';
import { ErrorBox, Spinner } from '../../components/ui/Basics';
import { Icon } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { SYNA } from '../../content/syna';
import { api, errorMessage } from '../../lib/api';
import { usePrefs } from '../../lib/audio/prefs';
import {
  getSynaVoice,
  markSynaGreeted,
  speakAsSyna,
  stopSyna,
  synaGreeted,
  userHasInteracted,
  type VoicePick,
} from '../../lib/audio/synaVoice';
import { useAuth } from '../../lib/auth';
import { UserAvatar } from '../profile/avatars';
import SynaAvatar from './SynaAvatar';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

const KEY = 'kartesia-asisten';
const MAX_HISTORY = 6;

/** Deteksi sederhana email / nomor HP (server juga memeriksa). */
const hasPersonalData = (t: string) => /[\w.+-]+@[\w-]+\.[\w.-]+/.test(t) || /(?:\+62|62|0)8[\d\s-]{7,13}\d/.test(t);

function loadTurns(): Turn[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Turn[];
  } catch {
    return [];
  }
}

/**
 * Syna — teman belajar AI (Groq lewat server).
 * Yang dikirim ke server hanya teks pertanyaan & percakapan sesi ini. Nama siswa hanya dipakai
 * untuk sapaan di perangkat ini dan TIDAK ikut dikirim ke AI.
 */
export default function SynaPage() {
  const user = useAuth((s) => s.user)!;
  const prefs = usePrefs((s) => s.prefs);
  const updatePrefs = usePrefs((s) => s.update);
  const status = useQuery({
    queryKey: ['assistant-status'],
    queryFn: () => api.get<{ available: boolean; reason: string | null }>('/assistant/status'),
  });
  const [turns, setTurns] = useState<Turn[]>(loadTurns);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState<VoicePick | null>(null);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const speakToken = useRef(0);

  const name = user.display_name.split(' ')[0] || user.display_name;
  const greeting = SYNA.greeting(name);
  const available = status.data?.available === true;
  const voiceOn = prefs.syna_voice && !prefs.muted;
  const canSpeak = voiceOn && !!voice?.voice;
  const canSpeakRef = useRef(canSpeak);
  canSpeakRef.current = canSpeak;

  // Cari suara yang cocok sekali saat halaman dibuka
  useEffect(() => {
    let alive = true;
    void getSynaVoice().then((v) => alive && setVoice(v));
    return () => {
      alive = false;
      stopSyna(); // pindah halaman → Syna berhenti bicara
    };
  }, []);

  const speak = useCallback((key: string, content: string) => {
    const token = ++speakToken.current;
    setSpeaking(key);
    const done = () => {
      if (speakToken.current === token) setSpeaking(null);
    };
    void speakAsSyna(content, done).then((ok) => !ok && done());
  }, []);

  function stopSpeaking() {
    speakToken.current++;
    stopSyna();
    setSpeaking(null);
  }

  // Sapaan suara: sekali per sesi, hanya setelah ada interaksi pengguna (mis. menekan menu Syna)
  useEffect(() => {
    if (!available || !canSpeak || !userHasInteracted() || synaGreeted(user.id)) return;
    // Ditunda sedikit: render ulang/StrictMode membatalkan timer, jadi sapaan tidak terulang
    const t = window.setTimeout(() => {
      markSynaGreeted(user.id);
      speak('greet', greeting);
    }, 250);
    return () => window.clearTimeout(t);
  }, [available, canSpeak, user.id, greeting, speak]);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-20)));
    } catch {
      /* abaikan */
    }
    if (turns.length || busy) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, busy]);

  async function send(question: string) {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    if (hasPersonalData(q)) {
      setError(SYNA.personalData);
      return;
    }
    setError(null);
    setBusy(true);
    stopSpeaking();
    const history = turns.slice(-MAX_HISTORY);
    const answerIndex = turns.length + 1;
    setTurns((t) => [...t, { role: 'user', content: q }]);
    setText('');
    try {
      const r = await api.post<{ answer: string }>('/assistant/ask', { question: q, history });
      setTurns((t) => [...t, { role: 'assistant', content: r.answer }]);
      if (canSpeakRef.current) speak(`t${answerIndex}`, r.answer);
    } catch (e) {
      setError(errorMessage(e));
      setTurns((t) => t.slice(0, -1));
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(text);
  }

  function toggleVoice() {
    if (voiceOn) {
      stopSpeaking();
      updatePrefs({ syna_voice: false });
    } else {
      updatePrefs(prefs.muted ? { syna_voice: true, muted: false } : { syna_voice: true });
    }
  }

  const voiceNote = !voice
    ? null
    : voice.status === 'no-tts'
      ? SYNA.voice.noTts
      : voice.status === 'no-indonesian'
        ? SYNA.voice.noIndonesian
        : voice.status === 'male-only'
          ? SYNA.voice.maleOnly
          : voiceOn && voice.status === 'unknown'
            ? SYNA.voice.unknown
            : null;

  const mood = speaking ? 'talking' : busy ? 'thinking' : 'idle';

  const listenButton = (key: string, content: string, light = false) =>
    canSpeak && (
      <button
        type="button"
        onClick={() => (speaking === key ? stopSpeaking() : speak(key, content))}
        className={`mt-1.5 inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition ${
          light ? 'text-brand-700 hover:bg-white/60' : 'text-brand-700 hover:bg-brand-50'
        }`}
      >
        <Icon as={speaking === key ? Square : Volume2} size={14} />
        {speaking === key ? SYNA.stop : SYNA.listen}
      </button>
    );

  return (
    <Screen
      title={SYNA.name}
      subtitle={SYNA.tagline}
      right={
        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={voiceOn}
          className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
            voiceOn ? 'glass-btn' : 'glass-soft text-ink-muted'
          }`}
        >
          <Icon as={voiceOn ? Volume2 : VolumeX} size={16} />
          {voiceOn ? SYNA.voiceOn : SYNA.voiceOff}
        </button>
      }
      nav={<BottomNav />}
    >
      {/* Kartu sapaan Syna */}
      <section className="glass-strong relative mb-3 overflow-hidden rounded-card p-4">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-pink-200/50 blur-2xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-12 -left-6 h-28 w-28 rounded-full bg-brand-200/60 blur-2xl"
        />
        <div className="relative flex items-center gap-3">
          <SynaAvatar size={88} mood={mood} />
          <div className="min-w-0 flex-1">
            <p className="glass-soft relative rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[15px] font-semibold leading-snug text-ink">
              {greeting}
            </p>
            {listenButton('greet', greeting, true)}
          </div>
        </div>
        <p className="relative mt-3 text-sm leading-relaxed text-ink-muted">{SYNA.intro}</p>
      </section>

      {voiceNote && (
        <p className="mb-3 flex items-start gap-2 px-1 text-xs text-ink-muted">
          <Icon as={VolumeX} size={14} className="mt-0.5 shrink-0" /> {voiceNote}
        </p>
      )}
      {prefs.muted && prefs.syna_voice && <p className="mb-3 px-1 text-xs text-ink-muted">{SYNA.voice.muted}</p>}

      {status.isLoading && <Spinner />}
      {status.data && !available && (
        <ErrorBox
          message={status.data.reason === 'disabled_by_teacher' ? SYNA.disabledByTeacher : SYNA.notConfigured}
        />
      )}

      {available && (
        <>
          {turns.length === 0 && (
            <div className="mb-2">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon as={Sparkles} size={16} className="text-pink-500" /> {SYNA.suggestionsTitle}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SYNA.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="glass-soft min-h-[48px] rounded-2xl px-4 py-3 text-left text-sm text-ink transition hover:-translate-y-0.5 hover:bg-white/70"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ol className="space-y-3" aria-live="polite">
            {turns.map((t, i) =>
              t.role === 'user' ? (
                <li key={i} className="flex flex-row-reverse items-end gap-2">
                  <UserAvatar user={user} size={30} />
                  <div className="glass-btn max-w-[80%] whitespace-pre-line rounded-2xl rounded-br-md px-4 py-3 text-[15px] leading-relaxed">
                    {t.content}
                  </div>
                </li>
              ) : (
                <li key={i} className="flex items-start gap-2">
                  <SynaAvatar
                    size={34}
                    animated={speaking === `t${i}`}
                    mood={speaking === `t${i}` ? 'talking' : 'idle'}
                  />
                  <div className="max-w-[84%]">
                    <div className="glass-strong whitespace-pre-line rounded-2xl rounded-tl-md px-4 py-3 text-[15px] leading-relaxed text-ink">
                      {t.content}
                    </div>
                    {listenButton(`t${i}`, t.content)}
                  </div>
                </li>
              ),
            )}
            {busy && (
              <li className="flex items-center gap-2">
                <SynaAvatar size={34} mood="thinking" />
                <div className="glass-strong rounded-2xl rounded-tl-md px-4 py-3 text-sm text-ink-muted">
                  {SYNA.thinking}
                  <span className="syna-dots ml-1" aria-hidden>
                    <span>.</span>
                    <span>.</span>
                    <span>.</span>
                  </span>
                </div>
              </li>
            )}
          </ol>
          <div ref={endRef} />

          {error && (
            <div className="mt-3">
              <ErrorBox message={error} />
            </div>
          )}

          <form onSubmit={onSubmit} className="glass sticky bottom-[76px] mt-4 flex items-end gap-2 rounded-2xl p-2">
            <textarea
              aria-label="Pertanyaanmu untuk Syna"
              value={text}
              rows={1}
              maxLength={500}
              placeholder={SYNA.placeholder}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send(text);
                }
              }}
              className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] text-ink outline-none placeholder:text-ink-soft"
            />
            <button
              type="submit"
              disabled={busy || text.trim().length < 2}
              aria-label="Kirim pertanyaan"
              className="glass-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            >
              <Icon as={SendHorizontal} size={18} />
            </button>
          </form>

          <div className="mt-2 flex items-start justify-between gap-3">
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-ink-soft">
              <Icon as={Info} size={13} className="mt-px shrink-0" /> {SYNA.disclaimer}
            </p>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTurns([]);
                  setError(null);
                }}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-bad-700"
              >
                <Icon as={Trash2} size={14} /> {SYNA.clear}
              </button>
            )}
          </div>
        </>
      )}
    </Screen>
  );
}
