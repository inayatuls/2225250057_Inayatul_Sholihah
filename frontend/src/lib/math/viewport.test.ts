import { describe, expect, it } from 'vitest';
import { UNIT, clampView, frameSize, homeView, panBy, snapToGrid, toSvg, toWorld, viewBoxOf, zoomStep } from './viewport';

const F = { xmin: -8, xmax: 8, ymin: -8, ymax: 8 };

describe('konversi koordinat dunia ↔ SVG', () => {
  it('titik asal berada tepat di tengah bidang', () => {
    const { W, H } = frameSize(F);
    expect(toSvg(F, 0, 0)).toEqual([W / 2, H / 2]);
  });

  it('kebalikan persis untuk semua titik grid', () => {
    for (let x = -8; x <= 8; x++)
      for (let y = -8; y <= 8; y++) {
        const [sx, sy] = toSvg(F, x, y);
        expect(toWorld(F, sx, sy)).toEqual([x, y]);
      }
  });

  it('y positif digambar lebih ke atas (sy lebih kecil)', () => {
    expect(toSvg(F, 0, 3)[1]).toBeLessThan(toSvg(F, 0, 0)[1]);
    expect(toSvg(F, 3, 0)[0]).toBeGreaterThan(toSvg(F, 0, 0)[0]);
  });
});

describe('snap ke grid', () => {
  it('membulatkan ke titik terdekat', () => {
    expect(snapToGrid(F, [2.4, -3.6])).toEqual([2, -4]);
    expect(snapToGrid(F, [-0.49, 0.51])).toEqual([0, 1]);
  });
  it('tidak keluar dari bidang', () => {
    expect(snapToGrid(F, [12, -15])).toEqual([8, -8]);
  });
  it('ketukan sedikit meleset tetap menghasilkan titik yang sama di semua zoom', () => {
    for (const zoom of [1, 1.5, 2, 3]) {
      const v = clampView(F, { cx: 3, cy: -2, zoom });
      const b = viewBoxOf(F, v);
      // simulasikan layar 360 px dan 1280 px: koordinat SVG tidak bergantung ukuran layar
      for (const rectW of [360, 1280]) {
        const scale = b.w / rectW;
        const [sx, sy] = toSvg(F, 3, -2);
        const tapSvg: [number, number] = [sx + 6 * scale, sy - 5 * scale]; // meleset 6 px & 5 px
        expect(snapToGrid(F, toWorld(F, ...tapSvg))).toEqual([3, -2]);
      }
    }
  });
});

describe('zoom dan geser tampilan', () => {
  it('zoom 1 menampilkan seluruh bidang', () => {
    const { W, H } = frameSize(F);
    expect(viewBoxOf(F, homeView(F))).toEqual({ x: 0, y: 0, w: W, h: H });
  });

  it('zoom berpusat pada titik fokus dan tetap di dalam bidang', () => {
    const v = zoomStep(F, homeView(F), 1, [2, 2]);
    expect(v.zoom).toBe(1.5);
    const b = viewBoxOf(F, v);
    const [sx, sy] = toSvg(F, 2, 2);
    expect(sx).toBeCloseTo(b.x + b.w / 2);
    expect(sy).toBeCloseTo(b.y + b.h / 2);
  });

  it('zoom di tepi bidang dibatasi', () => {
    const v = zoomStep(F, { cx: 8, cy: 8, zoom: 1.5 }, 1, [8, 8]);
    const b = viewBoxOf(F, v);
    const { W } = frameSize(F);
    expect(b.x + b.w).toBeCloseTo(W);
    expect(b.y).toBeCloseTo(0);
  });

  it('zoom keluar kembali ke tampilan penuh', () => {
    const v = zoomStep(F, { cx: 3, cy: 3, zoom: 1.5 }, -1);
    expect(v).toEqual(homeView(F));
  });

  it('geser ke kanan memindahkan pusat ke kiri (seperti peta)', () => {
    const start = { cx: 0, cy: 0, zoom: 2 };
    const b = viewBoxOf(F, start);
    const rectW = 340;
    const v = panBy(F, start, rectW / 4, 0, b, rectW, rectW);
    // 1/4 lebar layar = 1/4 lebar viewBox = (17 satuan / 2) / 4
    expect(v.cx).toBeCloseTo(-((17 / 2) / 4));
    expect(v.cy).toBeCloseTo(0);
    expect(UNIT).toBe(40);
  });
});
