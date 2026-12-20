import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ACCORDION_BODY_VARIANTS,
  BANNER_SLIDE_VARIANTS,
  CHECK_POP_VARIANTS,
  SPRING_TACTILE,
} from '../styles/motionPresets';
import {
  Download,
  Trash2,
  CheckSquare,
  Square,
  Send,
  Plus,
  Users,
  FileSpreadsheet,
  FileText,
  Printer,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  ExperimentRecord,
  exportRecordsToCSV,
  ScienceDomain,
  calculateLinearRegression,
} from '../utils/scienceEngine';
import { labSound } from '../utils/soundEngine';
import {
  AcademicReportData,
  downloadAcademicReportFile,
  exportOfficialLabReportPDF,
} from '../utils/academicReportExporter';
import { computeReportDataSummary } from '../utils/pdfReportEngine';
import { computeMeasurementErrorSummary } from '../utils/uncertaintyEngine';
import { getLabSafetyLicenseForModule } from '../services/labLicenseEngine';
import { getStageGuidance } from '../utils/guidedFlowHelper';
import { EducationTier, getExperimentById } from '../registry/experimentRegistry';
import { filterRecordsForModule } from '../utils/spatialHudHelpers';
import {
  resolveModuleAxisMeta,
} from '../utils/dynamicWorksheetEngine';
import { AcademicReportPreviewModal } from './ui/AcademicReportPreviewModal';
import {
  HypothesisNote,
  HypothesisScratchpadCard,
  ExperimentTrialComparePanel,
} from './ui/HypothesisAndCompareDock';
import {
  Lab3DSnapshot,
  SnapshotAndReplayGallery,
  ClassLeaderboardCard,
} from './ui/ScientificEnhancementSuite';
import { DetailAccordion } from './ui/ProgressiveDisclosure';
import type { StudentProgressItem } from './TeacherDashboardView';

export interface GroupTaskItem {
  id: string;
  groupId: string;
  title: string;
  domain: ScienceDomain;
  completed: boolean;
  completedBy?: string;
}

export interface CollabNoteItem {
  id: string;
  groupId: string;
  author: string;
  role: 'Siswa' | 'Pengajar';
  text: string;
  timestamp: string;
}

interface CollaborationAndDataSectionProps {
  records: ExperimentRecord[];
  tasks: GroupTaskItem[];
  notes: CollabNoteItem[];
  activeGroupId: string;
  activeStudentName: string;
  onDeleteRecord: (id: string) => void;
  onToggleTask: (id: string) => void;
  onCreateTask: (title: string, domain: ScienceDomain) => void;
  onCreateNote: (text: string) => void;
  onCSVExported: (count: number) => void;
  onBackToAnalysis?: () => void;
  onBackToCatalog?: () => void;
  hypothesisNote?: HypothesisNote;
  onChangeHypothesisNote?: (next: HypothesisNote) => void;
  snapshots3D?: Lab3DSnapshot[];
  onDeleteSnapshot?: (id: string) => void;
  onReplayRecord?: (rec: ExperimentRecord) => void;
  students?: StudentProgressItem[];
  moduleId?: string;
  activeTier?: EducationTier;
  worksheetEvaluation?: AcademicReportData['worksheetScore'] | null;
}

export const CollaborationAndDataSection: React.FC<
  CollaborationAndDataSectionProps
