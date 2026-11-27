import { describe, expect, it } from 'vitest';
import { centerSquare, checkPhotoFile } from './photo';

describe('checkPhotoFile', () => {
  it('menerima JPG, PNG, WebP', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(checkPhotoFile({ type, size: 2000 })).toBeNull();
  });
  it('menolak jenis lain, berkas kosong, dan berkas terlalu besar', () => {
    expect(checkPhotoFile({ type: 'image/svg+xml', size: 100 })).toContain('JPG, PNG, atau WebP');
    expect(checkPhotoFile({ type: 'application/pdf', size: 100 })).toContain('JPG, PNG, atau WebP');
    expect(checkPhotoFile({ type: 'image/png', size: 0 })).toContain('kosong');
    expect(checkPhotoFile({ type: 'image/jpeg', size: 11 * 1024 * 1024 })).toContain('maksimal 10 MB');
  });
});

describe('centerSquare', () => {
  it('memotong bagian tengah', () => {
    expect(centerSquare(400, 300)).toEqual({ sx: 50, sy: 0, side: 300 });
    expect(centerSquare(300, 500)).toEqual({ sx: 0, sy: 100, side: 300 });
    expect(centerSquare(256, 256)).toEqual({ sx: 0, sy: 0, side: 256 });
  });
});
