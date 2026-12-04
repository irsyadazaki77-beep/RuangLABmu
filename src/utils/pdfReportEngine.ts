import type { jsPDF } from 'jspdf';
import type { AcademicReportData } from './academicReportExporter';
import {
  CurveFitResult,
  CurveModelType,
  calculateCurveFitting,
  detectRegressionOutliers,
} from './scienceEngine';
import { formatLatexToReadableMath } from './mathTextFormatter';

export interface PdfReportOptions {
  curveModel: CurveModelType;
  includeDataSummary: boolean;
  includeOlsSection: boolean;
  includeOlsChart: boolean;
  includeObservationTable: boolean;
  includeUncertainty: boolean;
  includeSnapshots3D: boolean;
  includeSignatureBlock: boolean;
  supervisorName: string;
  institutionName: string;
  studentConclusion?: string;
  discussionNotes?: string;
}

export const DEFAULT_PDF_REPORT_OPTIONS: PdfReportOptions = {
  curveModel: 'linear',
  includeDataSummary: true,
  includeOlsSection: true,
  includeOlsChart: true,
  includeObservationTable: true,
  includeUncertainty: true,
  includeSnapshots3D: true,
  includeSignatureBlock: true,
  supervisorName: '',
  institutionName: 'RUANGLABMU - LABORATORIUM SAINS VIRTUAL TERINTEGRASI',
};

export interface NumericSeriesStats {
  n: number;
  min: number;
  max: number;
  mean: number;
  stdDev: number;
}

export interface ReportDataPoint {
  label: string;
  x: number;
  y: number;
  y2?: number;
}

export interface ComputedOlsSummary {
  hasValidFit: boolean;
  modelType: CurveModelType;
  modelLabel: string;
  equationString: string;
  slope: number;
  intercept: number;
  rSquared: number;
  varianceExplainedPct: number;
  rmse: number;
  mae: number;
  percentError: number | null;
  precisionGrade: string;
  precisionColor: [number, number, number];
  expectedSlopeMeaning?: string;
  outlierCount: number;
  rSquaredClean: number;
  fit: CurveFitResult | null;
}

export interface ComputedReportSummary {
  sampleCount: number;
  validNumericCount: number;
  xAxisLabel: string;
  yAxisLabel: string;
  dataPoints: ReportDataPoint[];
  xStats: NumericSeriesStats | null;
  yStats: NumericSeriesStats | null;
  ols: ComputedOlsSummary;
  verificationCode: string;
  autoConclusionDraft: string;
}

export interface GeneratedPdfResult {
  doc: jsPDF;
  filename: string;
  pageCount: number;
  summary: ComputedReportSummary;
}

export interface GeneratedPdfBlobResult {
  blob: Blob;
  blobUrl: string;
  filename: string;
  pageCount: number;
  sizeKb: number;
  summary: ComputedReportSummary;
}

const UNICODE_TO_PDF_SAFE_MAP: Record<string, string> = {
  'Σ': 'Sigma',
  'Δ': 'Delta',
  'θ': 'theta',
  'Θ': 'Theta',
  'π': 'pi',
  'Π': 'Pi',
  'μ': 'u',
  'ω': 'omega',
  'Ω': 'Ohm',
  'λ': 'lambda',
  'α': 'alpha',
  'β': 'beta',
  'γ': 'gamma',
  'ρ': 'rho',
  'η': 'eta',
  'σ': 'sigma',
  'φ': 'phi',
  'Φ': 'Phi',
  'τ': 'tau',
  'ε': 'epsilon',
  '→': '->',
  '←': '<-',
  '↔': '<->',
  '⇒': '=>',
  '⇔': '<=>',
  '≥': '>=',
  '≤': '<=',
  '≈': '~',
  '≠': '!=',
  '∞': 'inf',
  '√': 'sqrt',
  '∠': 'sudut ',
  '−': '-',
  '–': '-',
  '—': '--',
  '•': '*',
  '●': '*',
  '◆': '*',
  '▲': '^',
  '✓': '[OK]',
  '✔': '[OK]',
  '✗': '[X]',
  '✘': '[X]',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '…': '...',
  '☉': 'Matahari',
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  '₊': '+',
  '₋': '-',
  '₌': '=',
  '₍': '(',
  '₎': ')',
  'ₐ': 'a',
  'ₑ': 'e',
  'ₕ': 'h',
  'ᵢ': 'i',
  'ⱼ': 'j',
  'ₖ': 'k',
  'ₗ': 'l',
  'ₘ': 'm',
  'ₙ': 'n',
  'ₒ': 'o',
  'ₚ': 'p',
  'ᵣ': 'r',
  'ₛ': 's',
  'ₜ': 't',
  'ᵤ': 'u',
  'ᵥ': 'v',
  'ₓ': 'x',
  '⁰': '^0',
  '¹': '^1',
  '⁴': '^4',
  '⁵': '^5',
  '⁶': '^6',
  '⁷': '^7',
  '⁸': '^8',
  '⁹': '^9',
  '⁺': '+',
  '⁻': '-',
  '⁼': '=',
  '⁽': '(',
  '⁾': ')',
  'ⁿ': '^n',
  'ⁱ': '^i',
  '∝': ' prop ',
  '⇌': '<=>',
  '≡': '==',
  '∓': '-/+',
  '∂': 'd',
  '∇': 'del',
  '∫': 'int ',
  'δ': 'delta',
  'ψ': 'psi',
  'Ψ': 'Psi',
  'Γ': 'Gamma',
  'Λ': 'Lambda',
  'ν': 'nu',
  'κ': 'kappa',
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
};

/**
 * Sanitizes Unicode scientific text into WinAnsi/Latin-1 safe strings for jsPDF's built-in Helvetica font,
 * preventing garbled mojibake for Greek symbols, math operators, arrows, subscripts, and typography marks.
 */
export function sanitizePdfText(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  const rawStr = String(input);
  const raw = /[\\$]/.test(rawStr) ? formatLatexToReadableMath(rawStr) : rawStr;
  let out = '';
  for (const ch of raw) {
    if (ch in UNICODE_TO_PDF_SAFE_MAP) {
      out += UNICODE_TO_PDF_SAFE_MAP[ch];
    } else {
      const code = ch.charCodeAt(0);
      // Preserve standard printable ASCII, newline/tab, and valid Latin-1 symbols (e.g. ±, °, ², ³, ·, ×, ÷, µ)
      if (
        code === 0x09 ||
        code === 0x0a ||
        code === 0x0d ||
        (code >= 0x20 && code <= 0x7e) ||
        (code >= 0xa0 && code <= 0xff)
      ) {
        out += ch;
      }
    }
  }
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}

