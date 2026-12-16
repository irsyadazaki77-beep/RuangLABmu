import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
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

  const allStepsCompleted = completedCount >= steps.length;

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
            Lihat Panduan ({activeStepIdx + 1}/{steps.length}) · Data {Math.min(recordsCount, 3)}/3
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

  const handleAdvanceActiveStep = () => {
    if (allStepsCompleted && recordsCount >= 3 && onProceedToAnalysis) {
      labSound.playSuccessChime();
      onProceedToAnalysis();
      return;
    }
    labSound.playClick(680);
    setManualStepChecks((prev) => ({
      ...prev,
      [activeStepIdx]: true,
    }));
  };

  const handleStepBackward = () => {
    labSound.playClick(520);
    const prevIdx = Math.max(0, activeStepIdx - 1);
    setManualStepChecks((prev) => ({
      ...prev,
      [prevIdx]: false,
      [activeStepIdx]: false,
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
      <div className="pointer-events-auto w-full max-w-[620px] rounded-xl studio-hud-surface overflow-hidden">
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
              <span className="hidden sm:inline font-mono text-2xs text-[var(--comfort-hud-muted)] tabular-nums">
                Data {recordsCount}/3
              </span>
              <span
                className={`hidden md:inline text-2xs font-semibold whitespace-nowrap ${
                  suggestedAction === 'go-to-analysis'
                    ? 'text-[var(--comfort-success)]'
                    : 'text-[var(--comfort-accent)]'
                }`}
              >
                · {suggestedActionLabel}
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--comfort-hud-muted)] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--comfort-hud-muted)] shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {/* Direct 1-Click Step Advance Button on Compact Bar */}
          <button
            type="button"
            data-testid="guided-advance-step-btn"
            onClick={handleAdvanceActiveStep}
            title={
              allStepsCompleted && recordsCount >= 3
                ? 'Semua langkah selesai — lanjut ke Analisis & LKS'
                : `Tandai Langkah ${activeStepIdx + 1} selesai & lanjut ke langkah berikutnya`
            }
            className={`min-h-[36px] px-2.5 text-2xs font-semibold border-l border-[var(--comfort-border)] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              allStepsCompleted && recordsCount >= 3
                ? 'bg-[var(--comfort-success-soft)] text-[var(--comfort-success)] hover:opacity-90'
                : 'text-[var(--comfort-accent)] hover:bg-[var(--comfort-accent-soft)]/60'
            }`}
          >
            <span>
              {allStepsCompleted && recordsCount >= 3
                ? 'Ke LKS'
                : allStepsCompleted
                ? 'Selesai ✓'
                : 'Lanjut'}
            </span>
            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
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
                <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--comfort-hud-muted)]">
                  <span>Klik langkah untuk menandai selesai, atau gunakan navigasi langkah:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="guided-prev-step-btn"
                      onClick={handleStepBackward}
                      disabled={activeStepIdx === 0 && completedCount === 0}
                      className="px-2 py-0.5 rounded border border-[var(--comfort-border)] bg-[var(--comfort-surface)] text-[var(--comfort-hud-text)] disabled:opacity-40 font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <ChevronLeft className="w-3 h-3" aria-hidden="true" />
                      <span>Sebelumnya</span>
                    </button>
                    <button
                      type="button"
                      data-testid="guided-next-step-btn"
                      onClick={handleAdvanceActiveStep}
                      className="px-2 py-0.5 rounded border border-[var(--comfort-accent)]/40 bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Langkah Berikutnya</span>
                      <ChevronRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                    {Object.keys(manualStepChecks).length > 0 && (
                      <button
                        type="button"
                        data-testid="reset-guided-checklist-btn"
                        onClick={handleResetChecklist}
                        className="inline-flex items-center gap-1 text-[var(--comfort-accent)] hover:underline cursor-pointer font-semibold ml-1"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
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
                    <span>Catat Sampel ({recordsCount}/3)</span>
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

