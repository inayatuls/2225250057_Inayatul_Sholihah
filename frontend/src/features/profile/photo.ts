/**
 * Menyiapkan foto profil di perangkat sebelum diunggah:
 * validasi jenis & ukuran → potong persegi di tengah → perkecil 256×256 → encode ulang (WebP/JPEG).
 * Encode ulang membuang metadata EXIF (termasuk lokasi GPS) — penting untuk data anak.
 * Server tetap memeriksa ulang isi file (lihat backend/app/services/profile.py).
 */

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_INPUT_BYTES = 10 * 1024 * 1024; // berkas asli dari galeri
export const MAX_UPLOAD_BYTES = 1_000_000; // batas server
export const OUTPUT_SIZE = 256;

/** Validasi awal berkas dari galeri. Mengembalikan pesan kesalahan, atau null bila boleh. */
export function checkPhotoFile(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) return 'Pilih foto berformat JPG, PNG, atau WebP.';
  if (file.size === 0) return 'Berkas foto kosong.';
  if (file.size > MAX_INPUT_BYTES) return 'Ukuran foto terlalu besar (maksimal 10 MB).';
  return null;
}

/** Kotak potong persegi di tengah gambar. */
export function centerSquare(w: number, h: number): { sx: number; sy: number; side: number } {
  const side = Math.min(w, h);
  return { sx: Math.round((w - side) / 2), sy: Math.round((h - side) / 2), side };
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* lanjut ke cara cadangan */
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Foto tidak dapat dibaca. Coba foto lain.');
  }
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function prepareAvatarPhoto(file: File): Promise<Blob> {
  const problem = checkPhotoFile(file);
  if (problem) throw new Error(problem);
  const img = await decode(file);
  try {
    if (img.width < 32 || img.height < 32) throw new Error('Foto terlalu kecil. Pilih foto minimal 32 × 32 piksel.');
    const { sx, sy, side } = centerSquare(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Perangkat tidak dapat memproses foto.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.source, sx, sy, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    // WebP bila didukung; sebagian Safari lama mengembalikan PNG → pakai JPEG
    let blob = await toBlob(canvas, 'image/webp', 0.85);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.88);
    if (!blob) throw new Error('Gagal memproses foto.');
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error('Foto masih terlalu besar setelah diperkecil.');
    return blob;
  } finally {
    img.close();
  }
}