function computeSeriesStats(values: number[]): NumericSeriesStats | null {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return null;
  const n = finite.length;
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const mean = finite.reduce((acc, v) => acc + v, 0) / n;
  const variance =
    n > 1
      ? finite.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1)
      : 0;
  const stdDev = Math.sqrt(variance);
  return {
    n,
    min: Number(min.toFixed(4)),
    max: Number(max.toFixed(4)),
    mean: Number(mean.toFixed(4)),
    stdDev: Number(stdDev.toFixed(4)),
  };
}

function classifyR2Precision(rSquared: number): {
  grade: string;
  color: [number, number, number];
} {
  if (rSquared >= 0.98) {
    return { grade: 'Sangat Presisi (A)', color: [5, 150, 105] };
  }
  if (rSquared >= 0.95) {
    return { grade: 'Presisi Tinggi (A-)', color: [16, 185, 129] };
  }
  if (rSquared >= 0.85) {
    return { grade: 'Korelasi Baik (B)', color: [2, 132, 199] };
  }
  if (rSquared >= 0.7) {
    return { grade: 'Korelasi Sedang (C)', color: [217, 119, 6] };
  }
  return { grade: 'Perlu Evaluasi Ulang (D)', color: [220, 38, 38] };
}

function buildDeterministicVerificationCode(data: AcademicReportData): string {
  const seed = `${data.experimentTitle}|${data.studentName}|${data.groupId}|${data.dateStr}|${data.records.length}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  const domainTag = (data.domain || 'LAB')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  return `RLM-${domainTag}-${hex}`;
}

export function buildPdfFilename(data: AcademicReportData): string {
  const safeTitle = sanitizePdfText(data.experimentTitle)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
  const safeStudent = sanitizePdfText(data.studentName)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return `Laporan_Praktikum_${safeTitle || 'RuangLABmu'}_${safeStudent || 'Siswa'}.pdf`;
}

/**
 * Generates a scientifically accurate, data-grounded Indonesian conclusion draft
 * from the actual observed dataset, OLS regression metrics, uncertainty, and hypothesis.
 */
export function generateAutoConclusionDraft(
  data: AcademicReportData,
  summary: Omit<ComputedReportSummary, 'autoConclusionDraft'>
): string {
  const title = data.experimentTitle || 'Praktikum Sains';
  const xLabel = summary.xAxisLabel || 'variabel bebas (X)';
  const yLabel = summary.yAxisLabel || 'variabel terikat (Y)';
  const n = summary.validNumericCount || summary.sampleCount;

  const sentences: string[] = [];

  if (summary.ols.hasValidFit && summary.xStats && summary.yStats) {
    const dirWord =
      summary.ols.slope > 1e-6
        ? 'berbanding lurus (korelasi positif)'
        : summary.ols.slope < -1e-6
        ? 'berbanding terbalik (korelasi negatif)'
        : 'relatif konstan';

    sentences.push(
      `Berdasarkan hasil praktikum "${title}" dengan ${n} titik data pengamatan pada rentang ${xLabel} sebesar ${summary.xStats.min.toFixed(
        2
      )} hingga ${summary.xStats.max.toFixed(2)} (rerata ${summary.xStats.mean.toFixed(
        2
      )}), diperoleh hubungan yang ${dirWord} terhadap ${yLabel} (rerata ${summary.yStats.mean.toFixed(
        2
      )}, simpangan baku ${summary.yStats.stdDev.toFixed(3)}).`
    );

    const slopeClause = summary.ols.expectedSlopeMeaning
      ? ` Nilai gradien m = ${summary.ols.slope.toFixed(
          4
        )} merepresentasikan ${summary.ols.expectedSlopeMeaning.toLowerCase()}.`
      : ` Kemiringan kurva diperoleh sebesar m = ${summary.ols.slope.toFixed(
          4
        )} dengan intersep c = ${summary.ols.intercept.toFixed(4)}.`;

    sentences.push(
      `Analisis ${summary.ols.modelLabel} menghasilkan persamaan ${summary.ols.equationString} dengan koefisien determinasi R² = ${summary.ols.rSquared.toFixed(
        4
      )} (${summary.ols.varianceExplainedPct.toFixed(
        1
      )}% variansi data dijelaskan oleh model) dan galat rata-rata RMSE = ${summary.ols.rmse.toFixed(
        4
      )}, yang diklasifikasikan ${summary.ols.precisionGrade}.${slopeClause}`
    );
  } else if (summary.sampleCount > 0) {
    sentences.push(
      `Praktikum "${title}" telah merekam ${summary.sampleCount} baris data pengamatan. Untuk memperoleh analisis regresi OLS yang valid (kemiringan m, intersep c, dan koefisien R²), diperlukan minimal 2 variasi nilai variabel bebas (X) yang berbeda.`
    );
  } else {
    sentences.push(
      `Sesi praktikum "${title}" telah diinisialisasi; lakukan pencatatan data pengamatan pada eksperimen untuk melengkapi kesimpulan kuantitatif berbasis regresi OLS.`
    );
  }

  if (data.uncertaintySummary && data.uncertaintySummary.n > 0) {
    const u = data.uncertaintySummary;
    const theoryPart =
      u.percentErrorVsTheory !== null
        ? ` serta galat relatif terhadap nilai teoretis sebesar ${u.percentErrorVsTheory.toFixed(2)}%`
        : '';
    sentences.push(
      `Hasil pengukuran ${u.metricLabel} tercatat sebesar ${u.mean.toFixed(
        3
      )} ± ${u.combinedUncertainty.toFixed(3)} (ketidakpastian relatif ${u.relativeUncertaintyPct.toFixed(
        2
      )}%, kategori ${u.precisionGrade})${theoryPart}.`
    );
  }

  if (data.hypothesisSummary?.hypothesisText?.trim()) {
    const alignText =
      summary.ols.hasValidFit && summary.ols.rSquared >= 0.85
        ? 'mendukung hipotesis awal praktikan secara kuantitatif'
        : summary.ols.hasValidFit
        ? 'menunjukkan penyimpangan moderat terhadap hipotesis awal sehingga perlu evaluasi ralat sistematis/acak'
        : 'perlu diverifikasi lebih lanjut dengan penambahan variasi data uji';
    sentences.push(
      `Secara keseluruhan, data empiris yang diperoleh ${alignText} dan memverifikasi prinsip dasar ${data.domain || 'sains'} pada modul ini.`
    );
  } else {
    sentences.push(
      `Dengan demikian, percobaan ini berhasil memvalidasi hubungan kuantitatif antar variabel sesuai teori ${data.domain || 'sains'} yang dipelajari.`
    );
  }

  return sentences.join(' ');
}

/**
 * Pure deterministic aggregator that computes descriptive statistics, real OLS regression,
 * residuals/RMSE, outlier count, verification ID, and an automatic scientific conclusion draft.
 */
export function computeReportDataSummary(
  data: AcademicReportData,
  curveModel: CurveModelType = 'linear'
): ComputedReportSummary {
  const xAxisLabel =
    data.axisLabels?.x ||
    data.hypothesisSummary?.independentVar ||
    data.module?.defaultRegressionAxes?.xKey ||
    'Variabel Bebas (X)';
  const yAxisLabel =
    data.axisLabels?.y1 ||
    data.hypothesisSummary?.dependentVar ||
    data.module?.defaultRegressionAxes?.yKey ||
    'Variabel Terikat (Y)';

  // Prefer explicit analysisPoints when supplied (e.g., Stage 3 active chart dataset),
  // otherwise extract directly from recorded observations.
  const extractedPoints: ReportDataPoint[] =
    data.analysisPoints && data.analysisPoints.length > 0
      ? data.analysisPoints
          .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y1))
          .map((p, idx) => ({
            label: p.label || `Data ${idx + 1}`,
            x: p.x,
            y: p.y1,
            y2: p.y2,
          }))
      : data.records
          .filter(
            (r) =>
              typeof r.numericX === 'number' &&
              Number.isFinite(r.numericX) &&
              typeof r.numericY1 === 'number' &&
              Number.isFinite(r.numericY1)
          )
          .map((r, idx) => ({
            label: r.id || `Uji ${idx + 1}`,
            x: r.numericX as number,
            y: r.numericY1 as number,
            y2: r.numericY2,
          }));

  const xStats = computeSeriesStats(extractedPoints.map((p) => p.x));
  const yStats = computeSeriesStats(extractedPoints.map((p) => p.y));

  const distinctXCount = new Set(extractedPoints.map((p) => p.x)).size;
  const canComputeFit = extractedPoints.length >= 2 && distinctXCount >= 2;

  let ols: ComputedOlsSummary;

  if (canComputeFit) {
    const fit = calculateCurveFitting(
      extractedPoints.map((p) => ({ x: p.x, y: p.y })),
      curveModel
    );
    const absResiduals = extractedPoints.map((p) => Math.abs(p.y - fit.evaluateAt(p.x)));
    const sqResiduals = absResiduals.map((r) => r * r);
    const rmse = Math.sqrt(sqResiduals.reduce((a, b) => a + b, 0) / extractedPoints.length);
    const mae = absResiduals.reduce((a, b) => a + b, 0) / extractedPoints.length;

    const outlierCheck =
      extractedPoints.length >= 3
        ? detectRegressionOutliers(
            extractedPoints.map((p) => ({ x: p.x, y: p.y, label: p.label }))
          )
        : null;

    const precision = classifyR2Precision(fit.rSquared);
    const percentError =
      data.uncertaintySummary?.percentErrorVsTheory ??
      data.regressionSummary?.percentError ??
      null;

    ols = {
      hasValidFit: true,
      modelType: fit.modelType,
      modelLabel: fit.modelLabel,
      equationString: fit.equationString,
      slope: fit.slopeM,
      intercept: fit.interceptC,
      rSquared: fit.rSquared,
      varianceExplainedPct: Number((fit.rSquared * 100).toFixed(2)),
      rmse: Number(rmse.toFixed(4)),
      mae: Number(mae.toFixed(4)),
      percentError,
      precisionGrade: precision.grade,
      precisionColor: precision.color,
      expectedSlopeMeaning:
        data.regressionSummary?.expectedSlopeMeaning ||
        data.module?.defaultRegressionAxes?.expectedSlopeMeaning,
      outlierCount: outlierCheck ? outlierCheck.outliers.length : 0,
      rSquaredClean: outlierCheck ? outlierCheck.rSquaredClean : fit.rSquared,
      fit,
    };
  } else if (data.regressionSummary) {
    const reg = data.regressionSummary;
    const precision = classifyR2Precision(reg.rSquared);
    ols = {
      hasValidFit: true,
      modelType: curveModel,
      modelLabel: reg.modelLabel || 'Regresi Linier (OLS)',
      equationString: reg.equationString || reg.formula,
      slope: reg.slope,
      intercept: reg.intercept,
      rSquared: reg.rSquared,
      varianceExplainedPct: Number((reg.rSquared * 100).toFixed(2)),
      rmse: 0,
      mae: 0,
      percentError: reg.percentError ?? data.uncertaintySummary?.percentErrorVsTheory ?? null,
      precisionGrade: precision.grade,
      precisionColor: precision.color,
      expectedSlopeMeaning:
        reg.expectedSlopeMeaning || data.module?.defaultRegressionAxes?.expectedSlopeMeaning,
      outlierCount: data.outlierSummary?.outlierCount ?? 0,
      rSquaredClean: data.outlierSummary?.rSquaredClean ?? reg.rSquared,
      fit: null,
    };
  } else {
    ols = {
      hasValidFit: false,
      modelType: curveModel,
      modelLabel: 'Regresi Linier (OLS)',
      equationString: 'Belum cukup data (minimal 2 titik variasi X)',
      slope: 0,
      intercept: 0,
      rSquared: 0,
      varianceExplainedPct: 0,
      rmse: 0,
      mae: 0,
      percentError: null,
      precisionGrade: 'Data Belum Memadai',
      precisionColor: [100, 116, 139],
      expectedSlopeMeaning: data.module?.defaultRegressionAxes?.expectedSlopeMeaning,
      outlierCount: 0,
      rSquaredClean: 0,
      fit: null,
    };
  }

  const verificationCode = buildDeterministicVerificationCode(data);
  const partialSummary: Omit<ComputedReportSummary, 'autoConclusionDraft'> = {
    sampleCount: Math.max(data.records.length, extractedPoints.length),
    validNumericCount: extractedPoints.length,
    xAxisLabel,
    yAxisLabel,
    dataPoints: extractedPoints,
    xStats,
    yStats,
    ols,
    verificationCode,
  };

  return {
    ...partialSummary,
    autoConclusionDraft: generateAutoConclusionDraft(data, partialSummary),
  };
}

function formatAxisTick(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1000) return value.toFixed(0);
  if (abs >= 100) return value.toFixed(1);
  if (abs >= 1) return value.toFixed(2).replace(/\.00$/, '');
  return value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Draws a crisp, native vector OLS scatter plot + fitted curve + residuals directly onto the jsPDF canvas.
 */
function drawVectorOlsChart(
  doc: jsPDF,
  x0: number,
  y0: number,
  width: number,
  height: number,
  summary: ComputedReportSummary,
  poePoint?: { x: number; y: number }
): void {
  const { dataPoints, ols, xAxisLabel, yAxisLabel } = summary;

  // Outer card background & border
  doc.setFillColor(252, 253, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(x0, y0, width, height, 2, 2, 'FD');

  // Chart Header Bar
  doc.setFillColor(241, 245, 249);
  doc.rect(x0 + 0.2, y0 + 0.2, width - 0.4, 8.5, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(x0, y0 + 8.7, x0 + width, y0 + 8.7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    sanitizePdfText(`Visualisasi Sebaran Data & ${ols.modelLabel}`),
    x0 + 3.5,
    y0 + 5.7
  );

  // Equation & R^2 badge on header right
  const badgeText = ols.hasValidFit
    ? sanitizePdfText(`${ols.equationString}  |  R² = ${ols.rSquared.toFixed(4)}`)
    : 'Menunggu >= 2 variasi data X';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(ols.precisionColor[0], ols.precisionColor[1], ols.precisionColor[2]);
  doc.text(badgeText, x0 + width - 3.5, y0 + 5.7, { align: 'right' });

  const padLeft = 22;
  const padRight = 8;
  const padTop = 13;
  const padBottom = 14.5;
  const plotX = x0 + padLeft;
  const plotY = y0 + padTop;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  if (dataPoints.length < 2 || !ols.hasValidFit) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Minimal 2 titik pengamatan dengan nilai X berbeda diperlukan untuk menggambar grafik regresi OLS.',
      x0 + width / 2,
      plotY + plotH / 2,
      { align: 'center', maxWidth: width - 20 }
    );
    return;
  }

  // Compute plot domain bounds (including curve samples & optional POE point)
  const allX = dataPoints.map((p) => p.x);
  const allY = dataPoints.map((p) => p.y);
  if (poePoint && Number.isFinite(poePoint.x) && Number.isFinite(poePoint.y)) {
    allX.push(poePoint.x);
    allY.push(poePoint.y);
  }

  let minX = Math.min(...allX);
  let maxX = Math.max(...allX);
  let minY = Math.min(...allY);
  let maxY = Math.max(...allY);

  const evalFn = ols.fit
    ? ols.fit.evaluateAt
    : (xVal: number) => ols.slope * xVal + ols.intercept;

  // Include curve extremities in Y range
  const curveSteps = 48;
  const curveSamples: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= curveSteps; i++) {
    const cx = minX + ((maxX - minX) * i) / curveSteps;
    const cy = evalFn(cx);
    if (Number.isFinite(cy)) {
      curveSamples.push({ x: cx, y: cy });
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
  }

  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const domainMinX = minX - spanX * 0.08;
  const domainMaxX = maxX + spanX * 0.08;
  const domainMinY = minY - spanY * 0.12;
  const domainMaxY = maxY + spanY * 0.12;

  const mapX = (vx: number) =>
    plotX + ((vx - domainMinX) / (domainMaxX - domainMinX)) * plotW;
  const mapY = (vy: number) =>
    plotY + plotH - ((vy - domainMinY) / (domainMaxY - domainMinY)) * plotH;

  // Plot background
  doc.setFillColor(255, 255, 255);
  doc.rect(plotX, plotY, plotW, plotH, 'F');

  // Gridlines & axis ticks (4 intervals)
  const ticks = 4;
  doc.setLineWidth(0.18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);

  for (let i = 0; i <= ticks; i++) {
    const ratio = i / ticks;
    // Horizontal grid & Y tick
    const gy = plotY + plotH - ratio * plotH;
    const yVal = domainMinY + ratio * (domainMaxY - domainMinY);
    doc.setDrawColor(226, 232, 240);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setTextColor(71, 85, 105);
    doc.text(formatAxisTick(yVal), plotX - 1.8, gy + 1.1, { align: 'right' });

    // Vertical grid & X tick
    const gx = plotX + ratio * plotW;
    const xVal = domainMinX + ratio * (domainMaxX - domainMinX);
    doc.setDrawColor(226, 232, 240);
    doc.line(gx, plotY, gx, plotY + plotH);
    doc.setTextColor(71, 85, 105);
    doc.text(formatAxisTick(xVal), gx, plotY + plotH + 3.6, { align: 'center' });
  }

  // Main Axes Frame
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.35);
  doc.line(plotX, plotY, plotX, plotY + plotH);
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

  // Draw residual vertical connectors (subtle coral/amber)
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.28);
  for (const pt of dataPoints) {
    const px = mapX(pt.x);
    const pyObs = mapY(pt.y);
    const pyPred = mapY(evalFn(pt.x));
    if (Math.abs(pyObs - pyPred) >= 0.4) {
      doc.line(px, pyObs, px, pyPred);
    }
  }

  // Draw fitted OLS regression curve
  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(0.65);
  for (let i = 1; i < curveSamples.length; i++) {
    const prev = curveSamples[i - 1];
    const curr = curveSamples[i];
    doc.line(mapX(prev.x), mapY(prev.y), mapX(curr.x), mapY(curr.y));
  }

  // Draw scatter observation points
  for (const pt of dataPoints) {
    const px = mapX(pt.x);
    const py = mapY(pt.y);
    doc.setFillColor(15, 23, 42);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.35);
    doc.circle(px, py, 1.35, 'FD');
  }

  // Optional POE Prediction marker
  if (poePoint && Number.isFinite(poePoint.x) && Number.isFinite(poePoint.y)) {
    const px = mapX(poePoint.x);
    const py = mapY(poePoint.y);
    const r = 1.8;
    doc.setFillColor(124, 58, 237);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.triangle(px, py - r, px + r, py, px, py + r, 'F');
    doc.triangle(px, py - r, px - r, py, px, py + r, 'F');
  }

  // Axis Labels
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    sanitizePdfText(xAxisLabel).slice(0, 52),
    plotX + plotW / 2,
    plotY + plotH + 8.2,
    { align: 'center' }
  );

  // Place rotated Y-axis label accurately inside left padding of the chart card
  const safeYLabel = sanitizePdfText(yAxisLabel).slice(0, 34);
  const yLabelW = doc.getTextWidth(safeYLabel);
  const yLabelStartY = Math.min(
    plotY + plotH - 1,
    plotY + plotH / 2 + yLabelW / 2
  );
  doc.text(safeYLabel, x0 + 5.2, yLabelStartY, { angle: 90 });

  // Compact Legend on bottom-right inside footer strip
  const legendY = y0 + height - 2.3;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);

  let lx = plotX;
  doc.setFillColor(15, 23, 42);
  doc.circle(lx + 1.2, legendY - 0.8, 1.0, 'F');
  doc.text(`Observasi (n=${dataPoints.length})`, lx + 3.2, legendY);

  lx += 28;
  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(0.7);
  doc.line(lx, legendY - 0.8, lx + 4.5, legendY - 0.8);
  doc.text('Kurva OLS', lx + 6, legendY);

  lx += 24;
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.5);
  doc.line(lx, legendY - 0.8, lx + 3.5, legendY - 0.8);
  doc.text('Residu (y - y_hat)', lx + 5, legendY);

  if (poePoint) {
    lx += 30;
    doc.setFillColor(124, 58, 237);
    doc.circle(lx + 1.2, legendY - 0.8, 1.0, 'F');
    doc.text('Prediksi POE', lx + 3.2, legendY);
  }
}

/**
 * Builds a complete, publication-grade A4 jsPDF practicum report document including:
 * - Masthead & Metadata Card with deterministic Verification ID
 * - Data Summary KPI Ribbon & Descriptive Statistics (n, min, max, mean, stdDev)
 * - Vector OLS Scatter + Regression Curve Chart & Statistical Parameter Table
 * - Complete Observation Data Table (jspdf-autotable)
 * - Optional 3D Apparatus Snapshots
 * - Highlighted Student Conclusion & Discussion/Dr. LabMu Evaluation
 * - Official Signature & Grading Block
 * - Running Header & Footer with Page Numbers (Halaman X dari Y)
 */
export async function buildLabReportPdfDocument(
  sessionData: AcademicReportData,
  partialOptions?: Partial<PdfReportOptions>
): Promise<GeneratedPdfResult> {
  const options: PdfReportOptions = {
    ...DEFAULT_PDF_REPORT_OPTIONS,
    ...partialOptions,
  };

  const [{ jsPDF: JsPDFCtor }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const summary = computeReportDataSummary(sessionData, options.curveModel);

  const doc = new JsPDFCtor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 15;
  const contentW = pageWidth - marginX * 2; // 180mm
  const bottomLimit = pageHeight - 18;

  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 20;
    }
  };

  const drawSectionHeading = (numeral: string, title: string) => {
    ensureSpace(14);
    doc.setFillColor(2, 132, 199);
    doc.rect(marginX, y - 3.2, 2.2, 5.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(`${numeral}. ${title.toUpperCase()}`), marginX + 4.5, y + 0.5);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, y + 2.8, pageWidth - marginX, y + 2.8);
    y += 6.5;
  };

  const getLastTableY = (): number => {
    const withTable = doc as unknown as { lastAutoTable?: { finalY: number } };
    return withTable.lastAutoTable?.finalY ?? y;
  };

  // =========================================================================
  // 1. EDITORIAL SCIENTIFIC MASTHEAD & METADATA CARD
  // =========================================================================
  // Top accent ribbon
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 4.5, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(0, 4.5, pageWidth * 0.38, 1.3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.8);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(options.institutionName), marginX, y, {
    maxWidth: contentW - 48,
  });

  // Verification badge on top-right
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(pageWidth - marginX - 44, y - 4.8, 44, 7.2, 1.5, 1.5, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(3, 105, 161);
  doc.text(`ID: ${summary.verificationCode}`, pageWidth - marginX - 22, y - 0.4, {
    align: 'center',
  });

  y += 4.6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Laporan Praktikum Otomatis Berbasis Analisis Data Kuantitatif & Regresi OLS',
    marginX,
    y
  );

  y += 3.5;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.55);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5.5;

  // Report Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  const wrappedTitle = doc.splitTextToSize(
    sanitizePdfText(`LAPORAN PRAKTIKUM: ${sessionData.experimentTitle}`),
    contentW
  );
  doc.text(wrappedTitle, marginX, y);
  y += wrappedTitle.length * 5.2 + 1.5;

  // Structured Metadata Grid
  const licenseStatus = sessionData.simLabLicense
    ? `${sessionData.simLabLicense.status} (${sessionData.simLabLicense.licenseCode})`
    : 'Aktif / Terverifikasi';
  const lksMeta = sessionData.worksheetScore
    ? `${sessionData.worksheetScore.score}/100 (${sessionData.worksheetScore.correctCount}/${sessionData.worksheetScore.totalCount})`
    : 'Terekam di Sesi';

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 8.2,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 32, fillColor: [248, 250, 252] },
      1: { cellWidth: 58 },
      2: { fontStyle: 'bold', cellWidth: 34, fillColor: [248, 250, 252] },
      3: { cellWidth: 56 },
    },
    body: [
      [
        'Nama Praktikan',
        sanitizePdfText(sessionData.studentName),
        'Jenjang & Domain',
        sanitizePdfText(`${sessionData.tier} - ${sessionData.domain}`),
      ],
      [
        'Kelompok / Room',
        sanitizePdfText(sessionData.roomPin || sessionData.groupId || 'LAB-MANDIRI'),
        'Tanggal & Waktu',
        sanitizePdfText(`${sessionData.dateStr} (${sessionData.timeStr} WIB)`),
      ],
      [
        'SIM Lab K3',
        sanitizePdfText(licenseStatus),
        'Evaluasi LKS',
        sanitizePdfText(lksMeta),
      ],
    ],
  });
  y = getLastTableY() + 6;

  // =========================================================================
  // SECTION I: RINGKASAN DATA & INDIKATOR UTAMA
  // =========================================================================
  if (options.includeDataSummary) {
    drawSectionHeading('I', 'Ringkasan Data & Indikator Utama Eksperimen');

    // 4-column Vector KPI Ribbon
    ensureSpace(24);
    const kpiGap = 3.5;
    const kpiW = (contentW - kpiGap * 3) / 4;
    const kpiH = 19.5;
    const kpiCards: Array<{
      label: string;
      value: string;
      sub: string;
      accent: [number, number, number];
    }> = [
      {
        label: 'JUMLAH SAMPEL',
        value: `${summary.sampleCount}`,
        sub: `${summary.validNumericCount} titik numerik X-Y`,
        accent: [15, 23, 42],
      },
      {
        label: 'KOEFISIEN R²',
        value: summary.ols.hasValidFit ? summary.ols.rSquared.toFixed(4) : 'N/A',
        sub: summary.ols.hasValidFit
          ? `${summary.ols.varianceExplainedPct.toFixed(1)}% variansi`
          : 'Butuh >= 2 data X',
        accent: summary.ols.precisionColor,
      },
      {
        label: 'GALAT RMSE',
        value: summary.ols.hasValidFit ? summary.ols.rmse.toFixed(4) : 'N/A',
        sub: summary.ols.hasValidFit
          ? `MAE: ${summary.ols.mae.toFixed(4)}`
          : 'Belum dihitung',
        accent: [2, 132, 199],
      },
      {
        label: 'KEMIRINGAN (SLOPE m)',
        value: summary.ols.hasValidFit ? summary.ols.slope.toFixed(4) : 'N/A',
        sub: summary.ols.hasValidFit
          ? `Intersep c = ${summary.ols.intercept.toFixed(3)}`
          : 'Regresi OLS',
        accent: [13, 148, 136],
      },
    ];

    kpiCards.forEach((card, idx) => {
      const cx = marginX + idx * (kpiW + kpiGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(cx, y, kpiW, kpiH, 1.5, 1.5, 'FD');

      // Top status color bar
      doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
      doc.rect(cx, y, kpiW, 1.4, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(card.label), cx + 2.8, y + 5.2);

      doc.setFont('courier', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(card.accent[0], card.accent[1], card.accent[2]);
      doc.text(sanitizePdfText(card.value), cx + 2.8, y + 12.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(71, 85, 105);
      doc.text(sanitizePdfText(card.sub).slice(0, 28), cx + 2.8, y + 16.8);
    });
    y += kpiH + 4.5;

    // Descriptive Statistics Table (X and Y1)
    if (summary.xStats && summary.yStats) {
      ensureSpace(24);
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'grid',
        styles: {
          fontSize: 7.8,
          cellPadding: 2,
          textColor: [30, 41, 59],
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        head: [['Ringkasan Statistik Variabel', 'n', 'Minimum', 'Maksimum', 'Rata-rata', 'Simpangan Baku']],
        body: [
          [
            sanitizePdfText(`Variabel Bebas (X): ${summary.xAxisLabel}`),
            String(summary.xStats.n),
            summary.xStats.min.toFixed(3),
            summary.xStats.max.toFixed(3),
            summary.xStats.mean.toFixed(3),
            summary.xStats.stdDev.toFixed(4),
          ],
          [
            sanitizePdfText(`Variabel Terikat (Y): ${summary.yAxisLabel}`),
            String(summary.yStats.n),
            summary.yStats.min.toFixed(3),
            summary.yStats.max.toFixed(3),
            summary.yStats.mean.toFixed(3),
            summary.yStats.stdDev.toFixed(4),
          ],
        ],
        columnStyles: {
          0: { cellWidth: 75, fontStyle: 'bold' },
          1: { halign: 'center', cellWidth: 13 },
          2: { halign: 'right', cellWidth: 23 },
          3: { halign: 'right', cellWidth: 23 },
          4: { halign: 'right', cellWidth: 23 },
          5: { halign: 'right', cellWidth: 23 },
        },
      });
      y = getLastTableY() + 4;
    }

    // Objectives & Hypothesis Table
    const objectives =
      sessionData.module?.objectives?.[sessionData.tier] ||
      sessionData.module?.objectives?.SMA ||
      [
        'Mengamati hubungan kuantitatif antara variabel bebas dan variabel terikat secara terukur.',
        'Memvalidasi hukum dasar sains menggunakan metode regresi Ordinary Least Squares (OLS).',
      ];
    const hypothesisText =
      sessionData.hypothesisSummary?.hypothesisText?.trim() ||
      'Perubahan variabel bebas secara terkontrol menghasilkan respons terukur sesuai model matematis hukum dasar sains.';

    ensureSpace(22);
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 40, fillColor: [248, 250, 252] },
        1: { cellWidth: 140 },
      },
      body: [
        [
          'Tujuan Praktikum',
          sanitizePdfText(objectives.map((o, idx) => `${idx + 1}. ${o}`).join('\n')),
        ],
        ['Hipotesis Awal Siswa', sanitizePdfText(hypothesisText)],
      ],
    });
    y = getLastTableY() + 6;
  }

  // =========================================================================
  // SECTION II: HASIL REGRESI OLS & VISUALISASI KURVA VEKTOR
  // =========================================================================
  if (options.includeOlsSection) {
    drawSectionHeading('II', 'Hasil Regresi OLS (Ordinary Least Squares) & Analisis Galat');

    if (options.includeOlsChart) {
      const chartH = 72;
      ensureSpace(chartH + 5);
      const poePt =
        sessionData.poeEvaluationSummary?.predictedX !== undefined &&
        sessionData.poeEvaluationSummary?.predictedY !== undefined
          ? {
              x: sessionData.poeEvaluationSummary.predictedX,
              y: sessionData.poeEvaluationSummary.predictedY,
            }
          : undefined;
      drawVectorOlsChart(doc, marginX, y, contentW, chartH, summary, poePt);
      y += chartH + 4.5;
    }

    // OLS Statistical Parameters Table
    const olsRows: Array<[string, string]> = [
      ['Model Kurva & Persamaan', sanitizePdfText(`${summary.ols.modelLabel}  |  ${summary.ols.equationString}`)],
      [
        'Parameter Regresi OLS',
        summary.ols.hasValidFit
          ? sanitizePdfText(
              `Slope (m) = ${summary.ols.slope.toFixed(4)}   |   Intersep (c) = ${summary.ols.intercept.toFixed(
                4
              )}`
            )
          : 'Belum tersedia (dibutuhkan minimal 2 nilai X yang berbeda)',
      ],
      [
        'Kesesuaian & Galat Model',
        summary.ols.hasValidFit
          ? sanitizePdfText(
              `R² = ${summary.ols.rSquared.toFixed(4)} (${summary.ols.varianceExplainedPct.toFixed(
                2
              )}% variansi)   |   RMSE = ${summary.ols.rmse.toFixed(4)}   |   MAE = ${summary.ols.mae.toFixed(4)}`
            )
          : 'Belum dihitung',
      ],
      [
        'Klasifikasi Presisi',
        sanitizePdfText(
          `${summary.ols.precisionGrade}${
            summary.ols.outlierCount > 0
              ? ` (${summary.ols.outlierCount} titik outlier terdeteksi; R² bersih = ${summary.ols.rSquaredClean.toFixed(4)})`
              : ' (Tidak ada outlier ekstrem)'
          }`
        ),
      ],
    ];

    if (summary.ols.expectedSlopeMeaning) {
      olsRows.push([
        'Interpretasi Fisis Slope',
        sanitizePdfText(summary.ols.expectedSlopeMeaning),
      ]);
    }

    if (options.includeUncertainty && sessionData.uncertaintySummary && sessionData.uncertaintySummary.n > 0) {
      const u = sessionData.uncertaintySummary;
      const errTheoryStr =
        u.percentErrorVsTheory !== null
          ? ` | Galat vs Teori: ${u.percentErrorVsTheory.toFixed(2)}%`
          : '';
      olsRows.push([
        'Analisis Ketidakpastian',
        sanitizePdfText(
          `${u.metricLabel}: ${u.mean.toFixed(3)} ± ${u.combinedUncertainty.toFixed(
            3
          )} (Relatif ${u.relativeUncertaintyPct.toFixed(2)}%, ${u.precisionGrade})${errTheoryStr}`
        ),
      ]);
    }

    if (
      sessionData.poeEvaluationSummary &&
      sessionData.poeEvaluationSummary.predictedX !== undefined &&
      sessionData.poeEvaluationSummary.predictedY !== undefined
    ) {
      const poe = sessionData.poeEvaluationSummary;
      const devStr =
        poe.deviationPct !== undefined
          ? ` (Deviasi ${poe.deviationPct.toFixed(2)}% terhadap kurva observasi)`
          : '';
      olsRows.push([
        'Evaluasi Prediksi POE',
        sanitizePdfText(
          `Titik Prediksi (${poe.predictedX}, ${poe.predictedY})${
            poe.actualYAtPredictedX !== undefined
              ? ` vs Kurva Aktual Y = ${poe.actualYAtPredictedX.toFixed(3)}`
              : ''
          }${devStr}`
        ),
      ]);
    }

    ensureSpace(34);
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 46, fillColor: [241, 245, 249] },
        1: { cellWidth: 134 },
      },
      body: olsRows,
    });
    y = getLastTableY() + 6;
  }

  // =========================================================================
  // SECTION III: TABEL DATA PENGAMATAN EKSPERIMEN
  // =========================================================================
  if (options.includeObservationTable) {
    drawSectionHeading('III', 'Tabel Data Pengamatan Eksperimen');

    const tableRows =
      sessionData.records.length > 0
        ? sessionData.records.map((rec, idx) => [
            String(idx + 1),
            sanitizePdfText(rec.timestamp),
            sanitizePdfText(rec.parametersSummary),
            rec.numericX !== undefined ? rec.numericX.toFixed(2) : '-',
            rec.numericY1 !== undefined ? rec.numericY1.toFixed(3) : '-',
            sanitizePdfText(
              Object.entries(rec.keyMetrics)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' | ')
            ),
            sanitizePdfText(rec.notes || '-'),
          ])
        : summary.dataPoints.length > 0
        ? summary.dataPoints.map((pt, idx) => [
            String(idx + 1),
            sanitizePdfText(sessionData.timeStr),
            sanitizePdfText(pt.label),
            pt.x.toFixed(2),
            pt.y.toFixed(3),
            sanitizePdfText(`X=${pt.x.toFixed(2)}, Y=${pt.y.toFixed(3)}`),
            'Dataset analitik aktif',
          ])
        : [['1', sanitizePdfText(sessionData.timeStr), 'Belum ada data terekam', '-', '-', '-', '-']];

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'striped',
      showHead: 'everyPage',
      styles: {
        fontSize: 7.5,
        cellPadding: 1.9,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [3, 105, 161],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      head: [['No', 'Waktu', 'Parameter Kontrol', 'X', 'Y1', 'Metrik Terukur', 'Catatan']],
      body: tableRows,
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 16 },
        2: { cellWidth: 44 },
        3: { cellWidth: 14, halign: 'right' },
        4: { cellWidth: 16, halign: 'right' },
        5: { cellWidth: 51 },
        6: { cellWidth: 30 },
      },
    });
    y = getLastTableY() + 6;
  }

  // =========================================================================
  // SECTION IV: DOKUMENTASI VISUAL 3D (OPTIONAL)
  // =========================================================================
  const primarySnap =
    sessionData.snapshotDataUrl ||
    (sessionData.snapshots3D && sessionData.snapshots3D.length > 0
      ? sessionData.snapshots3D[0].dataUrl
      : undefined);

  if (options.includeSnapshots3D && primarySnap && primarySnap.startsWith('data:image/')) {
    drawSectionHeading('IV', 'Dokumentasi Visual Aparatus 3D');
    const imgH = 54;
    ensureSpace(imgH + 6);
    try {
      const imgFormat = primarySnap.includes('image/png') ? 'PNG' : 'JPEG';
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.rect(marginX, y, contentW, imgH);
      doc.addImage(primarySnap, imgFormat, marginX + 2, y + 2, contentW - 4, imgH - 8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        sanitizePdfText(
          `Gambar: Tangkapan layar aparatus simulasi 3D modul ${sessionData.experimentTitle}.`
        ),
        marginX + contentW / 2,
        y + imgH - 2,
        { align: 'center' }
      );
      y += imgH + 6;
    } catch {
      // Skip malformed image gracefully
    }
  }

  // =========================================================================
  // SECTION V: KESIMPULAN SISWA & PEMBAHASAN
  // =========================================================================
  const conclusionSectionNum =
    options.includeSnapshots3D && primarySnap && primarySnap.startsWith('data:image/') ? 'V' : 'IV';
  drawSectionHeading(conclusionSectionNum, 'Kesimpulan Siswa & Pembahasan Ilmiah');

  const finalConclusion = sanitizePdfText(
    options.studentConclusion?.trim() ||
      sessionData.conclusionNotes?.trim() ||
      sessionData.hypothesisSummary?.reflectionText?.trim() ||
      summary.autoConclusionDraft
  );

  // Highlighted Student Conclusion Box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const conclusionLines = doc.splitTextToSize(finalConclusion, contentW - 10);
  const conclusionBoxH = Math.max(18, conclusionLines.length * 4.3 + 10.5);
  ensureSpace(conclusionBoxH + 5);

  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentW, conclusionBoxH, 1.8, 1.8, 'FD');

  // Strong left vertical accent bar
  doc.setFillColor(2, 132, 199);
  doc.rect(marginX, y, 2.5, conclusionBoxH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(3, 105, 161);
  doc.text('KESIMPULAN PRAKTIKAN', marginX + 6, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(15, 23, 42);
  doc.text(conclusionLines, marginX + 6, y + 10.5);
  y += conclusionBoxH + 4.5;

  // Pembahasan & Evaluasi Sokratik
  const discussionRaw =
    options.discussionNotes?.trim() ||
    sessionData.socraticEvaluationSummary?.trim() ||
    sessionData.discussionNotes?.trim() ||
    `Pembahasan analitik menunjukkan bahwa sebaran data eksperimen pada modul "${sessionData.experimentTitle}" telah dievaluasi menggunakan ${summary.ols.modelLabel}${
      summary.ols.hasValidFit
        ? ` dengan R² = ${summary.ols.rSquared.toFixed(4)} dan RMSE = ${summary.ols.rmse.toFixed(4)}`
        : ''
    }. Faktor ralat acak maupun sistematis dari keterbatasan resolusi alat ukur tetap perlu diperhatikan dalam interpretasi fisis hasil percobaan.`;

  ensureSpace(22);
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    head: [['Pembahasan, Catatan Diskusi & Evaluasi Laboratorium']],
    body: [[sanitizePdfText(discussionRaw)]],
  });
  y = getLastTableY() + 6;

  // =========================================================================
  // SECTION VI: LEMBAR PENGESAHAN & PENILAIAN
  // =========================================================================
  if (options.includeSignatureBlock) {
    const signSectionNum =
      conclusionSectionNum === 'V' ? 'VI' : 'V';
    ensureSpace(44);
    drawSectionHeading(signSectionNum, 'Pengesahan Pembimbing & Penilaian Praktikum');

    const finalScoreText = sessionData.worksheetScore
      ? `${sessionData.worksheetScore.score} / 100`
      : '...... / 100';
    const supervisorDisplay = options.supervisorName.trim()
      ? `( ${sanitizePdfText(options.supervisorName.trim())} )`
      : '( ........................................ )';

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 8.4,
        cellPadding: 3.5,
        halign: 'center',
        valign: 'middle',
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
      },
      head: [['Praktikan', 'Guru / Dosen Pembimbing', 'Nilai Resmi Praktikum']],
      body: [
        [
          sanitizePdfText(
            `\n\n\n( ${sessionData.studentName} )\nKelompok: ${sessionData.groupId}`
          ),
          sanitizePdfText(`\n\n\n${supervisorDisplay}\nNIP / Pembimbing Laboratorium`),
          sanitizePdfText(`SKOR AKHIR:\n\n${finalScoreText}\n\nStatus: LULUS / REMEDIAL`),
        ],
      ],
      columnStyles: {
        0: { cellWidth: 62 },
        1: { cellWidth: 68 },
        2: { cellWidth: 50, fontStyle: 'bold' },
      },
    });
  }

  // =========================================================================
  // RUNNING HEADER (PAGES 2+) & FOOTER (ALL PAGES)
  // =========================================================================
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    if (i > 1) {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 2.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(71, 85, 105);
      doc.text(
        sanitizePdfText(`RuangLABmu · ${sessionData.experimentTitle}`).slice(0, 82),
        marginX,
        10.5
      );
      doc.setFont('courier', 'normal');
      doc.text(summary.verificationCode, pageWidth - marginX, 10.5, { align: 'right' });
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(marginX, 12.2, pageWidth - marginX, 12.2);
    }

    // Bottom running footer
    const footerY = pageHeight - 10;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 3.5, pageWidth - marginX, footerY - 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(
        `RuangLABmu · Laporan Praktikum Otomatis (jsPDF) · ${sessionData.dateStr}`
      ),
      marginX,
      footerY
    );
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - marginX, footerY, {
      align: 'right',
    });
  }

  return {
    doc,
    filename: buildPdfFilename(sessionData),
    pageCount,
    summary,
  };
}

/**
 * Generates a PDF Blob & Object URL for preview, byte-size reporting, or custom download handling.
 */
export async function generateLabReportPdfBlob(
  sessionData: AcademicReportData,
  options?: Partial<PdfReportOptions>
): Promise<GeneratedPdfBlobResult> {
  const { doc, filename, pageCount, summary } = await buildLabReportPdfDocument(
    sessionData,
    options
  );
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const sizeKb = Math.max(1, Math.round(blob.size / 1024));
  return {
    blob,
    blobUrl,
    filename,
    pageCount,
    sizeKb,
    summary,
  };
}

/**
 * Builds and immediately triggers a clean browser download of the automatic PDF practicum report.
 */
export async function downloadLabReportPdf(
  sessionData: AcademicReportData,
  options?: Partial<PdfReportOptions>
): Promise<{ filename: string; pageCount: number; sizeKb: number; summary: ComputedReportSummary }> {
  const { doc, filename, pageCount, summary } = await buildLabReportPdfDocument(
    sessionData,
    options
  );
  const bytes = doc.output('arraybuffer');
  const sizeKb = Math.max(1, Math.round(bytes.byteLength / 1024));
  doc.save(filename);
  return { filename, pageCount, sizeKb, summary };
}
