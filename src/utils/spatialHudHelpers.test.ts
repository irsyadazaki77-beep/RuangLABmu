import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCursorChartPosition,
  computeExpDampingAlpha,
  decimateTelemetryFrames,
  extractNumericPair,
  filterCurriculumChapters,
  filterExperimentModules,
  filterRecordsForModule,
  formatCleanEquation,
  inferRecordModuleId,
  shouldConfirmLabExit,
} from './spatialHudHelpers';
import { EXPERIMENT_CATALOG } from '../registry/experimentRegistry';
import { CURRICULUM_CHAPTERS } from '../registry/curriculumChapters';
import { resolveStepFromParam } from '../hooks/useUrlRouterSync';

describe('spatialHudHelpers', () => {
  it('filters curriculum chapters by domain and formula/title search query', () => {
    const physicsChapters = filterCurriculumChapters(CURRICULUM_CHAPTERS, {
      domain: 'fisika',
      searchQuery: '',
      modules: EXPERIMENT_CATALOG,
    });
    assert.ok(physicsChapters.length > 0);
    assert.ok(physicsChapters.every((ch) => ch.domain === 'fisika'));

    const titrasiMatches = filterCurriculumChapters(CURRICULUM_CHAPTERS, {
      domain: 'all',
      searchQuery: 'Titrasi',
      modules: EXPERIMENT_CATALOG,
    });
    assert.ok(titrasiMatches.length >= 1);
  });

  it('filters experiment modules by domain, tier, and equation/title search', () => {
    const smaPhysics = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: 'fisika',
      activeTier: 'SMA',
      searchQuery: 'Newton',
    });
    assert.ok(smaPhysics.some((m) => m.id === 'newton-incline'));

    const allInChapter = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: 'all',
      activeTier: 'SMP',
      searchQuery: '',
      chapterNumber: 1,
      respectTierFilter: true,
    });
    assert.ok(allInChapter.length >= 1);
    assert.ok(allInChapter.every((m) => m.chapterNumber === 1));
  });

  it('guards exit confirmation only when session has observations or timeline progress', () => {
    assert.equal(shouldConfirmLabExit({ recordsCount: 0, timelineCount: 0 }), false);
    assert.equal(shouldConfirmLabExit({ recordsCount: 0, timelineCount: 4 }), false);
    assert.equal(shouldConfirmLabExit({ recordsCount: 1, timelineCount: 0 }), true);
    assert.equal(shouldConfirmLabExit({ recordsCount: 0, timelineCount: 12 }), true);
  });

  it('extracts numeric telemetry pairs and decimates ring-buffer frames safely', () => {
    assert.deepEqual(extractNumericPair({ speed: 4.5, acceleration: 2.1, label: 'ok' }), {
      primary: 4.5,
      secondary: 2.1,
    });
    assert.equal(extractNumericPair({ label: 'only-string' }), null);

    const frames = Array.from({ length: 240 }, (_, i) => ({
      simTime: i * 0.05,
      stateSnapshot: { speed: i * 0.1, acceleration: 9.81 },
    }));

    const series = decimateTelemetryFrames(frames, 60);
    assert.equal(series.length, 60);
    assert.equal(series[0].cursorIndex, 0);
    assert.equal(series[series.length - 1].cursorIndex, 239);
  });

  it('maps timelineCurrentTime to SVG cursor X position and computes bounded dt damping alpha', () => {
    assert.equal(computeCursorChartPosition(5, 0, 10, 40, 200), 140);
    assert.equal(computeCursorChartPosition(0, 0, 0, 40, 200), 240);
    assert.equal(computeCursorChartPosition(-5, 0, 10, 40, 200), 40);

    const alpha60 = computeExpDampingAlpha(1 / 60, 10);
    const alpha30 = computeExpDampingAlpha(1 / 30, 10);
    assert.ok(alpha30 > alpha60);
    assert.ok(alpha60 > 0 && alpha60 < 1);
    assert.ok(alpha30 > 0 && alpha30 < 1);
  });

  it('formats LaTeX formula tokens into readable Unicode equations', () => {
    assert.equal(formatCleanEquation('\\Sigma F = m \\cdot a'), 'Σ F = m · a');
    assert.equal(formatCleanEquation('q = m \\cdot c \\cdot \\Delta T'), 'q = m · c · Δ T');
    assert.equal(formatCleanEquation('T = 2\\pi \\sqrt{\\frac{L}{g}}'), 'T = 2π √(L / g)');
    assert.equal(
      formatCleanEquation('\\dot{V}_E = RR \\times TV / 1000'),
      'V\u0307_E = RR × TV / 1000'
    );
    assert.equal(
      formatCleanEquation(
        'E_{\\text{ion}} = \\frac{RT}{zF} \\ln\\left(\\frac{[Ion]_{\\text{luar}}}{[Ion]_{\\text{dalam}}}\\right) \\approx \\pm 61.5 \\log_{10}(x)'
      ),
      'E_ion = RT / zF ln([Ion]_luar / [Ion]_dalam) ≈ ± 61.5 log_10(x)'
    );
    assert.equal(
      formatCleanEquation('P_{A\\text{O}_2} = 100\\%, \\sum F_x \\in \\{1, 2\\}'),
      'P_AO_2 = 100%, ∑ F_x ∈ {1, 2}'
    );
    assert.equal(
      formatCleanEquation('V_{\\text{EKG}}(t) = \\sum_{i \\in \\{P,Q,R,S,T\\}} A_i\\exp(-t^2)'),
      'V_EKG(t) = ∑_i ∈ {P,Q,R,S,T} A_i exp(-t^2)'
    );
    assert.equal(
      formatCleanEquation('R_{\\text{vascular}}=\\frac{8\\eta L}{\\pi r^4}\\propto\\frac{\\eta}{r^4}'),
      'R_vascular = 8η L / π r^4 ∝ η / r^4'
    );
    assert.equal(
      formatCleanEquation('H^+ + OH^- \\rightarrow H_2O'),
      'H^+ + OH^- → H_2O'
    );
  });

  it('resolves deep-link workflow step aliases including intro and analytics cleanly', () => {
    assert.equal(resolveStepFromParam('intro'), 1);
    assert.equal(resolveStepFromParam('materi'), 1);
    assert.equal(resolveStepFromParam('hipotesis'), 1);
    assert.equal(resolveStepFromParam('briefing'), 1);
    assert.equal(resolveStepFromParam('simulation'), 2);
    assert.equal(resolveStepFromParam('analytics'), 3);
    assert.equal(resolveStepFromParam('analisis'), 3);
    assert.equal(resolveStepFromParam('analysis'), 3);
    assert.equal(resolveStepFromParam('report'), 4);
  });

  it('filters experiment records per module using explicit moduleId or title inference', () => {
    const sampleRecords = [
      {
        id: 'EXP-1',
        timestamp: '08:00:00',
        studentName: 'Alya',
        groupId: 'K1',
        domain: 'Fisika' as const,
        moduleId: 'newton-incline',
        experimentTitle: 'Hukum II Newton',
        parametersSummary: 'm=4 kg',
        keyMetrics: {},
        notes: '',
      },
      {
        id: 'EXP-2',
        timestamp: '08:05:00',
        studentName: 'Bima',
        groupId: 'K1',
        domain: 'Fisika' as const,
        experimentTitle: 'Kinematika Projektil & Gravitasi Mars',
        parametersSummary: 'v0=20 m/s',
        keyMetrics: {},
        notes: '',
      },
      {
        id: 'EXP-3',
        timestamp: '08:10:00',
        studentName: 'Citra',
        groupId: 'K2',
        domain: 'Kimia' as const,
        moduleId: 'thermo-calorimetry',
        experimentTitle: 'Kalorimetri',
        parametersSummary: '',
        keyMetrics: {},
        notes: '',
      },
    ];

    assert.equal(inferRecordModuleId(sampleRecords[1]), 'projectile-motion');
    const inclineOnly = filterRecordsForModule(sampleRecords, 'Fisika', 'newton-incline');
    assert.deepEqual(
      inclineOnly.map((r) => r.id),
      ['EXP-1']
    );
    const projectileOnly = filterRecordsForModule(sampleRecords, 'Fisika', 'projectile-motion');
    assert.deepEqual(
      projectileOnly.map((r) => r.id),
      ['EXP-2']
    );
  });

  it('formats every keyEquation across all 46 modules cleanly without leaked LaTeX or unbalanced parens', () => {
    assert.equal(EXPERIMENT_CATALOG.length, 46);
    const leakedPattern =
      /\\|\b(frac|rightleftharpoons|xrightarrow|rightarrow|left|right|text|mathrm|ll|gg|chi|tau|Pi)\b/;

    for (const mod of EXPERIMENT_CATALOG) {
      assert.ok(mod.keyEquations.length > 0, `${mod.id} missing keyEquations`);
      for (const rawEq of mod.keyEquations) {
        const formatted = formatCleanEquation(rawEq);
        assert.ok(formatted.length > 0, `${mod.id} empty formatted equation`);
        assert.equal(
          leakedPattern.test(formatted),
          false,
          `${mod.id} leaked LaTeX token in "${formatted}" (from "${rawEq}")`
        );

        let depth = 0;
        for (const ch of formatted) {
          if (ch === '(') depth += 1;
          if (ch === ')') depth -= 1;
          assert.ok(depth >= 0, `${mod.id} unmatched closing ')' in "${formatted}"`);
        }
        assert.equal(depth, 0, `${mod.id} unbalanced parens in "${formatted}"`);
      }
    }
  });
});
