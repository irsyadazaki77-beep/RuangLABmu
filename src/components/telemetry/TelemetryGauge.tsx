import React from 'react';
import { motion } from 'motion/react';
import { useShallow } from 'zustand/react/shallow';
import { SPRING_TACTILE } from '../../styles/motionPresets';
import { useUIStore } from '../../stores/useUIStore';
import { getComfortChartPalette } from '../ui/VisualComfortToolbar';

export type TelemetryStatusSeverity = 'nominal' | 'warning' | 'critical';

export interface TelemetryGaugeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  warningThreshold?: number;
  criticalThreshold?: number;
  decimals?: number;
  subtitle?: string;
}

export function resolveGaugeSeverity(
  value: number,
  max: number,
  warningThreshold?: number,
  criticalThreshold?: number
): TelemetryStatusSeverity {
  const crit = criticalThreshold ?? max * 0.88;
  const warn = warningThreshold ?? max * 0.7;
  if (value >= crit) return 'critical';
  if (value >= warn) return 'warning';
  return 'nominal';
}

const SEVERITY_META: Record<
  TelemetryStatusSeverity,
  {
    symbol: string;
    statusText: string;
  }
> = {
  nominal: {
    symbol: '●',
    statusText: 'Nominal',
  },
  warning: {
    symbol: '▲',
    statusText: 'Peringatan',
  },
  critical: {
    symbol: '◆',
    statusText: 'Kritis',
  },
};

function formatCompactBound(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 10000) {
    const k = val / 1000;
    return `${Number.isInteger(k) ? k : Number(k.toFixed(1))}k`;
  }
  if (abs >= 1000) {
    const k = val / 1000;
    return `${Number.isInteger(k) ? k : Number(k.toFixed(1))}k`;
  }
  return String(Number.isInteger(val) ? val : Number(val.toFixed(1)));
}

function formatCompactUnit(unit: string): string {
  const trimmed = unit.trim();
  if (/^gelembung\/menit$/i.test(trimmed)) return 'gel/mnt';
  if (/^liter\/menit$/i.test(trimmed)) return 'L/mnt';
  return trimmed;
}

