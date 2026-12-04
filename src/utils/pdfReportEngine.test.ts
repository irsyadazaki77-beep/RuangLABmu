import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizePdfText,
  computeReportDataSummary,
  buildLabReportPdfDocument,
  buildPdfFilename,
} from './pdfReportEngine';
import type { AcademicReportData } from './academicReportExporter';
import type { ExperimentRecord } from './scienceEngine';

function createSampleRecords(): ExperimentRecord[] {
  return [
    {
      id: 'OBS-01',
      timestamp: '09:10:00',
      studentName: 'Budi Santoso',
      groupId: 'KELOMPOK-A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton pada Bidang Miring',
      parametersSummary: 'F = 10 N, m = 4 kg, θ = 0°',
      keyMetrics: { 'ΣF': '10 N', 'a': '2.50 m/s²' },
      numericX: 10,
      numericY1: 2.5,
      numericY2: 12.5,
      notes: 'Uji awal stabil',
    },
    {
      id: 'OBS-02',
      timestamp: '09:12:00',
      studentName: 'Budi Santoso',
      groupId: 'KELOMPOK-A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton pada Bidang Miring',
      parametersSummary: 'F = 20 N, m = 4 kg, θ = 0°',
      keyMetrics: { 'ΣF': '20 N', 'a': '5.00 m/s²' },
      numericX: 20,
      numericY1: 5.0,
      numericY2: 50.0,
      notes: 'Gerak seragam',
    },
    {
      id: 'OBS-03',
      timestamp: '09:15:00',
      studentName: 'Budi Santoso',
      groupId: 'KELOMPOK-A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton pada Bidang Miring',
      parametersSummary: 'F = 30 N, m = 4 kg, θ = 0°',
      keyMetrics: { 'ΣF': '30 N', 'a': '7.52 m/s²' },
      numericX: 30,
      numericY1: 7.52,
      numericY2: 112.8,
      notes: 'Presisi tinggi',
    },
    {
      id: 'OBS-04',
      timestamp: '09:18:00',
      studentName: 'Budi Santoso',
      groupId: 'KELOMPOK-A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton pada Bidang Miring',
      parametersSummary: 'F = 40 N, m = 4 kg, θ = 0°',
      keyMetrics: { 'ΣF': '40 N', 'a': '9.98 m/s²' },
      numericX: 40,
      numericY1: 9.98,
      numericY2: 199.2,
      notes: 'Mendekati teori',
    },
  ];
}

function createBaseReportData(records: ExperimentRecord[]): AcademicReportData {
  return {
    experimentTitle: 'Hukum II Newton pada Bidang Miring',
    studentName: 'Budi Santoso',
    groupId: 'KELOMPOK-A',
    tier: 'SMA',
    dateStr: '12 Oktober 2026',
    timeStr: '09:30',
    domain: 'Fisika',
    records,
    axisLabels: {
      x: 'Gaya Resultan ΣF (N)',
      y1: 'Percepatan a (m/s²)',
    },
    hypothesisSummary: {
      independentVar: 'Gaya Resultan ΣF (N)',
      dependentVar: 'Percepatan a (m/s²)',
      hypothesisText: 'Percepatan balok berbanding lurus terhadap gaya resultan yang bekerja.',
      reflectionText: '',
    },
    uncertaintySummary: {
      metricLabel: 'Percepatan a (m/s²)',
      n: 4,
      mean: 6.25,
      sampleStdDev: 3.227,
      standardErrorMean: 1.613,
      instrumentUncertainty: 0.05,
      combinedUncertainty: 1.614,
      relativeUncertaintyPct: 25.82,
      percentErrorVsTheory: 0.4,
      precisionGrade: 'Presisi Tinggi',
      recommendedSignificantFigures: 3,
    },
    poeEvaluationSummary: {
      predictedTrend: 'naik-linier',
      predictedX: 25,
      predictedY: 6.3,
      actualYAtPredictedX: 6.25,
      deviationPct: 0.8,
    },
    worksheetScore: {
      score: 92,
      correctCount: 9,
      totalCount: 10,
    },
    conclusionNotes:
      'Hasil percobaan menunjukkan hubungan linier kuat antara gaya resultan ΣF dan percepatan a sesuai Hukum II Newton (a = ΣF / m).',
  };
}

