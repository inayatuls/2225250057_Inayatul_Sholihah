import { Camera, Check, ImageOff, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, ErrorBox, Field, inputClass } from '../../components/ui/Basics';
import { Icon } from '../../components/ui/Icons';
import Screen, { FooterButton } from '../../components/ui/Screen';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { AvatarCharacter, Gender, User } from '../../lib/types';
import { AVATARS, CharacterAvatar, UserAvatar } from './avatars';
import { prepareAvatarPhoto } from './photo';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'perempuan', label: 'Perempuan' },
  { value: 'laki-laki', label: 'Laki-laki' },
  { value: 'tidak_disebutkan', label: 'Tidak ingin menyebutkan' },
];

/** Pilihan avatar karakter (dipakai juga di halaman Pengaturan). */
export function AvatarPicker({ value, onChange }: { value: AvatarCharacter | null; onChange: (id: AvatarCharacter) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="radiogroup" aria-label="Pilih avatar">
      {AVATARS.map((a) => {
        const active = value === a.id;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={a.name}
            onClick={() => onChange(a.id)}
            className={`relative flex flex-col items-center gap-1 rounded-2xl border p-2 transition ${
              active ? 'glass-soft !border-brand-500 ring-2 ring-brand-300/60' : 'border-transparent hover:bg-white/40'
            }`}
          >
            <CharacterAvatar id={a.id} size={56} animated={active} />
            <span className="text-[11px] text-ink-muted">{a.name.split(' ')[0]}</span>
            {active && (
              <span className="glass-btn absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full">
                <Icon as={Check} size={12} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function ProfileEditPage() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user)!;
  const setUser = useAuth((s) => s.setUser);
  const fileRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user.full_name ?? '');
  const [nickname, setNickname] = useState(user.display_name);
  const [gender, setGender] = useState<Gender | null>(user.gender);
  const [character, setCharacter] = useState<AvatarCharacter | null>(user.avatar_character);
  const [kind, setKind] = useState<'character' | 'photo'>(user.avatar_kind);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const hasPhoto = user.photo_version > 0;
  const preview = { ...user, avatar_kind: kind, avatar_character: character };

  async function onPickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // izinkan memilih berkas yang sama lagi
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const blob = await prepareAvatarPhoto(file);
      const me = await api.putBlob<User>('/me/photo', blob);
      setUser(me);
      setKind('photo');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    setError(null);
    try {
      const me = await api.del<User>('/me/photo');
      setUser(me);
      setKind('character');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!nickname.trim()) {
      setError('Nama panggilan wajib diisi.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const me = await api.patch<User>('/me', {
        full_name: fullName.trim(),
        display_name: nickname.trim(),
        gender,
        avatar_kind: kind,
        ...(character ? { avatar_character: character } : {}),
      });
      setUser(me);
      setSaved(true);
      window.setTimeout(() => navigate('/saya'), 700);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      back="/saya"
      title="Edit Profil"
      subtitle="Atur foto, avatar, dan nama yang tampil di aplikasi."
      footer={
        <FooterButton type="submit" form="profile" disabled={busy || uploading}>
          {saved ? 'Tersimpan' : busy ? 'Menyimpan…' : 'Simpan Profil'}
        </FooterButton>
      }
    >
      <form id="profile" onSubmit={save} className="space-y-4">
        <Card>
          <div className="flex flex-col items-center text-center">
            <UserAvatar user={preview} size={104} animated />
            <p className="mt-3 font-semibold">{nickname || 'Nama panggilan'}</p>
            {fullName && <p className="text-sm text-ink-muted">{fullName}</p>}
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="glass-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold"
            >
              <Icon as={Camera} size={16} /> {uploading ? 'Memproses foto…' : hasPhoto ? 'Ganti foto' : 'Unggah foto'}
            </button>
            {hasPhoto && (
              <button
                type="button"
                onClick={() => void removePhoto()}
                className="glass-soft inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-bad-700"
              >
                <Icon as={ImageOff} size={16} /> Hapus foto
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onPickPhoto(e)} />
          </div>
          <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-xs text-ink-muted">
            <Icon as={ShieldCheck} size={14} className="mt-0.5 shrink-0 text-brand-600" />
            Foto diperkecil dan data lokasinya dihapus otomatis. Hanya kamu dan gurumu yang dapat melihatnya.
          </p>

          {hasPhoto && (
            <div className="glass-soft mx-auto mt-4 grid max-w-xs grid-cols-2 gap-1 rounded-2xl p-1" role="radiogroup" aria-label="Tampilkan sebagai">
              {(['photo', 'character'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={`min-h-[40px] rounded-xl text-sm font-semibold transition ${kind === k ? 'bg-white text-brand-700 shadow-soft' : 'text-ink-muted'}`}
                >
                  {k === 'photo' ? 'Pakai foto' : 'Pakai avatar'}
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <p className="mb-3 font-semibold">Avatar animasi</p>
          <AvatarPicker
            value={character}
            onChange={(id) => {
              setCharacter(id);
              setKind('character');
            }}
          />
        </Card>

        <Card className="space-y-4">
          <p className="font-semibold">Data diri</p>
          <Field label="Nama lengkap" hint="Opsional.">
            <input className={inputClass} value={fullName} maxLength={80} autoComplete="name" onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Nama panggilan" hint="Dipakai untuk sapaan suara dan di seluruh aplikasi.">
            <input className={inputClass} value={nickname} maxLength={60} required onChange={(e) => setNickname(e.target.value)} />
          </Field>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">Gender (opsional)</legend>
            <p className="mb-2 text-xs text-ink-muted">Tidak ditampilkan kepada guru maupun siswa lain.</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gender">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  role="radio"
                  aria-checked={gender === g.value}
                  onClick={() => setGender(gender === g.value ? null : g.value)}
                  className={`min-h-[40px] rounded-xl border px-3 text-sm font-medium transition ${
                    gender === g.value ? 'glass-soft !border-brand-500 text-brand-800' : 'border-white/70 bg-white/40 text-ink-muted'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </fieldset>
        </Card>
        {error && <ErrorBox message={error} />}
      </form>
    </Screen>
  );
}
