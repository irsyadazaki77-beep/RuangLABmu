import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Calculator, Zap } from 'lucide-react';
import { useLabStore } from '../../stores/useLabStore';
import { formatCleanEquation } from '../../utils/spatialHudHelpers';
import { SciFormula } from '../ui/ScientificNotation';
import type { TelemetryMetricDescriptor } from '../layout/StandardLabViewShell';

export interface LiveFormulaCardProps {
  moduleTitle: string;
  formulaEquation: string;
  domainLabel: string;
  telemetryMetrics?: TelemetryMetricDescriptor[];
}

export const LiveFormulaCard: React.FC<LiveFormulaCardProps> = ({
  moduleTitle,
  formulaEquation,
  domainLabel,
  telemetryMetrics = [],
}) => {
  const { activeAdjustedParam, liveParamSnapshot } = useLabStore(
    useShallow((s) => ({
      activeAdjustedParam: s.activeAdjustedParam,
      liveParamSnapshot: s.liveParamSnapshot,
    }))
  );

  const activeParamEntry = activeAdjustedParam
    ? Object.entries(liveParamSnapshot).find(([label]) => label === activeAdjustedParam.label)
    : undefined;
  const derivedOutputs = telemetryMetrics.slice(0, 3);

  return (
    <div
      data-testid="live-formula-card"
      className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Calculator className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
          <span className="text-2xs font-semibold text-[var(--comfort-text-muted)] leading-snug truncate">
            {domainLabel}
          </span>
        </div>
        {activeAdjustedParam && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)] text-2xs font-mono font-semibold shrink-0">
            <Zap className="w-2.5 h-2.5" aria-hidden="true" />
            Aktif
          </span>
        )}
      </div>

      {/* Main Governing Equation Display */}
      <div className="rounded-lg bg-[var(--comfort-surface-subtle)]/70 border border-[var(--comfort-border)]/70 px-3 py-2.5 text-center overflow-hidden">
        <div className="text-2xs text-[var(--comfort-text-muted)] mb-0.5 leading-snug font-medium">
          {moduleTitle}
        </div>
        <div className="font-mono text-xs sm:text-sm font-bold text-[var(--comfort-accent)] tracking-wide break-words">
          <SciFormula text={formatCleanEquation(formulaEquation || 'F = m · a')} wrap />
        </div>
      </div>

      {/* Focused Variable Feedback (shown only while adjusting a slider) */}
      {activeParamEntry && (
        <div className="px-2.5 py-1.5 rounded-lg bg-[var(--comfort-warning-soft)]/70 text-2xs font-mono flex items-center justify-between gap-2">
          <span className="text-2xs text-[var(--comfort-text)] font-sans font-medium leading-tight">
            <SciFormula text={activeParamEntry[0]} wrap />
          </span>
          <span className="tabular-nums font-bold shrink-0 text-[var(--comfort-warning)]">
            {Number.isFinite(activeParamEntry[1].value) ? activeParamEntry[1].value.toFixed(2) : '0.00'}
            {activeParamEntry[1].unit ? ` ${activeParamEntry[1].unit}` : ''}
          </span>
        </div>
      )}

      {/* Derived Real-Time Computed Outputs — quiet hairline typographic rows */}
      {derivedOutputs.length > 0 && (
        <div className="space-y-1 pt-1.5 border-t border-[var(--comfort-border)]/70">
          <div className="text-2xs font-semibold text-[var(--comfort-text-muted)]">
            Hasil Terhitung
          </div>
          <div className="divide-y divide-[var(--comfort-border)]/60" data-testid="live-formula-derived-outputs">
            {derivedOutputs.map((metric) => (
              <div
                key={metric.id}
                className="py-1.5 flex items-center justify-between gap-2 text-2xs font-mono"
              >
                <span className="text-2xs text-[var(--comfort-text-muted)] font-sans font-medium leading-tight flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: metric.color || 'var(--comfort-success)' }}
                    aria-hidden="true"
                  />
                  <SciFormula text={metric.label} wrap />
                </span>
                <span className="tabular-nums font-semibold shrink-0 text-[var(--comfort-text)]">
                  {Number.isFinite(metric.value)
                    ? metric.value.toFixed(metric.precision ?? 2)
                    : '0.00'}
                  {metric.unit ? ` ${metric.unit}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
