import { describe, expect, it } from 'vitest';
import { pickSynaVoice, speechText, splitSentences, type VoiceLike } from './synaVoice';

const v = (name: string, lang = 'id-ID', localService = true): VoiceLike => ({ name, lang, localService });

describe('pickSynaVoice', () => {
  it('memilih suara perempuan bahasa Indonesia, utamakan yang natural', () => {
    const voices = [
      v('Microsoft Andika - Indonesian (Indonesia)'),
      v('Microsoft Gadis Online (Natural) - Indonesian (Indonesia)', 'id-ID', false),
      v('Google Bahasa Indonesia', 'id-ID', false),
      v('Google US English', 'en-US', false),
    ];
    const pick = pickSynaVoice(voices);
    expect(pick.status).toBe('female');
    expect(pick.voice?.name).toContain('Gadis');
  });

  it('tidak pernah memakai suara laki-laki yang dikenal', () => {
    expect(
      pickSynaVoice([v('Microsoft Andika - Indonesian (Indonesia)'), v('Microsoft Ardi Online (Natural)')]),
    ).toEqual({
      status: 'male-only',
      voice: null,
    });
  });

  it('suara Indonesia tak dikenal jenisnya ditandai "unknown" (tidak diklaim perempuan)', () => {
    const pick = pickSynaVoice([v('Bahasa Indonesia Indonesia', 'in-ID'), v('Andika')]);
    expect(pick.status).toBe('unknown');
    expect(pick.voice?.name).toBe('Bahasa Indonesia Indonesia');
  });

  it('kata "female" tidak dianggap laki-laki', () => {
    expect(pickSynaVoice([v('id-ID female 1')]).status).toBe('female');
  });

  it('tanpa suara bahasa Indonesia', () => {
    expect(pickSynaVoice([v('Samantha', 'en-US')]).status).toBe('no-indonesian');
    expect(pickSynaVoice([]).status).toBe('no-indonesian');
  });
});

describe('speechText & splitSentences', () => {
  it('Syna dibaca Sina, minus dibaca, emoji dibuang', () => {
    expect(speechText('Halo! Syna di sini 😊 Titik (−3, 2).')).toBe('Halo! Sina di sini Titik ( minus 3, 2).');
  });

  it('memecah per kalimat dan baris', () => {
    expect(splitSentences('Satu. Dua!\n3. Tiga?')).toEqual(['Satu.', 'Dua!', '3. Tiga?']);
  });
});
