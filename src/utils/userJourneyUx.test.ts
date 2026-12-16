import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPERIMENT_CATALOG,
  getExperimentById,
} from '../registry/experimentRegistry';
import { CURRICULUM_CHAPTERS } from '../registry/curriculumChapters';
import { computeDomainCurriculumProgress } from './classAnalyticsEngine';
import { getStageGuidance } from './guidedFlowHelper';
import {
  filterRecordsForModule,
  filterExperimentModules,
  filterCurriculumChapters,
} from './spatialHudHelpers';
import {
  buildModulePresetDataset,
  computeResidualsAndErrorBars,
  resolveModuleAxisMeta,
  generateDynamicWorksheetQuestions,
  generateDynamicPostLabQuiz,
} from './dynamicWorksheetEngine';
import {
  calculateCurveFitting,
  calculateLinearRegression,
  ExperimentRecord,
} from './scienceEngine';
import { computeReportDataSummary } from './pdfReportEngine';
import { generateAcademicReportHTML, AcademicReportData } from './academicReportExporter';
import { useLabStore } from '../stores/useLabStore';
import { useUIStore } from '../stores/useUIStore';

describe('End-to-End User-Journey UX Audit & Verification (Student & Teacher Personas)', () => {
  const firstPhysicsMod =
    EXPERIMENT_CATALOG.find((m) => m.domain === 'fisika') || EXPERIMENT_CATALOG[0];
  const secondPhysicsMod =
    EXPERIMENT_CATALOG.filter((m) => m.domain === 'fisika')[1] || EXPERIMENT_CATALOG[1];
  const firstChemMod =
    EXPERIMENT_CATALOG.find((m) => m.domain === 'kimia') || EXPERIMENT_CATALOG[2];

  beforeEach(() => {
    useLabStore.setState({
      isLobbyMode: true,
      workflowStep: 1,
      userRole: 'siswa',
      activeDomain: 'physics',
      activeModuleId: firstPhysicsMod.id,
    });
    useUIStore.setState({
      activeModal: null,
      activeMetrologyTool: 'none',
      vrStereoscopicMode: false,
      zenMode: false,
    });
  });

  it('Journey 1 (Lobby Discovery & Filter UX): Student searches, filters by domain/tier, and recovers from empty search without dead ends', () => {
    const progress = computeDomainCurriculumProgress(EXPERIMENT_CATALOG, [firstPhysicsMod.id]);
    assert.ok(progress.totalModules >= 45);
    assert.equal(progress.totalCompleted, 1);
    assert.equal(progress.domains.length, 5);

    const titleKeyword = firstPhysicsMod.title.split(' ')[0] || 'Hukum';
    const keywordSearch = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: 'all',
      activeTier: 'SMA',
      searchQuery: titleKeyword,
      respectTierFilter: false,
    });
    assert.ok(keywordSearch.length > 0);
    assert.ok(keywordSearch.some((m) => m.id === firstPhysicsMod.id));

    const chemChapters = filterCurriculumChapters(CURRICULUM_CHAPTERS, {
      domain: 'kimia',
      searchQuery: '',
      modules: EXPERIMENT_CATALOG,
    });
    assert.ok(chemChapters.length > 0);
    assert.ok(chemChapters.every((c) => c.domain === 'kimia'));

    const emptyQueryResults = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: 'fisika',
      activeTier: 'SMP',
      searchQuery: 'xyznonexistenttopic999',
      respectTierFilter: true,
    });
    assert.equal(emptyQueryResults.length, 0);

    const recoveredResults = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: 'all',
      activeTier: 'SMA',
      searchQuery: '',
      respectTierFilter: false,
    });
    assert.equal(recoveredResults.length, EXPERIMENT_CATALOG.length);
  });

  it('Journey 2 (Global Navigation & Command Palette UX): Student opens Command Palette and switches workflow stages 1 -> 2 -> 3 -> 4', () => {
    useUIStore.getState().openModal('command-palette');
    assert.equal(useUIStore.getState().activeModal, 'command-palette');
    useUIStore.getState().closeModal();
    assert.equal(useUIStore.getState().activeModal, null);

    useLabStore.getState().setIsLobbyMode(false);
    assert.equal(useLabStore.getState().isLobbyMode, false);
    assert.equal(useLabStore.getState().workflowStep, 1);

    useLabStore.getState().setWorkflowStep(2);
    assert.equal(useLabStore.getState().workflowStep, 2);
    useLabStore.getState().setWorkflowStep(3);
    assert.equal(useLabStore.getState().workflowStep, 3);
    useLabStore.getState().setWorkflowStep(4);
    assert.equal(useLabStore.getState().workflowStep, 4);
  });

  it('Journey 3 (Stage 1 Pre-Lab & Stage 2 Progressive 3D Data Recording UX): Student progresses from 0/3 -> 1/3 -> 2/3 -> 3/3 records with clear contextual guidance', () => {
    const mod = getExperimentById(firstPhysicsMod.id);
    assert.ok(mod);

    const stage1Initial = getStageGuidance({
      stage: 1,
      recordsCount: 0,
      k3Complied: false,
    });
    assert.equal(stage1Initial.isReadyToAdvance, true);
    assert.equal(stage1Initial.nextActionLabel, 'Mulai Percobaan');
    assert.ok(stage1Initial.progressLabel.includes('Baca aturan aman'));

    const stage1Ready = getStageGuidance({
      stage: 1,
      recordsCount: 0,
      k3Complied: true,
    });
    assert.equal(stage1Ready.isReadyToAdvance, true);
    assert.ok(stage1Ready.progressLabel.includes('Aturan aman sudah dibaca'));

    const stage2Zero = getStageGuidance({ stage: 2, recordsCount: 0 });
    assert.equal(stage2Zero.isReadyToAdvance, false);
    assert.ok(stage2Zero.instruction.includes('Catat Data'));

    const stage2One = getStageGuidance({ stage: 2, recordsCount: 1 });
    assert.equal(stage2One.isReadyToAdvance, false);
    assert.equal(stage2One.nextActionLabel, 'Catat 2 Data Lagi');

    const stage2Two = getStageGuidance({ stage: 2, recordsCount: 2 });
    assert.equal(stage2Two.isReadyToAdvance, false);
    assert.equal(stage2Two.nextActionLabel, 'Catat 1 Data Lagi');

    const stage2Three = getStageGuidance({ stage: 2, recordsCount: 3 });
    assert.equal(stage2Three.isReadyToAdvance, true);
    assert.equal(stage2Three.nextActionLabel, 'Lanjut ke Hasil & LKS');

    useUIStore.getState().cycleMetrologyTool();
    assert.equal(useUIStore.getState().activeMetrologyTool, 'ruler');
    useUIStore.getState().cycleMetrologyTool();
    assert.equal(useUIStore.getState().activeMetrologyTool, 'protractor');
    useUIStore.getState().cycleMetrologyTool();
    assert.equal(useUIStore.getState().activeMetrologyTool, 'probe');
    useUIStore.getState().cycleMetrologyTool();
    assert.equal(useUIStore.getState().activeMetrologyTool, 'none');

    useUIStore.getState().toggleVrStereoscopicMode();
    assert.equal(useUIStore.getState().vrStereoscopicMode, true);
  });

  it('Journey 4 (Stage 3 Zero-Data Recovery, 1-Click Sample Seeding, Regression & LKS Grading UX): Student seeds 5 sample points, runs regression, and grades LKS', () => {
    const mod = secondPhysicsMod;
    const axisMeta = resolveModuleAxisMeta(mod);
    const preset = buildModulePresetDataset(mod, 5);
    assert.equal(preset.points.length, 5);

    const seededRecords: ExperimentRecord[] = preset.points.map((pt, idx) => ({
      id: `SMP-${idx + 1}`,
      timestamp: '10:15:00',
      domain: 'Fisika',
      moduleId: mod.id,
      experimentTitle: mod.title,
      studentName: 'Alya Pratama',
      groupId: 'Kelompok 1',
      parametersSummary: `${axisMeta.xAxisLabel}: ${pt.x}`,
      keyMetrics: {
        [axisMeta.y1AxisLabel]: String(pt.y1),
      },
      notes: `Sampel kurasi modul (${pt.label})`,
      numericX: pt.x,
      numericY1: pt.y1,
      numericY2: pt.y2,
    }));

    const scoped = filterRecordsForModule(seededRecords, mod.domain, mod.id);
    assert.equal(scoped.length, 5);

    const fit = calculateCurveFitting(
      scoped.map((r) => ({ x: r.numericX!, y: r.numericY1! })),
      'linear'
    );
    assert.ok(Number.isFinite(fit.rSquared));
    const residuals = computeResidualsAndErrorBars(preset.points, fit);
    assert.ok(residuals.rmse >= 0);

    const questions = generateDynamicWorksheetQuestions(mod, scoped);
    assert.ok(questions.length >= 3);
    for (const q of questions) {
      assert.ok(Number.isFinite(q.correctValue));
      assert.ok(q.tolerance > 0);
      assert.ok(q.scaffoldedHints && q.scaffoldedHints.length >= 3);
    }

    const postLabQuiz = generateDynamicPostLabQuiz(mod, scoped);
    assert.equal(postLabQuiz.length, 3);
    assert.ok(postLabQuiz.every((item) => item.options.length === 4));
  });

  it('Journey 5 (Stage 4 Report Preview & Zero-Record Fallback UX): Student can preview and export full A4 report even if jumping directly to Stage 4 with 0 live records', () => {
    const mod = firstChemMod;
    const axisMeta = resolveModuleAxisMeta(mod);
    const preset = buildModulePresetDataset(mod, 5);
    const analysisPoints = preset.points.map((p) => ({
      label: p.label,
      x: p.x,
      y1: p.y1,
      y2: p.y2,
    }));
    const reg = calculateLinearRegression(analysisPoints.map((p) => ({ x: p.x, y: p.y1 })));

    const reportData: AcademicReportData = {
      experimentTitle: mod.title,
      studentName: 'Alya Pratama',
      groupId: 'Kelompok 1',
      tier: 'SMA',
      dateStr: '3 Desember 2026',
      timeStr: '16:30',
      domain: mod.domain,
      module: mod,
      records: [],
      analysisPoints,
      axisLabels: {
        x: axisMeta.xAxisLabel,
        y1: axisMeta.y1AxisLabel,
        y2: axisMeta.y2AxisLabel,
      },
      regressionSummary: {
        slope: reg.slopeM,
        intercept: reg.interceptC,
        rSquared: reg.rSquared,
        formula: reg.equationString,
        modelLabel: 'Regresi Linier (OLS)',
        equationString: reg.equationString,
      },
      hypothesisSummary: {
        independentVar: axisMeta.xAxisLabel,
        dependentVar: axisMeta.y1AxisLabel,
        hypothesisText: `Jika ${axisMeta.xAxisLabel} diperbesar, maka ${axisMeta.y1AxisLabel} meningkat linier.`,
        reflectionText: '',
      },
      poeEvaluationSummary: {
        predictedTrend: 'naik-linier',
        predictedX: analysisPoints[2].x,
        predictedY: analysisPoints[2].y1,
        actualYAtPredictedX: reg.slopeM * analysisPoints[2].x + reg.interceptC,
        deviationPct: 1.2,
      },
    };

    const pdfSummary = computeReportDataSummary(reportData, 'linear');
    assert.equal(pdfSummary.sampleCount, 5);
    assert.equal(pdfSummary.ols.hasValidFit, true);
    assert.ok(pdfSummary.autoConclusionDraft.length > 30);

    const html = generateAcademicReportHTML({
      ...reportData,
      conclusionNotes: pdfSummary.autoConclusionDraft,
    });
    assert.ok(html.includes(mod.title));
    assert.ok(html.includes('Alya Pratama'));
    assert.ok(html.includes(pdfSummary.autoConclusionDraft.slice(0, 25)));
  });
});
