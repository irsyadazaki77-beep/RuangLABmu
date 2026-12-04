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
      className="space-y-3"
    >
      {/* Main Governing Equation Plate */}
      <div className="lab-formula-plate rounded-xl px-3.5 py-3 text-center overflow-hidden space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-2xs text-[var(--comfort-text-muted)]">
          <span className="inline-flex items-center gap-1.5 font-medium truncate">
            <Calculator className="w-3 h-3 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
            <span className="truncate">{domainLabel} · {moduleTitle}</span>
          </span>
          {activeAdjustedParam && (
            <span className="inline-flex items-center gap-1 text-[var(--comfort-warning)] font-mono font-semibold shrink-0">
              <Zap className="w-2.5 h-2.5" aria-hidden="true" />
              Aktif
            </span>
          )}
        </div>
        <div className="font-mono text-sm font-bold text-[var(--comfort-accent)] tracking-wide break-words pt-0.5">
          <SciFormula text={formatCleanEquation(formulaEquation || 'F = m · a')} wrap />
        </div>
      </div>

      {/* Focused Variable Feedback (shown only while adjusting a slider) */}
      {activeParamEntry && (
        <div className="px-3 py-1.5 rounded-lg border border-[var(--comfort-warning-border)] bg-[var(--comfort-warning-soft)]/80 text-2xs font-mono flex items-center justify-between gap-2">
          <span className="text-2xs text-[var(--comfort-text)] font-sans font-semibold leading-tight">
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
        <div className="space-y-1">
          <div className="text-2xs font-mono uppercase tracking-wider font-semibold text-[var(--comfort-text-muted)]">
            Hasil Terhitung
          </div>
          <div className="divide-y divide-[var(--comfort-border)]/60" data-testid="live-formula-derived-outputs">
            {derivedOutputs.map((metric) => (
              <div
                key={metric.id}
                className="py-2 flex items-center justify-between gap-2 text-2xs font-mono"
              >
                <span className="text-xs text-[var(--comfort-text-muted)] font-sans font-medium leading-tight flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: metric.color || 'var(--comfort-success)' }}
                    aria-hidden="true"
                  />
                  <SciFormula text={metric.label} wrap />
                </span>
                <span className="tabular-nums text-xs font-bold shrink-0 text-[var(--comfort-text)]">
                  {Number.isFinite(metric.value)
                    ? metric.value.toFixed(metric.precision ?? 2)
                    : '0.00'}
                  {metric.unit ? (
                    <span className="ml-1 text-2xs font-normal text-[var(--comfort-text-muted)]">
                      {metric.unit}
                    </span>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
