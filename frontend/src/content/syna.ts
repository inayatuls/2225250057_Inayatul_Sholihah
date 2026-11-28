/** Teks halaman Syna (teman belajar AI). Semua teks tampilan Syna ada di sini. */

export const SYNA = {
  name: 'Syna',
  tagline: 'Teman belajar matematikamu',
  greeting: (name: string) => `Halo, ${name}! Ada yang bisa Syna bantu?`,
  intro: 'Tanya apa saja soal Koordinat Kartesius. Syna jelaskan pelan-pelan, langkah demi langkah.',
  suggestionsTitle: 'Mau mulai dari mana?',
  suggestions: [
    'Bagaimana cara menentukan kuadran sebuah titik?',
    'Apa bedanya jarak titik ke sumbu X dan ke sumbu Y?',
    'Kenapa garis melalui (2, 1) dan (2, 5) sejajar sumbu Y?',
    'Bagaimana cara memakai skala pada denah?',
  ],
  placeholder: 'Tulis pertanyaanmu untuk Syna…',
  thinking: 'Syna sedang berpikir',
  clear: 'Hapus percakapan',
  listen: 'Dengarkan',
  stop: 'Berhenti',
  voiceOn: 'Suara aktif',
  voiceOff: 'Suara mati',
  disclaimer:
    'Syna adalah AI, jadi jawabannya bisa keliru. Cek lagi dengan materi, ya. Nilai latihanmu tetap diperiksa aplikasi, bukan oleh Syna.',
  personalData: 'Jangan menuliskan data pribadi seperti email atau nomor HP. Tanyakan materinya saja, ya.',
  disabledByTeacher: 'Syna sedang dimatikan oleh gurumu untuk kelas ini.',
  notConfigured: 'Syna belum diaktifkan oleh pengelola aplikasi.',
  voice: {
    noTts: 'Browser ini belum mendukung suara, jadi Syna hanya membalas dengan tulisan.',
    noIndonesian: 'Perangkat ini belum punya suara bahasa Indonesia, jadi Syna membalas dengan tulisan saja.',
    maleOnly:
      'Perangkat ini hanya punya suara bahasa Indonesia laki-laki. Agar tidak salah karakter, Syna membalas dengan tulisan saja.',
    unknown: 'Memakai suara bahasa Indonesia bawaan perangkat. Karakter suaranya bisa berbeda dari suara Syna.',
    muted: 'Semua suara sedang dibisukan di Pengaturan.',
  },
} as const;