> = ({
  records,
  tasks,
  notes,
  activeGroupId,
  activeStudentName,
  onDeleteRecord,
  onToggleTask,
  onCreateTask,
  onCreateNote,
  onCSVExported,
  onBackToAnalysis,
  onBackToCatalog,
  hypothesisNote,
  onChangeHypothesisNote,
  moduleId,
  snapshots3D = [],
  onDeleteSnapshot,
  onReplayRecord,
  students = [],
  activeTier = 'SMA',
  worksheetEvaluation = null,
}) => {
  const resolvedActiveModule = useMemo(
    () => (moduleId ? getExperimentById(moduleId) : undefined),
    [moduleId]
  );
  const resolvedDefaultDomain = useMemo<ScienceDomain>(() => {
    const raw = (resolvedActiveModule?.domain || '').toLowerCase();
    if (raw === 'kimia' || raw === 'chemistry') return 'Kimia';
    if (raw === 'biologi' || raw === 'biology') return 'Biologi';
    if (raw === 'astronomi' || raw === 'astronomy') return 'Astronomi';
    if (raw === 'kebumian' || raw === 'earth') return 'Kebumian';
    return 'Fisika';
  }, [resolvedActiveModule]);

  const [domainFilter, setDomainFilter] = useState<'Semua' | ScienceDomain>('Semua');
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskDomain, setNewTaskDomain] = useState<ScienceDomain>(resolvedDefaultDomain);
  const [newNoteText, setNewNoteText] = useState<string>('');
  const [taskError, setTaskError] = useState<string>('');
  const [showCompareView, setShowCompareView] = useState<boolean>(false);
  const [reportModalData, setReportModalData] =
    useState<AcademicReportData | null>(null);
  const [studentConclusion, setStudentConclusion] = useState<string>(
    () => hypothesisNote?.reflectionText ?? ''
  );
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [pdfFeedback, setPdfFeedback] = useState<{
    filename: string;
    pageCount: number;
    sizeKb: number;
  } | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    setNewTaskDomain(resolvedDefaultDomain);
  }, [resolvedDefaultDomain]);

  useEffect(() => {
    if (hypothesisNote?.reflectionText !== undefined) {
      setStudentConclusion(hypothesisNote.reflectionText);
    }
  }, [hypothesisNote?.reflectionText]);

  const handleConclusionChange = (nextVal: string) => {
    setStudentConclusion(nextVal);
    if (hypothesisNote && onChangeHypothesisNote) {
      onChangeHypothesisNote({
        ...hypothesisNote,
        reflectionText: nextVal,
      });
    }
  };

  const filteredRecords = records.filter((r) =>
    domainFilter === 'Semua' ? true : r.domain === domainFilter
  );

  const handleDownloadCSV = () => {
    labSound.playClick();
    const csvContent = exportRecordsToCSV(filteredRecords);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `ruanglabmu-data-eksperimen-${domainFilter.toLowerCase()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onCSVExported(filteredRecords.length);
  };

  const buildReportData = (): AcademicReportData => {
    const activeRecs = filteredRecords;
    const firstRec = activeRecs[0];
    const resolvedModule = moduleId ? getExperimentById(moduleId) : undefined;
    const expTitle = resolvedModule?.title || (firstRec ? firstRec.experimentTitle : 'Praktikum Laboratorium Terpadu');
    const domainStr = resolvedModule?.domain || (firstRec ? firstRec.domain : 'Sains Terintegrasi');
    const axisMeta = resolveModuleAxisMeta(resolvedModule);

    // Strictly use actual student observation records for the active module (never fabricate preset points).
    const scopedModuleRecs =
      resolvedModule && moduleId
        ? filterRecordsForModule(activeRecs, resolvedModule.domain, moduleId)
        : activeRecs;
    const scopedPoints = scopedModuleRecs
      .filter((r) => r.numericX !== undefined && r.numericY1 !== undefined)
      .map((r, idx) => ({
        label: r.id || `Uji ${idx + 1}`,
        x: r.numericX ?? idx + 1,
        y1: r.numericY1 ?? 0,
        y2: r.numericY2,
      }));
    const analysisPoints = scopedPoints;

    const pts = analysisPoints.map((p) => ({ x: p.x, y: p.y1 }));
    const reg = pts.length >= 2 && new Set(pts.map((p) => p.x)).size >= 2
      ? calculateLinearRegression(pts)
      : undefined;
    const simLicense = moduleId
      ? getLabSafetyLicenseForModule(moduleId)
      : null;
    const errorStats = computeMeasurementErrorSummary(pts.map((p) => p.y));

    const predXNum = hypothesisNote?.predictedX?.trim() ? Number(hypothesisNote.predictedX.trim()) : NaN;
    const predYNum = hypothesisNote?.predictedY?.trim() ? Number(hypothesisNote.predictedY.trim()) : NaN;
    const hasValidPoeCoords = Number.isFinite(predXNum) && Number.isFinite(predYNum);
    const actualYAtPredX =
      hasValidPoeCoords && reg ? reg.slopeM * predXNum + reg.interceptC : undefined;
    const poeDevPct =
      hasValidPoeCoords && actualYAtPredX !== undefined && Math.abs(actualYAtPredX) > 1e-9
        ? (Math.abs(predYNum - actualYAtPredX) / Math.abs(actualYAtPredX)) * 100
        : undefined;

    const trialDiffSummary =
      scopedModuleRecs.length >= 2
        ? {
            runALabel: `${scopedModuleRecs[0].id} (${scopedModuleRecs[0].timestamp})`,
            runBLabel: `${scopedModuleRecs[1].id} (${scopedModuleRecs[1].timestamp})`,
            keyDifferences: [
              `Run A: ${scopedModuleRecs[0].parametersSummary} → ${Object.entries(scopedModuleRecs[0].keyMetrics)
                .map(([k, v]) => `${k}: ${v}`)
                .join(', ')}`,
              `Run B: ${scopedModuleRecs[1].parametersSummary} → ${Object.entries(scopedModuleRecs[1].keyMetrics)
                .map(([k, v]) => `${k}: ${v}`)
                .join(', ')}`,
            ],
          }
        : undefined;

    return {
      experimentTitle: expTitle,
      studentName: activeStudentName,
      groupId: activeGroupId,
      tier: activeTier,
      dateStr: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      timeStr: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      domain: domainStr,
      module: resolvedModule,
      records: activeRecs,
      analysisPoints,
      axisLabels: {
        x: axisMeta.xAxisLabel,
        y1: axisMeta.y1AxisLabel,
        y2: axisMeta.y2AxisLabel,
      },
      snapshots3D,
      regressionSummary: reg
        ? {
            slope: reg.slopeM,
            intercept: reg.interceptC,
            rSquared: reg.rSquared,
            formula: reg.equationString,
            modelLabel: 'Regresi Linier (OLS)',
            equationString: reg.equationString,
            expectedSlopeMeaning: resolvedModule?.defaultRegressionAxes?.expectedSlopeMeaning,
          }
        : undefined,
      trialComparisonSummary: trialDiffSummary,
      hypothesisSummary: hypothesisNote
        ? {
            independentVar: hypothesisNote.independentVar,
            dependentVar: hypothesisNote.dependentVar,
            hypothesisText: hypothesisNote.hypothesisText,
            reflectionText: hypothesisNote.reflectionText,
          }
        : undefined,
      simLabLicense: simLicense
        ? {
            licenseCode: simLicense.licenseId,
            status: simLicense.status,
            quizScore: simLicense.preLabQuizScorePct,
            issuedDateStr: simLicense.issuedAtFormatted,
          }
        : undefined,
      poeEvaluationSummary:
        hasValidPoeCoords || hypothesisNote?.predictedTrend
          ? {
              predictedTrend: hypothesisNote?.predictedTrend,
              predictedX: hasValidPoeCoords ? predXNum : undefined,
              predictedY: hasValidPoeCoords ? predYNum : undefined,
              actualYAtPredictedX: actualYAtPredX,
              deviationPct: poeDevPct,
            }
          : undefined,
      uncertaintySummary:
        errorStats.n > 0
          ? {
              metricLabel: axisMeta.y1AxisLabel,
              n: errorStats.n,
              mean: errorStats.mean,
              sampleStdDev: errorStats.sampleStdDev,
              standardErrorMean: errorStats.standardErrorMean,
              instrumentUncertainty: errorStats.instrumentUncertainty,
              combinedUncertainty: errorStats.combinedUncertainty,
              relativeUncertaintyPct: errorStats.relativeUncertaintyPct,
              percentErrorVsTheory: errorStats.percentErrorVsTheory ?? null,
              precisionGrade: errorStats.precisionGrade,
              recommendedSignificantFigures: errorStats.recommendedSignificantFigures,
            }
          : undefined,
      worksheetScore: worksheetEvaluation
        ? {
            score: worksheetEvaluation.score,
            correctCount: worksheetEvaluation.correctCount,
            totalCount: worksheetEvaluation.totalCount,
            diagnosticItems: worksheetEvaluation.diagnosticItems,
          }
        : undefined,
      discussionNotes: notes.map((n) => `[${n.author}]: ${n.text}`).join('\n\n'),
      conclusionNotes:
        studentConclusion.trim() ||
        hypothesisNote?.reflectionText?.trim() ||
        '',
    };
  };

  const liveStage4PdfSummary = useMemo(
    () => computeReportDataSummary(buildReportData(), 'linear'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredRecords, records, activeStudentName, activeGroupId, activeTier, moduleId, hypothesisNote, notes, studentConclusion, snapshots3D, worksheetEvaluation]
  );

  const handlePrintAcademicReport = () => {
    labSound.playClick();
    setReportModalData(buildReportData());
  };

  const handleDirectDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    labSound.playClick(760);
    setIsGeneratingPdf(true);
    setPdfError(null);
    try {
      const payload = buildReportData();
      const result = await exportOfficialLabReportPDF(payload, {
        curveModel: 'linear',
        studentConclusion:
          studentConclusion.trim() || liveStage4PdfSummary.autoConclusionDraft,
      });
      setPdfFeedback({
        filename: result.filename,
        pageCount: result.pageCount,
        sizeKb: result.sizeKb,
      });
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? `Gagal membuat PDF: ${err.message}`
          : 'Gagal menyusun laporan PDF. Silakan coba lagi.'
      );
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) {
      setTaskError('Masukkan deskripsi tugas kelompok terlebih dahulu.');
      return;
    }
    setTaskError('');
    labSound.playClick();
    onCreateTask(newTaskTitle.trim(), newTaskDomain);
    setNewTaskTitle('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    labSound.playClick();
    onCreateNote(newNoteText.trim());
    setNewNoteText('');
  };

  const activeModuleRecordsCount = useMemo(() => {
    const resolvedModule = moduleId ? getExperimentById(moduleId) : undefined;
    if (resolvedModule && moduleId) {
      return filterRecordsForModule(records, resolvedModule.domain, moduleId).length;
    }
    return records.length;
  }, [records, moduleId]);

  const stage4Guidance = getStageGuidance({
    stage: 4,
    recordsCount: activeModuleRecordsCount,
  });

  return (
    <div className="space-y-6">
      {/* Unified Stage 4 Editorial Header + Inline Completion Status */}
      <header className="space-y-3.5 pb-4 border-b border-[var(--comfort-border)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--comfort-accent)]">
              {stage4Guidance.title}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--comfort-text)] tracking-tight">
              Laporan Praktikum &amp; Diskusi Kelompok
            </h1>
            <p className="text-xs sm:text-sm text-[var(--comfort-text-muted)] comfort-report-prose">
              {stage4Guidance.instruction}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onBackToAnalysis && (
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  onBackToAnalysis();
                }}
                className="px-3 py-1.5 min-h-[38px] text-xs font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                ← Hasil &amp; LKS
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                setShowCompareView((v) => !v);
              }}
              className={`px-3 py-1.5 min-h-[38px] text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showCompareView
                  ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold'
                  : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)]'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showCompareView ? 'Tutup Perbandingan' : 'Bandingkan Data'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                downloadAcademicReportFile(buildReportData(), 'html');
              }}
              className="comfort-btn-secondary flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
              <span>Simpan Web</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCSV}
              disabled={filteredRecords.length === 0}
              className="comfort-btn-secondary flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <Download className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
              <span>Unduh Tabel ({filteredRecords.length})</span>
            </button>
            {onBackToCatalog && (
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  onBackToCatalog();
                }}
                className="px-3 py-1.5 min-h-[38px] text-xs font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Pilih Topik Lain
              </button>
            )}
            <button
              type="button"
              onClick={handlePrintAcademicReport}
              className="comfort-btn-primary flex items-center justify-center gap-1.5 px-4 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Quiet Inline Completion Metrics */}
        <div
          data-testid="stage4-completion-summary"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs font-mono tabular-nums text-[var(--comfort-text-muted)]"
        >
          <span className={activeModuleRecordsCount >= 3 ? 'text-[var(--comfort-success)] font-semibold' : 'text-[var(--comfort-warning)] font-semibold'}>
            Data Modul Ini: {activeModuleRecordsCount}/3 {activeModuleRecordsCount >= 3 ? '✓' : '(Belum Lengkap)'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={studentConclusion.trim() ? 'text-[var(--comfort-success)] font-semibold' : ''}>
            Kesimpulan Siswa: {studentConclusion.trim() ? 'Terisi ✓' : 'Siap Otomatis'}
          </span>
          <span aria-hidden="true">·</span>
          <span
            data-testid="stage4-lks-score-status"
            className={
              !worksheetEvaluation
                ? ''
                : worksheetEvaluation.score >= 70
                ? 'text-[var(--comfort-success)] font-semibold'
                : 'text-[var(--comfort-warning)] font-semibold'
            }
          >
            Evaluasi LKS:{' '}
            {worksheetEvaluation
              ? `${worksheetEvaluation.score}/100 (${worksheetEvaluation.correctCount}/${worksheetEvaluation.totalCount})${worksheetEvaluation.score >= 70 ? ' ✓' : ''}`
              : 'Belum Dinilai'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tugas Kelompok: {tasks.filter((t) => t.completed).length}/{tasks.length}
          </span>
        </div>
      </header>

      {/* Flagship Automatic PDF Practicum Report Studio Card */}
      <section
        data-testid="stage4-pdf-builder-card"
        aria-label="Pembuat Laporan Praktikum PDF Otomatis"
        className="bg-[var(--comfort-surface)] border border-[var(--comfort-border)] rounded-xl overflow-hidden"
      >
        <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--comfort-border)]">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--comfort-accent)]">
              Dokumen Laporan Praktikum · Standar A4
            </div>
            <h2 className="text-sm sm:text-base font-bold text-[var(--comfort-text)]">
              Ringkasan Hasil Pengamatan, Grafik Kurva &amp; Kesimpulan Praktikan
            </h2>
            <p className="text-xs text-[var(--comfort-text-muted)] comfort-report-prose">
              Laporan PDF disusun rapi mencakup ringkasan statistik pengamatan, grafik sebaran data beserta kurva pendekatan, tabel observasi, dan kesimpulan praktikan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="stage4-preview-pdf-btn"
              onClick={handlePrintAcademicReport}
              className="comfort-btn-secondary px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
              <span>Pratinjau &amp; Kustomisasi</span>
            </button>
            <button
              type="button"
              data-testid="stage4-download-pdf-btn"
              onClick={handleDirectDownloadPdf}
              disabled={isGeneratingPdf}
              className="comfort-btn-primary px-4 py-2 min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap shadow-xs"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isGeneratingPdf ? 'Menyusun PDF...' : 'Unduh Laporan PDF'}</span>
            </button>
          </div>
        </div>

        {/* Hairline 4-Column Data & Regression Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] border-b border-[var(--comfort-border)]">
          <div className="px-4 py-3 space-y-0.5">
            <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
              Ringkasan Data
            </div>
            <div className="font-mono text-base font-bold text-[var(--comfort-text)] tabular-nums">
              {liveStage4PdfSummary.sampleCount} observasi
            </div>
            <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
              {liveStage4PdfSummary.yStats
                ? `Rerata Y: ${liveStage4PdfSummary.yStats.mean.toFixed(2)} (SD ${liveStage4PdfSummary.yStats.stdDev.toFixed(2)})`
                : 'Belum ada nilai numerik'}
            </div>
          </div>

          <div className="px-4 py-3 space-y-0.5">
            <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
              Kesesuaian Kurva (R²)
            </div>
            <div
              className={`font-mono text-base font-bold tabular-nums ${
                !liveStage4PdfSummary.ols.hasValidFit
                  ? 'text-[var(--comfort-text-muted)]'
                  : liveStage4PdfSummary.ols.rSquared >= 0.95
                  ? 'text-[var(--comfort-success)]'
                  : liveStage4PdfSummary.ols.rSquared >= 0.85
                  ? 'text-[var(--comfort-accent)]'
                  : 'text-[var(--comfort-warning)]'
              }`}
            >
              {liveStage4PdfSummary.ols.hasValidFit
                ? liveStage4PdfSummary.ols.rSquared.toFixed(4)
                : 'N/A'}
            </div>
            <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
              {liveStage4PdfSummary.ols.precisionGrade}
            </div>
          </div>

          <div className="px-4 py-3 space-y-0.5">
            <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
              Kemiringan &amp; Simpangan
            </div>
            <div className="font-mono text-base font-bold text-[var(--comfort-text)] tabular-nums">
              {liveStage4PdfSummary.ols.hasValidFit
                ? `m = ${liveStage4PdfSummary.ols.slope.toFixed(3)}`
                : '—'}
            </div>
            <div className="text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums">
              RMSE: {liveStage4PdfSummary.ols.hasValidFit ? liveStage4PdfSummary.ols.rmse.toFixed(4) : '—'}
            </div>
          </div>

          <div className="px-4 py-3 space-y-0.5">
            <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
              Persamaan Kurva
            </div>
            <div className="font-mono text-xs font-bold text-[var(--comfort-accent)] truncate pt-0.5">
              {liveStage4PdfSummary.ols.equationString}
            </div>
            <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">
              Verifikasi: {liveStage4PdfSummary.verificationCode}
            </div>
          </div>
        </div>

        {/* Editable Student Conclusion Field + 1-Click Auto-Draft */}
        <div className="p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="stage4-conclusion-textarea"
              className="text-xs font-bold text-[var(--comfort-text)]"
            >
              Kesimpulan Praktikan (Disertakan pada Bagian Kesimpulan PDF)
            </label>
            <button
              type="button"
              data-testid="stage4-auto-conclusion-btn"
              onClick={() => {
                labSound.playClick(640);
                handleConclusionChange(liveStage4PdfSummary.autoConclusionDraft);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-2xs font-semibold bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border border-[var(--comfort-accent-border)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <FileText className="w-3 h-3" aria-hidden="true" />
              <span>Bantu Susun Draf Kesimpulan</span>
            </button>
          </div>
          <textarea
            id="stage4-conclusion-textarea"
            data-testid="stage4-conclusion-textarea"
            aria-label="Kesimpulan Praktikum"
            rows={3}
            value={studentConclusion}
            onChange={(e) => handleConclusionChange(e.target.value)}
            placeholder="Tulis kesimpulan praktikum Anda di sini, atau klik 'Bantu Susun Draf Kesimpulan' untuk merangkum hasil pengamatan secara ilmiah..."
            className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-2 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] leading-relaxed focus:outline-none focus:border-[var(--comfort-accent)]"
          />
          {pdfError && (
            <div
              role="alert"
              className="rounded-lg px-3 py-2 bg-[var(--comfort-danger-soft)] border border-[var(--comfort-danger-border)] text-xs text-[var(--comfort-danger)]"
            >
              {pdfError}
            </div>
          )}
          <AnimatePresence>
            {pdfFeedback && (
              <motion.div
                key="stage4-pdf-success-banner"
                variants={BANNER_SLIDE_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                data-testid="stage4-pdf-success-banner"
                className="rounded-lg px-3 py-2 bg-[var(--comfort-success-soft)] border border-[var(--comfort-success-border)] text-xs text-[var(--comfort-success)] flex flex-wrap items-center gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  PDF berhasil dibuat &amp; diunduh:{' '}
                  <strong className="font-mono">{pdfFeedback.filename}</strong>{' '}
                  ({pdfFeedback.pageCount} halaman · {pdfFeedback.sizeKb} KB)
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Primary Workspace: Group Tasks & Discussion Notes (centered & prominent) */}
      <div className="bg-[var(--comfort-surface)] border border-[var(--comfort-border)] rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--comfort-border)] pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[var(--comfort-text)]">
              Kolaborasi Kelompok · {activeGroupId}
            </h2>
          </div>
          <span className="text-xs text-[var(--comfort-text-muted)]">
            Praktikan aktif: <strong className="text-[var(--comfort-text)]">{activeStudentName}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Shared Experiment Tasks Checklist (6 cols) */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-xs font-semibold text-[var(--comfort-text)]">
              Target Pengamatan Kelompok ({tasks.filter((t) => t.completed).length}/{tasks.length} Selesai)
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {tasks
                .filter(
                  (t) =>
                    !activeGroupId ||
                    t.groupId === activeGroupId ||
                    activeGroupId.startsWith(t.groupId) ||
                    t.groupId.startsWith(activeGroupId)
                )
                .map((task) => (
                <motion.button
                  key={task.id}
                  type="button"
                  whileTap={{ scale: 0.99 }}
                  transition={SPRING_TACTILE}
                  onClick={() => {
                    labSound.playClick();
                    onToggleTask(task.id);
                  }}
                  className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    task.completed
                      ? 'bg-[var(--comfort-success-soft)] border-[var(--comfort-success-border)] text-[var(--comfort-text-muted)]'
                      : 'bg-[var(--comfort-surface-subtle)] border-[var(--comfort-border)] hover:border-[var(--comfort-accent-border)] text-[var(--comfort-text)]'
                  }`}
                >
                  {task.completed ? (
                    <motion.span
                      key={`task-done-${task.id}`}
                      variants={CHECK_POP_VARIANTS}
                      initial="hidden"
                      animate="visible"
                      className="inline-flex shrink-0 mt-0.5"
                    >
                      <CheckSquare className="w-4 h-4 text-[var(--comfort-success)]" />
                    </motion.span>
                  ) : (
                    <Square className="w-4 h-4 text-[var(--comfort-text-muted)] shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs flex-1">
                    <div className={task.completed ? 'line-through' : 'font-medium'}>
                      {task.title}
                    </div>
                    <div className="text-2xs text-[var(--comfort-text-muted)] mt-0.5 font-mono">
                      {task.domain} · {task.groupId}
                      {task.completedBy ? ` · ${task.completedBy}` : ''}
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>

            {/* Add New Group Task Form */}
            <form onSubmit={handleAddTask} className="space-y-1.5 pt-1">
              <div className="flex gap-1.5">
                <select
                  aria-label="Pilih Domain Tugas"
                  value={newTaskDomain}
                  onChange={(e) => setNewTaskDomain(e.target.value as ScienceDomain)}
                  className="text-xs bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] rounded-md px-2 py-1.5 text-[var(--comfort-text)] focus:outline-none focus:border-[var(--comfort-accent)]"
                >
                  <option value="Fisika">Fisika</option>
                  <option value="Kimia">Kimia</option>
                  <option value="Biologi">Biologi</option>
                  <option value="Astronomi">Astronomi</option>
                  <option value="Kebumian">Kebumian</option>
                </select>
                <input
                  type="text"
                  aria-label="Tambah tugas eksperimen baru"
                  value={newTaskTitle}
                  onChange={(e) => {
                    setNewTaskTitle(e.target.value);
                    if (taskError) setTaskError('');
                  }}
                  placeholder="Tambah tugas eksperimen baru..."
                  className="flex-1 text-xs bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] rounded-md px-2.5 py-1.5 text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
                />
                <button
                  type="submit"
                  className="comfort-btn-primary px-2.5 py-1.5 rounded-md transition-colors shrink-0 flex items-center gap-1 text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>
              {taskError && (
                <p className="text-2xs text-[var(--comfort-danger)]">{taskError}</p>
              )}
            </form>
          </div>

          {/* Shared Group Discussion & Teacher Feedback Feed (6 cols) */}
          <div className="lg:col-span-6 space-y-2.5 lg:border-l lg:border-[var(--comfort-border)] lg:pl-6">
            <div className="text-xs font-semibold text-[var(--comfort-text)]">
              Catatan Diskusi &amp; Umpan Balik ({notes.length})
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className={`p-3 rounded-lg border ${
                    note.role === 'Pengajar'
                      ? 'bg-[var(--comfort-warning-soft)] border-[var(--comfort-warning-border)] text-[var(--comfort-text)]'
                      : 'bg-[var(--comfort-surface-subtle)] border-[var(--comfort-border)] text-[var(--comfort-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-2xs text-[var(--comfort-text-muted)] mb-1">
                    <span className="font-semibold text-[var(--comfort-text)]">
                      {note.author} · {note.role}
                    </span>
                    <span className="font-mono tabular-nums">{note.timestamp}</span>
                  </div>
                  <p className="comfort-report-prose">{note.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddNote} className="flex gap-1.5 pt-1">
              <input
                type="text"
                aria-label="Tulis kesimpulan atau catatan diskusi"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="Tulis kesimpulan atau diskusi..."
                className="flex-1 text-xs bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] rounded-md px-2.5 py-1.5 text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
              />
              <button
                type="submit"
                className="comfort-btn-primary px-3 py-1.5 rounded-md transition-colors shrink-0 flex items-center gap-1 text-xs font-medium cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Optional Side-by-Side Trial Comparator & Hypothesis (collapsed by default) */}
      <AnimatePresence initial={false}>
        {showCompareView && (
          <motion.div
            key="stage4-compare-view"
            variants={ACCORDION_BODY_VARIANTS}
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <ExperimentTrialComparePanel records={records} />
              </div>
              <div className="lg:col-span-5">
                {hypothesisNote && onChangeHypothesisNote && (
                  <HypothesisScratchpadCard
                    moduleTitle={resolvedActiveModule?.title || records[0]?.experimentTitle || 'Modul Praktikum'}
                    note={hypothesisNote}
                    onChangeNote={onChangeHypothesisNote}
                    records={records}
                  />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible Secondary Archive Panels */}
      <div className="space-y-3">
        <DetailAccordion
          title="Arsip Tabel Data Eksperimen"
          meta={`${filteredRecords.length} baris`}
          icon={<FileSpreadsheet className="w-4 h-4 text-[var(--comfort-accent)]" aria-hidden="true" />}
          defaultOpen={false}
          testId="stage4-records-archive-accordion"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[var(--comfort-surface-subtle)] rounded-lg border border-[var(--comfort-border)]">
                {(['Semua', 'Fisika', 'Kimia', 'Biologi', 'Astronomi', 'Kebumian'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      labSound.playClick();
                      setDomainFilter(tab);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      domainFilter === tab
                        ? 'bg-[var(--comfort-surface)] text-[var(--comfort-text)] shadow-xs font-semibold'
                        : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <span className="text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums">
                {filteredRecords.length} dari {records.length} data
              </span>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-[var(--comfort-border)] space-y-1.5">
                <div className="text-xs font-semibold text-[var(--comfort-text)]">
                  Belum ada data eksperimen untuk filter domain {domainFilter}.
                </div>
                <p className="text-xs text-[var(--comfort-text-muted)]">
                  Rekam variasi percobaan di ruang 3D menggunakan tombol &ldquo;+ Catat Data&rdquo;.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto rounded-lg border border-[var(--comfort-border)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--comfort-surface-subtle)] border-b border-[var(--comfort-border)] text-[var(--comfort-text-muted)] font-mono text-2xs">
                      <th className="py-2.5 px-3">ID &amp; Waktu</th>
                      <th className="py-2.5 px-3">Praktikan</th>
                      <th className="py-2.5 px-3">Modul &amp; Parameter</th>
                      <th className="py-2.5 px-3">Hasil Utama</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--comfort-border)]">
                    {filteredRecords.map((rec) => (
                      <motion.tr
                        key={rec.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="hover:bg-[var(--comfort-surface-subtle)] transition-colors"
                      >
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap align-top">
                          <div className="font-semibold text-[var(--comfort-text)]">
                            {rec.id}
                          </div>
                          <div className="text-2xs text-[var(--comfort-text-muted)]">
                            {rec.timestamp} · {rec.domain}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap align-top">
                          <div className="font-medium text-[var(--comfort-text)]">
                            {rec.studentName}
                          </div>
                          <div className="text-2xs text-[var(--comfort-text-muted)]">
                            {rec.groupId}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top max-w-xs">
                          <div className="font-semibold text-[var(--comfort-text)]">
                            {rec.experimentTitle}
                          </div>
                          <div className="font-mono text-2xs text-[var(--comfort-text-muted)] mt-0.5 leading-relaxed">
                            {rec.parametersSummary}
                          </div>
                          {rec.notes && (
                            <div className="text-2xs text-[var(--comfort-text-muted)] mt-1 italic leading-relaxed">
                              &ldquo;{rec.notes}&rdquo;
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-2xs align-top tabular-nums">
                          <div className="space-y-0.5">
                            {Object.entries(rec.keyMetrics).map(([k, v]) => (
                              <div key={k} className="whitespace-nowrap">
                                <span className="text-[var(--comfort-text-muted)]">
                                  {k}:
                                </span>{' '}
                                <span className="font-semibold text-[var(--comfort-text)]">
                                  {v}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right align-top">
                          <button
                            type="button"
                            onClick={() => {
                              labSound.playClick();
                              onDeleteRecord(rec.id);
                            }}
                            title="Hapus baris data"
                            className="p-1.5 text-[var(--comfort-text-muted)] hover:text-[var(--comfort-danger)] rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </DetailAccordion>

        <DetailAccordion
          title="Galeri Cuplikan 3D, Replay & Peringkat Kelas"
          meta={`${snapshots3D.length} cuplikan${students.length > 0 ? ` · ${students.length} siswa` : ''}`}
          icon={<Camera className="w-4 h-4 text-[var(--comfort-accent)]" aria-hidden="true" />}
          defaultOpen={false}
          testId="stage4-snapshots-leaderboard-accordion"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className={students.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <SnapshotAndReplayGallery
                snapshots={snapshots3D}
                records={records}
                onDeleteSnapshot={onDeleteSnapshot}
                onReplayRecord={onReplayRecord}
              />
            </div>
            {students.length > 0 && (
              <div className="lg:col-span-5">
                <ClassLeaderboardCard
                  students={students}
                  highlightStudentName={activeStudentName}
                />
              </div>
            )}
          </div>
        </DetailAccordion>
      </div>



      {/* Calm Bottom Completion & Navigation Bar */}
      {(onBackToAnalysis || onBackToCatalog) && (
        <div
          data-testid="stage4-bottom-action-bar"
          className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          {onBackToAnalysis ? (
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                onBackToAnalysis();
              }}
              className="px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap"
            >
              ← Kembali ke Hasil &amp; LKS
            </button>
          ) : (
            <div />
          )}

          {onBackToCatalog && (
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                onBackToCatalog();
              }}
              className="comfort-btn-primary px-4 py-2 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Selesai &amp; Pilih Topik Lain
            </button>
          )}
        </div>
      )}

      {/* In-App Printable A4 Academic Report Preview Modal */}
      {reportModalData && (
        <AcademicReportPreviewModal
          isOpen={Boolean(reportModalData)}
          onClose={() => setReportModalData(null)}
          reportData={reportModalData}
          onUpdateConclusion={handleConclusionChange}
        />
      )}
    </div>
  );
};
