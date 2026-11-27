import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Keyboard, Minus, Plus } from 'lucide-react';
import { Icon } from '../../components/ui/Icons';
import { useId, useMemo, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import NumberField from '../../components/ui/NumberField';
import { coordText, lineRelation, regionLabel, regionOf } from '../../lib/math/coords';
import type { XY } from '../../lib/math/models/types';
import {
  ZOOMS,
  frameSize,
  homeView,
  inFrame,
  panBy,
  snapToGrid,
  toSvg,
  toWorld,
  viewBoxOf,
  zoomStep,
} from '../../lib/math/viewport';
import type { Frame, View } from '../../lib/math/viewport';
import type { Display, Quadrant } from '../../lib/types';

/**
 * Bidang Kartesius interaktif (SVG).
 * - Titik disimpan dalam koordinat dunia; ketukan dikonversi lewat matriks layar SVG (getScreenCTM),
 *   jadi posisi tetap tepat di HP/laptop, saat layar diubah ukurannya, maupun saat diperbesar.
 * - Warna bermakna (CLAUDE.md §6): sumbu X biru, sumbu Y merah, titik siswa oranye, garis/bangun jawaban hijau.
 */
export interface CartesianCanvasProps {
  xRange?: [number, number];
  yRange?: [number, number];
  display?: Display;
  /** Tampilkan koordinat di samping titik statis (materi). Matikan untuk soal "baca titik". */
  showDisplayCoords?: boolean;
  userPoints?: XY[];
  onUserPointsChange?: (pts: XY[]) => void;
  /** 0 = tidak bisa menaruh titik. */
  maxPoints?: number;
  /** Label titik siswa sesuai urutan, mis. ["A", "B", "C"]. */
  pointLabels?: string[];
  /** Gambar garis melalui dua titik siswa. */
  userLine?: boolean;
  /** Hubungkan titik-titik siswa menjadi bangun datar (berurutan, tertutup). */
  userPolygon?: boolean;
  /** Urutan label pembentuk bangun dari gabungan titik diberikan + titik siswa, mis. ["A","B","C","D"]. */
  polygonOrder?: string[];
  onTapQuadrant?: (q: Quadrant) => void;
  selectedQuadrant?: Quadrant | null;
  /** Mode memilih salah satu titik yang diberikan (mis. "ketuk titik yang salah"). */
  onSelectGiven?: (label: string) => void;
  selectedGiven?: string | null;
  /** Titik jawaban benar (hijau), ditampilkan setelah pembahasan. */
  answerPoints?: XY[];
  ariaLabel?: string;
  showControls?: boolean;
  showQuadrantLabels?: boolean;
  /** Kolom isian X dan Y sebagai alternatif mengetuk. */
  showCoordInput?: boolean;
  /** Tombol perbesar/perkecil. */
  zoomable?: boolean;
}

const ARROW_COLORS = { x: '#2563EB', y: '#DC2626', other: '#6B7190' } as const;
const TAP_SLOP_PX = 8;

export default function CartesianCanvas({
  xRange = [-8, 8],
  yRange = [-8, 8],
  display,
  showDisplayCoords = true,
  userPoints = [],
  onUserPointsChange,
  maxPoints = 0,
  pointLabels,
  userLine = false,
  userPolygon = false,
  polygonOrder,
  onTapQuadrant,
  selectedQuadrant,
  onSelectGiven,
  selectedGiven,
  answerPoints,
  ariaLabel,
  showControls = true,
  showQuadrantLabels = true,
  showCoordInput = true,
  zoomable = true,
}: CartesianCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/:/g, '');
  const frame: Frame = useMemo(
    () => ({ xmin: xRange[0], xmax: xRange[1], ymin: yRange[0], ymax: yRange[1] }),
    [xRange, yRange],
  );
  const { xmin, xmax, ymin, ymax } = frame;
  const { W, H } = frameSize(frame);
  const [view, setView] = useState<View>(() => homeView(frame));
  const [selected, setSelected] = useState<number>(userPoints.length - 1);
  const [typed, setTyped] = useState<[number | null, number | null]>([null, null]);
  const [typeOpen, setTypeOpen] = useState(false);
  const [typeMsg, setTypeMsg] = useState<string | null>(null);

  /** Gestur aktif: seret titik, geser tampilan, atau ketuk yang belum diputuskan. */
  const gesture = useRef<
    | { kind: 'drag'; idx: number }
    | { kind: 'pending'; x: number; y: number; world: [number, number]; start: View; id: number }
    | { kind: 'pan'; x: number; y: number; start: View }
    | null
  >(null);

  const interactive = maxPoints > 0 && !!onUserPointsChange;
  const box = viewBoxOf(frame, view);
  const zoomed = view.zoom > 1;
  // Ukuran teks dikompensasi agar tidak membesar berlebihan saat diperbesar.
  const fs = (n: number) => n / Math.sqrt(view.zoom);
  const clampI = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const tx = (x: number) => toSvg(frame, x, 0)[0];
  const ty = (y: number) => toSvg(frame, 0, y)[1];
  const labelOf = (i: number) => pointLabels?.[i] ?? '';

  function eventToWorld(e: { clientX: number; clientY: number }): [number, number] | null {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return toWorld(frame, p.x, p.y);
  }

  function nearestGiven(w: [number, number]): string | null {
    let best: { label: string; d: number } | null = null;
    for (const p of display?.points ?? []) {
      const d = Math.hypot(p.x - w[0], p.y - w[1]);
      if (p.label && d < 0.8 && (!best || d < best.d)) best = { label: p.label, d };
    }
    return best?.label ?? null;
  }

  /** Taruh titik baru (atau pindahkan titik terpilih bila jumlah maksimum tercapai). */
  function placeAt(s: XY): number | null {
    if (!interactive) return null;
    let next = [...userPoints];
    let idx: number;
    if (userPoints.length < maxPoints) {
      next = [...userPoints, s];
      idx = next.length - 1;
    } else {
      idx = maxPoints === 1 ? 0 : clampI(selected, 0, userPoints.length - 1);
      next[idx] = s;
    }
    setSelected(idx);
    onUserPointsChange?.(next);
    return idx;
  }

  function onPointerDown(e: RPointerEvent<SVGSVGElement>) {
    const w = eventToWorld(e);
    if (!w) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (onTapQuadrant && !zoomed) {
      if (Math.abs(w[0]) < 0.3 || Math.abs(w[1]) < 0.3) return;
      onTapQuadrant(w[0] > 0 ? (w[1] > 0 ? 'I' : 'IV') : w[1] > 0 ? 'II' : 'III');
      return;
    }
    if (interactive) {
      const near = userPoints.findIndex((p) => Math.hypot(p[0] - w[0], p[1] - w[1]) < 0.7);
      if (near >= 0) {
        setSelected(near);
        gesture.current = { kind: 'drag', idx: near };
        return;
      }
      if (!zoomed) {
        // Tampilan penuh: titik langsung muncul dan bisa langsung diseret.
        const idx = placeAt(snapToGrid(frame, w));
        if (idx !== null) gesture.current = { kind: 'drag', idx };
        return;
      }
    }
    // Diperbesar / mode pilih: ketuk = aksi, seret = geser tampilan.
    gesture.current = { kind: 'pending', x: e.clientX, y: e.clientY, world: w, start: view, id: e.pointerId };
  }

  function onPointerMove(e: RPointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'drag') {
      if (!interactive) return;
      const w = eventToWorld(e);
      if (!w) return;
      const s = snapToGrid(frame, w);
      const cur = userPoints[g.idx];
      if (cur && cur[0] === s[0] && cur[1] === s[1]) return;
      const next = [...userPoints];
      next[g.idx] = s;
      onUserPointsChange?.(next);
      return;
    }
    const startX = g.x;
    const startY = g.y;
    if (g.kind === 'pending' && Math.hypot(e.clientX - startX, e.clientY - startY) > TAP_SLOP_PX && zoomed) {
      gesture.current = { kind: 'pan', x: startX, y: startY, start: g.start };
    }
    const cur = gesture.current;
    if (cur?.kind === 'pan') {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const startBox = viewBoxOf(frame, cur.start);
      setView(panBy(frame, cur.start, e.clientX - cur.x, e.clientY - cur.y, startBox, rect.width, rect.height));
    }
  }

  function onPointerUp() {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.kind !== 'pending') return;
    // Ketukan (bukan geser)
    if (onTapQuadrant) {
      const [x, y] = g.world;
      if (Math.abs(x) >= 0.3 && Math.abs(y) >= 0.3) onTapQuadrant(x > 0 ? (y > 0 ? 'I' : 'IV') : y > 0 ? 'II' : 'III');
      return;
    }
    if (onSelectGiven) {
      const label = nearestGiven(g.world);
      if (label) onSelectGiven(label);
      return;
    }
    if (interactive) placeAt(snapToGrid(frame, g.world));
  }

  function nudge(dx: number, dy: number) {
    if (!interactive || userPoints.length === 0) return;
    const i = clampI(selected, 0, userPoints.length - 1);
    const next = [...userPoints];
    next[i] = [clampI(next[i][0] + dx, xmin, xmax), clampI(next[i][1] + dy, ymin, ymax)];
    onUserPointsChange?.(next);
  }

  function removeSelected() {
    if (!interactive || userPoints.length === 0) return;
    const i = clampI(selected, 0, userPoints.length - 1);
    onUserPointsChange?.(userPoints.filter((_, j) => j !== i));
    setSelected(Math.min(i, userPoints.length - 2));
  }

  function placeTyped() {
    const [x, y] = typed;
    if (x === null || y === null || !Number.isInteger(x) || !Number.isInteger(y)) {
      setTypeMsg('Isi x dan y dengan bilangan bulat.');
      return;
    }
    if (!inFrame(frame, x, y)) {
      setTypeMsg(`Koordinat harus di antara ${xmin} dan ${xmax}.`.replace(/-/g, '−'));
      return;
    }
    setTypeMsg(null);
    placeAt([x, y]);
    setTyped([null, null]);
  }

  function zoom(dir: 1 | -1) {
    const focus = interactive && userPoints.length ? userPoints[clampI(selected, 0, userPoints.length - 1)] : undefined;
    setView((v) => zoomStep(frame, v, dir, focus));
  }

  // ------------------------------------------------------------ gambar

  const xs: number[] = [];
  for (let x = xmin; x <= xmax; x++) xs.push(x);
  const ys: number[] = [];
  for (let y = ymin; y <= ymax; y++) ys.push(y);
  const step = xmax - xmin > 16 && !zoomed ? 2 : 1;

  const quadRect = (q: Quadrant) => {
    const left = q === 'I' || q === 'IV' ? tx(0) : 0;
    const right = q === 'I' || q === 'IV' ? W : tx(0);
    const top = q === 'I' || q === 'II' ? 0 : ty(0);
    const bottom = q === 'I' || q === 'II' ? ty(0) : H;
    return { x: left, y: top, width: right - left, height: bottom - top };
  };

  const infiniteLine = (a: XY, b: XY) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const k = 100 / len;
    return { x1: tx(a[0] - dx * k), y1: ty(a[1] - dy * k), x2: tx(a[0] + dx * k), y2: ty(a[1] + dy * k) };
  };

  const labelPos = (x: number, y: number) => {
    const px = tx(x);
    const py = ty(y);
    const right = px < box.x + box.w - 120 / Math.sqrt(view.zoom);
    const up = py > box.y + 40 / Math.sqrt(view.zoom);
    const off = 12 / Math.sqrt(view.zoom);
    return {
      x: px + (right ? off : -off),
      y: py + (up ? -off : off * 2),
      anchor: (right ? 'start' : 'end') as 'start' | 'end',
    };
  };

  // Bangun dari gabungan titik diberikan + titik siswa
  const polygonPts: XY[] | null = useMemo(() => {
    if (polygonOrder) {
      const byLabel = new Map<string, XY>();
      display?.points?.forEach((p) => p.label && byLabel.set(p.label, [p.x, p.y]));
      userPoints.forEach((p, i) => pointLabels?.[i] && byLabel.set(pointLabels[i], p));
      const pts = polygonOrder.map((l) => byLabel.get(l)).filter((p): p is XY => !!p);
      return pts.length >= 2 ? pts : null;
    }
    if (userPolygon && userPoints.length >= 2) return userPoints;
    return null;
  }, [polygonOrder, userPolygon, display?.points, userPoints, pointLabels]);
  const polygonClosed = !!polygonPts && polygonPts.length === (polygonOrder?.length ?? (userPolygon ? maxPoints : 0));

  const userLineOn = userLine && userPoints.length === 2;
  const sel = clampI(selected, 0, Math.max(0, userPoints.length - 1));
  const selPt = userPoints[sel];
  const regionText =
    interactive && userPoints.length > 0
      ? userPoints.map((p, i) => `${labelOf(i)} ${coordText(p[0], p[1])} ${regionLabel(regionOf(p[0], p[1]))}`.trim()).join('; ')
      : '';
  const quadrantLabelPos: Record<Quadrant, [number, number]> = {
    I: [(tx(0) + W) / 2, ty(0) / 2],
    II: [tx(0) / 2, ty(0) / 2],
    III: [tx(0) / 2, (ty(0) + H) / 2],
    IV: [(tx(0) + W) / 2, (ty(0) + H) / 2],
  };
  const showQuadLabels = showQuadrantLabels && xmin < 0 && xmax > 0 && ymin < 0 && ymax > 0;

  return (
    <div className="w-full select-none">
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-auto w-full touch-none rounded-2xl bg-white"
          style={{ aspectRatio: `${W} / ${H}`, cursor: interactive || onTapQuadrant || onSelectGiven ? 'pointer' : zoomed ? 'grab' : 'default' }}
          role="img"
          aria-label={ariaLabel ?? (regionText ? `Bidang Kartesius. Titikmu: ${regionText}` : 'Bidang Kartesius')}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (gesture.current = null)}
        >
          <defs>
            {Object.entries(ARROW_COLORS).map(([k, c]) => (
              <marker key={k} id={`${uid}-ah-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={c} />
              </marker>
            ))}
            <clipPath id={`${uid}-clip`}>
              <rect x={0} y={0} width={W} height={H} />
            </clipPath>
          </defs>

          {(display?.quadrant || selectedQuadrant) && (
            <rect {...quadRect((selectedQuadrant ?? display?.quadrant) as Quadrant)} fill="#6650C9" opacity={0.12} />
          )}

          {showQuadLabels &&
            (Object.keys(quadrantLabelPos) as Quadrant[]).map((q) => (
              <text
                key={q}
                x={quadrantLabelPos[q][0]}
                y={quadrantLabelPos[q][1]}
                fontSize={fs(30)}
                fontWeight={700}
                fill="#6650C9"
                opacity={0.13}
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
              >
                {q}
              </text>
            ))}

          {/* grid: jarak 1 satuan */}
          {xs.map((x) => (
            <line key={`gx${x}`} x1={tx(x)} y1={0} x2={tx(x)} y2={H} stroke="#E5E7F0" strokeWidth={1.5} />
          ))}
          {ys.map((y) => (
            <line key={`gy${y}`} x1={0} y1={ty(y)} x2={W} y2={ty(y)} stroke="#E5E7F0" strokeWidth={1.5} />
          ))}

          {/* sumbu */}
          <line x1={4} y1={ty(0)} x2={W - 4} y2={ty(0)} stroke="#2563EB" strokeWidth={3} markerEnd={`url(#${uid}-ah-x)`} markerStart={`url(#${uid}-ah-x)`} />
          <line x1={tx(0)} y1={H - 4} x2={tx(0)} y2={4} stroke="#DC2626" strokeWidth={3} markerEnd={`url(#${uid}-ah-y)`} markerStart={`url(#${uid}-ah-y)`} />
          <text x={W - 14} y={ty(0) - 10} fill="#2563EB" fontSize={20} fontWeight={700} textAnchor="end">x</text>
          <text x={tx(0) + 10} y={20} fill="#DC2626" fontSize={20} fontWeight={700}>y</text>
          {xs
            .filter((x) => x !== 0 && x % step === 0 && x !== xmax)
            .map((x) => (
              <text key={`lx${x}`} x={tx(x)} y={ty(0) + fs(20)} fontSize={fs(14)} fill="#6B7190" textAnchor="middle">
                {x < 0 ? `−${-x}` : x}
              </text>
            ))}
          {ys
            .filter((y) => y !== 0 && y % step === 0 && y !== ymax)
            .map((y) => (
              <text key={`ly${y}`} x={tx(0) - fs(8)} y={ty(y) + fs(5)} fontSize={fs(14)} fill="#6B7190" textAnchor="end">
                {y < 0 ? `−${-y}` : y}
              </text>
            ))}
          <text x={tx(0) - fs(8)} y={ty(0) + fs(20)} fontSize={fs(14)} fill="#6B7190" textAnchor="end">
            O
          </text>

          <g clipPath={`url(#${uid}-clip)`}>
            {display?.polygon && (
              <polygon
                points={display.polygon.map(([x, y]) => `${tx(x)},${ty(y)}`).join(' ')}
                fill="#16A34A"
                fillOpacity={0.15}
                stroke="#16A34A"
                strokeWidth={3}
              />
            )}
            {polygonPts &&
              (polygonClosed ? (
                <polygon
                  points={polygonPts.map(([x, y]) => `${tx(x)},${ty(y)}`).join(' ')}
                  fill="#16A34A"
                  fillOpacity={0.12}
                  stroke="#16A34A"
                  strokeWidth={3}
                />
              ) : (
                <polyline
                  points={polygonPts.map(([x, y]) => `${tx(x)},${ty(y)}`).join(' ')}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth={3}
                  strokeDasharray="8 6"
                />
              ))}
            {display?.lines?.map((l, i) => <line key={`l${i}`} {...infiniteLine(l.a, l.b)} stroke="#16A34A" strokeWidth={3} />)}
            {display?.hline !== undefined && (
              <line x1={0} y1={ty(display.hline)} x2={W} y2={ty(display.hline)} stroke="#16A34A" strokeWidth={3} strokeDasharray="10 6" />
            )}
            {display?.vline !== undefined && (
              <line x1={tx(display.vline)} y1={0} x2={tx(display.vline)} y2={H} stroke="#16A34A" strokeWidth={3} strokeDasharray="10 6" />
            )}
            {userLineOn && <line {...infiniteLine(userPoints[0], userPoints[1])} stroke="#16A34A" strokeWidth={3} />}
            {display?.arrows?.map((a, i) => {
              const kind = a.from[1] === a.to[1] ? 'x' : a.from[0] === a.to[0] ? 'y' : 'other';
              const len = Math.abs(kind === 'x' ? a.to[0] - a.from[0] : a.to[1] - a.from[1]);
              const mx = (tx(a.from[0]) + tx(a.to[0])) / 2;
              const my = (ty(a.from[1]) + ty(a.to[1])) / 2;
              return (
                <g key={`a${i}`}>
                  <line x1={tx(a.from[0])} y1={ty(a.from[1])} x2={tx(a.to[0])} y2={ty(a.to[1])} stroke={ARROW_COLORS[kind]} strokeWidth={4} markerEnd={`url(#${uid}-ah-${kind})`} />
                  {kind !== 'other' && len > 0 && (
                    <text
                      x={mx + (kind === 'y' ? 10 : 0)}
                      y={my + (kind === 'x' ? -10 : 5)}
                      fontSize={fs(16)}
                      fontWeight={700}
                      fill={ARROW_COLORS[kind]}
                      textAnchor={kind === 'y' ? 'start' : 'middle'}
                    >
                      {len}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {display?.points?.map((p, i) => {
            const lp = labelPos(p.x, p.y);
            const text = [p.label, showDisplayCoords ? coordText(p.x, p.y) : ''].filter(Boolean).join(' ');
            const isSel = !!onSelectGiven && selectedGiven === p.label;
            return (
              <g key={`p${i}`}>
                {onSelectGiven && <circle cx={tx(p.x)} cy={ty(p.y)} r={18} fill={isSel ? '#A08CEA' : '#6650C9'} opacity={isSel ? 0.3 : 0.08} />}
                <circle cx={tx(p.x)} cy={ty(p.y)} r={8} fill={isSel ? '#5440AE' : '#475569'} />
                {text && (
                  <text x={lp.x} y={lp.y} fontSize={fs(16)} fontWeight={600} fill="#1E2340" textAnchor={lp.anchor} paintOrder="stroke" stroke="#fff" strokeWidth={4}>
                    {text}
                  </text>
                )}
              </g>
            );
          })}

          {answerPoints?.map((p, i) => (
            <circle key={`ans${i}`} cx={tx(p[0])} cy={ty(p[1])} r={11} fill="none" stroke="#16A34A" strokeWidth={4} />
          ))}

          {userPoints.map((p, i) => {
            const lp = labelPos(p[0], p[1]);
            const active = interactive && i === sel;
            const label = labelOf(i);
            return (
              <g key={`u${i}`}>
                {active && <circle cx={tx(p[0])} cy={ty(p[1])} r={16} fill="#F97316" opacity={0.2} />}
                <circle cx={tx(p[0])} cy={ty(p[1])} r={9} fill="#F97316" stroke="#fff" strokeWidth={2} />
                <text x={lp.x} y={lp.y} fontSize={fs(17)} fontWeight={700} fill="#C2410C" textAnchor={lp.anchor} paintOrder="stroke" stroke="#fff" strokeWidth={4}>
                  {label ? `${label} ` : ''}
                  {coordText(p[0], p[1])}
                </text>
              </g>
            );
          })}
        </svg>

        {zoomable && (
          <div className="absolute right-2 top-2 flex flex-col gap-1" aria-label="Perbesar atau perkecil">
            <button
              type="button"
              aria-label="Perbesar"
              onClick={() => zoom(1)}
              disabled={view.zoom >= ZOOMS[ZOOMS.length - 1]}
              className="flex h-9 w-9 items-center justify-center rounded-xl glass-soft text-brand-700 disabled:opacity-40"
            >
              <Icon as={Plus} size={18} />
            </button>
            <button
              type="button"
              aria-label="Perkecil"
              onClick={() => zoom(-1)}
              disabled={!zoomed}
              className="flex h-9 w-9 items-center justify-center rounded-xl glass-soft text-brand-700 disabled:opacity-40"
            >
              <Icon as={Minus} size={18} />
            </button>
            {zoomed && (
              <span className="rounded-lg bg-white/95 px-1 text-center text-[10px] font-semibold text-brand-700 shadow">{view.zoom}×</span>
            )}
          </div>
        )}
      </div>
      {zoomed && <p className="mt-1 text-center text-[11px] text-ink-muted">Geser bidang dengan jari/mouse untuk melihat bagian lain.</p>}

      {interactive && showControls && (
        <div className="mt-2 space-y-2">
          <p className="min-h-[1rem] text-xs text-ink-muted" aria-live="polite">
            {userPoints.length === 0
              ? maxPoints > 1
                ? `Ketuk bidang untuk menaruh titik${pointLabels ? ` ${pointLabels.slice(0, maxPoints).join(', ')}` : ''} (maks. ${maxPoints}).`
                : 'Ketuk bidang untuk menaruh titik.'
              : userLineOn
                ? lineRelation(userPoints[0], userPoints[1])
                : `Titik ${labelOf(sel)} ${coordText(selPt[0], selPt[1])} ${regionLabel(regionOf(selPt[0], selPt[1]))}`.replace('  ', ' ') +
                  (maxPoints > 1 ? ` · ${userPoints.length}/${maxPoints} titik` : '')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1" aria-label="Geser titik terpilih">
              {(
                [
                  [ChevronLeft, -1, 0, 'Geser kiri'],
                  [ChevronUp, 0, 1, 'Geser atas'],
                  [ChevronDown, 0, -1, 'Geser bawah'],
                  [ChevronRight, 1, 0, 'Geser kanan'],
                ] as const
              ).map(([icon, dx, dy, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  disabled={userPoints.length === 0}
                  onClick={() => nudge(dx, dy)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl glass-soft text-brand-700 transition active:scale-95 disabled:opacity-40"
                >
                  <Icon as={icon} size={20} />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={removeSelected}
                disabled={userPoints.length === 0}
                className="h-11 rounded-xl bg-bad-50 px-3 text-sm font-semibold text-bad-700 disabled:opacity-40"
              >
                Hapus titik
              </button>
              {maxPoints > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onUserPointsChange?.([]);
                    setSelected(-1);
                  }}
                  disabled={userPoints.length === 0}
                  className="h-11 rounded-xl px-2 text-sm font-semibold text-bad-700 disabled:opacity-40"
                >
                  Hapus semua
                </button>
              )}
            </div>
          </div>
          {maxPoints > 1 && userPoints.length > 1 && (
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Pilih titik yang akan diubah">
              {userPoints.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={i === sel}
                  onClick={() => setSelected(i)}
                  className={`min-h-[36px] rounded-full border-2 px-3 text-xs font-semibold ${
                    i === sel ? 'border-point bg-orange-50 text-orange-700' : 'border-brand-100 text-ink-muted'
                  }`}
                >
                  {labelOf(i) || `#${i + 1}`} {coordText(p[0], p[1])}
                </button>
              ))}
            </div>
          )}
          {showCoordInput && (
            <div className="rounded-2xl bg-brand-50/60 p-3">
              <button type="button" onClick={() => setTypeOpen((v) => !v)} className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700" aria-expanded={typeOpen}>
                <Icon as={Keyboard} size={16} /> Atau ketik koordinat <Icon as={typeOpen ? ChevronUp : ChevronDown} size={16} />
              </button>
              {typeOpen && (
                <div className="mt-2 flex flex-wrap items-center gap-1 text-lg font-semibold">
                  (
                  <NumberField label="koordinat x" value={typed[0]} onChange={(x) => setTyped([x, typed[1]])} width="w-14" />
                  ,
                  <NumberField label="koordinat y" value={typed[1]} onChange={(y) => setTyped([typed[0], y])} width="w-14" />)
                  <button
                    type="button"
                    onClick={placeTyped}
                    className="ml-1 h-11 glass-btn rounded-xl px-3 text-sm font-semibold"
                  >
                    {userPoints.length < maxPoints ? `Taruh${pointLabels?.[userPoints.length] ? ` ${pointLabels[userPoints.length]}` : ''}` : `Pindahkan ${labelOf(sel) || 'titik'}`}
                  </button>
                  {typeMsg && <span className="w-full text-xs font-normal text-bad-700">{typeMsg}</span>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
