import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Loader2,
  PlusCircle,
  Printer,
} from 'lucide-react';
import {
  BANNER_SLIDE_VARIANTS,
  SPRING_LAYOUT_PILL,
  TAB_PANEL_VARIANTS,
} from '../styles/motionPresets';
import {
  DataPointMultiAxis,
  ExperimentRecord,
  CurveModelType,
  calculateCurveFitting,
} from '../utils/scienceEngine';
import { labSound } from '../utils/soundEngine';
import {
  AcademicReportData,
  exportOfficialLabReportPDF,
} from '../utils/academicReportExporter';
import { computeReportDataSummary } from '../utils/pdfReportEngine';
import { computeMeasurementErrorSummary } from '../utils/uncertaintyEngine';
import { getLabSafetyLicenseForModule } from '../services/labLicenseEngine';
import { getStageGuidance } from '../utils/guidedFlowHelper';
import { EducationTier, getExperimentById } from '../registry/experimentRegistry';
import {
  buildModulePresetDataset,
  computeResidualsAndErrorBars,
  resolveModuleAxisMeta,
} from '../utils/dynamicWorksheetEngine';
import { AcademicReportPreviewModal } from './ui/AcademicReportPreviewModal';
import { filterRecordsForModule } from '../utils/spatialHudHelpers';
import {
  HypothesisNote,
  HypothesisScratchpadCard,
  ExperimentTrialComparePanel,
} from './ui/HypothesisAndCompareDock';
import type { Lab3DSnapshot } from './ui/ScientificEnhancementSuite';

import { RegressionChartSection } from './analytics/RegressionChartSection';
import { UncertaintyAnalysisCard } from './analytics/UncertaintyAnalysisCard';
import { DataObservationTable } from './analytics/DataObservationTable';
import { StudentWorksheetForm } from './analytics/StudentWorksheetForm';
import { PostLabMasteryQuiz } from './analytics/PostLabMasteryQuiz';
import { DetailAccordion } from './ui/ProgressiveDisclosure';

type Stage3Tab = 'chart-data' | 'lks-quiz' | 'summary-export';

export interface AnalyticsAndWorksheetPanelProps {
  records: ExperimentRecord[];
  activeStudentName: string;
  activeGroupId: string;
  activeTier?: EducationTier;
  onSubmitQuizScore: (
    score: number,
    correctCount: number,
    totalCount?: number,
    diagnosticItems?: Array<{ title: string; badge: string; feedback: string }>
  ) => void;
  onExportChartNotification: (format: 'PNG' | 'PDF') => void;
  onProceedToReport?: () => void;
  onBackToLab?: () => void;
  hypothesisNote?: HypothesisNote;
  onChangeHypothesisNote?: (next: HypothesisNote) => void;
  onAskDrLabMu?: (prompt: string) => void;
  snapshots3D?: Lab3DSnapshot[];
  onAddManualRecord?: (record: ExperimentRecord) => void;
  onUpdateRecord?: (id: string, patch: Partial<ExperimentRecord>) => void;
  onDeleteRecord?: (id: string) => void;
  onExportCSV?: () => void;
  onRotateGroup?: (nextStudentName: string, nextGroupId: string) => void;
  lksAnswers?: Record<string, string>;
  onChangeLksAnswers?: (next: Record<string, string>) => void;
  moduleId?: string;
  domain?: string;
}

const PRESET_DATASETS: Record<
  string,
  {
    title: string;
    xAxisLabel: string;
    y1AxisLabel: string;
    y2AxisLabel: string;
    points: DataPointMultiAxis[];
  }
