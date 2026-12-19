import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorkflowStep } from '../../stores/useLabStore';
import { labSound } from '../../utils/soundEngine';
import {
  CHECK_POP_VARIANTS,
  EASE_STUDIO,
  SPRING_LAYOUT_PILL,
  SPRING_TACTILE,
} from '../../styles/motionPresets';

export interface StudentWorkflowStepperProps {
  workflowStep: WorkflowStep;
  setWorkflowStep: (step: WorkflowStep) => void;
  recordsCount: number;
  lksGraded: boolean;
}

/**
 * 4-step pedagogical workflow stepper rendered in the top bar for students,
 * including a non-blocking readiness indicator before Stage 3 (Analytics & LKS).
 */
export const StudentWorkflowStepper: React.FC<StudentWorkflowStepperProps> = ({
  workflowStep,
  setWorkflowStep,
  recordsCount,
  lksGraded,
}) => {
  const { t } = useTranslation();
  const isAnalysisReady = recordsCount >= 3;

  const steps = [
    { step: 1 as WorkflowStep, label: t('nav.step1'), done: workflowStep > 1 },
    {
      step: 2 as WorkflowStep,
      label: t('nav.step2'),
      done: isAnalysisReady || workflowStep > 2,
      badge: `${recordsCount}/3`,
    },
    {
      step: 3 as WorkflowStep,
      label: t('nav.step3'),
      done: lksGraded || workflowStep > 3,
      needsDataHint: recordsCount > 0 && !isAnalysisReady && workflowStep < 3,
    },
    {
      step: 4 as WorkflowStep,
      label: t('nav.step4'),
      done: workflowStep === 4 && isAnalysisReady && lksGraded,
    },
  ];

  return (
    <nav
      aria-label="Tahapan Alur Praktikum"
      data-onboarding="workflow-stepper"
      className="flex items-center gap-1 shrink-0 max-w-full overflow-x-auto no-scrollbar"
    >
      {steps.map((item, idx) => {
        const isActive = workflowStep === item.step;
        const connectorFilled = workflowStep > item.step || item.done;
        return (
          <React.Fragment key={item.step}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TACTILE}
              onClick={() => {
                labSound.playClick();
                setWorkflowStep(item.step);
              }}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Pindah ke Tahap ${item.label}`}
              title={
                item.needsDataHint
                  ? `Disarankan catat minimal 3 titik data pengamatan terlebih dahulu (${recordsCount}/3 tercatat) · Pintasan: Alt+${item.step}`
                  : `Pindah ke Tahap ${item.label} (Pintasan: Alt+${item.step})`
              }
              className={`relative min-h-[32px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
                isActive
                  ? 'text-[var(--comfort-accent)] font-semibold'
                  : item.done
                  ? 'text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)]'
                  : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="student-workflow-active-pill"
                  transition={SPRING_LAYOUT_PILL}
                  className="absolute inset-0 rounded-lg bg-[var(--comfort-accent-soft)] border border-[var(--comfort-accent-border)]/50"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {item.done && !isActive ? (
                  <motion.span
                    key={`done-${item.step}`}
                    variants={CHECK_POP_VARIANTS}
                    initial="hidden"
                    animate="visible"
                    className="inline-flex shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--comfort-success)] shrink-0" />
                  </motion.span>
                ) : (
                  <span
                    className={`w-4 h-4 rounded-full text-2xs font-mono font-semibold flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      isActive
                        ? 'bg-[var(--comfort-accent-solid)] text-white shadow-2xs'
                        : 'bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text-muted)]'
                    }`}
                  >
                    {item.step}
                  </span>
                )}
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`font-mono text-2xs tabular-nums transition-colors duration-150 ${
                      isActive
                        ? 'text-[var(--comfort-accent)] font-semibold'
                        : isAnalysisReady
                        ? 'text-[var(--comfort-success)]'
                        : 'text-[var(--comfort-text-muted)]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {item.needsDataHint && !isActive && (
                  <span
                    data-testid="step3-readiness-dot"
                    className="font-mono text-2xs text-[var(--comfort-warning)] shrink-0"
                    aria-hidden="true"
                  >
                    ▲
                  </span>
                )}
              </span>
            </motion.button>
            {idx < steps.length - 1 && (
              <span
                className="relative w-4 h-[2px] rounded-full bg-[var(--comfort-border)]/80 shrink-0 hidden xl:block overflow-hidden"
                aria-hidden="true"
              >
                <motion.span
                  initial={false}
                  animate={{ scaleX: connectorFilled ? 1 : 0 }}
                  transition={{ duration: 0.24, ease: EASE_STUDIO }}
                  style={{ transformOrigin: 'left center' }}
                  className="absolute inset-0 rounded-full bg-[var(--comfort-accent)]"
                />
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
