import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FileText,
  Printer,
  Download,
  X,
  CheckCircle2,
  FileCode2,
  Sparkles,
  SlidersHorizontal,
  Loader2,
  TrendingUp,
  Sigma,
} from 'lucide-react';
import {
  AcademicReportData,
  generateAcademicReportHTML,
  downloadAcademicReportFile,
  exportOfficialLabReportPDF,
} from '../../utils/academicReportExporter';
import {
  computeReportDataSummary,
  DEFAULT_PDF_REPORT_OPTIONS,
  type PdfReportOptions,
} from '../../utils/pdfReportEngine';
import { computeErrorPropagationSummary } from '../../utils/errorPropagationAnalyzer';
import type { CurveModelType, ScienceDomain } from '../../utils/scienceEngine';
import { labSound } from '../../utils/soundEngine';
import {
  BANNER_SLIDE_VARIANTS,
  MODAL_BACKDROP_VARIANTS,
  MODAL_POPOVER_VARIANTS,
  SPRING_TACTILE,
} from '../../styles/motionPresets';

export interface AcademicReportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: AcademicReportData;
  initialCurveModel?: CurveModelType;
  onUpdateConclusion?: (nextConclusion: string) => void;
}

const CURVE_MODEL_OPTIONS: Array<{ value: CurveModelType; label: string }> = [
  { value: 'linear', label: 'Regresi Linier (OLS)' },
  { value: 'quadratic', label: 'Polinomial Kuadratik' },
  { value: 'exponential', label: 'Model Eksponensial' },
  { value: 'power', label: 'Hukum Pangkat (Power)' },
];

export const AcademicReportPreviewModal: React.FC<
  AcademicReportPreviewModalProps