> = {
  'newton-force-acc': {
    title: 'Hukum II Newton: Gaya Dorong (F) terhadap Percepatan (a)',
    xAxisLabel: 'Gaya Resultan ΣF (N)',
    y1AxisLabel: 'Percepatan a (m/s²)',
    y2AxisLabel: 'Energi Kinetik (J)',
    points: [
      { label: 'Uji 1', x: 10, y1: 2.48, y2: 12.3 },
      { label: 'Uji 2', x: 20, y1: 5.02, y2: 36.1 },
      { label: 'Uji 3', x: 30, y1: 7.45, y2: 79.8 },
      { label: 'Uji 4', x: 40, y1: 10.04, y2: 144.5 },
      { label: 'Uji 5', x: 50, y1: 12.52, y2: 225.8 },
    ],
  },
  'hooke-spring': {
    title: 'Hukum Hooke: Simpangan Pegas (Δx) terhadap Gaya Pemulih (|Fp|)',
    xAxisLabel: 'Simpangan Δx (m)',
    y1AxisLabel: 'Gaya Pemulih |Fp| (N)',
    y2AxisLabel: 'Energi Potensial Ep (J)',
    points: [
      { label: 'x=0.2m', x: 0.2, y1: 24.0, y2: 2.4 },
      { label: 'x=0.4m', x: 0.4, y1: 48.2, y2: 9.6 },
      { label: 'x=0.6m', x: 0.6, y1: 71.8, y2: 21.6 },
      { label: 'x=0.8m', x: 0.8, y1: 96.1, y2: 38.4 },
      { label: 'x=1.0m', x: 1.0, y1: 120.0, y2: 60.0 },
    ],
  },
  'thermo-gibbs': {
    title: 'Termodinamika: Suhu (T) terhadap Energi Bebas Gibbs (-ΔG)',
    xAxisLabel: 'Suhu Larutan (°C)',
    y1AxisLabel: 'Spontanitas -ΔG (kJ/mol)',
    y2AxisLabel: 'Laju Reaksi r (M/s)',
    points: [
      { label: '25°C', x: 25, y1: 81.27, y2: 6.8 },
      { label: '45°C', x: 45, y1: 82.88, y2: 11.4 },
      { label: '65°C', x: 65, y1: 84.49, y2: 18.2 },
      { label: '85°C', x: 85, y1: 86.1, y2: 27.9 },
      { label: '105°C', x: 105, y1: 87.71, y2: 41.5 },
    ],
  },
  'kepler-third-law': {
    title: 'Hukum III Kepler: Pangkat Tiga Jarak (a³) terhadap Kuadrat Periode (T²)',
    xAxisLabel: 'Pangkat Tiga Sumbu Semi-Mayor a³ (AU³)',
    y1AxisLabel: 'Kuadrat Periode Orbit T² (thn²)',
    y2AxisLabel: 'Kecepatan Orbit v (km/s)',
    points: [
      { label: 'Merkurius', x: 0.06, y1: 0.06, y2: 47.87 },
      { label: 'Venus', x: 0.37, y1: 0.38, y2: 35.02 },
      { label: 'Bumi', x: 1.0, y1: 1.0, y2: 29.78 },
      { label: 'Mars', x: 3.51, y1: 3.53, y2: 24.07 },
      { label: 'Jupiter', x: 140.61, y1: 140.66, y2: 13.07 },
    ],
  },
  'bio-enzyme-kinetics': {
    title: 'Biologi: Pengaruh Suhu terhadap Laju Reaksi Enzim Katalase',
    xAxisLabel: 'Suhu Inkubasi (°C)',
    y1AxisLabel: 'Laju Pelepasan O₂ (mL/mnt)',
    y2AxisLabel: 'Stabilitas Protein (%)',
    points: [
      { label: '20°C', x: 20, y1: 12.4, y2: 99 },
      { label: '30°C', x: 30, y1: 24.8, y2: 96 },
      { label: '37°C', x: 37, y1: 35.6, y2: 92 },
      { label: '45°C', x: 45, y1: 27.1, y2: 71 },
      { label: '55°C', x: 55, y1: 9.2, y2: 34 },
    ],
  },
};

function resolveDefaultPresetForModule(domain?: string, moduleId?: string): string {
  if (moduleId) return 'active-module-preset';
  const domainLower = (domain || '').toLowerCase();
  if (domainLower === 'biologi' || domainLower === 'biology') return 'bio-enzyme-kinetics';
  if (domainLower === 'kimia' || domainLower === 'chemistry') return 'thermo-gibbs';
  if (domainLower === 'astronomi' || domainLower === 'astronomy') return 'kepler-third-law';
  return 'newton-force-acc';
}

