/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Lavender → deep purple (warna utama antarmuka)
        brand: {
          50: '#F5F2FE',
          100: '#EBE5FC',
          200: '#D9CFF8',
          300: '#BFAFF2',
          400: '#A08CEA',
          500: '#7F68DC',
          600: '#6650C9',
          700: '#5440AE',
          800: '#3F2F87',
          900: '#2D2163',
        },
        // Aksi utama (tombol): deep purple
        accent: { 400: '#8F7BE5', 500: '#5B45C2', 600: '#4A36A8' },
        backdrop: '#F4F0FC',
        ok: { 50: '#EEF9F2', 500: '#2FA866', 700: '#1E7A4A' },
        bad: { 50: '#FDF1F4', 500: '#E0577A', 700: '#B2385A' },
        // Warna bermakna bidang Kartesius — TIDAK diubah (CLAUDE.md §6 signaling)
        axisx: '#2563EB',
        axisy: '#DC2626',
        point: '#F97316',
        line: '#16A34A',
        ink: { DEFAULT: '#251E3E', muted: '#6B6585', soft: '#A19CB8' },
        hl: '#FBEFB3',
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '22px' },
      boxShadow: {
        card: '0 10px 32px -16px rgba(63, 47, 135, 0.22)',
        soft: '0 4px 16px -8px rgba(63, 47, 135, 0.18)',
      },
    },
  },
  plugins: [],
};