export const TelemetryGauge: React.FC<TelemetryGaugeProps> = ({
  label,
  value,
  min,
  max,
  unit,
  warningThreshold,
  criticalThreshold,
  decimals = 2,
  subtitle,
}) => {
  const { theme, colorBlindSafe } = useUIStore(
    useShallow((s) => ({
      theme: s.comfortPrefs.theme,
      colorBlindSafe: s.comfortPrefs.colorBlindSafe,
    }))
  );
  const palette = getComfortChartPalette(theme, colorBlindSafe);

  const safeVal = Number.isFinite(value) ? value : min;
  const span = Math.max(1e-9, max - min);
  const normalized = Math.min(1, Math.max(0, (safeVal - min) / span));

  const isPositiveEfficiencyMetric =
    warningThreshold === undefined &&
    criticalThreshold === undefined &&
    /efisiensi|absorpsi|rendemen|yield/i.test(label);
  const severity: TelemetryStatusSeverity = isPositiveEfficiencyMetric
    ? 'nominal'
    : resolveGaugeSeverity(safeVal, max, warningThreshold, criticalThreshold);
  const meta = SEVERITY_META[severity];
  const strokeColor =
    severity === 'critical'
      ? palette.critical
      : severity === 'warning'
      ? palette.warning
      : palette.secondary;

  // Semi-circular radial meter geometry (180 deg arc from left 180° through top 270° to right 360°)
  const radius = 36;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - normalized);
  const needleRad = Math.PI + normalized * Math.PI;
  const needleLen = 28;
  const needleTipX = 50 + Math.cos(needleRad) * needleLen;
  const needleTipY = 50 + Math.sin(needleRad) * needleLen;

  // 9 calibrated tick marks along the 180-degree dial (major at 0%, 25%, 50%, 75%, 100%)
  const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const frac = i / 8;
    const isMajor = i % 2 === 0;
    const angle = Math.PI + frac * Math.PI;
    const innerR = isMajor ? 41.5 : 43;
    const outerR = 46;
    return {
      idx: i,
      isMajor,
      x1: 50 + Math.cos(angle) * innerR,
      y1: 50 + Math.sin(angle) * innerR,
      x2: 50 + Math.cos(angle) * outerR,
      y2: 50 + Math.sin(angle) * outerR,
      active: frac <= normalized + 0.001,
    };
  });

  return (
    <div
      data-testid="telemetry-svg-gauge"
      className="rounded-xl border border-[var(--comfort-border)]/75 bg-[var(--comfort-surface-subtle)]/45 p-2.5 flex flex-col justify-between gap-1"
    >
      <div className="min-w-0">
        <span
          title={label}
          className="block text-2xs font-semibold text-[var(--comfort-text)] leading-tight line-clamp-2 min-h-[2.2em]"
        >
          {label}
        </span>
      </div>

      {/* Calibrated SVG Radial Dial + Tick Marks + Semicircular Needle */}
      <div className="relative flex items-center justify-center pt-0.5">
        <svg
          viewBox="0 0 100 56"
          className="w-full max-w-[126px] h-[64px]"
          role="img"
          aria-label={`Gauge ${label}: ${safeVal.toFixed(decimals)} ${unit} (${meta.statusText})`}
        >
          {/* Calibrated Outer Scale Ticks */}
          {ticks.map((tk) => (
            <line
              key={tk.idx}
              x1={tk.x1.toFixed(2)}
              y1={tk.y1.toFixed(2)}
              x2={tk.x2.toFixed(2)}
              y2={tk.y2.toFixed(2)}
              stroke={tk.active ? strokeColor : palette.gridStroke}
              strokeWidth={tk.isMajor ? '1.4' : '0.9'}
              strokeLinecap="round"
              opacity={tk.active ? 0.9 : 0.65}
            />
          ))}

          {/* Background Track Arc */}
          <path
            d="M 14 50 A 36 36 0 0 1 86 50"
            fill="none"
            stroke={palette.gridStroke}
            strokeWidth="5.5"
            strokeLinecap="round"
          />

          {/* Active Value Arc */}
          <path
            d="M 14 50 A 36 36 0 0 1 86 50"
            fill="none"
            stroke={strokeColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{ transition: 'stroke-dashoffset 180ms ease-out, stroke 200ms ease' }}
          />

          {/* Animated Needle locked strictly to semicircle pivot (50, 50) */}
          <motion.line
            initial={false}
            animate={{ x2: needleTipX, y2: needleTipY }}
            transition={SPRING_TACTILE}
            x1="50"
            y1="50"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="50" cy="50" r="3.6" fill={strokeColor} />
          <circle cx="50" cy="50" r="1.5" fill="var(--comfort-surface)" />
        </svg>
      </div>

      {/* Prominent Tabular Readout + Explicit Status & Range */}
      <div className="pt-1.5 border-t border-[var(--comfort-border)]/65 space-y-1">
        <div className="flex items-baseline justify-between gap-1 min-w-0">
          <span className="font-mono text-base font-bold text-[var(--comfort-text)] tabular-nums tracking-tight shrink-0">
            {safeVal.toFixed(decimals)}
          </span>
          {unit ? (
            <span
              title={unit}
              className="text-2xs font-mono font-medium text-[var(--comfort-text-muted)] truncate min-w-0"
            >
              {formatCompactUnit(unit)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-1 text-2xs font-mono tabular-nums">
          <span
            style={{ color: strokeColor }}
            className="inline-flex items-center gap-0.5 font-semibold shrink-0"
            title={`Status: ${meta.statusText}`}
          >
            <span aria-hidden="true">{meta.symbol}</span>
            <span>{meta.statusText}</span>
          </span>
          <span
            title={`${min}–${max}`}
            className="text-[var(--comfort-text-muted)]/80 whitespace-nowrap shrink-0"
          >
            {formatCompactBound(min)}–{formatCompactBound(max)}
          </span>
        </div>
      </div>

      {subtitle && (
        <p className="text-2xs text-[var(--comfort-text-muted)] truncate">{subtitle}</p>
      )}
    </div>
  );
};
