import {
  BotMessageSquare,
  ChevronRight,
  Megaphone,
  Music,
  MousePointerClick,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BottomNav from '../../app/BottomNav';
import { Card } from '../../components/ui/Basics';
import { Switch, VolumeSlider } from '../../components/ui/Controls';
import { Icon } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { api } from '../../lib/api';
import { audio } from '../../lib/audio/engine';
import { greetingText, speakIndonesian, ttsSupported } from '../../lib/audio/greeting';
import { usePrefs } from '../../lib/audio/prefs';
import { useAuth } from '../../lib/auth';
import type { AvatarCharacter, User } from '../../lib/types';
import { UserAvatar } from '../profile/avatars';
import { AvatarPicker } from '../profile/ProfileEditPage';

function useMusicPlaying(): boolean {
  const [playing, setPlaying] = useState(audio.isPlaying);
  useEffect(() => audio.onChange(() => setPlaying(audio.isPlaying)), []);
  return playing;
}

function SectionTitle({ children, id }: { children: string; id?: string }) {
  return (
    <h2
      id={id}
      className="mb-2 mt-6 scroll-mt-4 px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted first:mt-0"
    >
      {children}
    </h2>
  );
}

export default function SettingsPage() {
  const user = useAuth((s) => s.user)!;
  const setUser = useAuth((s) => s.setUser);
  const prefs = usePrefs((s) => s.prefs);
  const update = usePrefs((s) => s.update);
  const playing = useMusicPlaying();
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const hasIndonesianVoice = useIndonesianVoice();
  const { hash } = useLocation();

  // Dibuka dari menu "Suara dan Audio" (/pengaturan#suara) → langsung ke bagian Suara
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  function startIfAllowed(next = prefs) {
    audio.unlock();
    if (next.music_enabled && !next.muted) audio.startMusic(next.music_volume);
  }

  async function pickAvatar(id: AvatarCharacter) {
    setAvatarMsg(null);
    try {
      setUser(await api.patch<User>('/me', { avatar_character: id, avatar_kind: 'character' }));
      setAvatarMsg('Avatar disimpan.');
    } catch {
      setAvatarMsg('Gagal menyimpan avatar. Coba lagi.');
    }
  }

  return (
    <Screen
      back="/saya"
      title="Pengaturan"
      subtitle="Profil, avatar, suara aplikasi, dan suara Syna."
      nav={<BottomNav />}
    >
      <SectionTitle>Profil</SectionTitle>
      <Link
        to="/saya/edit"
        className="glass flex items-center gap-3 rounded-card p-4 transition hover:-translate-y-0.5"
      >
        <UserAvatar user={user} size={52} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{user.display_name}</span>
          <span className="block truncate text-sm text-ink-muted">{user.full_name || 'Nama lengkap belum diisi'}</span>
        </span>
        <span className="text-sm font-semibold text-brand-700">Edit</span>
        <Icon as={ChevronRight} size={18} className="text-brand-400" />
      </Link>

      <SectionTitle>Avatar</SectionTitle>
      <Card>
        <AvatarPicker
          value={user.avatar_kind === 'character' ? user.avatar_character : null}
          onChange={(id) => void pickAvatar(id)}
        />
        {user.avatar_kind === 'photo' && (
          <p className="mt-3 text-xs text-ink-muted">Saat ini kamu memakai foto. Pilih avatar untuk menggantinya.</p>
        )}
        {avatarMsg && (
          <p className="mt-3 text-xs text-brand-700" role="status">
            {avatarMsg}
          </p>
        )}
      </Card>

      <SectionTitle id="suara">Suara</SectionTitle>
      <Card className="divide-y divide-white/60 !py-2">
        <Switch
          checked={prefs.muted}
          onChange={(muted) => {
            update({ muted });
            if (!muted) startIfAllowed({ ...prefs, muted });
          }}
          label="Bisukan semua suara"
          description="Musik, efek suara, dan sapaan berhenti."
          icon={<Icon as={prefs.muted ? VolumeX : Volume2} size={18} />}
        />

        <div className="space-y-3 py-3">
          <Switch
            checked={prefs.music_enabled}
            disabled={prefs.muted}
            onChange={(music_enabled) => {
              update({ music_enabled });
              if (music_enabled) startIfAllowed({ ...prefs, music_enabled });
              else audio.stopMusic();
            }}
            label="Musik latar"
            description="Instrumental lembut buatan Kartesia."
            icon={<Icon as={Music} size={18} />}
          />
          <div className="flex items-center gap-3 pl-12">
            <button
              type="button"
              disabled={!prefs.music_enabled || prefs.muted}
              onClick={() => (playing ? audio.stopMusic() : startIfAllowed())}
              className="glass-soft inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brand-700 disabled:opacity-50"
            >
              <Icon as={playing ? Pause : Play} size={16} /> {playing ? 'Jeda' : 'Putar'}
            </button>
            <span className="text-xs text-ink-muted">{playing ? 'Sedang diputar' : 'Berhenti'}</span>
          </div>
          <div className="pl-12">
            <VolumeSlider
              label="Volume musik latar"
              value={prefs.music_volume}
              disabled={!prefs.music_enabled || prefs.muted}
              onChange={(music_volume) => update({ music_volume })}
            />
          </div>
        </div>

        <div className="space-y-3 py-3">
          <Switch
            checked={prefs.sfx_enabled}
            disabled={prefs.muted}
            onChange={(sfx_enabled) => update({ sfx_enabled })}
            label="Efek suara"
            description="Bunyi klik lembut saat menekan tombol."
            icon={<Icon as={MousePointerClick} size={18} />}
          />
          <div className="flex items-center gap-2 pl-12">
            <div className="flex-1">
              <VolumeSlider
                label="Volume efek suara"
                value={prefs.sfx_volume}
                disabled={!prefs.sfx_enabled || prefs.muted}
                onChange={(sfx_volume) => update({ sfx_volume })}
              />
            </div>
            <button
              type="button"
              disabled={!prefs.sfx_enabled || prefs.muted}
              onClick={() => {
                audio.unlock();
                audio.chime();
              }}
              className="glass-soft min-h-[36px] rounded-xl px-3 text-xs font-semibold text-brand-700 disabled:opacity-50"
            >
              Coba
            </button>
          </div>
        </div>

        <div className="space-y-2 py-3">
          <Switch
            checked={prefs.voice_greeting}
            disabled={prefs.muted || !ttsSupported()}
            onChange={(voice_greeting) => update({ voice_greeting })}
            label="Sapaan suara"
            description="Disapa dengan nama panggilan saat membuka aplikasi (sekali per sesi)."
            icon={<Icon as={Megaphone} size={18} />}
          />
          <div className="pl-12">
            {ttsSupported() ? (
              <>
                <button
                  type="button"
                  disabled={prefs.muted}
                  onClick={() =>
                    void speakIndonesian(greetingText(user.display_name.split(' ')[0] || user.display_name))
                  }
                  className="glass-soft inline-flex min-h-[36px] items-center gap-2 rounded-xl px-3 text-xs font-semibold text-brand-700 disabled:opacity-50"
                >
                  <Icon as={Play} size={14} /> Dengarkan contoh
                </button>
                {!hasIndonesianVoice && (
                  <p className="mt-2 text-xs text-ink-muted">
                    Perangkat ini belum punya suara bahasa Indonesia, jadi logat sapaan bisa terdengar berbeda.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-ink-muted">Browser ini belum mendukung suara sapaan.</p>
            )}
          </div>
        </div>

        <div className="py-3">
          <Switch
            checked={prefs.syna_voice}
            disabled={prefs.muted || !ttsSupported()}
            onChange={(syna_voice) => update({ syna_voice })}
            label="Suara Syna"
            description="Syna menyapa dan membacakan jawabannya di halaman Syna."
            icon={<Icon as={BotMessageSquare} size={18} />}
          />
        </div>
      </Card>
      <p className="mt-4 px-1 text-xs text-ink-soft">
        Pengaturan tersimpan otomatis di akunmu dan tetap berlaku saat aplikasi dibuka kembali.
      </p>
    </Screen>
  );
}

function useIndonesianVoice(): boolean {
  const [has, setHas] = useState(true);
  useEffect(() => {
    if (!ttsSupported()) return;
    const check = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length) setHas(v.some((x) => x.lang.toLowerCase().startsWith('id')));
    };
    check();
    window.speechSynthesis.addEventListener('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', check);
  }, []);
  return has;
}