export const AnalyticsAndWorksheetPanel: React.FC<AnalyticsAndWorksheetPanelProps> = ({
  records,
  activeStudentName,
  activeGroupId,
  activeTier = 'SMA',
  onSubmitQuizScore,
  onExportChartNotification,
  onProceedToReport,
  onBackToLab,
  hypothesisNote,
  onChangeHypothesisNote,
  onAskDrLabMu,
  onAddManualRecord,
  onUpdateRecord,
  onDeleteRecord,
  onExportCSV,
  onRotateGroup,
  lksAnswers,
  onChangeLksAnswers,
  moduleId,
  domain,
}) => {
  const activeMod = useMemo(() => (moduleId ? getExperimentById(moduleId) : undefined), [moduleId]);
  const axisMeta = useMemo(() => resolveModuleAxisMeta(activeMod), [activeMod]);
  const activeModulePreset = useMemo(
    () => (activeMod ? buildModulePresetDataset(activeMod, 5) : null),
    [activeMod]
  );
  const effectiveDomain = domain ?? activeMod?.domain;
  const moduleRecords = useMemo(
    () => (effectiveDomain && moduleId ? filterRecordsForModule(records, effectiveDomain, moduleId) : records),
    [records, effectiveDomain, moduleId]
  );

  const moduleRecordPoints: DataPointMultiAxis[] = moduleRecords
    .filter((r) => r.numericX !== undefined && r.numericY1 !== undefined)
    .map((r, i) => ({
      label: r.id,
      x: r.numericX ?? i + 1,
      y1: r.numericY1 ?? 0,
      y2: r.numericY2 ?? 0,
    }));

  const defaultPresetKey = resolveDefaultPresetForModule(effectiveDomain, moduleId);
  const hasDistinctModuleX = useMemo(
    () => new Set(moduleRecordPoints.map((p) => p.x)).size >= 2,
    [moduleRecordPoints]
  );

  const [selectedDatasetKey, setSelectedDatasetKey] = useState<string>(() =>
    hasDistinctModuleX ? 'module-records' : defaultPresetKey
  );
  const [hasManualDatasetChoice, setHasManualDatasetChoice] = useState<boolean>(false);

  useEffect(() => {
    setHasManualDatasetChoice(false);
  }, [moduleId]);

  useEffect(() => {
    if (!hasManualDatasetChoice) {
      if (hasDistinctModuleX) {
        setSelectedDatasetKey('module-records');
      } else {
        setSelectedDatasetKey(defaultPresetKey);
      }
    }
  }, [hasDistinctModuleX, defaultPresetKey, hasManualDatasetChoice]);

  const [activeTab, setActiveTab] = useState<Stage3Tab>('chart-data');
  const [curveModel, setCurveModel] = useState<CurveModelType>('linear');
  const [reportModalData, setReportModalData] = useState<AcademicReportData | null>(null);
  const [uncertaintyTheoryInput, setUncertaintyTheoryInput] = useState<string>('');
  const [uncertaintyNstInput, setUncertaintyNstInput] = useState<string>('');
  const [localConclusion, setLocalConclusion] = useState<string>(
    () => hypothesisNote?.reflectionText ?? ''
  );
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [pdfSuccessInfo, setPdfSuccessInfo] = useState<{
    filename: string;
    pageCount: number;
    sizeKb: number;
  } | null>(null);
  const [pdfErrorMsg, setPdfErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (hypothesisNote?.reflectionText !== undefined) {
      setLocalConclusion(hypothesisNote.reflectionText);
    }
  }, [hypothesisNote?.reflectionText]);

  const poePrediction = useMemo(() => {
    if (!hypothesisNote) return null;
    const rawX = hypothesisNote.predictedX?.trim() ?? '';
    const rawY = hypothesisNote.predictedY?.trim() ?? '';
    if (!rawX || !rawY) return null;
    const xVal = Number(rawX);
    const yVal = Number(rawY);
    if (!Number.isFinite(xVal) || !Number.isFinite(yVal)) return null;
    return {
      x: xVal,
      y: yVal,
      trend: hypothesisNote.predictedTrend,
    };
  }, [hypothesisNote]);

  const activeDataset =
    selectedDatasetKey === 'module-records' && moduleRecordPoints.length >= 2
      ? {
          title: `Dataset Modul Aktif: ${activeMod?.title || moduleId || 'Eksperimen'}`,
          xAxisLabel: axisMeta.xAxisLabel,
          y1AxisLabel: axisMeta.y1AxisLabel,
          y2AxisLabel: axisMeta.y2AxisLabel,
          points: moduleRecordPoints,
        }
      : selectedDatasetKey === 'active-module-preset' && activeModulePreset
      ? activeModulePreset
      : PRESET_DATASETS[selectedDatasetKey] ||
        activeModulePreset ||
        PRESET_DATASETS['newton-force-acc'];

  const summaryFit = useMemo(() => {
    if (activeDataset.points.length < 2) return null;
    return calculateCurveFitting(
      activeDataset.points.map((p) => ({ x: p.x, y: p.y1 })),
      curveModel
    );
  }, [activeDataset.points, curveModel]);

  const summaryResiduals = useMemo(() => {
    if (!summaryFit) return null;
    const nstVal =
      uncertaintyNstInput.trim() && Number.isFinite(Number(uncertaintyNstInput.trim()))
        ? Number(uncertaintyNstInput.trim())
        : undefined;
    return computeResidualsAndErrorBars(activeDataset.points, summaryFit, nstVal);
  }, [activeDataset.points, summaryFit, uncertaintyNstInput]);

  const isLiveObservationDataset =
    selectedDatasetKey === 'module-records' || selectedDatasetKey === 'custom-records';

  const handleConclusionInputChange = (nextVal: string) => {
    setLocalConclusion(nextVal);
    if (hypothesisNote && onChangeHypothesisNote) {
      onChangeHypothesisNote({
        ...hypothesisNote,
        reflectionText: nextVal,
      });
    }
  };

  const buildStage3ReportPayload = (conclusionText?: string): AcademicReportData => {
    const now = new Date();
    const resolvedModule = moduleId ? getExperimentById(moduleId) : undefined;
    const simLicense = moduleId
      ? getLabSafetyLicenseForModule(moduleId)
      : null;

    const fit =
      activeDataset.points.length >= 2
        ? calculateCurveFitting(
            activeDataset.points.map((p) => ({ x: p.x, y: p.y1 })),
            curveModel
          )
        : undefined;

    const theoryNum = uncertaintyTheoryInput.trim()
      ? Number(uncertaintyTheoryInput.trim())
      : undefined;
    const nstNum = uncertaintyNstInput.trim()
      ? Number(uncertaintyNstInput.trim())
      : undefined;
    const errorStats = computeMeasurementErrorSummary(
      activeDataset.points.map((p) => p.y1),
      theoryNum !== undefined && Number.isFinite(theoryNum) ? theoryNum : undefined,
      nstNum !== undefined && Number.isFinite(nstNum) && nstNum > 0 ? nstNum : undefined
    );

    const poeActualY =
      poePrediction && fit ? fit.evaluateAt(poePrediction.x) : undefined;
    const poeDeviationPct =
      poePrediction && poeActualY !== undefined && Math.abs(poeActualY) > 1e-9
        ? (Math.abs(poePrediction.y - poeActualY) / Math.abs(poeActualY)) * 100
        : undefined;

    const resolvedConclusion = (
      conclusionText ??
      localConclusion ??
      hypothesisNote?.reflectionText ??
      ''
    ).trim();

    return {
      experimentTitle: resolvedModule?.title || activeDataset.title,
      studentName: activeStudentName,
      groupId: activeGroupId,
      tier: activeTier,
      dateStr: now.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      timeStr: now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      domain: domain || moduleRecords[0]?.domain || 'Fisika & Sains',
      module: resolvedModule,
      records: moduleRecords,
      analysisPoints: activeDataset.points.map((pt) => ({
        label: pt.label,
        x: pt.x,
        y1: pt.y1,
        y2: pt.y2,
      })),
      axisLabels: {
        x: activeDataset.xAxisLabel,
        y1: activeDataset.y1AxisLabel,
        y2: activeDataset.y2AxisLabel,
      },
      regressionSummary: fit
        ? {
            slope: fit.slopeM,
            intercept: fit.interceptC,
            rSquared: fit.rSquared,
            formula: fit.equationString,
            modelLabel: fit.modelLabel,
            equationString: fit.equationString,
            expectedSlopeMeaning: resolvedModule?.defaultRegressionAxes?.expectedSlopeMeaning,
          }
        : undefined,
      hypothesisSummary: hypothesisNote
        ? {
            independentVar: hypothesisNote.independentVar,
            dependentVar: hypothesisNote.dependentVar,
            hypothesisText: hypothesisNote.hypothesisText,
            reflectionText: resolvedConclusion || hypothesisNote.reflectionText,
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
        poePrediction || hypothesisNote?.predictedTrend
          ? {
              predictedTrend: hypothesisNote?.predictedTrend,
              predictedX: poePrediction?.x,
              predictedY: poePrediction?.y,
              actualYAtPredictedX: poeActualY,
              deviationPct: poeDeviationPct,
            }
          : undefined,
      uncertaintySummary:
        errorStats.n > 0
          ? {
              metricLabel: activeDataset.y1AxisLabel,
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
      discussionNotes: `Grafik data analitik menunjukkan kesesuaian kurva model regresi ${curveModel}${
        fit ? ` (R² = ${fit.rSquared.toFixed(4)})` : ''
      } dengan ketidakpastian gabungan ±${errorStats.combinedUncertainty.toFixed(3)} (${errorStats.precisionGrade}).`,
      conclusionNotes: resolvedConclusion,
    };
  };

  const liveStage3PdfSummary = useMemo(
    () => computeReportDataSummary(buildStage3ReportPayload(), curveModel),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeDataset, curveModel, records, activeStudentName, activeGroupId, activeTier, moduleId, domain, hypothesisNote, localConclusion, uncertaintyTheoryInput, uncertaintyNstInput]
  );

  const handlePrintPDFReport = (conclusionText?: string) => {
    labSound.playClick();
    const payload = buildStage3ReportPayload(conclusionText);
    setReportModalData(payload);
  };

  const handleDirectDownloadPDF = async () => {
    if (isExportingPdf) return;
    labSound.playClick(760);
    setIsExportingPdf(true);
    setPdfErrorMsg(null);
    try {
      const payload = buildStage3ReportPayload();
      const result = await exportOfficialLabReportPDF(payload, {
        curveModel,
        studentConclusion:
          localConclusion.trim() || liveStage3PdfSummary.autoConclusionDraft,
      });
      setPdfSuccessInfo({
        filename: result.filename,
        pageCount: result.pageCount,
        sizeKb: result.sizeKb,
      });
      onExportChartNotification('PDF');
    } catch (err) {
      setPdfErrorMsg(
        err instanceof Error
          ? `Gagal menyusun PDF: ${err.message}`
          : 'Gagal menyusun laporan PDF. Silakan coba lagi atau gunakan pratinjau cetak.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const stage3Guidance = getStageGuidance({
    stage: 3,
    recordsCount: moduleRecords.length,
    lksGraded: Object.keys(lksAnswers || {}).length > 0,
  });

  return (
    <div className="space-y-5 select-text">
      {/* Unified Stage 3 Editorial Header & Underline Tabs */}
      <header className="space-y-3.5 border-b border-[var(--comfort-border)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--comfort-accent)]">
              {stage3Guidance.title}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--comfort-text)] tracking-tight">
              Hasil Pengamatan &amp; Lembar Kerja (LKS)
            </h1>
            <p className="text-xs sm:text-sm text-[var(--comfort-text-muted)] comfort-prose">
              {stage3Guidance.instruction}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onBackToLab && (
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  onBackToLab();
                }}
                className="px-3 py-1.5 min-h-[38px] text-xs font-semibold text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] rounded-lg cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Kembali ke Percobaan</span>
              </button>
            )}

            {onProceedToReport && (
              <button
                type="button"
                aria-label="Tahap 4: Laporan Akhir & Diskusi"
                onClick={() => {
                  labSound.playClick();
                  onProceedToReport();
                }}
                className="comfort-btn-primary px-4 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Lanjut ke Laporan</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Underline Tabs with Spring Sliding Indicator */}
        <div
          role="tablist"
          aria-label="Navigasi Ruang Kerja Analisis Tahap 3"
          className="flex items-center gap-5 overflow-x-auto no-scrollbar -mb-px"
        >
          {(
            [
              {
                id: 'chart-data',
                label: '1. Grafik & Tabel Data',
                badge: `${activeDataset.points.length} titik`,
                Icon: BarChart3,
              },
              {
                id: 'lks-quiz',
                label: '2. Lembar Kerja & Kuis',
                badge: `${Object.keys(lksAnswers || {}).length} terisi`,
                Icon: ClipboardCheck,
              },
              {
                id: 'summary-export',
                label: '3. Ringkasan & Cetak',
                badge: 'A4',
                Icon: FileText,
              },
            ] as const
          ).map(({ id, label, badge, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`stage3-tab-${id}`}
                onClick={() => {
                  labSound.playClick();
                  setActiveTab(id);
                }}
                className={`relative pb-2.5 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] rounded-t-md ${
                  isActive
                    ? 'text-[var(--comfort-accent)]'
                    : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                <span className="font-mono text-2xs opacity-75 tabular-nums">
                  ({badge})
                </span>
                {isActive && (
                  <motion.span
                    layoutId="stage3-active-tab-underline"
                    transition={SPRING_LAYOUT_PILL}
                    className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-[var(--comfort-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* TAB 1: GRAFIK & DATA */}
      {activeTab === 'chart-data' && (
        <motion.div
          key="stage3-panel-chart-data"
          variants={TAB_PANEL_VARIANTS}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          {/* Low/Zero-Record Guided Recovery & 1-Click Sample Data Seeding Banner */}
          {moduleRecords.length < 3 && (
            <div
              data-testid="stage3-data-readiness-banner"
              className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-0.5">
                <div className="font-semibold text-[var(--comfort-text)]">
                  Tabel Pengamatan Anda Memiliki {moduleRecords.length}/3 Data Rekaman Modul Ini
                </div>
                <p className="text-2xs text-[var(--comfort-text-muted)] leading-relaxed">
                  Untuk analisis regresi dari percobaan Anda sendiri, rekam minimal 3 variasi data di Simulasi 3D — atau muat 5 titik data contoh kurasi ke tabel pengamatan Anda.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onBackToLab && (
                  <button
                    type="button"
                    onClick={() => {
                      labSound.playClick();
                      onBackToLab();
                    }}
                    className="comfort-btn-secondary px-3 py-1.5 min-h-[34px] rounded-lg text-2xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Rekam di 3D</span>
                  </button>
                )}
                {onAddManualRecord && activeModulePreset && (
                  <button
                    type="button"
                    data-testid="stage3-seed-sample-records-btn"
                    onClick={() => {
                      labSound.playRecordSuccess();
                      const nowStr = new Date().toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      });
                      const domainLabel = (effectiveDomain || activeMod?.domain || 'Fisika') as ExperimentRecord['domain'];
                      const batchTag = Date.now().toString(36).slice(-4).toUpperCase();
                      const modPrefix = (moduleId || activeMod?.id || 'MOD')
                        .slice(0, 6)
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '');
                      activeModulePreset.points.forEach((pt, idx) => {
                        onAddManualRecord({
                          id: `${modPrefix}-SMP-${batchTag}-${idx + 1}`,
                          timestamp: nowStr,
                          domain: domainLabel,
                          moduleId: moduleId || activeMod?.id,
                          experimentTitle: activeMod?.title || activeModulePreset.title,
                          studentName: activeStudentName,
                          groupId: activeGroupId,
                          parametersSummary: `${axisMeta.xAxisLabel}: ${pt.x}`,
                          keyMetrics: {
                            [axisMeta.y1AxisLabel]: String(pt.y1),
                            ...(pt.y2 !== undefined ? { [axisMeta.y2AxisLabel]: String(pt.y2) } : {}),
                          },
                          notes: `[DATA CONTOH KURASI — bukan pengukuran asli] (${pt.label})`,
                          numericX: pt.x,
                          numericY1: pt.y1,
                          numericY2: pt.y2,
                        });
                      });
                      setHasManualDatasetChoice(true);
                      setSelectedDatasetKey('module-records');
                    }}
                    className="comfort-btn-primary px-3 py-1.5 min-h-[34px] rounded-lg text-2xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Muat 5 Data Contoh ke Tabel</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Publication-Grade 4-Column KPI Summary Ribbon (Hairline-Divided, Non-Nested) */}
          <section
            data-testid="stage3-kpi-ribbon"
            aria-label="Ringkasan Metrik Statistik Regresi"
            className="rounded-xl studio-surface grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[var(--comfort-border)]/80 overflow-hidden"
          >
            <div className="px-4 py-3 space-y-1">
              <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                Titik Data
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-xl sm:text-2xl font-bold text-[var(--comfort-text)] tabular-nums">
                  {activeDataset.points.length}
                </span>
                <span className="text-2xs font-mono text-[var(--comfort-text-muted)]">
                  sampel
                </span>
              </div>
              <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
                {isLiveObservationDataset ? 'Data percobaan sendiri' : 'Data contoh modul'}
              </div>
            </div>

            <div className="px-4 py-3 space-y-1">
              <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                Kesesuaian Kurva (R²)
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${
                    (summaryFit?.rSquared ?? 0) >= 0.95
                      ? 'text-[var(--comfort-success)]'
                      : (summaryFit?.rSquared ?? 0) >= 0.85
                      ? 'text-[var(--comfort-accent)]'
                      : 'text-[var(--comfort-warning)]'
                  }`}
                >
                  {summaryFit ? summaryFit.rSquared.toFixed(4) : '—'}
                </span>
              </div>
              <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
                {summaryFit
                  ? summaryFit.rSquared >= 0.95
                    ? 'Kesesuaian sangat kuat'
                    : summaryFit.rSquared >= 0.85
                    ? 'Kesesuaian baik'
                    : 'Perlu variasi data tambahan'
                  : 'Minimal 2 titik'}
              </div>
            </div>

            <div className="px-4 py-3 space-y-1">
              <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                Simpangan Rata-Rata (RMSE)
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-xl sm:text-2xl font-bold text-[var(--comfort-text)] tabular-nums">
                  {summaryResiduals ? summaryResiduals.rmse.toFixed(3) : '—'}
                </span>
              </div>
              <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
                Selisih rata-rata terhadap kurva
              </div>
            </div>

            <div className="px-4 py-3 space-y-1">
              <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                Persamaan Kurva
              </div>
              <div className="text-sm sm:text-base font-bold text-[var(--comfort-text)] truncate leading-snug pt-0.5">
                {summaryFit ? summaryFit.modelLabel : 'Belum dihitung'}
              </div>
              <div className="text-2xs font-mono text-[var(--comfort-accent)] font-semibold truncate">
                {summaryFit ? summaryFit.equationString : '—'}
              </div>
            </div>
          </section>

          {/* Lightweight Inline Dataset Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
              <label
                htmlFor="analytics-dataset-select"
                className="text-2xs font-semibold text-[var(--comfort-text-muted)] shrink-0"
              >
                Dataset:
              </label>
              <select
                id="analytics-dataset-select"
                value={selectedDatasetKey}
                onChange={(e) => {
                  labSound.playClick();
                  setHasManualDatasetChoice(true);
                  setSelectedDatasetKey(e.target.value);
                }}
                className="min-w-0 max-w-full w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface)] text-xs font-medium text-[var(--comfort-text)] cursor-pointer"
              >
                {moduleRecordPoints.length >= 2 && (
                  <option value="module-records">
                    Data Modul Aktif: {activeMod?.title || moduleId} ({moduleRecordPoints.length} titik)
                  </option>
                )}
                {activeModulePreset && (
                  <option value="active-module-preset">
                    Preset Modul Aktif: {activeMod?.title} (5 titik kurasi)
                  </option>
                )}
                <option value="newton-force-acc">Preset Fisika: Hukum II Newton (Gaya vs Percepatan)</option>
                <option value="hooke-spring">Preset Fisika: Hukum Hooke (Simpangan vs Gaya Pemulih)</option>
                <option value="thermo-gibbs">Preset Kimia: Termodinamika (Suhu vs Energi Gibbs)</option>
                <option value="bio-enzyme-kinetics">Preset Biologi: Kinetika Enzim Katalase (Suhu vs Laju O₂)</option>
                <option value="kepler-third-law">Preset Astronomi: Hukum III Kepler (a³ vs T²)</option>
              </select>
            </div>
            <div className="text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums">
              {activeDataset.points.length} titik aktif
            </div>
          </div>

          <RegressionChartSection
            datasetTitle={activeDataset.title}
            xAxisLabel={activeDataset.xAxisLabel}
            y1AxisLabel={activeDataset.y1AxisLabel}
            y2AxisLabel={activeDataset.y2AxisLabel}
            points={activeDataset.points}
            curveModel={curveModel}
            onChangeCurveModel={setCurveModel}
            poePrediction={poePrediction}
            instrumentNst={
              uncertaintyNstInput.trim() && Number.isFinite(Number(uncertaintyNstInput.trim()))
                ? Number(uncertaintyNstInput.trim())
                : undefined
            }
            onExportChart={(fmt) => onExportChartNotification(fmt === 'SVG' ? 'PNG' : fmt)}
            onAskDrLabMuAboutPoe={(deviationPct, predictedY, actualY) =>
              onAskDrLabMu?.(
                `Prediksi POE saya bernilai Y = ${predictedY.toFixed(2)}, sedangkan hasil kurva observasi bernilai ${actualY.toFixed(2)} (deviasi ${deviationPct.toFixed(1)}%). Apa penyebab fisis perbedaan antara dugaan awal dan data eksperimen ini?`
              )
            }
            onAskDrLabMuAboutOutlier={() =>
              onAskDrLabMu?.('Bagaimana pengaruh titik outlier pada kurva regresi data praktikum saya?')
            }
          />

          <UncertaintyAnalysisCard
            metricLabel={activeDataset.y1AxisLabel}
            values={activeDataset.points.map((p) => p.y1)}
            theoreticalInput={uncertaintyTheoryInput}
            onChangeTheoreticalInput={setUncertaintyTheoryInput}
            nstInput={uncertaintyNstInput}
            onChangeNstInput={setUncertaintyNstInput}
            defaultOpen={false}
          />

          <DataObservationTable
            records={moduleRecords}
            onAddRecord={onAddManualRecord}
            onUpdateRecord={onUpdateRecord}
            onDeleteRecord={onDeleteRecord || (() => {})}
            onExportCSV={onExportCSV || (() => {})}
            moduleTitle={activeMod?.title}
            moduleId={moduleId}
            domain={effectiveDomain}
            activeStudentName={activeStudentName}
            activeGroupId={activeGroupId}
            xAxisLabel={axisMeta.xAxisLabel}
            y1AxisLabel={axisMeta.y1AxisLabel}
          />

          <div className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--comfort-text-muted)]">
              Sudah memeriksa grafik dan tabel pengamatan? Lanjutkan mengisi LKS &amp; kuis pemahaman.
            </span>
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                setActiveTab('lks-quiz');
              }}
              className="comfort-btn-primary px-4 py-2 min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Lanjut ke 2. LKS &amp; Kuis</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}

      {/* TAB 2: LKS & KUIS */}
      {activeTab === 'lks-quiz' && (
        <motion.div
          key="stage3-panel-lks-quiz"
          variants={TAB_PANEL_VARIANTS}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          <StudentWorksheetForm
            activeStudentName={activeStudentName}
            activeGroupId={activeGroupId}
            activeTier={activeTier}
            hypothesisNote={hypothesisNote}
            onChangeHypothesisNote={onChangeHypothesisNote}
            onSubmitQuizScore={onSubmitQuizScore}
            onPrintPDFReport={handlePrintPDFReport}
            onRotateGroup={onRotateGroup}
            onAskDrLabMu={onAskDrLabMu}
            lksAnswers={lksAnswers}
            onChangeLksAnswers={onChangeLksAnswers}
            observationRecords={moduleRecords}
            moduleId={moduleId}
            domain={effectiveDomain}
          />

          <DetailAccordion
            title="Kuis Penguasaan Konsep Pasca-Praktikum"
            meta="Evaluasi Mandiri"
            icon={<ClipboardCheck className="w-4 h-4 text-[var(--comfort-accent)]" aria-hidden="true" />}
            defaultOpen={false}
            testId="stage3-postlab-quiz-accordion"
            contentClassName="p-4 border-t border-[var(--comfort-border)]"
          >
            <PostLabMasteryQuiz
              records={moduleRecords}
              activeStudentName={activeStudentName}
              moduleId={moduleId}
              domain={effectiveDomain}
              onQuizCompleted={onSubmitQuizScore}
            />
          </DetailAccordion>

          <div className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--comfort-text-muted)]">
              Setelah mengirim LKS, tinjau ringkasan cetak A4 atau lanjut ke Tahap 4 untuk kolaborasi &amp; ekspor akhir.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  setActiveTab('summary-export');
                }}
                className="comfort-btn-secondary px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Lihat 3. Ringkasan &amp; Cetak</span>
              </button>
              {onProceedToReport && (
                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick();
                    onProceedToReport();
                  }}
                  className="comfort-btn-primary px-4 py-2 min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Lanjut Tahap 4: Kolaborasi &amp; Ekspor</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB 3: RINGKASAN & CETAK */}
      {activeTab === 'summary-export' && (
        <motion.div
          key="stage3-panel-summary-export"
          variants={TAB_PANEL_VARIANTS}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          {/* Automatic jsPDF Report Studio Card */}
          <section
            data-testid="stage3-pdf-studio-card"
            className="bg-[var(--comfort-surface)] border border-[var(--comfort-border)] rounded-xl overflow-hidden"
          >
            <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--comfort-border)]">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[var(--comfort-accent)]">
                  Dokumen Laporan Praktikum · Standar A4
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[var(--comfort-text)]">
                  Ringkasan Data, Grafik Kurva &amp; Kesimpulan Siswa
                </h2>
                <p className="text-xs text-[var(--comfort-text-muted)] comfort-report-prose">
                  Tulis atau susun draf kesimpulan dari hasil pengamatan Anda, lalu unduh laporan resmi A4 lengkap dengan grafik, tabel data, dan lembar pengesahan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="stage3-preview-report-btn"
                  onClick={() => handlePrintPDFReport()}
                  className="comfort-btn-secondary px-3.5 py-2.5 min-h-[40px] rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
                  <span>Pratinjau &amp; Edit A4</span>
                </button>
                <button
                  type="button"
                  data-testid="stage3-direct-pdf-btn"
                  onClick={handleDirectDownloadPDF}
                  disabled={isExportingPdf}
                  className="comfort-btn-primary px-4 py-2.5 min-h-[40px] rounded-lg font-bold text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-xs disabled:opacity-60"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isExportingPdf ? 'Menyusun PDF...' : 'Unduh Laporan PDF (.PDF)'}</span>
                </button>
              </div>
              {pdfErrorMsg && (
                <div
                  role="alert"
                  className="w-full mt-2 rounded-lg px-3 py-2 bg-[var(--comfort-danger-soft)] border border-[var(--comfort-danger-border)] text-xs text-[var(--comfort-danger)]"
                >
                  {pdfErrorMsg}
                </div>
              )}
            </div>

            {/* 4-Column Hairline OLS & Data Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] border-b border-[var(--comfort-border)]">
              <div className="px-4 py-3 space-y-0.5">
                <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                  Ringkasan Data
                </div>
                <div className="font-mono text-base font-bold text-[var(--comfort-text)] tabular-nums">
                  {liveStage3PdfSummary.sampleCount} sampel
                </div>
                <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
                  {liveStage3PdfSummary.xStats
                    ? `Rentang X: ${liveStage3PdfSummary.xStats.min.toFixed(1)}–${liveStage3PdfSummary.xStats.max.toFixed(1)}`
                    : 'Menunggu data'}
                </div>
              </div>

              <div className="px-4 py-3 space-y-0.5">
                <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                  Kesesuaian Kurva (R²)
                </div>
                <div className="font-mono text-base font-bold text-[var(--comfort-success)] tabular-nums">
                  {liveStage3PdfSummary.ols.hasValidFit
                    ? liveStage3PdfSummary.ols.rSquared.toFixed(4)
                    : 'N/A'}
                </div>
                <div className="text-2xs text-[var(--comfort-text-muted)] truncate">
                  {liveStage3PdfSummary.ols.precisionGrade}
                </div>
              </div>

              <div className="px-4 py-3 space-y-0.5">
                <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                  Persamaan &amp; Simpangan
                </div>
                <div className="font-mono text-xs font-bold text-[var(--comfort-accent)] truncate pt-0.5">
                  {liveStage3PdfSummary.ols.equationString}
                </div>
                <div className="text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums">
                  RMSE: {liveStage3PdfSummary.ols.hasValidFit ? liveStage3PdfSummary.ols.rmse.toFixed(4) : '—'}
                </div>
              </div>

              <div className="px-4 py-3 space-y-0.5">
                <div className="text-xs font-medium text-[var(--comfort-text-muted)]">
                  Status Kesimpulan
                </div>
                <div className="text-xs font-bold text-[var(--comfort-text)] pt-0.5">
                  {localConclusion.trim() ? 'Ditulis Praktikan' : 'Siap Disusun'}
                </div>
                <div className="text-2xs font-mono text-[var(--comfort-text-muted)]">
                  Kode: {liveStage3PdfSummary.verificationCode}
                </div>
              </div>
            </div>

            {/* Inline Student Conclusion Editor */}
            <div className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="stage3-conclusion-textarea"
                  className="text-xs font-bold text-[var(--comfort-text)]"
                >
                  Kesimpulan Praktikan (Disertakan dalam Laporan PDF)
                </label>
                <button
                  type="button"
                  data-testid="stage3-auto-conclusion-btn"
                  onClick={() => {
                    labSound.playClick(640);
                    handleConclusionInputChange(liveStage3PdfSummary.autoConclusionDraft);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-2xs font-semibold bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border border-[var(--comfort-accent-border)] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <FileText className="w-3 h-3" aria-hidden="true" />
                  <span>Bantu Susun Draf Kesimpulan</span>
                </button>
              </div>
              <textarea
                id="stage3-conclusion-textarea"
                data-testid="stage3-conclusion-textarea"
                rows={3}
                value={localConclusion}
                onChange={(e) => handleConclusionInputChange(e.target.value)}
                placeholder="Tuliskan kesimpulan percobaan Anda berdasarkan grafik pengamatan dan dugaan awal, atau klik 'Bantu Susun Draf Kesimpulan'..."
                className="w-full rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] px-3 py-2 text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] leading-relaxed focus:outline-none focus:border-[var(--comfort-accent)]"
              />
              <AnimatePresence>
                {pdfSuccessInfo && (
                  <motion.div
                    key="stage3-pdf-success-banner"
                    variants={BANNER_SLIDE_VARIANTS}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    data-testid="stage3-pdf-success-banner"
                    className="rounded-lg px-3 py-2 bg-[var(--comfort-success-soft)] border border-[var(--comfort-success-border)] text-xs text-[var(--comfort-success)] flex flex-wrap items-center gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      PDF berhasil diunduh: <strong className="font-mono">{pdfSuccessInfo.filename}</strong> ({pdfSuccessInfo.pageCount} halaman · {pdfSuccessInfo.sizeKb} KB)
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {hypothesisNote && (
              <div className={records.length >= 2 ? 'lg:col-span-6' : 'lg:col-span-12'}>
                <HypothesisScratchpadCard
                  moduleTitle={activeMod?.title || activeDataset.title}
                  note={hypothesisNote}
                  onChangeNote={(next) => onChangeHypothesisNote?.(next)}
                  records={records}
                />
              </div>
            )}

            {records.length >= 2 && (
              <div className={hypothesisNote ? 'lg:col-span-6' : 'lg:col-span-12'}>
                <ExperimentTrialComparePanel records={records} />
              </div>
            )}
          </div>

          {onProceedToReport && (
            <div className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--comfort-text-muted)]">
                Ringkasan sudah siap? Lanjutkan ke Tahap 4 untuk diskusi kelompok dan unduh laporan akhir.
              </span>
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  onProceedToReport();
                }}
                className="comfort-btn-primary px-4 py-2 min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Lanjut ke Tahap 4: Laporan</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}
        </motion.div>
      )}

      {reportModalData && (
        <AcademicReportPreviewModal
          isOpen={true}
          onClose={() => setReportModalData(null)}
          reportData={reportModalData}
          initialCurveModel={curveModel}
          onUpdateConclusion={handleConclusionInputChange}
        />
      )}
    </div>
  );
};
