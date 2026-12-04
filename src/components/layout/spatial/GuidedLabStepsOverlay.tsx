import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  PlusCircle,
  RotateCcw,
  Sliders,
  ArrowRight,
  X,
} from 'lucide-react';
import { ACCORDION_BODY_VARIANTS } from '../../../styles/motionPresets';
import { labSound } from '../../../utils/soundEngine';
import { LAB_EVENTS, emitLabEvent } from '../../../utils/labEventBus';
import { computeGuidedStepCue } from '../../../utils/guidedFlowHelper';

export interface GuidedLabStepsOverlayProps {
  steps: string[];
  recordsCount: number;
  isLeftVisible?: boolean;
  isRightVisible?: boolean;
  onOpenParameterDrawer?: () => void;
  onProceedToAnalysis?: () => void;
}

/**
 * Interactive Guided Experiment Checklist & Stepper inside the unified 3D center overlay stack.
 * Visible by default as a calm single-line prompt so first-time users immediately know what to do,
 * while remaining 1-click collapsible for experienced users who want a minimal canvas.
 */
export const GuidedLabStepsOverlay: React.FC<GuidedLabStepsOverlayProps> = ({
  steps,
  recordsCount,
  onOpenParameterDrawer,
  onProceedToAnalysis,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // Track manual overrides: true = manually checked, false = manually unchecked
  const [manualStepChecks, setManualStepChecks] = useState<Record<number, boolean>>({});

  const cue = useMemo(
    () =>
      computeGuidedStepCue({
        steps,
        recordsCount,
        manualStepChecks,
      }),
    [steps, recordsCount, manualStepChecks]
  );

  if (!steps || steps.length === 0) return null;

  const {
    completedMap,
    completedCount,
    activeStepIdx,
    activeStepText: cleanActiveStep,
    progressPct,
    suggestedAction,
    suggestedActionLabel,
  } = cue;

  if (dismissed) {
    return (
      <div
        data-testid="guided-lab-steps-overlay"
        className="pointer-events-none w-full flex justify-center"
      >
        <button
          type="button"
          data-testid="toggle-guided-steps-btn"
          onClick={() => {
            labSound.playClick(600);
            setDismissed(false);
          }}
          title="Tampilkan kembali panduan langkah praktikum"
          className="pointer-events-auto px-3 py-1 rounded-xl studio-hud-surface border border-[var(--comfort-border)] shadow-sm flex items-center gap-1.5 text-2xs font-semibold text-[var(--comfort-hud-text)] hover:border-[var(--comfort-accent)] transition-colors cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            Lihat Panduan ({activeStepIdx + 1}/{steps.length})
          </span>
        </button>
      </div>
    );
  }

  const handleToggleStepCheck = (idx: number) => {
    labSound.playClick(completedMap[idx] ? 520 : 680);
    setManualStepChecks((prev) => ({
      ...prev,
      [idx]: !completedMap[idx],
    }));
  };

  const handleResetChecklist = () => {
    labSound.playClick(480);
    setManualStepChecks({});
  };

  return (
    <div
      data-testid="guided-lab-steps-overlay"
      className="pointer-events-none w-full flex justify-center"
    >
      <div className="pointer-events-auto w-full max-w-[560px] rounded-xl studio-hud-surface overflow-hidden">
        <div className="flex items-center">
          <button
            type="button"
            data-testid="toggle-guided-steps-btn"
            aria-expanded={expanded}
            title={cleanActiveStep}
            onClick={() => {
              labSound.playClick(600);
              setExpanded((prev) => !prev);
            }}
            className="flex-1 min-w-0 min-h-[36px] px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--comfort-accent-soft)]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--comfort-accent)]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
              <span className="text-2xs font-bold text-[var(--comfort-hud-text)] whitespace-nowrap tabular-nums shrink-0">
                Langkah {activeStepIdx + 1}/{steps.length}:
              </span>
              <span className="text-2xs text-[var(--comfort-hud-text)] truncate">
                {cleanActiveStep}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`hidden md:inline text-2xs font-semibold whitespace-nowrap ${
                  suggestedAction === 'go-to-analysis'
                    ? 'text-[var(--comfort-success)]'
                    : 'text-[var(--comfort-accent)]'
                }`}
              >
                {suggestedActionLabel}
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--comfort-hud-muted)] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--comfort-hud-muted)] shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              labSound.playClick(480);
              setExpanded(false);
              setDismissed(true);
            }}
            aria-label="Sembunyikan banner langkah"
            title="Kecilkan panduan langkah agar layar lebih lega"
            className="min-w-[34px] min-h-[36px] flex items-center justify-center text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-accent-soft)]/50 border-l border-[var(--comfort-border)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--comfort-accent)]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Thin Visual Progress Bar */}
        <div className="h-1 w-full bg-[var(--comfort-surface-subtle)] overflow-hidden">
          <div
            className="h-full bg-[var(--comfort-accent)] transition-all duration-200"
            style={{ width: `${Math.max(progressPct, completedCount > 0 ? 8 : 0)}%` }}
          />
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="guided-steps-expanded"
              variants={ACCORDION_BODY_VARIANTS}
              initial="collapsed"
              animate="expanded"
              exit="collapsed"
              className="overflow-hidden"
            >
              <div className="px-3 pb-2.5 pt-2 border-t border-[var(--comfort-border)] space-y-2 text-2xs">
                <div className="flex items-center justify-between gap-2 text-[var(--comfort-hud-muted)]">
                  <span>Klik langkah untuk menandai selesai / belum selesai:</span>
                  {Object.keys(manualStepChecks).length > 0 && (
                    <button
                      type="button"
                      data-testid="reset-guided-checklist-btn"
                      onClick={handleResetChecklist}
                      className="inline-flex items-center gap-1 text-[var(--comfort-accent)] hover:underline cursor-pointer font-semibold"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Sinkron Otomatis</span>
                    </button>
                  )}
                </div>

                <ol className="space-y-1.5 max-h-[190px] overflow-y-auto">
                  {steps.map((raw, idx) => {
                    const text = raw.replace(/^\d+\.\s*/, '');
                    const isDone = Boolean(completedMap[idx]);
                    const isCurrent = idx === activeStepIdx && !isDone;
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          data-testid={`guided-step-check-${idx}`}
                          onClick={() => handleToggleStepCheck(idx)}
                          className={`w-full text-left flex items-start gap-2 rounded-lg px-2 py-1.5 leading-relaxed transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-hud-text)] font-medium'
                              : isDone
                              ? 'text-[var(--comfort-hud-muted)] hover:bg-[var(--comfort-surface-subtle)]'
                              : 'text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--comfort-success)] shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <span className="font-mono font-bold text-2xs text-[var(--comfort-accent)] shrink-0 mt-0.5 tabular-nums">
                              0{idx + 1}.
                            </span>
                          )}
                          <span className={isDone ? 'line-through opacity-75' : ''}>{text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {/* Quick Action Footer Bar inside Expanded Checklist */}
                <div className="pt-1.5 border-t border-[var(--comfort-border)] flex flex-wrap items-center justify-between gap-1.5">
                  {onOpenParameterDrawer && (
                    <button
                      type="button"
                      data-testid="guided-open-params-btn"
                      onClick={() => {
                        labSound.playClick(600);
                        onOpenParameterDrawer();
                      }}
                      className="px-2 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface)] hover:border-[var(--comfort-accent)] text-[var(--comfort-hud-text)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sliders className="w-3 h-3 text-[var(--comfort-accent)]" aria-hidden="true" />
                      <span>Atur Variabel</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      labSound.playRecordSuccess();
                      emitLabEvent(LAB_EVENTS.RECORD_TRIAL, { source: 'dock', timestamp: Date.now() });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[var(--comfort-accent)] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3" aria-hidden="true" />
                    <span>Catat Sampel ({recordsCount})</span>
                  </button>

                  {onProceedToAnalysis && recordsCount >= 2 && (
                    <button
                      type="button"
                      data-testid="guided-proceed-analysis-btn"
                      onClick={() => {
                        labSound.playSuccessChime();
                        onProceedToAnalysis();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Lanjut Analisis LKS</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
