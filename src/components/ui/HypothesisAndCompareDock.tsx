import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Lightbulb,
  Pin,
  Target,
  X,
} from 'lucide-react';
import { ExperimentRecord, ScienceDomain } from '../../utils/scienceEngine';
import { labSound } from '../../utils/soundEngine';
import { formatCleanEquation } from '../../utils/spatialHudHelpers';
import { SciFormula } from './ScientificNotation';
export { ExperimentTrialComparePanel } from './TrialComparePanel';

export interface HypothesisNote {
  moduleId?: string;
  independentVar: string;
  dependentVar: string;
  hypothesisText: string;
  reflectionText: string;
  predictedTrend?: 'naik-linier' | 'naik-kurva' | 'turun' | 'konstan';
  predictedX?: string;
  predictedY?: string;
  pinnedRecordIds?: string[];
  updatedAt: string;
}

interface ContextualMicroGuideHUDProps {
  moduleTitle: string;
  domain?: ScienceDomain;
  keyEquation?: string;
  IndependentVarLabel?: string;
  DependentVarLabel?: string;
  recordsCount: number;
  targetRecords?: number;
  isPlaying?: boolean;
  hasHypothesis?: boolean;
  onOpenHypothesis?: () => void;
  onOpenCompare?: () => void;
  onQuickRecord?: () => void;
  onProceedToAnalysis?: () => void;
}

/**
 * 1. Panduan Langkah Mikro Kontekstual di Layar 3D
 * Menggunakan .studio-hud-surface agar adaptif di mode Light/Sepia/Dark.
 */
