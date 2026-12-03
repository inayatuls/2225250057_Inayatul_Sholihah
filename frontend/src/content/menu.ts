/** Teks menu samping (hamburger), Notifikasi, Tampilan, dan Tentang Kartesia. */

export const MENU = {
  open: 'Menu',
  openLabel: 'Buka menu',
  close: 'Tutup menu',
  groups: {
    nav: 'Navigasi',
    settings: 'Pengaturan',
    info: 'Informasi',
  },
  items: {
    home: 'Beranda',
    guide: 'Panduan Penggunaan',
    notifications: 'Notifikasi',
    profile: 'Pengaturan Profil',
    audio: 'Suara dan Audio',
    display: 'Tampilan',
    security: 'Keamanan Akun',
    about: 'Tentang Kartesia',
    logout: 'Keluar',
  },
  noClass: 'Belum bergabung ke kelas',
  logoutConfirm: 'Yakin ingin keluar dari akunmu?',
  logoutYes: 'Ya, keluar',
  logoutNo: 'Batal',
} as const;

export const NOTIF = {
  title: 'Notifikasi',
  subtitle: 'Kabar terbaru tentang belajarmu.',
  empty: 'Belum ada notifikasi. Yuk mulai belajar!',
  markAll: 'Tandai semua dibaca',
  unread: 'Baru',
  joinClass: { title: 'Gabung ke kelasmu', body: 'Masukkan kode kelas dari gurumu agar progresmu terlihat oleh guru.' },
  inClass: (name: string, teacher: string) => ({
    title: `Kamu tergabung di kelas ${name}`,
    body: `Gurumu: ${teacher}.`,
  }),
  moduleOpen: (code: string, title: string) => ({ title: `Modul ${code} siap dipelajari`, body: title }),
  moduleDone: (code: string, score: number, stars: number) => ({
    title: `Hebat! Modul ${code} selesai`,
    body: `Skor terbaik ${score} · ${stars} bintang.`,
  }),
  levelOpen: (title: string) => ({ title: `Latihan ${title} terbuka`, body: 'Uji pemahamanmu di level ini.' }),
  levelDone: (title: string, score: number) => ({ title: `Latihan ${title} selesai`, body: `Skor terbaik ${score}.` }),
  synaOn: { title: 'Syna siap membantu', body: 'Bingung dengan materi? Tanyakan ke Syna di menu bawah.' },
  synaOff: { title: 'Syna dimatikan gurumu', body: 'Untuk sementara Syna tidak bisa dipakai di kelasmu.' },
} as const;

export const DISPLAY = {
  title: 'Tampilan',
  subtitle: 'Atur tampilan agar nyaman di matamu.',
  textSize: 'Ukuran teks',
  textSizeHint: 'Teks besar lebih mudah dibaca di layar kecil.',
  sizes: { normal: 'Normal', large: 'Besar' },
  preview: 'Contoh: Titik A(3, −2) ada di kuadran IV.',
  motion: 'Kurangi animasi',
  motionHint: 'Maskot, perpindahan halaman, dan efek gerak dihentikan.',
  motionSystem: 'Perangkatmu sudah meminta animasi dikurangi, jadi animasi selalu dikurangi.',
  glass: 'Efek kaca',
  glassHint: 'Mode Ringan tanpa efek buram: lebih lancar dan hemat baterai di HP lama.',
  glassModes: { full: 'Penuh', lite: 'Ringan' },
  saved: 'Pengaturan tampilan tersimpan di perangkat ini.',
} as const;

export const ABOUT = {
  title: 'Tentang Kartesia',
  subtitle: 'Teman belajar Koordinat Kartesius.',
  intro:
    'Kartesia adalah aplikasi belajar Koordinat Kartesius untuk siswa SMP kelas VIII (Kurikulum Merdeka, Fase D). Materinya dipecah menjadi langkah kecil agar mudah dipahami.',
  featuresTitle: 'Yang bisa kamu lakukan',
  features: [
    'Belajar modul selangkah demi selangkah: contoh, contoh bertahap, lalu latihan mandiri.',
    'Latihan Soal level Mudah, Sedang, dan Sulit dengan petunjuk dan pembahasan.',
    'Eksplor bidang Kartesius dan latih literasi grafik.',
    'Ubah soal cerita menjadi model matematika di Pemodel Bebas.',
    'Bertanya materi ke Syna, teman belajar AI.',
  ],
  principlesTitle: 'Dirancang agar tidak bikin pusing',
  principles:
    'Satu layar membahas satu konsep. Warna dipakai konsisten: sumbu X biru, sumbu Y merah, titik aktif oranye. Tidak ada pengatur waktu saat mengerjakan soal.',
  privacyTitle: 'Privasi',
  privacy:
    'Kartesia hanya menyimpan data seperlunya: nama tampilan, username, dan kelas. Syna hanya menerima teks pertanyaanmu, tanpa nama atau identitasmu. Penilaian latihan dilakukan aplikasi, bukan AI.',
  version: (v: string) => `Versi ${v}`,
} as const;
