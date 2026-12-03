import type { ReactNode } from 'react';

/** Sakelar kaca (role="switch"), target sentuh ≥ 48 px. */
export function Switch({
  checked,
  onChange,
  label,
  description,
  icon,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-[52px] w-full items-center gap-3 text-left disabled:opacity-50"
    >
      {icon && (
        <span className="glass-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-700">
          {icon}
        </span>
      )}
      <span className="flex-1">
        <span className="block font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-ink-muted">{description}</span>}
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
          checked
            ? 'border-white/40 bg-gradient-to-br from-brand-500 to-brand-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
            : 'border-white/70 bg-white/50'
        }`}
      >
        <span
          className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_6px_rgba(45,33,99,0.3)] transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
    </button>
  );
}

/** Penggeser volume 0–100 % dengan label teks. */
export function VolumeSlider({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  disabled?: boolean;
}) {
  const pct = Math.round(value * 100);
  return (
    <label className={`flex items-center gap-3 ${disabled ? 'opacity-50' : ''}`}>
      <span className="w-16 shrink-0 text-xs text-ink-muted">Volume</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={`${pct} persen`}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="glass-range flex-1"
      />
      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-brand-700">{pct}%</span>
    </label>
  );
}

/** Pilihan tersegmentasi (mis. Normal / Besar). Target sentuh ≥ 48 px. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="glass-soft grid auto-cols-fr grid-flow-col gap-1 rounded-2xl p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-[48px] rounded-xl px-3 text-sm font-semibold transition ${
            value === o.value ? 'glass-btn' : 'text-ink-muted hover:bg-white/50'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