> = ({
  isOpen,
  onClose,
  reportData,
  initialCurveModel = 'linear',
  onUpdateConclusion,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [curveModel, setCurveModel] = useState<CurveModelType>(initialCurveModel);
  const [studentConclusion, setStudentConclusion] = useState<string>(
    () =>
      reportData.conclusionNotes?.trim() ||
      reportData.hypothesisSummary?.reflectionText?.trim() ||
      ''
  );
  const [discussionNotes, setDiscussionNotes] = useState<string>(
    () => reportData.discussionNotes?.trim() || ''
  );
  const [supervisorName, setSupervisorName] = useState<string>('');
  const [includeDataSummary, setIncludeDataSummary] = useState<boolean>(
    DEFAULT_PDF_REPORT_OPTIONS.includeDataSummary
  );
  const [includeOlsChart, setIncludeOlsChart] = useState<boolean>(
    DEFAULT_PDF_REPORT_OPTIONS.includeOlsChart
  );
  const [includeObservationTable, setIncludeObservationTable] = useState<boolean>(
    DEFAULT_PDF_REPORT_OPTIONS.includeObservationTable
  );
  const [includeUncertainty, setIncludeUncertainty] = useState<boolean>(
    DEFAULT_PDF_REPORT_OPTIONS.includeUncertainty
  );
  const [includeSignatureBlock, setIncludeSignatureBlock] = useState<boolean>(
    DEFAULT_PDF_REPORT_OPTIONS.includeSignatureBlock
  );
  const [showMobileOptions, setShowMobileOptions] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [pdfFeedback, setPdfFeedback] = useState<{
    filename: string;
    pageCount: number;
    sizeKb: number;
  } | null>(null);
  const [pdfError, setPdfError] = useState<string>('');

  // Sync local editor state if modal reopens with new reportData
  useEffect(() => {
    if (!isOpen) return;
    setCurveModel(initialCurveModel);
    setStudentConclusion(
      reportData.conclusionNotes?.trim() ||
        reportData.hypothesisSummary?.reflectionText?.trim() ||
        ''
    );
    setDiscussionNotes(reportData.discussionNotes?.trim() || '');
    setPdfFeedback(null);
    setPdfError('');
  }, [isOpen, reportData, initialCurveModel]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const computedSummary = useMemo(
    () => computeReportDataSummary(reportData, curveModel),
    [reportData, curveModel]
  );

  const errorPropSummary = useMemo(() => {
    const validDomain = (
      ['Fisika', 'Kimia', 'Biologi', 'Astronomi', 'Kebumian'].includes(reportData.domain)
        ? reportData.domain
        : 'Fisika'
    ) as ScienceDomain;
    return computeErrorPropagationSummary(
      reportData.records,
      validDomain,
      reportData.experimentTitle,
      reportData.hypothesisSummary?.hypothesisText
    );
  }, [reportData.domain, reportData.experimentTitle, reportData.hypothesisSummary?.hypothesisText, reportData.records]);

  const handleInsertErrorPropagationDiscussion = () => {
    labSound.playClick(640);
    setDiscussionNotes((prev) => {
      const trimmed = prev.trim();
      if (trimmed.includes(errorPropSummary.reportDiscussionParagraph)) {
        return trimmed;
      }
      return trimmed
        ? `${trimmed}\n\n${errorPropSummary.reportDiscussionParagraph}`
        : errorPropSummary.reportDiscussionParagraph;
    });
  };

  // Merge live student edits & computed OLS into reportData so both HTML preview & PDF stay 100% synced
  const mergedReportData = useMemo<AcademicReportData>(() => {
    const resolvedConclusion =
      studentConclusion.trim() || computedSummary.autoConclusionDraft;
    return {
      ...reportData,
      regressionSummary: computedSummary.ols.hasValidFit
        ? {
            slope: computedSummary.ols.slope,
            intercept: computedSummary.ols.intercept,
            rSquared: computedSummary.ols.rSquared,
            formula: computedSummary.ols.equationString,
            modelLabel: computedSummary.ols.modelLabel,
            equationString: computedSummary.ols.equationString,
            expectedSlopeMeaning: computedSummary.ols.expectedSlopeMeaning,
            percentError: computedSummary.ols.percentError ?? undefined,
          }
        : reportData.regressionSummary,
      discussionNotes: discussionNotes.trim() || reportData.discussionNotes,
      conclusionNotes: resolvedConclusion,
    };
  }, [reportData, studentConclusion, discussionNotes, computedSummary]);

  const htmlContent = useMemo(
    () => (isOpen ? generateAcademicReportHTML(mergedReportData) : ''),
    [isOpen, mergedReportData]
  );

  const handleAutoDraftConclusion = () => {
    labSound.playClick(640);
    const draft = computedSummary.autoConclusionDraft;
    setStudentConclusion(draft);
    onUpdateConclusion?.(draft);
  };

  const handleConclusionChange = (next: string) => {
    setStudentConclusion(next);
    onUpdateConclusion?.(next);
  };

  const handlePrintIframe = () => {
    labSound.playClick();
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } else {
      window.print();
    }
  };

  const handleExportPDF = async () => {
    if (isGeneratingPdf) return;
    labSound.playClick(760);
    setIsGeneratingPdf(true);
    setPdfError('');
    try {
      const pdfOptions: Partial<PdfReportOptions> = {
        curveModel,
        includeDataSummary,
        includeOlsSection: true,
        includeOlsChart,
        includeObservationTable,
        includeUncertainty,
        includeSnapshots3D: true,
        includeSignatureBlock,
        supervisorName,
        studentConclusion:
          studentConclusion.trim() || computedSummary.autoConclusionDraft,
        discussionNotes: discussionNotes.trim() || undefined,
      };
      const result = await exportOfficialLabReportPDF(mergedReportData, pdfOptions);
      setPdfFeedback({
        filename: result.filename,
        pageCount: result.pageCount,
        sizeKb: result.sizeKb,
      });
    } catch {
      setPdfError('Gagal menyusun berkas PDF. Coba ulangi beberapa saat lagi.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="academic-report-backdrop"
          variants={MODAL_BACKDROP_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-sm p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau & Pembuat Laporan Praktikum PDF Otomatis"
          data-testid="academic-report-preview-modal"
        >
          <motion.div
            key="academic-report-dialog"
            variants={MODAL_POPOVER_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-6xl h-[92vh] rounded-2xl bg-[var(--comfort-surface)] border border-[var(--comfort-border)] shadow-2xl flex flex-col overflow-hidden"
          >
        {/* Top Action Header */}
        <div className="px-4 sm:px-5 py-3 bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] border-b border-[var(--comfort-border)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--comfort-accent-soft)] border border-[var(--comfort-accent-border)] flex items-center justify-center text-[var(--comfort-accent)] shrink-0">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--comfort-text)] truncate">
                  Laporan Praktikum Otomatis (jsPDF · Standar A4)
                </h3>
                <span className="text-2xs font-mono font-semibold text-[var(--comfort-success)] inline-flex items-center gap-1 shrink-0">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  {computedSummary.verificationCode}
                </span>
              </div>
              <p className="text-xs leading-snug text-[var(--comfort-text-muted)] truncate">
                {reportData.experimentTitle} · {reportData.studentName} ({reportData.groupId}) ·{' '}
                {computedSummary.sampleCount} Data Uji
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowMobileOptions((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[36px] rounded-lg text-xs font-semibold bg-[var(--comfort-surface)] text-[var(--comfort-text)] border border-[var(--comfort-border)] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showMobileOptions ? 'Tutup Editor' : 'Edit & Opsi'}</span>
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.975 }}
              transition={SPRING_TACTILE}
              data-testid="modal-download-pdf-btn"
              onClick={handleExportPDF}
              disabled={isGeneratingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isGeneratingPdf ? 'Menyusun PDF...' : 'Unduh PDF Resmi (.PDF)'}</span>
            </motion.button>
            <button
              type="button"
              onClick={handlePrintIframe}
              className="comfort-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">Cetak A4</span>
            </button>
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                downloadAcademicReportFile(mergedReportData, 'html');
              }}
              className="comfort-btn-secondary hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
              <span>.HTML</span>
            </button>
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                downloadAcademicReportFile(mergedReportData, 'md');
              }}
              className="comfort-btn-secondary hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[var(--comfort-success)]" aria-hidden="true" />
              <span>.MD</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau laporan"
              data-testid="modal-close-report-btn"
              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[var(--comfort-surface)] hover:bg-rose-600/15 text-[var(--comfort-text-muted)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--comfort-border)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Download Success / Error Banner */}
        <AnimatePresence>
          {(pdfFeedback || pdfError) && (
            <motion.div
              key="modal-pdf-status-banner"
              variants={BANNER_SLIDE_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              data-testid="pdf-download-status-banner"
              className={`px-4 sm:px-5 py-2 border-b text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                pdfError
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  : 'bg-[var(--comfort-success-soft)] border-[var(--comfort-success-border)] text-[var(--comfort-success)]'
              }`}
            >
              {pdfError ? (
                <span className="font-medium">{pdfError}</span>
              ) : (
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    PDF berhasil dibuat &amp; diunduh:{' '}
                    <strong className="font-mono">{pdfFeedback?.filename}</strong>
                  </span>
                  <span className="font-mono text-2xs opacity-85 tabular-nums">
                    ({pdfFeedback?.pageCount} halaman · {pdfFeedback?.sizeKb} KB · Grafik Vektor OLS)
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Split Workspace: Left PDF Builder Controls + Right Live A4 Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Panel: Interactive OLS & Conclusion Editor */}
          <aside
            className={`${
              showMobileOptions ? 'block' : 'hidden'
            } lg:block lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--comfort-border)] bg-[var(--comfort-surface)] overflow-y-auto p-4 space-y-4`}
          >
            {/* Live Computed Data & OLS Snapshot */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xs font-mono uppercase tracking-wider font-bold text-[var(--comfort-text-muted)] flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
                  Ringkasan Otomatis OLS
                </span>
                <span className="text-2xs font-mono font-semibold text-[var(--comfort-accent)]">
                  {computedSummary.ols.precisionGrade}
                </span>
              </div>

              <div className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] grid grid-cols-2 divide-x divide-y divide-[var(--comfort-border)] overflow-hidden">
                <div className="p-2.5">
                  <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">Sampel</div>
                  <div className="text-sm font-mono font-bold text-[var(--comfort-text)] tabular-nums">
                    {computedSummary.sampleCount} data
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">Koefisien R²</div>
                  <div className="text-sm font-mono font-bold text-[var(--comfort-success)] tabular-nums">
                    {computedSummary.ols.hasValidFit
                      ? computedSummary.ols.rSquared.toFixed(4)
                      : 'N/A'}
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">Slope (m)</div>
                  <div className="text-sm font-mono font-bold text-[var(--comfort-text)] tabular-nums">
                    {computedSummary.ols.hasValidFit
                      ? computedSummary.ols.slope.toFixed(4)
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">Galat RMSE</div>
                  <div className="text-sm font-mono font-bold text-[var(--comfort-text)] tabular-nums">
                    {computedSummary.ols.hasValidFit
                      ? computedSummary.ols.rmse.toFixed(4)
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--comfort-accent-soft)] border border-[var(--comfort-accent-border)] text-2xs font-mono text-[var(--comfort-accent)] font-semibold break-words">
                {computedSummary.ols.equationString}
              </div>
            </div>

            {/* Curve Model Selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="pdf-curve-model-select"
                className="block text-xs font-semibold text-[var(--comfort-text)]"
              >
                Model Regresi pada PDF
              </label>
              <select
                id="pdf-curve-model-select"
                data-testid="pdf-curve-model-select"
                value={curveModel}
                onChange={(e) => {
                  labSound.playClick();
                  setCurveModel(e.target.value as CurveModelType);
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-xs font-medium text-[var(--comfort-text)] cursor-pointer focus:outline-none focus:border-[var(--comfort-accent)]"
              >
                {CURVE_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Student Conclusion Editor + Auto-Draft */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="modal-student-conclusion-input"
                  className="text-xs font-semibold text-[var(--comfort-text)]"
                >
                  Kesimpulan Siswa
                </label>
                <button
                  type="button"
                  data-testid="pdf-auto-conclusion-btn"
                  onClick={handleAutoDraftConclusion}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-2xs font-semibold bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] hover:opacity-90 border border-[var(--comfort-accent-border)] transition-opacity cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Susun Otomatis</span>
                </button>
              </div>
              <textarea
                id="modal-student-conclusion-input"
                data-testid="modal-student-conclusion-input"
                rows={5}
                value={studentConclusion}
                onChange={(e) => handleConclusionChange(e.target.value)}
                placeholder="Tulis kesimpulan hasil praktikum Anda, atau klik 'Susun Otomatis' untuk menyusun draf berbasis hasil regresi OLS..."
                className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-2 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] leading-relaxed focus:outline-none focus:border-[var(--comfort-accent)] resize-y"
              />
              <div className="flex items-center justify-between text-2xs text-[var(--comfort-text-muted)] font-mono">
                <span>
                  {studentConclusion.trim()
                    ? 'Kesimpulan khusus aktif'
                    : 'Kosong -> pakai draf otomatis OLS'}
                </span>
                <span className="tabular-nums">{studentConclusion.length} karakter</span>
              </div>
            </div>

            {/* Optional Discussion Notes & Supervisor Name */}
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="modal-discussion-input"
                    className="block text-xs font-semibold text-[var(--comfort-text)]"
                  >
                    Pembahasan / Catatan Tambahan
                  </label>
                  <button
                    type="button"
                    data-testid="pdf-auto-error-discussion-btn"
                    onClick={handleInsertErrorPropagationDiscussion}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-2xs font-semibold bg-[var(--comfort-surface-subtle)] hover:bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border border-[var(--comfort-border)] transition-colors cursor-pointer"
                  >
                    <Sigma className="w-3 h-3" aria-hidden="true" />
                    <span>+ Ralat Tipe A/B</span>
                  </button>
                </div>
                <textarea
                  id="modal-discussion-input"
                  data-testid="modal-discussion-input"
                  rows={3}
                  value={discussionNotes}
                  onChange={(e) => setDiscussionNotes(e.target.value)}
                  placeholder="Catatan diskusi kelompok, sumber galat alat ukur, atau klik '+ Ralat Tipe A/B'..."
                  className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-2 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)] resize-y"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="modal-supervisor-input"
                  className="block text-xs font-semibold text-[var(--comfort-text)]"
                >
                  Nama Guru / Dosen Pembimbing (Opsional)
                </label>
                <input
                  id="modal-supervisor-input"
                  data-testid="modal-supervisor-input"
                  type="text"
                  value={supervisorName}
                  onChange={(e) => setSupervisorName(e.target.value)}
                  placeholder="Contoh: Dra. Siti Aminah, M.Pd."
                  className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-1.5 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
                />
              </div>
            </div>

            {/* PDF Sections Checklist */}
            <fieldset className="space-y-2 pt-2 border-t border-[var(--comfort-border)]">
              <legend className="text-2xs font-mono uppercase tracking-wider font-bold text-[var(--comfort-text-muted)]">
                Bagian yang Disertakan di PDF
              </legend>
              <div className="space-y-1.5 text-xs text-[var(--comfort-text)]">
                {[
                  {
                    id: 'opt-summary',
                    label: 'Ringkasan KPI & Statistik Deskriptif (Min/Maks/Rerata)',
                    checked: includeDataSummary,
                    onChange: setIncludeDataSummary,
                  },
                  {
                    id: 'opt-ols-chart',
                    label: 'Grafik Vektor Sebaran Data & Kurva Regresi OLS',
                    checked: includeOlsChart,
                    onChange: setIncludeOlsChart,
                  },
                  {
                    id: 'opt-table',
                    label: 'Tabel Lengkap Data Pengamatan Eksperimen',
                    checked: includeObservationTable,
                    onChange: setIncludeObservationTable,
                  },
                  {
                    id: 'opt-uncertainty',
                    label: 'Analisis Ketidakpastian Pengukuran (x̄ ± Δx)',
                    checked: includeUncertainty,
                    onChange: setIncludeUncertainty,
                  },
                  {
                    id: 'opt-sign',
                    label: 'Lembar Pengesahan Tanda Tangan & Nilai Akhir',
                    checked: includeSignatureBlock,
                    onChange: setIncludeSignatureBlock,
                  },
                ].map((item) => (
                  <label
                    key={item.id}
                    htmlFor={item.id}
                    className="flex items-start gap-2 cursor-pointer select-none"
                  >
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="mt-0.5 rounded border-[var(--comfort-border)] accent-[var(--comfort-accent)] cursor-pointer"
                    />
                    <span className="leading-snug">{item.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </aside>

          {/* Right Panel: Live A4 Document Preview */}
          <div className="lg:col-span-8 bg-[var(--comfort-bg)] p-3 sm:p-5 overflow-auto flex justify-center">
            <iframe
              ref={iframeRef}
              title="Dokumen Laporan Resmi Praktikum"
              sandbox="allow-same-origin allow-modals"
              srcDoc={htmlContent}
              className="w-full max-w-[210mm] min-h-[297mm] h-full bg-[#ffffff] rounded-lg shadow-xl border border-[var(--comfort-border)]"
            />
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