describe('pdfReportEngine', () => {
  it('sanitizes Greek symbols, arrows, inequalities, angle signs, and subscripts into Latin-1 safe text for jsPDF Helvetica', () => {
    const raw = 'ΣF = m·a ≥ 0 → Δx = v₀·t + ½a·t² (θ = 30°, ∠=45°, μ = 0.2, ±0.05, ✓)';
    const clean = sanitizePdfText(raw);

    assert.ok(clean.includes('SigmaF = m·a >= 0 -> Deltax = v0·t + 1/2a·t²'));
    assert.ok(clean.includes('theta = 30°'));
    assert.ok(clean.includes('sudut =45°'));
    assert.ok(clean.includes('u = 0.2'));
    assert.ok(clean.includes('±0.05'));
    assert.ok(clean.includes('[OK]'));
    // Ensure every character is within ASCII/Latin-1 (no code point > 0xFF)
    for (const ch of clean) {
      assert.ok(
        ch.charCodeAt(0) <= 0xff,
        `Unexpected non-Latin-1 character "${ch}" (U+${ch.charCodeAt(0).toString(16)})`
      );
    }
  });

  it('computes exact descriptive statistics, OLS regression (slope, intercept, R², RMSE), and auto-conclusion from records', () => {
    const data = createBaseReportData(createSampleRecords());
    const summary = computeReportDataSummary(data, 'linear');

    assert.equal(summary.sampleCount, 4);
    assert.equal(summary.validNumericCount, 4);
    assert.ok(summary.xStats);
    assert.ok(summary.yStats);
    assert.equal(summary.xStats.min, 10);
    assert.equal(summary.xStats.max, 40);
    assert.equal(summary.xStats.mean, 25);
    assert.equal(summary.yStats.mean, 6.25);

    assert.equal(summary.ols.hasValidFit, true);
    assert.ok(Math.abs(summary.ols.slope - 0.2496) < 0.005, `Unexpected slope ${summary.ols.slope}`);
    assert.ok(summary.ols.rSquared > 0.999, `Expected R² > 0.999, got ${summary.ols.rSquared}`);
    assert.ok(summary.ols.rmse < 0.05, `Expected RMSE < 0.05, got ${summary.ols.rmse}`);
    assert.ok(summary.ols.precisionGrade.includes('Sangat Presisi'));
    assert.match(summary.verificationCode, /^RLM-FIS-[0-9A-F]{6}$/);

    // Auto-drafted conclusion references real computed statistics & title
    assert.ok(summary.autoConclusionDraft.includes('Hukum II Newton'));
    assert.ok(summary.autoConclusionDraft.includes('R² ='));
    assert.ok(summary.autoConclusionDraft.includes('RMSE ='));
    assert.ok(summary.autoConclusionDraft.includes('hipotesis awal'));
  });

  it('never fabricates a fake R² when fewer than 2 distinct X points exist', () => {
    const singleRec = createSampleRecords().slice(0, 1);
    const data = createBaseReportData(singleRec);
    delete data.regressionSummary;

    const summary = computeReportDataSummary(data, 'linear');
    assert.equal(summary.ols.hasValidFit, false);
    assert.equal(summary.ols.rSquared, 0);
    assert.ok(summary.ols.equationString.includes('minimal 2'));
    assert.ok(!summary.ols.equationString.includes('0.9920'));
  });

  it('generates a valid multi-section jsPDF binary document with %PDF- header and vector OLS chart', async () => {
    const data = createBaseReportData(createSampleRecords());
    const result = await buildLabReportPdfDocument(data, {
      curveModel: 'linear',
      supervisorName: 'Dra. Siti Aminah, M.Pd.',
      studentConclusion:
        'Kesimpulan khusus siswa: Semakin besar gaya dorong ΣF, semakin besar percepatan a secara linier dengan gradien 1/m ≈ 0.25 kg⁻¹.',
    });

    assert.ok(result.pageCount >= 1, 'Expected at least 1 PDF page');
    assert.ok(result.filename.endsWith('.pdf'));
    assert.ok(result.filename.includes('Budi_Santoso'));

    const arrayBuf = result.doc.output('arraybuffer');
    assert.ok(arrayBuf.byteLength > 2500, `PDF too small (${arrayBuf.byteLength} bytes)`);

    const headerStr = new TextDecoder('latin1').decode(new Uint8Array(arrayBuf.slice(0, 8)));
    assert.ok(headerStr.startsWith('%PDF-'), `Expected %PDF- header, got "${headerStr}"`);
  });

  it('supports quadratic curve fitting and optional section toggles cleanly', async () => {
    const data = createBaseReportData(createSampleRecords());
    const compact = await buildLabReportPdfDocument(data, {
      curveModel: 'quadratic',
      includeDataSummary: true,
      includeOlsSection: true,
      includeOlsChart: false,
      includeObservationTable: false,
      includeSignatureBlock: false,
    });

    assert.equal(compact.summary.ols.modelType, 'quadratic');
    assert.equal(compact.pageCount, 1);
    const bytes = compact.doc.output('arraybuffer');
    assert.ok(bytes.byteLength > 1500);
  });

  it('builds safe sanitized PDF filenames', () => {
    const data = createBaseReportData([]);
    data.experimentTitle = 'Hukum II Newton: ΣF = m·a (θ = 30°)';
    data.studentName = 'Siti / Nurhaliza!';
    const filename = buildPdfFilename(data);
    assert.match(filename, /^Laporan_Praktikum_[a-zA-Z0-9_]+\.pdf$/);
  });
});
