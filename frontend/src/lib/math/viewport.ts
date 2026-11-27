/**
 * Konversi koordinat bidang Kartesius ↔ koordinat SVG, snap, zoom, dan geser tampilan.
 * Fungsi murni: titik disimpan dalam koordinat DUNIA (x, y), sehingga posisinya tidak berubah
 * walau ukuran layar atau tingkat zoom berubah. Ukuran layar hanya memengaruhi skala tampilan SVG.
 */
import type { XY } from './models/types';

/** 1 satuan = 40 unit viewBox. */
export const UNIT = 40;
export const ZOOMS = [1, 1.5, 2, 3] as const;

export interface Frame {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
}

export interface View {
  cx: number;
  cy: number;
  zoom: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function frameSize(f: Frame): { W: number; H: number } {
  return { W: (f.xmax - f.xmin + 1) * UNIT, H: (f.ymax - f.ymin + 1) * UNIT };
}

/** Dunia → SVG. Sumbu y dibalik (ke atas = positif). */
export function toSvg(f: Frame, x: number, y: number): [number, number] {
  return [(x - f.xmin + 0.5) * UNIT, (f.ymax - y + 0.5) * UNIT];
}

/** SVG → dunia (kebalikan persis dari toSvg). */
export function toWorld(f: Frame, sx: number, sy: number): [number, number] {
  return [sx / UNIT - 0.5 + f.xmin, f.ymax - (sy / UNIT - 0.5)];
}

/** Bulatkan ke titik grid terdekat dan batasi di dalam bidang. */
export function snapToGrid(f: Frame, w: [number, number]): XY {
  // "+ 0" mengubah −0 menjadi 0
  return [clamp(Math.round(w[0]), f.xmin, f.xmax) + 0, clamp(Math.round(w[1]), f.ymin, f.ymax) + 0];
}

export function inFrame(f: Frame, x: number, y: number): boolean {
  return x >= f.xmin && x <= f.xmax && y >= f.ymin && y <= f.ymax;
}

export function homeView(f: Frame): View {
  return { cx: (f.xmin + f.xmax) / 2, cy: (f.ymin + f.ymax) / 2, zoom: 1 };
}

/** Kotak viewBox untuk tampilan tertentu; selalu berada di dalam bidang. */
export function viewBoxOf(f: Frame, v: View): Box {
  const { W, H } = frameSize(f);
  const w = W / v.zoom;
  const h = H / v.zoom;
  const [sx, sy] = toSvg(f, v.cx, v.cy);
  return { x: clamp(sx - w / 2, 0, W - w), y: clamp(sy - h / 2, 0, H - h), w, h };
}

/** Pusat tampilan yang sudah dibatasi agar tidak keluar dari bidang. */
export function clampView(f: Frame, v: View): View {
  const b = viewBoxOf(f, v);
  const [cx, cy] = toWorld(f, b.x + b.w / 2, b.y + b.h / 2);
  return { cx, cy, zoom: v.zoom };
}

/** Ganti tingkat zoom ke langkah berikut/sebelumnya, berpusat pada titik fokus (dunia). */
export function zoomStep(f: Frame, v: View, dir: 1 | -1, focus?: XY): View {
  const i = ZOOMS.indexOf(v.zoom as (typeof ZOOMS)[number]);
  const next = ZOOMS[clamp((i < 0 ? 0 : i) + dir, 0, ZOOMS.length - 1)];
  if (next === 1) return homeView(f);
  const c = focus ?? [v.cx, v.cy];
  return clampView(f, { cx: c[0], cy: c[1], zoom: next });
}

/**
 * Geser tampilan sejauh pergeseran jari/mouse (dalam piksel layar).
 * pxPerUnitX/Y = lebar/tinggi elemen di layar dibagi lebar/tinggi viewBox.
 */
export function panBy(f: Frame, start: View, dxPx: number, dyPx: number, box: Box, rectW: number, rectH: number): View {
  const dxWorld = (dxPx * (box.w / rectW)) / UNIT;
  const dyWorld = (dyPx * (box.h / rectH)) / UNIT;
  return clampView(f, { cx: start.cx - dxWorld, cy: start.cy + dyWorld, zoom: start.zoom });
}