export const ContextualMicroGuideHUD: React.FC<ContextualMicroGuideHUDProps> = ({
  moduleTitle,
  keyEquation,
  IndependentVarLabel,
  DependentVarLabel,
  recordsCount,
  targetRecords = 3,
  hasHypothesis = false,
  onOpenHypothesis,
  onOpenCompare,
  onQuickRecord,
  onProceedToAnalysis,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(true);

  const steps = [
    {
      id: 1,
      label: IndependentVarLabel
        ? `Ubah ${IndependentVarLabel} & amati ${DependentVarLabel || 'output'}`
        : 'Rumuskan Hipotesis & Variasikan Slider',
      done: hasHypothesis || recordsCount >= 1,
      actionLabel: onOpenHypothesis
        ? hasHypothesis
          ? 'Edit Hipotesis'
          : '+ Tulis Hipotesis'
        : undefined,
      onAction: onOpenHypothesis,
    },
    {
      id: 2,
      label: `Rekam Minimal ${targetRecords} Titik Data (${Math.min(targetRecords, recordsCount)}/${targetRecords})`,
      done: recordsCount >= targetRecords,
      actionLabel: onQuickRecord && recordsCount < targetRecords ? '+ Catat Data' : undefined,
      onAction: onQuickRecord,
    },
    {
      id: 3,
      label: 'Bandingkan 2 Percobaan (Diff ΔX & ΔY)',
      done: recordsCount >= 2,
      actionLabel: recordsCount >= 2 && onOpenCompare ? 'Bandingkan Data' : undefined,
      onAction: recordsCount >= 2 ? onOpenCompare : undefined,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => {
          labSound.playClick();
          setCollapsed(false);
        }}
        className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl studio-hud-surface text-xs font-bold shadow-md hover:opacity-95 transition-all cursor-pointer"
        title="Buka Panduan Praktikum 3D"
      >
        <Compass className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" />
        <span>Panduan ({completedCount}/3)</span>
      </button>
    );
  }

  return (
    <div className="pointer-events-auto max-w-xs sm:max-w-sm rounded-2xl studio-hud-surface text-xs shadow-xl overflow-hidden transition-all">
      <div
        className="px-3.5 py-2.5 flex items-center justify-between gap-3 border-b"
        style={{ borderColor: 'var(--comfort-hud-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" />
          <div className="truncate">
            <span className="font-bold">Panduan Praktikum 3D</span>
            <span className="ml-1.5 font-mono text-2xs text-[var(--comfort-success)] tabular-nums">
              ({completedCount}/3 Selesai)
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            labSound.playClick();
            setCollapsed(true);
          }}
          className="p-1.5 rounded-lg text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] cursor-pointer shrink-0"
          title="Ringkas Panduan"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16 }}
            className="p-3 space-y-2.5"
          >
            <div className="text-2xs text-[var(--comfort-hud-muted)] truncate" title={moduleTitle}>
              Modul: <strong className="text-[var(--comfort-hud-text)]">{moduleTitle}</strong>
            </div>

            {keyEquation && (
              <div className="px-2.5 py-1.5 rounded-lg studio-hud-subcard font-mono text-2xs text-[var(--comfort-accent)] truncate">
                <SciFormula text={formatCleanEquation(keyEquation)} wrap />
              </div>
            )}

            <ul className="space-y-1.5">
              {steps.map((st) => (
                <li
                  key={st.id}
                  className="flex items-center justify-between gap-2 text-2xs py-1.5 px-2 rounded-lg studio-hud-subcard"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {st.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <span
                        className="w-3.5 h-3.5 rounded-full border text-2xs font-mono flex items-center justify-center text-[var(--comfort-hud-muted)] shrink-0"
                        style={{ borderColor: 'var(--comfort-hud-border)' }}
                      >
                        {st.id}
                      </span>
                    )}
                    <span
                      className={`truncate ${
                        st.done ? 'text-[var(--comfort-hud-muted)]' : 'font-medium'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                  {st.actionLabel && st.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        labSound.playClick();
                        st.onAction?.();
                      }}
                      className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-600 dark:text-sky-300 font-semibold text-2xs whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {st.actionLabel}
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {recordsCount >= 3 && onProceedToAnalysis && (
              <button
                type="button"
                onClick={() => {
                  labSound.playRecordSuccess();
                  onProceedToAnalysis();
                }}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-2xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Data Cukup! Lanjut ke Grafik & LKS</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface HypothesisScratchpadCardProps {
  moduleTitle?: string;
  defaultIndependentVar?: string;
  defaultDependentVar?: string;
  note: HypothesisNote;
  onChangeNote?: (next: HypothesisNote) => void;
  onChange?: (next: HypothesisNote) => void;
  records?: ExperimentRecord[];
  onClose?: () => void;
  compact?: boolean;
}

/**
 * 2. Buku Catatan Hipotesis & Refleksi Cepat (Split-Screen / Pin)
 */
export const HypothesisScratchpadCard: React.FC<HypothesisScratchpadCardProps> = ({
  moduleTitle = 'Modul Praktikum Sains',
  defaultIndependentVar = 'Gaya Dorong / Suhu / Jarak Orbit',
  defaultDependentVar = 'Percepatan / Laju Reaksi / Periode',
  note,
  onChangeNote: propOnChangeNote,
  onChange,
  records = [],
  onClose,
  compact = false,
}) => {
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const savedToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedRecordIds = note.pinnedRecordIds ?? [];

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current) {
        clearTimeout(savedToastTimerRef.current);
        savedToastTimerRef.current = null;
      }
    };
  }, []);
  const onChangeNote = (next: HypothesisNote) => {
    if (propOnChangeNote) propOnChangeNote(next);
    if (onChange) onChange(next);
  };

  const handleInsertTemplate = (relation: 'meningkat linier' | 'menurun terbalik' | 'berubah kuadratik') => {
    labSound.playClick();
    const ind = note.independentVar.trim() || defaultIndependentVar;
    const dep = note.dependentVar.trim() || defaultDependentVar;
    const draft = `Jika variabel bebas (${ind}) diperbesar secara bertahap sementara variabel kontrol dijaga tetap, maka variabel terikat (${dep}) akan ${relation}.`;
    const mappedTrend: HypothesisNote['predictedTrend'] =
      relation === 'meningkat linier'
        ? 'naik-linier'
        : relation === 'menurun terbalik'
        ? 'turun'
        : 'naik-kurva';
    const sampleRec = records.find((r) => r.numericX !== undefined && r.numericY1 !== undefined);
    const defaultPredX =
      note.predictedX?.trim() || (sampleRec?.numericX !== undefined ? String(sampleRec.numericX) : '30');
    const defaultPredY =
      note.predictedY?.trim() ||
      (sampleRec?.numericY1 !== undefined
        ? String(Number(sampleRec.numericY1.toFixed(2)))
        : relation === 'menurun terbalik'
        ? '3.5'
        : relation === 'berubah kuadratik'
        ? '18.0'
        : '7.5');

    onChangeNote({
      ...note,
      independentVar: ind,
      dependentVar: dep,
      hypothesisText: draft,
      predictedTrend: mappedTrend,
      predictedX: defaultPredX,
      predictedY: defaultPredY,
      updatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    setSavedToast(true);
    if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    savedToastTimerRef.current = setTimeout(() => {
      setSavedToast(false);
      savedToastTimerRef.current = null;
    }, 1500);
  };

  const handleAutofillSamplePoe = () => {
    labSound.playClick(620);
    const sampleRec = records.find((r) => r.numericX !== undefined && r.numericY1 !== undefined);
    const nextX = sampleRec?.numericX !== undefined ? String(sampleRec.numericX) : '30';
    const nextY =
      sampleRec?.numericY1 !== undefined
        ? String(Number((sampleRec.numericY1 * 1.04).toFixed(2)))
        : '7.5';
    onChangeNote({
      ...note,
      predictedTrend: note.predictedTrend || 'naik-linier',
      predictedX: nextX,
      predictedY: nextY,
      updatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    setSavedToast(true);
    if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    savedToastTimerRef.current = setTimeout(() => {
      setSavedToast(false);
      savedToastTimerRef.current = null;
    }, 1500);
  };

  const handleTogglePinRecord = (recordId: string) => {
    labSound.playClick();
    const exists = pinnedRecordIds.includes(recordId);
    const nextPinned = exists
      ? pinnedRecordIds.filter((id) => id !== recordId)
      : [...pinnedRecordIds, recordId];
    onChangeNote({
      ...note,
      pinnedRecordIds: nextPinned,
      updatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  };

  return (
    <div className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] p-4 sm:p-5 space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--comfort-border)]/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <Lightbulb className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-semibold text-[var(--comfort-text)] text-xs leading-tight truncate">
              Catatan Hipotesis &amp; Prediksi
            </h3>
            <p className="text-2xs text-[var(--comfort-text-muted)] truncate">
              {moduleTitle} · Tersimpan otomatis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-2xs font-semibold text-[var(--comfort-success)]">
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> Tersimpan
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] cursor-pointer"
              title="Tutup Panel Hipotesis"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Independent & Dependent Variables Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1">
            Variabel Bebas (X)
          </label>
          <input
            type="text"
            aria-label="Variabel Bebas (X)"
            value={note.independentVar}
            onChange={(e) => onChangeNote({ ...note, independentVar: e.target.value })}
            placeholder={defaultIndependentVar}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--comfort-surface-subtle)]/70 border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs focus:outline-none focus:border-[var(--comfort-accent)]"
          />
        </div>
        <div>
          <label className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1">
            Variabel Terikat (Y)
          </label>
          <input
            type="text"
            aria-label="Variabel Terikat (Y)"
            value={note.dependentVar}
            onChange={(e) => onChangeNote({ ...note, dependentVar: e.target.value })}
            placeholder={defaultDependentVar}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--comfort-surface-subtle)]/70 border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs focus:outline-none focus:border-[var(--comfort-accent)]"
          />
        </div>
      </div>

      {/* Quick Hypothesis Templates */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-2xs text-[var(--comfort-text-muted)] mr-1">Templat:</span>
        {(
          [
            { label: '∝ Meningkat Linier', val: 'meningkat linier', testId: 'hypothesis-template-linear' },
            { label: '1/x Menurun Terbalik', val: 'menurun terbalik', testId: 'hypothesis-template-inverse' },
            { label: 'x² Kuadratik', val: 'berubah kuadratik', testId: 'hypothesis-template-quadratic' },
          ] as const
        ).map((tpl) => (
          <button
            key={tpl.val}
            type="button"
            data-testid={tpl.testId}
            onClick={() => handleInsertTemplate(tpl.val)}
            className="px-2 py-1 rounded-md bg-[var(--comfort-surface-subtle)] hover:bg-[var(--comfort-accent-soft)] text-[var(--comfort-text-muted)] hover:text-[var(--comfort-accent)] font-medium text-2xs transition-colors cursor-pointer"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      {/* Hypothesis Textarea */}
      <div>
        <label className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1">
          Hipotesis Awal
        </label>
        <textarea
          aria-label="Hipotesis Awal Praktikum"
          rows={compact ? 2 : 3}
          value={note.hypothesisText}
          onChange={(e) =>
            onChangeNote({
              ...note,
              hypothesisText: e.target.value,
              updatedAt: new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            })
          }
          placeholder="Contoh: Jika gaya dorong F diperbesar pada massa tetap, maka percepatan a meningkat sebanding lurus sesuai F = m·a..."
          className="w-full px-3 py-2 rounded-lg bg-[var(--comfort-surface-subtle)]/70 border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs leading-relaxed focus:outline-none focus:border-[var(--comfort-accent)]"
        />
      </div>

      {/* POE Quantitative Prediction Section (Calm Neutral Surface) */}
      <div className="p-3 rounded-lg bg-[var(--comfort-surface-subtle)]/65 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-2xs font-semibold text-[var(--comfort-text)] flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
            <span>Prediksi Kuantitatif (POE)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="poe-autofill-sample-btn"
              onClick={handleAutofillSamplePoe}
              className="px-2 py-0.5 rounded bg-[var(--comfort-surface)] hover:bg-[var(--comfort-accent-soft)] border border-[var(--comfort-border)] text-2xs font-semibold text-[var(--comfort-accent)] transition-colors cursor-pointer"
            >
              Isi Contoh POE
            </button>
            <span className="hidden sm:inline text-2xs text-[var(--comfort-text-muted)]">
              Ditampilkan di grafik analitik
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div className="min-w-0">
            <label
              title="Tren Kurva Prediksi"
              className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1"
            >
              Tren Kurva
            </label>
            <select
              aria-label="Tren Kurva Prediksi POE"
              value={note.predictedTrend || 'naik-linier'}
              onChange={(e) =>
                onChangeNote({
                  ...note,
                  predictedTrend: e.target.value as HypothesisNote['predictedTrend'],
                })
              }
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--comfort-surface)] border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs focus:outline-none focus:border-[var(--comfort-accent)] cursor-pointer"
            >
              <option value="naik-linier">↗ Naik Linier</option>
              <option value="naik-kurva">⤴ Naik Kurva</option>
              <option value="turun">↘ Menurun Terbalik</option>
              <option value="konstan">→ Konstan</option>
            </select>
          </div>
          <div className="min-w-0">
            <label
              title={`Titik Uji X (${note.independentVar || defaultIndependentVar})`}
              className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1 leading-snug"
            >
              Titik Uji X
            </label>
            <input
              type="number"
              step="any"
              aria-label={`Titik Uji X (${note.independentVar || defaultIndependentVar})`}
              value={note.predictedX ?? ''}
              onChange={(e) =>
                onChangeNote({
                  ...note,
                  predictedX: e.target.value,
                })
              }
              placeholder="Misal: 30"
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--comfort-surface)] border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs font-mono focus:outline-none focus:border-[var(--comfort-accent)]"
            />
          </div>
          <div className="min-w-0">
            <label
              title={`Prediksi Output Y (${note.dependentVar || defaultDependentVar})`}
              className="block text-2xs font-medium text-[var(--comfort-text-muted)] mb-1 leading-snug"
            >
              Prediksi Output Y
            </label>
            <input
              type="number"
              step="any"
              aria-label={`Prediksi Output Y (${note.dependentVar || defaultDependentVar})`}
              value={note.predictedY ?? ''}
              onChange={(e) =>
                onChangeNote({
                  ...note,
                  predictedY: e.target.value,
                })
              }
              placeholder="Misal: 7.5"
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--comfort-surface)] border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs font-mono focus:outline-none focus:border-[var(--comfort-accent)]"
            />
          </div>
        </div>
      </div>

      {/* Reflection / Empirical Verification Textarea */}
      <div>
        <label className="block text-2xs font-semibold text-[var(--comfort-text)] mb-1">
          Refleksi Hasil Pengamatan vs Hipotesis:
        </label>
        <textarea
          aria-label="Refleksi Hasil Pengamatan vs Hipotesis"
          rows={2}
          value={note.reflectionText}
          onChange={(e) =>
            onChangeNote({
              ...note,
              reflectionText: e.target.value,
              updatedAt: new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            })
          }
          placeholder="Apakah data rekaman membuktikan hipotesis Anda? Catat temuan gradien R² atau anomali di sini..."
          className="w-full px-3 py-2 rounded-xl bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] text-[var(--comfort-text)] text-xs leading-relaxed focus:outline-none focus:border-emerald-500"
        />
      </div>

      {/* Pin Live Recorded Trials as Evidence */}
      {records.length > 0 && (
        <div className="pt-1 border-t border-[var(--comfort-border)] space-y-1.5">
          <div className="flex items-center justify-between text-2xs text-[var(--comfort-text-muted)]">
            <span className="flex items-center gap-1 font-semibold text-[var(--comfort-text)]">
              <Pin className="w-3 h-3 text-sky-500" />
              <span>Sematkan Bukti Data Eksperimen ({pinnedRecordIds.length})</span>
            </span>
            <span>Klik untuk menyematkan</span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {records.slice(0, 6).map((rec) => {
              const pinned = pinnedRecordIds.includes(rec.id);
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleTogglePinRecord(rec.id)}
                  className={`px-2 py-1 rounded-lg border font-mono text-2xs transition-colors cursor-pointer flex items-center gap-1 ${
                    pinned
                      ? 'bg-sky-500/20 border-sky-500 text-sky-700 dark:text-sky-300 font-bold'
                      : 'bg-[var(--comfort-surface-subtle)] border-[var(--comfort-border)] text-[var(--comfort-text-muted)]'
                  }`}
                >
                  <span>{rec.id}</span>
                  <span>·</span>
                  <span className="truncate max-w-[140px]">{rec.parametersSummary}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
