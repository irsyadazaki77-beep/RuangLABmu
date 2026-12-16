import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, MessageSquareText, UserCheck, X } from 'lucide-react';
import type { LiveTeacherGuidance } from '../../../hooks/useBackendSync';
import { MODAL_POPOVER_VARIANTS } from '../../../styles/motionPresets';
import { labSound } from '../../../utils/soundEngine';

export interface LiveTeacherGuidanceCardProps {
  guidance: LiveTeacherGuidance | null;
  onDismiss: () => void;
  onOpenCollabNotes?: () => void;
}

export const LiveTeacherGuidanceCard: React.FC<LiveTeacherGuidanceCardProps> = ({
  guidance,
  onDismiss,
  onOpenCollabNotes,
}) => {
  const hasAdjustment =
    typeof guidance?.adjustment === 'number' && guidance.adjustment !== 0;
  const formattedAdjustment = hasAdjustment
    ? guidance!.adjustment! > 0
      ? `+${guidance!.adjustment} poin`
      : `${guidance!.adjustment} poin`
    : null;

  return (
    <AnimatePresence>
      {guidance && (
        <motion.aside
          key={guidance.id}
          data-testid="live-teacher-guidance-card"
          role="status"
          aria-live="polite"
          aria-label="Arahan langsung dari pengajar"
          variants={MODAL_POPOVER_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="pointer-events-auto w-full max-w-md rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-elevated)] text-[var(--comfort-text)] shadow-lg px-3.5 py-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <UserCheck
                className="w-4 h-4 text-[var(--comfort-accent)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-2xs text-[var(--comfort-text-muted)]">
                  <span className="font-semibold text-[var(--comfort-text)] truncate">
                    {guidance.author}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{guidance.timestamp}</span>
                  {formattedAdjustment && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        data-testid="live-teacher-guidance-adjustment"
                        className={`font-mono font-semibold tabular-nums ${
                          guidance.adjustment! > 0
                            ? 'text-[var(--comfort-success)]'
                            : 'text-[var(--comfort-warning)]'
                        }`}
                      >
                        Koreksi {formattedAdjustment}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs leading-snug text-[var(--comfort-text)] line-clamp-3">
                  {guidance.message}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                onDismiss();
              }}
              aria-label="Tutup arahan pengajar"
              className="p-1 rounded-lg text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--comfort-border)] flex items-center justify-end gap-2">
            {onOpenCollabNotes && (
              <button
                type="button"
                data-testid="open-collab-notes-from-guidance-btn"
                onClick={() => {
                  labSound.playClick();
                  onOpenCollabNotes();
                  onDismiss();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-2xs font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MessageSquareText className="w-3 h-3" aria-hidden="true" />
                <span>Catatan Kelompok</span>
              </button>
            )}
            <button
              type="button"
              data-testid="dismiss-teacher-guidance-btn"
              onClick={() => {
                labSound.playClick(640);
                onDismiss();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg comfort-btn-primary text-2xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-3 h-3" aria-hidden="true" />
              <span>Tandai Dibaca</span>
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
