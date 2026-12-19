import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, BookOpen, Minimize2, Maximize2, PanelLeftClose, Sliders } from 'lucide-react';
import { DRAWER_LEFT_VARIANTS } from '../../../styles/motionPresets';
import { Accordion } from '../../ui/Accordion';
import { useUIStore } from '../../../stores/useUIStore';
import { labSound } from '../../../utils/soundEngine';

export interface SpatialParameterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  hypothesisText?: string;
  theorySummary?: string;
  keyTakeaways?: string[];
  safetyNotes?: string[];
  sidebar: React.ReactNode;
}

export const SpatialParameterDrawer: React.FC<SpatialParameterDrawerProps> = ({
  isOpen,
  onClose,
  hypothesisText,
  theorySummary,
  keyTakeaways = [],
  safetyNotes = [],
  sidebar,
}) => {
  const [hypothesisExpanded, setHypothesisExpanded] = useState(false);
  const compactSliderMode = useUIStore((s) => s.compactSliderMode);
  const toggleCompactSliderMode = useUIStore((s) => s.toggleCompactSliderMode);

  const primaryTakeaway =
    keyTakeaways[0] ||
    (theorySummary ? theorySummary.split(/(?<=[.!?])\s+/)[0]?.trim() : '');
  const primarySafety = safetyNotes[0] || '';
  const extraTakeaways = keyTakeaways.slice(1);
  const extraSafety = safetyNotes.slice(1);
  const hasQuickRef = Boolean(primaryTakeaway || primarySafety);
  const hasExtraRef =
    Boolean(theorySummary && theorySummary.length > (primaryTakeaway?.length ?? 0) + 12) ||
    extraTakeaways.length > 0 ||
    extraSafety.length > 0;
  const hiddenRefCount = extraTakeaways.length + extraSafety.length;

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          key="spatial-left-drawer"
          data-testid="spatial-left-drawer"
          variants={DRAWER_LEFT_VARIANTS}
          initial="closed"
          animate="open"
          exit="closed"
          aria-label="Panel Parameter & Kontrol Eksperimen"
          className="hidden lg:flex flex-col absolute top-[64px] bottom-[var(--lab-dock-clearance,92px)] left-3 w-[248px] xl:w-[296px] 2xl:w-[312px] z-20 rounded-xl studio-hud-surface text-[var(--comfort-text)] overflow-hidden transition-[bottom] duration-200"
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--comfort-border)]/80 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--comfort-text)] min-w-0 truncate tracking-tight">
                <Sliders className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
                <span className="truncate">Atur Alat &amp; Variabel</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="toggle-compact-slider-mode-btn"
                  onClick={() => {
                    labSound.playClick(620);
                    toggleCompactSliderMode();
                  }}
                  aria-pressed={compactSliderMode}
                  title={
                    compactSliderMode
                      ? 'Kembalikan tampilan lengkap pengaturan & ringkasan'
                      : 'Mode Ringkas: rapatkan pengatur & sembunyikan kartu teori'
                  }
                  className={`px-2 py-1 rounded-md text-2xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    compactSliderMode
                      ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold'
                      : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)]'
                  }`}
                >
                  {compactSliderMode ? (
                    <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Minimize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden xl:inline">Ringkas</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Panel Atur Alat"
                  title="Tutup Panel Atur Alat ([)"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            {!compactSliderMode && (
              <p className="text-2xs text-[var(--comfort-text-muted)] leading-snug">
                Geser pengatur di bawah untuk mengubah kondisi percobaan.
              </p>
            )}
          </div>

          <div className={`flex-1 min-h-0 overflow-y-auto ${compactSliderMode ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'}`}>
            {!compactSliderMode && hypothesisText && (
              <div className="rounded-lg bg-[var(--comfort-surface-subtle)]/65 px-2.5 py-1.5 text-2xs">
                <button
                  type="button"
                  onClick={() => setHypothesisExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="font-semibold text-[var(--comfort-accent)] shrink-0">
                    Hipotesis
                  </span>
                  <span className="text-[var(--comfort-text-muted)] truncate flex-1 italic">
                    {hypothesisExpanded ? '' : `“${hypothesisText}”`}
                  </span>
                  <span className="font-medium text-[var(--comfort-text-muted)] shrink-0">
                    {hypothesisExpanded ? 'Tutup' : 'Lihat'}
                  </span>
                </button>
                {hypothesisExpanded && (
                  <p className="mt-1.5 pt-1.5 border-t border-[var(--comfort-border)]/70 italic text-[var(--comfort-text-muted)] leading-relaxed">
                    &ldquo;{hypothesisText}&rdquo;
                  </p>
                )}
              </div>
            )}

            {sidebar}

            {!compactSliderMode && hasQuickRef && (
              <Accordion
                title="Ringkasan Teori & K3"
                icon={<BookOpen className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />}
                variant="subtle"
                compact
                collapsedLabel="Lihat Detail"
                expandedLabel="Ringkas"
                hiddenCount={hiddenRefCount > 0 ? hiddenRefCount : undefined}
                testId="spatial-theory-k3-accordion"
                toggleTestId="spatial-theory-k3-toggle"
                preview={
                  <ul className="space-y-1.5 text-2xs leading-relaxed text-[var(--comfort-text)]">
                    {primaryTakeaway && (
                      <li className="flex items-start gap-1.5">
                        <span className="font-mono font-bold text-[var(--comfort-accent)] shrink-0">
                          01.
                        </span>
                        <span className="line-clamp-2">{primaryTakeaway}</span>
                      </li>
                    )}
                    {primarySafety && (
                      <li className="flex items-start gap-1.5 text-[var(--comfort-text-muted)]">
                        <AlertTriangle
                          className="w-3 h-3 text-[var(--comfort-warning)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-2">{primarySafety}</span>
                      </li>
                    )}
                  </ul>
                }
              >
                {hasExtraRef ? (
                  <div className="space-y-2.5 text-2xs leading-relaxed text-[var(--comfort-text-muted)]">
                    {theorySummary && (
                      <div className="space-y-1">
                        <div className="font-bold text-[var(--comfort-text)]">Dasar Teori</div>
                        <p className="comfort-prose">{theorySummary}</p>
                      </div>
                    )}
                    {extraTakeaways.length > 0 && (
                      <ul className="space-y-1">
                        {extraTakeaways.map((point, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="font-mono font-bold text-[var(--comfort-accent)] shrink-0">
                              0{idx + 2}.
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {extraSafety.length > 0 && (
                      <div className="pt-2 border-t border-[var(--comfort-border)] space-y-1">
                        <div className="font-bold text-[var(--comfort-text)]">Aturan K3 Lainnya</div>
                        <ul className="space-y-1">
                          {extraSafety.map((note, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <AlertTriangle
                                className="w-3 h-3 text-[var(--comfort-warning)] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null}
              </Accordion>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
