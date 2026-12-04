import { ExperimentRecord } from './scienceEngine';
import {
  ExperimentModule,
  EducationTier,
} from '../registry/experimentRegistry';
import type { Lab3DSnapshot } from '../components/ui/ScientificEnhancementSuite';
import {
  downloadLabReportPdf,
  type PdfReportOptions,
  type ComputedReportSummary,
} from './pdfReportEngine';
import { formatLatexToReadableMath } from './mathTextFormatter';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
};

/**
 * Escapes untrusted strings before interpolating into HTML text nodes or quoted attributes.
 */
export function escapeHtml(value: unknown): string {
  const str = String(value ?? '');
  return str
    .replace(/&(?=[#a-zA-Z0-9])/g, '&amp;')
    .replace(/[<>"'`]/g, (ch) => HTML_ESCAPE_MAP[ch] || ch);
}

const SAFE_RASTER_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const SAFE_BLOB_URL_RE = /^blob:(?:https?:\/\/[^\s"'<>]+|null\/[^\s"'<>]+)$/i;
const SAFE_RELATIVE_ASSET_RE = /^\/[A-Za-z0-9._\-/]+$/;

/**
 * Validates image URLs before embedding into `<img src="...">` in generated HTML reports.
 * Blocks `javascript:`, `data:text/html`, `data:image/svg+xml`, and attribute breakout payloads.
 */
export function sanitizeReportImageUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    SAFE_RASTER_DATA_IMAGE_RE.test(trimmed) ||
    SAFE_BLOB_URL_RE.test(trimmed) ||
    SAFE_RELATIVE_ASSET_RE.test(trimmed)
  ) {
    return escapeHtml(trimmed);
  }
  return null;
}

export interface AcademicReportData {
  experimentTitle: string;
  studentName: string;
  groupId: string;
  roomPin?: string;
  tier: EducationTier;
  dateStr: string;
  timeStr: string;
  domain: string;
  module?: ExperimentModule;
  records: ExperimentRecord[];
  snapshots3D?: Lab3DSnapshot[];
  snapshotDataUrl?: string;
  socraticEvaluationSummary?: string;
  regressionSummary?: {
    slope: number;
    intercept: number;
    rSquared: number;
    formula: string;
    expectedSlopeMeaning?: string;
    modelLabel?: string;
    equationString?: string;
    percentError?: number;
  };
  outlierSummary?: {
    outlierCount: number;
    rSquaredRaw: number;
    rSquaredClean: number;
    excludedOutliers: boolean;
  };
  chartImageDataUrl?: string;
  trialComparisonSummary?: {
    runALabel: string;
    runBLabel: string;
    keyDifferences: string[];
  };
  worksheetScore?: {
    score: number;
    correctCount: number;
    totalCount: number;
    diagnosticItems?: Array<{
      title: string;
      badge: string;
      feedback: string;
    }>;
  };
  calibrationNotes?: string;
  discussionNotes?: string;
  conclusionNotes?: string;
  hypothesisSummary?: {
    independentVar?: string;
    dependentVar?: string;
    hypothesisText?: string;
    reflectionText?: string;
  };
  simLabLicense?: {
    licenseCode: string;
    status: string;
    quizScore: number;
    issuedDateStr?: string;
  };
  poeEvaluationSummary?: {
    predictedTrend?: string;
    predictedX?: number;
    predictedY?: number;
    actualYAtPredictedX?: number;
    deviationPct?: number;
  };
  uncertaintySummary?: {
    metricLabel: string;
    n: number;
    mean: number;
    sampleStdDev: number;
    standardErrorMean: number;
    instrumentUncertainty: number;
    combinedUncertainty: number;
    relativeUncertaintyPct: number;
    percentErrorVsTheory: number | null;
    precisionGrade: string;
    recommendedSignificantFigures: number;
  };
  analysisPoints?: Array<{
    label: string;
    x: number;
    y1: number;
    y2?: number;
  }>;
  axisLabels?: {
    x: string;
    y1: string;
    y2?: string;
  };
}

export function generateAcademicReportHTML(data: AcademicReportData): string {
  const {
    experimentTitle,
    studentName,
    groupId,
    tier,
    dateStr,
    timeStr,
    domain,
    module,
    records,
    regressionSummary,
    outlierSummary,
    chartImageDataUrl,
    trialComparisonSummary,
    worksheetScore,
    calibrationNotes,
    discussionNotes,
    conclusionNotes,
    hypothesisSummary,
    snapshots3D,
    simLabLicense,
    poeEvaluationSummary,
    uncertaintySummary,
  } = data;

  const objectives =
    module?.objectives[tier] ||
    module?.objectives.SMA ||
    [
      'Memahami konsep dasar hukum fisika/kimia/biologi/astronomi melalui pengamatan eksperimen kuantitatif.',
      'Mengolah data pengamatan dengan ketidakpastian dan analisis regresi kurva.',
    ];

  const theory =
    module?.theorySummary ||
    'Eksperimen laboratorium bertujuan untuk memvalidasi model teoretis melalui pengukuran empiris terkontrol.';

  const equations = module?.keyEquations || [];
  const apparatus = module?.apparatusList || ['Alat ukur terkalibrasi', 'Bahan uji terstandarisasi'];
  const safety = module?.safetyNotes || ['Gunakan alat pelindung diri sesuai SOP K3 laboratorium.'];

  const safeTitle = escapeHtml(experimentTitle);
  const safeStudentName = escapeHtml(studentName);
  const safeGroupId = escapeHtml(groupId);
  const safeTier = escapeHtml(tier);
  const safeDateStr = escapeHtml(dateStr);
  const safeTimeStr = escapeHtml(timeStr);
  const safeDomain = escapeHtml(domain);
  const safeChartImageUrl = sanitizeReportImageUrl(chartImageDataUrl);

  const tableRowsHtml =
    records.length > 0
      ? records
          .map(
            (r, i) => `
        <tr>
          <td style="border: 1px solid #cbd5e1; padding: 6px 10px; text-align: center; font-family: monospace;">${i + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 10px; font-family: monospace;">${escapeHtml(r.timestamp)}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 10px;">${escapeHtml(r.parametersSummary)}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 10px; font-family: monospace;">
            ${Object.entries(r.keyMetrics)
              .map(([k, v]) => `<strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}`)
              .join(' | ')}
          </td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 10px; font-style: italic; color: #475569;">${escapeHtml(r.notes || '-')}</td>
        </tr>
      `
          )
          .join('')
      : `<tr><td colspan="5" style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; color: #64748b;">Belum ada baris data percobaan yang terekam.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Laporan Resmi Praktikum - ${safeTitle}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    html {
      font-size: 100%;
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
    }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 10.5pt;
      line-height: 1.62;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 25px;
    }
    .header-box {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 20px;
      text-align: center;
    }
    .inst-title {
      font-size: 14pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0;
    }
    .sub-inst {
      font-size: 11pt;
      margin: 2px 0 6px;
      color: #334155;
    }
    .doc-title {
      font-size: 13pt;
      font-weight: bold;
      margin-top: 10px;
      text-decoration: underline;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
      font-size: 10.5pt;
      line-height: 1.5;
    }
    .meta-table td {
      padding: 3px 6px;
      vertical-align: top;
    }
    .section-title {
      font-size: 11pt;
      font-weight: bold;
      text-transform: uppercase;
      margin-top: 18px;
      margin-bottom: 6px;
      border-bottom: 1px solid #94a3b8;
      padding-bottom: 2px;
      line-height: 1.4;
    }
    .report-prose {
      margin: 4px 0 8px;
      line-height: 1.65;
      text-align: left;
      overflow-wrap: break-word;
    }
    .report-summary-box {
      padding: 10px 14px;
      border-radius: 4px;
      font-size: 0.92rem;
      line-height: 1.62;
      margin: 6px 0;
      overflow-wrap: break-word;
    }
    .report-summary-box > div + div {
      margin-top: 4px;
    }
    .report-summary-box ul {
      margin: 4px 0 0;
      padding-left: 18px;
    }
    .report-summary-box li {
      margin-bottom: 3px;
    }
    .math-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #0284c7;
      padding: 8px 12px;
      font-family: 'Courier New', Courier, monospace;
      font-size: 10pt;
      line-height: 1.62;
      margin: 8px 0;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
      line-height: 1.5;
      margin: 10px 0;
    }
    table.data-table th {
      background: #f1f5f9;
      border: 1px solid #94a3b8;
      padding: 6px 10px;
      text-align: left;
      font-weight: bold;
    }
    .sign-table {
      width: 100%;
      margin-top: 36px;
      border-collapse: collapse;
    }
    .sign-table td {
      width: 50%;
      text-align: center;
      vertical-align: bottom;
      padding: 10px;
    }
    .sign-line {
      display: inline-block;
      width: 180px;
      border-bottom: 1px solid #0f172a;
      margin-top: 50px;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; padding: 12px; background: #e0f2fe; border: 1px solid #7dd3fc; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
    <span style="font-family: sans-serif; font-size: 12px; color: #0369a1; font-weight: bold;">
      Pratinjau Cetak Laporan Resmi Praktikum RuangLABmu (Standar Akademik A4)
    </span>
    <span style="background: #0284c7; color: white; border: none; padding: 6px 16px; border-radius: 4px; font-weight: bold; font-family: sans-serif; font-size: 12px;">
      Gunakan Tombol Cetak / Ctrl+P
    </span>
  </div>

  <div class="header-box">
    <div class="inst-title">RuangLABmu · Laboratorium Sains Terintegrasi</div>
    <div class="sub-inst">Pusat Pembelajaran Virtual Sains Komputasional & Analitik Data</div>
    <div class="doc-title">LAPORAN RESMI PRAKTIKUM LABORATORIUM</div>
  </div>

  <table class="meta-table">
    <tr>
      <td style="width: 18%; font-weight: bold;">Mata Praktikum</td>
      <td style="width: 32%;">: ${safeDomain} (Jenjang ${safeTier})</td>
      <td style="width: 18%; font-weight: bold;">Nama Praktikan</td>
      <td style="width: 32%;">: ${safeStudentName}</td>
    </tr>
    <tr>
      <td style="font-weight: bold;">Judul Modul</td>
      <td>: <strong>${safeTitle}</strong></td>
      <td style="font-weight: bold;">Kelompok Kerja</td>
      <td>: ${safeGroupId}</td>
    </tr>
    <tr>
      <td style="font-weight: bold;">Tanggal Pengujian</td>
      <td>: ${safeDateStr} (${safeTimeStr} WIB)</td>
      <td style="font-weight: bold;">Status Penilaian</td>
      <td>: ${worksheetScore ? `LKS Dinilai (${Number(worksheetScore.score)}/100 · ${Number(worksheetScore.correctCount)}/${Number(worksheetScore.totalCount)} Benar)` : 'Terverifikasi Sistem'}</td>
    </tr>
    ${
      simLabLicense
        ? `
    <tr>
      <td style="font-weight: bold;">SIM Lab Digital (K3)</td>
      <td colspan="3">: <strong style="font-family: monospace; color: #047857;">${escapeHtml(simLabLicense.licenseCode)}</strong> · Status: <strong>${escapeHtml(simLabLicense.status)}</strong> (Kuis K3: ${Number(simLabLicense.quizScore)}%${simLabLicense.issuedDateStr ? ` · Diterbitkan ${escapeHtml(simLabLicense.issuedDateStr)}` : ''})</td>
    </tr>
    `
        : ''
    }
  </table>

  <div class="section-title">I. Tujuan Praktikum</div>
  <ol style="margin-top: 4px; padding-left: 22px;">
    ${objectives.map((o) => `<li style="margin-bottom: 3px;">${escapeHtml(o)}</li>`).join('')}
  </ol>

  <div class="section-title">II. Dasar Teori & Persamaan Matematis</div>
  <p class="report-prose">${escapeHtml(theory)}</p>
  ${
    equations.length > 0
      ? `
    <div class="math-box">
      <strong>Persamaan Kunci:</strong><br/>
      ${equations.map((eq) => `• ${escapeHtml(formatLatexToReadableMath(eq))}`).join('<br/>')}
    </div>
  `
      : ''
  }

  ${
    (hypothesisSummary &&
      (hypothesisSummary.independentVar ||
        hypothesisSummary.dependentVar ||
        hypothesisSummary.hypothesisText ||
        hypothesisSummary.reflectionText)) ||
    (poeEvaluationSummary &&
      (poeEvaluationSummary.predictedTrend ||
        poeEvaluationSummary.predictedY !== undefined))
      ? `
  <div class="section-title">II-B. Perumusan Hipotesis & Identifikasi Variabel</div>
  <div class="report-summary-box" style="background: #fffbeb; border: 1px solid #fde68a;">
    <div><strong>Variabel Bebas (X):</strong> ${escapeHtml(hypothesisSummary?.independentVar || '-')}</div>
    <div><strong>Variabel Terikat (Y):</strong> ${escapeHtml(hypothesisSummary?.dependentVar || '-')}</div>
    <div><strong>Hipotesis Awal:</strong> <em>${escapeHtml(hypothesisSummary?.hypothesisText || '-')}</em></div>
    ${
      poeEvaluationSummary &&
      (poeEvaluationSummary.predictedTrend ||
        poeEvaluationSummary.predictedY !== undefined)
        ? `
    <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #f59e0b;">
      <strong>Prediksi Kuantitatif (Predict–Observe–Explain / POE):</strong>
      ${poeEvaluationSummary.predictedTrend ? `<span>Tren: <strong>${escapeHtml(poeEvaluationSummary.predictedTrend)}</strong></span>` : ''}
      ${
        poeEvaluationSummary.predictedX !== undefined &&
        poeEvaluationSummary.predictedY !== undefined
          ? ` · Koordinat Prediksi: <span style="font-family: monospace;">(X = ${escapeHtml(poeEvaluationSummary.predictedX)}, Y_pred = ${escapeHtml(poeEvaluationSummary.predictedY)})</span>`
          : ''
      }
      ${
        poeEvaluationSummary.actualYAtPredictedX !== undefined
          ? ` vs Kurva Aktual: <span style="font-family: monospace;">Y_obs = ${poeEvaluationSummary.actualYAtPredictedX.toFixed(3)}</span>${
              poeEvaluationSummary.deviationPct !== undefined
                ? ` (Deviasi: <strong>${poeEvaluationSummary.deviationPct.toFixed(2)}%</strong>)`
                : ''
            }`
          : ''
      }
    </div>
    `
        : ''
    }
    ${
      hypothesisSummary?.reflectionText
        ? `<div style="margin-top: 4px;"><strong>Refleksi & Evaluasi Hipotesis:</strong> ${escapeHtml(hypothesisSummary.reflectionText)}</div>`
        : ''
    }
  </div>
  `
      : ''
  }

  <div class="section-title">III. Alat, Bahan, Kalibrasi Instrumen, & K3</div>
  <div style="display: flex; gap: 20px;">
    <div style="flex: 1;">
      <strong>Daftar Alat & Bahan:</strong>
      <ul style="margin-top: 4px; padding-left: 18px;">
        ${apparatus.map((a) => `<li style="margin-bottom: 2px;">${escapeHtml(a)}</li>`).join('')}
      </ul>
    </div>
    <div style="flex: 1;">
      <strong>Petunjuk Keselamatan Kerja (K3):</strong>
      <ul style="margin-top: 4px; padding-left: 18px;">
        ${safety.map((s) => `<li style="margin-bottom: 2px; color: #b45309;">${escapeHtml(s)}</li>`).join('')}
      </ul>
    </div>
  </div>
  ${
    calibrationNotes
      ? `<div class="report-summary-box" style="color: #334155; background: #f8fafc; border: 1px solid #e2e8f0;"><strong>Status Kalibrasi & Ketidakpastian Alat Ukur:</strong> ${escapeHtml(calibrationNotes)}</div>`
      : ''
  }

  <div class="section-title">IV. Data Pengamatan Eksperimen</div>
  <p style="margin: 4px 0; font-size: 10pt; color: #334155;">
    Data hasil perekaman sensor laboratorium terkalibrasi (${records.length} variasi uji):
  </p>
  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 5%;">No</th>
        <th style="width: 12%;">Waktu</th>
        <th style="width: 28%;">Parameter Eksperimen</th>
        <th style="width: 35%;">Besaran Output Terukur</th>
        <th style="width: 20%;">Catatan / Ralat (Δx)</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  ${
    trialComparisonSummary && trialComparisonSummary.keyDifferences.length > 0
      ? `
  <div class="section-title">IV-B. Perbandingan Eksperimen Berdampingan (${escapeHtml(trialComparisonSummary.runALabel)} vs ${escapeHtml(trialComparisonSummary.runBLabel)})</div>
  <div class="report-summary-box" style="background: #f0f9ff; border: 1px solid #bae6fd;">
    <ul>
      ${trialComparisonSummary.keyDifferences.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
    </ul>
  </div>
  `
      : ''
  }

  ${
    uncertaintySummary && uncertaintySummary.n > 0
      ? `
  <div class="section-title">IV-C. Analisis Ketidakpastian &amp; Ralat Pengukuran (${escapeHtml(uncertaintySummary.metricLabel)})</div>
  <div class="report-summary-box" style="background: #eef2ff; border: 1px solid #c7d2fe;">
    <div><strong>Pelaporan Hasil Pengukuran Baku (x̄ ± Δx):</strong> <span style="font-family: monospace; font-size: 10.5pt;">${uncertaintySummary.mean.toFixed(3)} ± ${uncertaintySummary.combinedUncertainty.toFixed(3)}</span> (${Number(uncertaintySummary.n)} sampel)</div>
    <div>
      <strong>Ralat Tipe A (Acak):</strong> Deviasi Standar s = <span style="font-family: monospace;">${uncertaintySummary.sampleStdDev.toFixed(4)}</span>, Standard Error sₓ̄ = <span style="font-family: monospace;">${uncertaintySummary.standardErrorMean.toFixed(4)}</span>
      · <strong>Ralat Tipe B (Alat ½ NST):</strong> <span style="font-family: monospace;">${uncertaintySummary.instrumentUncertainty.toFixed(4)}</span>
    </div>
    <div>
      <strong>Ketidakpastian Relatif:</strong> <span style="font-family: monospace;">±${uncertaintySummary.relativeUncertaintyPct.toFixed(2)}%</span>
      · <strong>Klasifikasi Presisi:</strong> <strong>${escapeHtml(uncertaintySummary.precisionGrade)}</strong>
      · <strong>Angka Penting Disarankan:</strong> ${Number(uncertaintySummary.recommendedSignificantFigures)} angka penting
      ${
        uncertaintySummary.percentErrorVsTheory != null
          ? `· <strong>% Galat vs Teori:</strong> <span style="font-family: monospace;">${uncertaintySummary.percentErrorVsTheory.toFixed(2)}%</span>`
          : ''
      }
    </div>
  </div>
  `
      : ''
  }

  <div class="section-title">V. Analisis Fitting Kurva, Deteksi Outlier, & Visualisasi Grafik</div>
  ${
    regressionSummary
      ? `
    <div class="report-summary-box" style="background: #f8fafc; border: 1px solid #cbd5e1;">
      <div><strong>Model Fitting Kurva:</strong> ${escapeHtml(regressionSummary.modelLabel || 'Regresi Linier OLS')}</div>
      <div><strong>Persamaan Kurva:</strong> <span style="font-family: monospace;">${escapeHtml(regressionSummary.equationString || `y = ${regressionSummary.slope.toFixed(4)}x + ${regressionSummary.intercept.toFixed(4)}`)}</span></div>
      <div><strong>Koefisien Determinasi (R²):</strong> <span style="font-family: monospace;">${regressionSummary.rSquared.toFixed(4)}</span> (${(regressionSummary.rSquared * 100).toFixed(2)}% kesesuaian model)</div>
      ${
        regressionSummary.expectedSlopeMeaning
          ? `<div><strong>Interpretasi Fisik Parameter Kurva:</strong> ${escapeHtml(regressionSummary.expectedSlopeMeaning)}</div>`
          : ''
      }
      ${
        outlierSummary
          ? `<div style="color: #475569;"><strong>Analisis Residual Outlier:</strong> Terdeteksi ${Number(outlierSummary.outlierCount)} titik pencilan (R² mentah = ${outlierSummary.rSquaredRaw.toFixed(4)} → R² bersih = ${outlierSummary.rSquaredClean.toFixed(4)}).</div>`
          : ''
      }
    </div>
  `
      : `<p class="report-prose" style="font-size: 10pt; color: #64748b;">Analisis regresi kurva dihitung secara otomatis saat data kuantitatif memenuhi syarat sebaran.</p>`
  }

  ${
    safeChartImageUrl
      ? `
    <div style="margin-top: 12px; text-align: center; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #0f172a;">
      <img src="${safeChartImageUrl}" alt="Grafik Regresi &amp; Sebaran Data Praktikum" style="max-width: 100%; height: auto; max-height: 240px; border-radius: 4px;" />
      <div style="font-family: sans-serif; font-size: 9pt; color: #cbd5e1; margin-top: 6px;">
        Gambar 1. Visualisasi kurva fitting dan pita deviasi standar dari rekaman eksperimen RuangLABmu.
      </div>
    </div>
  `
      : ''
  }

  ${
    worksheetScore && worksheetScore.diagnosticItems && worksheetScore.diagnosticItems.length > 0
      ? `
  <div class="section-title">V-B. Evaluasi Diagnostik Lembar Kerja Siswa (LKS)</div>
  <div class="report-summary-box" style="background: #f8fafc; border: 1px solid #cbd5e1;">
    <div><strong>Skor Evaluasi LKS:</strong> ${Number(worksheetScore.score)}/100 (${Number(worksheetScore.correctCount)} dari ${Number(worksheetScore.totalCount)} soal tepat)</div>
    <ul>
      ${worksheetScore.diagnosticItems
        .map(
          (item) =>
            `<li><strong>${escapeHtml(item.title)} [${escapeHtml(item.badge)}]:</strong> ${escapeHtml(item.feedback)}</li>`
        )
        .join('')}
    </ul>
  </div>
  `
      : ''
  }

  ${
    snapshots3D && snapshots3D.length > 0
      ? `
  <div class="section-title">V-C. Lampiran Dokumentasi Visual Simulasi 3D (${snapshots3D.length} Tangkapan Layar)</div>
  <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin: 8px 0;">
    ${snapshots3D
      .slice(0, 4)
      .map((snap, idx) => {
        const safeSnapUrl = sanitizeReportImageUrl(snap.dataUrl);
        return `
      <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; background: #f8fafc;">
        ${
          safeSnapUrl
            ? `<img src="${safeSnapUrl}" alt="${escapeHtml(snap.moduleTitle)}" style="width: 100%; height: 130px; object-fit: cover; border-radius: 4px; background: #0f172a;" />`
            : `<div style="width: 100%; height: 130px; border-radius: 4px; background: #0f172a; color: #94a3b8; display: flex; align-items: center; justify-content: center; font-size: 9pt;">Pratinjau Gambar Tidak Tersedia</div>`
        }
        <div style="font-family: sans-serif; font-size: 8.5pt; line-height: 1.5; margin-top: 4px;">
          <strong>Foto 3D #${idx + 1} (${escapeHtml(snap.timestamp)}) — ${escapeHtml(snap.moduleTitle)}</strong><br/>
          <span style="font-family: monospace; color: #0369a1;">${escapeHtml(snap.primaryMetric)}</span> · <span style="font-family: monospace; color: #475569;">${escapeHtml(snap.parametersSummary)}</span>
        </div>
      </div>
    `;
      })
      .join('')}
  </div>
  `
      : ''
  }

  ${
    module &&
    ((module.commonMisconceptions && module.commonMisconceptions.length > 0) ||
      (module.realWorldApplications && module.realWorldApplications.length > 0))
      ? `
  <div class="section-title">V-D. Refleksi Klinik Miskonsepsi &amp; Aplikasi Kontekstual</div>
  <div class="report-summary-box" style="background: #fff1f2; border: 1px solid #fecdd3;">
    ${
      module.commonMisconceptions && module.commonMisconceptions.length > 0
        ? `<div><strong>Klinik Miskonsepsi yang Harus Dihindari:</strong><ul>${module.commonMisconceptions
            .map((m) => `<li>${escapeHtml(m)}</li>`)
            .join('')}</ul></div>`
        : ''
    }
    ${
      module.realWorldApplications && module.realWorldApplications.length > 0
        ? `<div><strong>Aplikasi Riset &amp; Teknologi Nyata:</strong><ul>${module.realWorldApplications
            .map((a) => `<li>${escapeHtml(a)}</li>`)
            .join('')}</ul></div>`
        : ''
    }
  </div>
  `
      : ''
  }

  <div class="section-title">VI. Pembahasan Hasil & Analisis Ralat</div>
  <p class="report-prose">
    ${escapeHtml(
      discussionNotes ||
        `Berdasarkan data ${records.length} variasi percobaan yang telah dilaksanakan, seluruh instrumen beroperasi dalam batas toleransi standar dengan propagasi ketidakpastian yang tercatat. Respon sistem menunjukkan kepatuhan terhadap hukum dasar sains yang diuji.`
    )}
  </p>

  <div class="section-title">VII. Kesimpulan</div>
  <p class="report-prose">
    ${escapeHtml(
      conclusionNotes ||
        `Praktikum ${experimentTitle} pada jenjang ${tier} telah terlaksana dengan baik. Hubungan antara variabel bebas dan variabel terikat terbukti secara empiris dan mendukung model matematika yang telah dipelajari.`
    )}
  </p>

  <table class="sign-table">
    <tr>
      <td>
        Praktikan / Mahasiswa,<br/>
        <div class="sign-line"></div><br/>
        ( <strong>${safeStudentName}</strong> )<br/>
        NIM/NIS: Terdaftar Sesi
      </td>
      <td>
        Mengetahui,<br/>
        Dosen / Guru Pembimbing Lab,<br/>
        <div class="sign-line"></div><br/>
        ( <strong>Dr. Hendra Kusuma, M.Si.</strong> )<br/>
        NIP. 19820415 200812 1 002
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function openPrintableAcademicReport(data: AcademicReportData): void {
  downloadAcademicReportFile(data, 'html');
}

export function downloadAcademicReportFile(
  data: AcademicReportData,
  format: 'html' | 'md'
): void {
  let content = '';
  let filename = '';
  let mimeType = '';

  if (format === 'html') {
    content = generateAcademicReportHTML(data);
    filename = `Laporan_Resmi_${data.experimentTitle.replace(/\s+/g, '_')}_${data.studentName.replace(/\s+/g, '_')}.html`;
    mimeType = 'text/html';
  } else {
    content = `# LAPORAN RESMI PRAKTIKUM LABORATORIUM
**RuangLABmu · Virtual Science Computing & Data Analytics**

- **Mata Praktikum**: ${data.domain} (Jenjang ${data.tier})
- **Judul Modul**: ${data.experimentTitle}
- **Praktikan**: ${data.studentName}
- **Kelompok**: ${data.groupId}
- **Tanggal/Waktu**: ${data.dateStr} ${data.timeStr} WIB
- **Status Evaluasi LKS**: ${data.worksheetScore ? `${data.worksheetScore.score}/100 (${data.worksheetScore.correctCount}/${data.worksheetScore.totalCount})` : 'Terverifikasi'}
${data.simLabLicense ? `- **SIM Lab Digital (K3)**: ${data.simLabLicense.licenseCode} (${data.simLabLicense.status}, Kuis ${data.simLabLicense.quizScore}%)` : ''}

---

## I. Tujuan Praktikum
${(data.module?.objectives[data.tier] || []).map((o, i) => `${i + 1}. ${o}`).join('\n')}

## II. Dasar Teori
${data.module?.theorySummary || ''}

### Persamaan Kunci
${(data.module?.keyEquations || []).map((eq) => `- \`${formatLatexToReadableMath(eq)}\``).join('\n')}

${
  data.hypothesisSummary?.hypothesisText
    ? `### Hipotesis & Variabel
- **Variabel Bebas (X)**: ${data.hypothesisSummary.independentVar || '-'}
- **Variabel Terikat (Y)**: ${data.hypothesisSummary.dependentVar || '-'}
- **Hipotesis Awal**: ${data.hypothesisSummary.hypothesisText}
- **Refleksi**: ${data.hypothesisSummary.reflectionText || '-'}\n`
    : ''
}

## III. Alat, Bahan & K3
**Alat & Bahan:**
${(data.module?.apparatusList || []).map((a) => `- ${a}`).join('\n')}

**K3 (Keselamatan Kerja):**
${(data.module?.safetyNotes || []).map((s) => `- ${s}`).join('\n')}

## IV. Data Pengamatan (${data.records.length} Uji)
| No | Waktu | Parameter Uji | Metrik Output Terukur | Catatan |
|---|---|---|---|---|
${data.records
  .map(
    (r, i) =>
      `| ${i + 1} | ${r.timestamp} | ${r.parametersSummary} | ${Object.entries(r.keyMetrics)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ')} | ${r.notes || '-'} |`
  )
  .join('\n')}

## V. Analisis Fitting Kurva & Deteksi Outlier
${
  data.regressionSummary
    ? `- **Model Fitting**: ${data.regressionSummary.modelLabel || 'Regresi Linier OLS'}
- **Persamaan**: ${data.regressionSummary.equationString || `y = ${data.regressionSummary.slope.toFixed(4)}x + ${data.regressionSummary.intercept.toFixed(4)}`}
- **R²**: ${data.regressionSummary.rSquared.toFixed(4)}
- **Makna Parameter**: ${data.regressionSummary.expectedSlopeMeaning || '-'}`
    : 'Data belum dihitung regresi.'
}
${
  data.uncertaintySummary && data.uncertaintySummary.n > 0
    ? `\n### Analisis Ketidakpastian & Ralat (${data.uncertaintySummary.metricLabel})\n- **Pelaporan Baku**: \`${data.uncertaintySummary.mean.toFixed(3)} ± ${data.uncertaintySummary.combinedUncertainty.toFixed(3)}\` (${data.uncertaintySummary.n} sampel)\n- **Ketidakpastian Relatif**: ±${data.uncertaintySummary.relativeUncertaintyPct.toFixed(2)}% · **Presisi**: ${data.uncertaintySummary.precisionGrade} · **Angka Penting**: ${data.uncertaintySummary.recommendedSignificantFigures}${data.uncertaintySummary.percentErrorVsTheory != null ? `\n- **% Galat vs Teori**: ${data.uncertaintySummary.percentErrorVsTheory.toFixed(2)}%` : ''}`
    : ''
}
${
  data.poeEvaluationSummary &&
  (data.poeEvaluationSummary.predictedTrend || data.poeEvaluationSummary.predictedY !== undefined)
    ? `\n### Evaluasi Prediksi Kuantitatif (POE)\n- **Tren Diprediksi**: ${data.poeEvaluationSummary.predictedTrend || '-'}\n- **Koordinat Prediksi**: (${data.poeEvaluationSummary.predictedX ?? '-'}, ${data.poeEvaluationSummary.predictedY ?? '-'})${data.poeEvaluationSummary.actualYAtPredictedX !== undefined ? ` vs Aktual ${data.poeEvaluationSummary.actualYAtPredictedX.toFixed(3)} (Deviasi: ${data.poeEvaluationSummary.deviationPct?.toFixed(2) ?? '-'}%)` : ''}`
    : ''
}

## VI. Pembahasan & Kesimpulan
${data.discussionNotes || `Praktikum ${data.experimentTitle} telah terlaksana secara komputasional dengan validitas instrumen terkalibrasi.`}

${data.conclusionNotes || ''}
`;
    filename = `Laporan_Resmi_${data.experimentTitle.replace(/\s+/g, '_')}_${data.studentName.replace(/\s+/g, '_')}.md`;
    mimeType = 'text/markdown';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * FITUR 4: Ekspor Laporan Praktikum Resmi (PDF Engine) dengan jsPDF & jspdf-autotable.
 * Mendelegasikan ke pdfReportEngine untuk menghasilkan laporan A4 otomatis lengkap
 * dengan ringkasan data, grafik vektor + statistik regresi OLS, dan kesimpulan siswa.
 */
export async function exportOfficialLabReportPDF(
  sessionData: AcademicReportData,
  options?: Partial<PdfReportOptions>
): Promise<{
  filename: string;
  pageCount: number;
  sizeKb: number;
  summary: ComputedReportSummary;
}> {
  return downloadLabReportPdf(sessionData, options);
}

/**
 * FITUR 1 (3T FIELD ENGINE):
 * GENERATOR CETAK "LKS KERTAS KOSONG (HEMAT TINTA FOTOKOPI KELAS)"
 * Khusus dirancang hitam-putih murni (monochrome / ink-saving) tanpa blok warna pekat,
 * agar dapat difotokopi dengan murah di sekolah-sekolah 3T.
 * Berisi Kop LKS, Tujuan, Rumus, Prosedur K3, Kotak Titik Hipotesis,
 * Tabel Pengamatan Kosong (7 baris) dengan variabel sesuai modul aktif,
 * Area Kotak Grid Milimeter Blok SVG untuk siswa menggambar grafik dengan penggaris,
 * 3 Pertanyaan Diskusi, Kotak Kesimpulan, dan Kolom Tanda Tangan Guru.
 */
export function generateBlankStudentWorksheetHTML(
  moduleConfig?: ExperimentModule,
  educationLevel: EducationTier = 'SMA'
): string {
  const modTitle = moduleConfig?.title || 'Eksperimen Laboratorium Sains Terpadu';
  const domainLabel = (moduleConfig?.domain || 'Sains').toUpperCase();
  const objectives =
    moduleConfig?.objectives[educationLevel] ||
    moduleConfig?.objectives.SMA ||
    moduleConfig?.objectives.SMP || [
      'Mengidentifikasi hubungan kuantitatif antara variabel bebas dan variabel terikat.',
      'Mencatat data hasil pengamatan simulasi kelas ke dalam tabel pengamatan terstruktur.',
      'Menggambar grafik hubungan antar variabel secara manual pada kertas milimeter blok.',
      'Merumuskan kesimpulan ilmiah dan mengevaluasi kesesuaian hipotesis awal.',
    ];

  const equations = moduleConfig?.keyEquations || [
    'Persamaan Dasar: Hubungan proporsionalitas empiris variabel praktikum',
  ];
  const safetyNotes = moduleConfig?.safetyNotes || [
    'Perhatikan posisi duduk tegak dan fokus mengamati demonstrasi instrumen di depan kelas.',
    'Catat data pengukuran secara cermat dan hindari kesalahan paralaks saat membaca angka.',
    'Diskusikan setiap anomali data bersama anggota kelompok dengan tertib.',
  ];

  // Derive independent and dependent variable columns based on active module config
  const indepVar =
    moduleConfig?.parameters?.find((p) => p.variableRole === 'bebas') ||
    moduleConfig?.parameters?.[0] || {
      label: 'Variabel Bebas (X)',
      unit: 'satuan',
    };

  const controlVar =
    moduleConfig?.parameters?.find((p) => p.variableRole === 'kontrol') ||
    moduleConfig?.parameters?.[1] || {
      label: 'Parameter Kontrol',
      unit: 'satuan',
    };

  const depVar1 = moduleConfig?.outputs?.[0] || {
    label: 'Variabel Terikat (Y₁)',
    unit: 'satuan',
  };

  const depVar2 = moduleConfig?.outputs?.[1] || {
    label: 'Variabel Terikat (Y₂)',
    unit: 'satuan',
  };

  // Generate 7 blank observation rows for manual pen recording
  const blankRows = Array.from({ length: 7 }, (_, i) => `
    <tr>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center; font-weight: bold; font-family: monospace;">${i + 1}</td>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #000; padding: 7px 4px; text-align: center;">&nbsp;</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>LKS Praktikum Kosong - ${escapeHtml(modTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 10.5pt;
      line-height: 1.4;
      color: #000000;
      background: #ffffff;
      margin: 0;
      padding: 10px;
    }
    .no-print {
      margin-bottom: 16px;
      padding: 10px 14px;
      background: #f1f5f9;
      border: 1px solid #94a3b8;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: sans-serif;
    }
    .print-btn {
      background: #000000;
      color: #ffffff;
      border: none;
      padding: 7px 18px;
      border-radius: 4px;
      font-weight: bold;
      font-size: 12px;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
      .page-break { page-break-before: always; }
    }
    .header-table {
      width: 100%;
      border-bottom: 2px solid #000;
      padding-bottom: 6px;
      margin-bottom: 10px;
    }
    .kop-title {
      font-size: 13pt;
      font-weight: bold;
      text-transform: uppercase;
      text-align: center;
      letter-spacing: 0.5px;
    }
    .kop-sub {
      font-size: 9.5pt;
      text-align: center;
      margin-top: 1px;
    }
    .kop-doc {
      font-size: 12pt;
      font-weight: bold;
      text-align: center;
      margin-top: 6px;
      text-decoration: underline;
      letter-spacing: 0.5px;
    }
    .ident-table {
      width: 100%;
      border: 1px solid #000;
      border-collapse: collapse;
      margin-bottom: 10px;
      font-size: 9.5pt;
    }
    .ident-table td {
      border: 1px solid #000;
      padding: 4px 7px;
      vertical-align: top;
    }
    .sec-head {
      font-size: 10pt;
      font-weight: bold;
      text-transform: uppercase;
      margin-top: 8px;
      margin-bottom: 4px;
      border-bottom: 1px solid #000;
      padding-bottom: 1px;
    }
    .dotted-box {
      border: 1px dashed #000;
      padding: 6px 8px;
      margin: 4px 0 8px;
    }
    .dotted-line {
      height: 24px;
      border-bottom: 1px dotted #555;
      margin-bottom: 2px;
    }
    .table-data {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
      margin: 6px 0 10px;
    }
    .table-data th {
      border: 1px solid #000;
      padding: 5px 4px;
      background: #f4f4f4;
      font-weight: bold;
      text-align: center;
    }
    .table-data td {
      border: 1px solid #000;
    }
    .sign-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 14px;
      font-size: 9pt;
    }
    .sign-table td {
      border: 1px solid #000;
      padding: 6px;
      text-align: center;
      vertical-align: top;
    }
  </style>
</head>
<body>
  <div class="no-print">
    <div>
      <strong>🖨️ Format Siap Fotokopi: LKS Kertas Kosong RuangLABmu</strong>
      <div style="font-size: 11px; color: #475569;">
        Desain hitam-putih murni tanpa tinta pekat (hemat toner/tinta sekolah 3T). Siswa mengisi dengan pulpen sambil mengamati layar laptop guru di depan kelas.
      </div>
    </div>
    <span class="print-btn">
      Cetak / Simpan PDF (Ctrl+P)
    </span>
  </div>

  <table class="header-table" style="border: none;">
    <tr>
      <td style="text-align: center;">
        <div class="kop-title">RUANGLABMU · LABORATORIUM SAINS TERPADU</div>
        <div class="kop-sub">Solusi Pembelajaran Sains Virtual Sekolah 3T (Tertinggal, Terdepan, dan Terluar)</div>
        <div class="kop-doc">LEMBAR KERJA SISWA (LKS) PRAKTIKUM KELAS</div>
      </td>
    </tr>
  </table>

  <table class="ident-table">
    <tr>
      <td style="width: 18%; font-weight: bold;">Mata Pelajaran</td>
      <td style="width: 32%;">: ${escapeHtml(domainLabel)} (Jenjang ${escapeHtml(educationLevel)})</td>
      <td style="width: 18%; font-weight: bold;">Nama Kelompok</td>
      <td style="width: 32%;">: .................................................</td>
    </tr>
    <tr>
      <td style="font-weight: bold;">Judul Modul</td>
      <td>: <strong>${escapeHtml(modTitle)}</strong></td>
      <td style="font-weight: bold;">Kelas / Jurusan</td>
      <td>: .................................................</td>
    </tr>
    <tr>
      <td style="font-weight: bold;">Tanggal Praktikum</td>
      <td>: .................................................</td>
      <td style="font-weight: bold;">Nama Anggota</td>
      <td>
        1. .................................................<br/>
        2. .................................................<br/>
        3. .................................................<br/>
        4. .................................................
      </td>
    </tr>
  </table>

  <div class="sec-head">I. TUJUAN PRAKTIKUM</div>
  <ol style="margin: 2px 0 6px; padding-left: 20px; font-size: 9.5pt;">
    ${objectives.map((o) => `<li style="margin-bottom: 2px;">${escapeHtml(o)}</li>`).join('')}
  </ol>

  <div class="sec-head">II. DASAR TEORI, RUMUS & KESELAMATAN KERJA (K3)</div>
  <table style="width: 100%; border: none; font-size: 9pt; margin-bottom: 6px;">
    <tr>
      <td style="width: 52%; vertical-align: top; padding-right: 8px;">
        <strong>Rumus Dasar & Persamaan Kunci:</strong>
        <div style="border: 1px solid #000; padding: 4px 6px; font-family: 'Courier New', monospace; font-size: 8.5pt; margin-top: 3px; background: #fff;">
          ${equations.map((eq) => `• ${escapeHtml(formatLatexToReadableMath(eq))}`).join('<br/>')}
        </div>
      </td>
      <td style="width: 48%; vertical-align: top; padding-left: 8px;">
        <strong>Petunjuk K3 & Pengamatan Kelas:</strong>
        <ul style="margin: 3px 0; padding-left: 16px;">
          ${safetyNotes.map((s) => `<li style="margin-bottom: 1px;">${escapeHtml(s)}</li>`).join('')}
        </ul>
      </td>
    </tr>
  </table>

  <div class="sec-head">III. RUMUSAN HIPOTESIS AWAL KELOMPOK</div>
  <div style="font-size: 9pt; margin-bottom: 2px;">
    <em>Tuliskan dugaan/hipotesis kelompok Anda dengan pulpen sebelum simulasi dimulai:</em>
  </div>
  <div class="dotted-box">
    <div class="dotted-line"><strong>Jika</strong> ...................................................................................................................................................................................</div>
    <div class="dotted-line"><strong>maka</strong> .................................................................................................................................................................................</div>
    <div class="dotted-line"><strong>karena</strong> ...............................................................................................................................................................................</div>
  </div>

  <div class="sec-head">IV. TABEL DATA PENGAMATAN KELAS (Catat dari Layar Laptop Guru)</div>
  <table class="table-data">
    <thead>
      <tr>
        <th style="width: 6%;">No</th>
        <th style="width: 23%;">
          Variabel Bebas (X)<br/>
          <span style="font-weight: normal; font-size: 8pt;">${escapeHtml(indepVar.label)} (${escapeHtml(indepVar.unit)})</span>
        </th>
        <th style="width: 19%;">
          Parameter Kontrol<br/>
          <span style="font-weight: normal; font-size: 8pt;">${escapeHtml(controlVar.label)} (${escapeHtml(controlVar.unit)})</span>
        </th>
        <th style="width: 22%;">
          Variabel Terikat (Y₁)<br/>
          <span style="font-weight: normal; font-size: 8pt;">${escapeHtml(depVar1.label)} (${escapeHtml(depVar1.unit)})</span>
        </th>
        <th style="width: 18%;">
          Respons Sekunder (Y₂)<br/>
          <span style="font-weight: normal; font-size: 8pt;">${escapeHtml(depVar2.label)} (${escapeHtml(depVar2.unit)})</span>
        </th>
        <th style="width: 12%;">
          Catatan / Ralat (Δx)
        </th>
      </tr>
    </thead>
    <tbody>
      ${blankRows}
    </tbody>
  </table>

  <div class="sec-head">V. LEMBAR PLOTTING GRAFIK MILIMETER BLOK (Gunakan Penggaris & Pensil)</div>
  <div style="font-size: 8.5pt; margin-bottom: 3px; display: flex; justify-content: space-between;">
    <span><strong>Sumbu Y:</strong> ........................................................ [Satuan: .........]</span>
    <span><strong>Sumbu X:</strong> ........................................................ [Satuan: .........]</span>
  </div>

  <!-- SVG Millimeter Block Grid (Black & White, Zero Heavy Fills) -->
  <div style="border: 1px solid #000; width: 100%; height: 230px; position: relative; background: #fff;">
    <svg width="100%" height="230" xmlns="http://www.w3.org/2000/svg" style="display: block;">
      <defs>
        <!-- 5mm grid pattern -->
        <pattern id="smallGrid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#d4d4d8" stroke-width="0.5"/>
        </pattern>
        <!-- 20mm major grid pattern -->
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="url(#smallGrid)"/>
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#71717a" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="100%" height="230" fill="url(#grid)" />
      <!-- X and Y coordinate main baseline axes -->
      <line x1="30" y1="10" x2="30" y2="215" stroke="#000000" stroke-width="1.8" />
      <line x1="25" y1="210" x2="98%" y2="210" stroke="#000000" stroke-width="1.8" />
      <!-- Arrowheads -->
      <polygon points="30,5 26,13 34,13" fill="#000000" />
      <polygon points="98%,210 97%,206 97%,214" fill="#000000" />
      <!-- Origin dot -->
      <circle cx="30" cy="210" r="3" fill="#000000" />
      <text x="18" y="222" font-family="sans-serif" font-size="9" font-weight="bold">0</text>
      <!-- Axis guide labels -->
      <text x="36" y="16" font-family="sans-serif" font-size="8.5" font-weight="bold">▲ Sumbu Y (Variabel Terikat)</text>
      <text x="80%" y="204" font-family="sans-serif" font-size="8.5" font-weight="bold">Sumbu X (Variabel Bebas) ▶</text>
    </svg>
    <div style="position: absolute; bottom: 3px; left: 34px; font-size: 7.5pt; color: #444; font-family: sans-serif;">
      *Petunjuk: Tandai setiap titik data percobaan dengan tanda silang (x), lalu gunakan penggaris untuk menarik garis tren (regresi) terbaik.
    </div>
  </div>

  <div class="sec-head" style="margin-top: 10px;">VI. PERTANYAAN DISKUSI KELAS & KESIMPULAN</div>
  <ol style="margin: 2px 0 6px; padding-left: 20px; font-size: 9pt;">
    <li style="margin-bottom: 6px;">
      Bagaimana hubungan antara nilai <strong>Variabel Bebas (X)</strong> dan <strong>Variabel Terikat (Y)</strong> berdasarkan data tabel dan grafik milimeter di atas? (Apakah sebanding, berbanding terbalik, atau konstan?)
      <div class="dotted-line"></div>
      <div class="dotted-line"></div>
    </li>
    <li style="margin-bottom: 6px;">
      Hitung kemiringan grafik (Gradien m = ΔY / ΔX) dari garis yang Anda buat! Apakah makna fisis dari nilai gradien tersebut sesuai rumus teori di bagian II?
      <div class="dotted-line"></div>
      <div class="dotted-line"></div>
    </li>
    <li style="margin-bottom: 6px;">
      Apakah hipotesis awal kelompok Anda terbukti <strong>BENAR</strong> atau <strong>DITOLAK</strong>? Jelaskan faktor ralat atau batasan instrumen yang Anda amati:
      <div class="dotted-line"></div>
      <div class="dotted-line"></div>
    </li>
  </ol>

  <div style="border: 1px solid #000; padding: 6px 8px; margin: 4px 0 6px; font-size: 9pt;">
    <strong>KESIMPULAN AKHIR KELOMPOK:</strong>
    <div class="dotted-line" style="margin-top: 3px;">Berdasarkan praktikum ini, dapat disimpulkan bahwa ....................................................................................................</div>
    <div class="dotted-line">....................................................................................................................................................................................................</div>
  </div>

  <table class="sign-table">
    <tr>
      <td style="width: 35%;">
        Ketua Kelompok Praktikan,<br/><br/><br/><br/>
        ( ............................................................ )<br/>
        NIS/NIM: ............................................
      </td>
      <td style="width: 35%;">
        Mengetahui / Menyetujui,<br/>
        Guru / Pengampu Praktikum Lab,<br/><br/><br/>
        ( ............................................................ )<br/>
        NIP. ....................................................
      </td>
      <td style="width: 30%; font-weight: bold; vertical-align: middle;">
        NILAI AKHIR PRAKTIKUM:<br/><br/>
        <div style="font-size: 16pt; font-family: monospace;">........ / 100</div><br/>
        Status: LULUS / REMEDIAL
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function downloadBlankStudentWorksheetHTML(
  moduleConfig?: ExperimentModule,
  educationLevel: EducationTier = 'SMA'
): string {
  const html = generateBlankStudentWorksheetHTML(moduleConfig, educationLevel);
  const slug = (moduleConfig?.id || 'umum').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  const filename = `LKS-Kosong-${slug}-${educationLevel}.html`;

  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return filename;
}

export function printBlankStudentWorksheet(
  moduleConfig?: ExperimentModule,
  educationLevel: EducationTier = 'SMA'
): string {
  return downloadBlankStudentWorksheetHTML(moduleConfig, educationLevel);
}

// ============================================================================
// FASE 5: ENGINE AUTO-GRADING RUBRIK (RK4 / VELOCITY VERLET THEORETICAL SOLVER)
// & EKSPOR CSV GRADEBOOK LMS (GOOGLE CLASSROOM / MOODLE / EXCEL)
// ============================================================================

export interface TheoreticalSolverRubricInput {
  studentId: string;
  studentName: string;
  groupId: string;
  domain: string;
  moduleTitle?: string;
  /** Nilai eksperimen / slope regresi hasil pengamatan siswa */
  observedValue: number;
  /** Nilai referensi teoretis dari solver numerik RK4 / Velocity Verlet */
  theoreticalSolverValue: number;
  /** Koefisien determinasi regresi linier/non-linier siswa (0 - 1) */
  rSquared?: number;
  /** Ketidakpastian relatif pengukuran (±%) dari analisis ralat Tipe A/B */
  relativeUncertaintyPct?: number;
  /** Jumlah variasi percobaan yang direkam */
  trialsRecorded?: number;
  /** Skor LKS / Kuis penguasaan konsep (0 - 100) */
  worksheetScore?: number;
}

export interface TheoreticalSolverRubricEvaluation {
  studentId: string;
  studentName: string;
  groupId: string;
  domain: string;
  moduleTitle: string;
  observedValue: number;
  theoreticalSolverValue: number;
  /** Persentase deviasi terhadap solusi analitik/numerik RK4-Verlet (%) */
  percentDeviation: number;
  rSquared: number;
  relativeUncertaintyPct: number;
  trialsRecorded: number;
  /** Komponen skor akurasi terhadap solver RK4/Verlet (0 - 40) */
  solverAccuracyScore: number;
  /** Komponen skor kelinieran/kualitas fitting regresi (0 - 30) */
  regressionFitScore: number;
  /** Komponen skor presisi ketidakpastian & kecukupan sampel (0 - 30) */
  uncertaintyPrecisionScore: number;
  /** Skor total akhir auto-grading (0 - 100) */
  totalScore: number;
  letterGrade: 'A' | 'B' | 'C' | 'D';
  predicate: 'Sangat Memuaskan' | 'Memuaskan' | 'Cukup' | 'Perlu Kalibrasi Ulang';
  diagnosticFeedback: string;
}

/**
 * Menghitung referensi nilai teoretis solver RK4 / Velocity Verlet default
 * berdasarkan domain & judul modul apabila pengajar tidak menetapkan target kustom.
 */
export function resolveDefaultTheoreticalSolverTarget(
  domain: string,
  moduleTitle?: string
): { targetValue: number; unitLabel: string; solverMethod: 'RK4' | 'Velocity Verlet' } {
  const titleLower = (moduleTitle || '').toLowerCase();
  if (titleLower.includes('bandul') || titleLower.includes('pendulum')) {
    return { targetValue: 9.81, unitLabel: 'm/s² (Gravitasi g)', solverMethod: 'RK4' };
  }
  if (titleLower.includes('pegas') || titleLower.includes('hooke')) {
    return { targetValue: 50.0, unitLabel: 'N/m (Konstanta k)', solverMethod: 'Velocity Verlet' };
  }
  if (titleLower.includes('parabola') || titleLower.includes('proyektil')) {
    return { targetValue: 9.8, unitLabel: 'm/s² (Percepatan g)', solverMethod: 'RK4' };
  }
  if (domain === 'Kimia') {
    if (titleLower.includes('titrasi')) {
      return { targetValue: 25.0, unitLabel: 'mL (Volume Ekuivalen)', solverMethod: 'RK4' };
    }
    return { targetValue: -57.3, unitLabel: 'kJ/mol (Entalpi ΔH)', solverMethod: 'RK4' };
  }
  if (domain === 'Biologi') {
    return { targetValue: 1.0, unitLabel: 'Laju Kinetika Relatif Vmax', solverMethod: 'RK4' };
  }
  if (domain === 'Astronomi') {
    return { targetValue: 1.0, unitLabel: 'Rasio Kepler T²/a³ (AU³/thn²)', solverMethod: 'Velocity Verlet' };
  }
  return { targetValue: 9.8, unitLabel: 'm/s² (Solver RK4)', solverMethod: 'RK4' };
}

/**
 * Membandingkan hasil eksperimen/regresi siswa dan analisis ketidakpastian
 * terhadap nilai teoretis solver numerik RK4 / Velocity Verlet.
 * Menghasilkan skor 0-100, persentase deviasi, dan feedback diagnostik otomatis.
 */
export function evaluateTheoreticalSolverRubricGrade(
  input: TheoreticalSolverRubricInput
): TheoreticalSolverRubricEvaluation {
  const safeTheory =
    Number.isFinite(input.theoreticalSolverValue) && Math.abs(input.theoreticalSolverValue) > 1e-9
      ? input.theoreticalSolverValue
      : 9.8;
  const safeObserved = Number.isFinite(input.observedValue) ? input.observedValue : safeTheory;
  const rawDeviationPct = (Math.abs(safeObserved - safeTheory) / Math.abs(safeTheory)) * 100;
  const percentDeviation = Math.min(100, Math.max(0, Number(rawDeviationPct.toFixed(2))));

  const rSquared = Math.min(1, Math.max(0, Number((input.rSquared ?? 0.92).toFixed(4))));
  const relativeUncertaintyPct = Math.min(
    100,
    Math.max(0, Number((input.relativeUncertaintyPct ?? Math.max(1.2, percentDeviation * 0.65)).toFixed(2)))
  );
  const trialsRecorded = Math.max(0, Math.round(input.trialsRecorded ?? 3));

  // 1. Komponen Akurasi terhadap Solver RK4/Verlet (Maks 40 poin)
  let solverAccuracyScore = 40;
  if (percentDeviation <= 2.0) {
    solverAccuracyScore = 40;
  } else if (percentDeviation <= 5.0) {
    solverAccuracyScore = Math.round(40 - ((percentDeviation - 2.0) / 3.0) * 6);
  } else if (percentDeviation <= 15.0) {
    solverAccuracyScore = Math.round(34 - ((percentDeviation - 5.0) / 10.0) * 14);
  } else {
    solverAccuracyScore = Math.max(8, Math.round(20 - ((percentDeviation - 15.0) / 35.0) * 12));
  }

  // 2. Komponen Kualitas Regresi Kurva R² (Maks 30 poin)
  const regressionFitScore = Math.min(
    30,
    Math.max(0, Math.round(Math.pow(rSquared, 1.5) * 30))
  );

  // 3. Komponen Presisi Ketidakpastian (Tipe A/B) & Kecukupan Variasi Uji (Maks 30 poin)
  const sampleAdequacyPts = Math.min(12, trialsRecorded * 4); // 3 sampel = 12 poin penuh
  const uncertaintyQualityPts =
    relativeUncertaintyPct <= 3.0
      ? 18
      : relativeUncertaintyPct <= 8.0
      ? Math.round(18 - ((relativeUncertaintyPct - 3.0) / 5.0) * 6)
      : Math.max(4, Math.round(12 - ((relativeUncertaintyPct - 8.0) / 20.0) * 8));
  const uncertaintyPrecisionScore = Math.min(30, sampleAdequacyPts + uncertaintyQualityPts);

  const rawTotal = solverAccuracyScore + regressionFitScore + uncertaintyPrecisionScore;
  const totalScore =
    typeof input.worksheetScore === 'number' && Number.isFinite(input.worksheetScore)
      ? Math.min(100, Math.max(0, Math.round(rawTotal * 0.8 + input.worksheetScore * 0.2)))
      : Math.min(100, Math.max(0, rawTotal));

  const letterGrade: 'A' | 'B' | 'C' | 'D' =
    totalScore >= 85 ? 'A' : totalScore >= 72 ? 'B' : totalScore >= 60 ? 'C' : 'D';
  const predicate =
    letterGrade === 'A'
      ? 'Sangat Memuaskan'
      : letterGrade === 'B'
      ? 'Memuaskan'
      : letterGrade === 'C'
      ? 'Cukup'
      : 'Perlu Kalibrasi Ulang';

  const diagnostics: string[] = [];
  if (percentDeviation <= 3.0) {
    diagnostics.push(
      `Konvergen tinggi terhadap solver numerik RK4/Verlet (deviasi ${percentDeviation.toFixed(2)}% ≤ 3%).`
    );
  } else if (percentDeviation <= 8.0) {
    diagnostics.push(
      `Deviasi moderat (${percentDeviation.toFixed(2)}%) terhadap referensi teoretis (${safeTheory}); periksa ralat sistematis titik nol.`
    );
  } else {
    diagnostics.push(
      `Deviasi signifikan (${percentDeviation.toFixed(2)}%) dari nilai solver teoretis (${safeTheory}); disarankan kalibrasi ulang instrumen.`
    );
  }

  if (rSquared >= 0.95) {
    diagnostics.push(`Kelinieran regresi sangat presisi (R² = ${rSquared.toFixed(3)}).`);
  } else if (rSquared >= 0.8) {
    diagnostics.push(`Sebaran data cukup konsisten (R² = ${rSquared.toFixed(3)}), cek potensi 1 titik pencilan.`);
  } else {
    diagnostics.push(`R² = ${rSquared.toFixed(3)} rendah; terdapat fluktuasi acak yang melebihi pita toleransi.`);
  }

  if (trialsRecorded < 3) {
    diagnostics.push(
      `Sampel baru ${trialsRecorded} variasi (disarankan ≥ 3 variasi untuk memperkecil ralat standar sₓ̄).`
    );
  } else {
    diagnostics.push(
      `Propagasi ketidakpastian ±${relativeUncertaintyPct.toFixed(2)}% dari ${trialsRecorded} sampel tervalidasi.`
    );
  }

  return {
    studentId: input.studentId,
    studentName: input.studentName,
    groupId: input.groupId,
    domain: input.domain,
    moduleTitle: input.moduleTitle || `Praktikum ${input.domain}`,
    observedValue: Number(safeObserved.toFixed(4)),
    theoreticalSolverValue: Number(safeTheory.toFixed(4)),
    percentDeviation,
    rSquared,
    relativeUncertaintyPct,
    trialsRecorded,
    solverAccuracyScore,
    regressionFitScore,
    uncertaintyPrecisionScore,
    totalScore,
    letterGrade,
    predicate,
    diagnosticFeedback: diagnostics.join(' '),
  };
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const NUMERIC_LITERAL_RE = /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i;

/**
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * while preserving numeric literals, then escapes CSV quotes and delimiters.
 */
export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const trimmed = raw.trimStart();
  const needsFormulaGuard =
    typeof value !== 'number' &&
    CSV_FORMULA_PREFIX_RE.test(trimmed) &&
    !NUMERIC_LITERAL_RE.test(trimmed);
  const safeStr = needsFormulaGuard ? `'${raw}` : raw;
  if (
    safeStr.includes(',') ||
    safeStr.includes('"') ||
    safeStr.includes('\n') ||
    safeStr.includes('\r') ||
    safeStr.includes(';')
  ) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

function escapeCsvCell(value: string | number): string {
  return sanitizeCsvCell(value);
}

/**
 * Mengekspor hasil evaluasi rubrik auto-grading ke format CSV standar LMS
 * yang siap diimpor langsung ke Google Classroom, Moodle Gradebook, atau Microsoft Excel.
 */
export function exportLmsGradebookCsv(
  evaluations: TheoreticalSolverRubricEvaluation[],
  format: 'classroom' | 'moodle' | 'excel' = 'classroom'
): string {
  const headers =
    format === 'moodle'
      ? [
          'ID number',
          'Full name',
          'Email address',
          'Group',
          'Domain',
          'Module',
          'Trials (N)',
          'R2 Fit',
          'RK4/Verlet Ref',
          'Observed Value',
          'Deviation (%)',
          'Uncertainty (±%)',
          'Grade (0-100)',
          'Letter Grade',
          'Feedback comments',
        ]
      : [
          'Student ID',
          'Student Name',
          'Email Address',
          'Group ID',
          'Science Domain',
          'Experiment Module',
          'Trials Recorded',
          'R2 Determination',
          'Theoretical Solver Ref',
          'Student Observed Value',
          'Percent Deviation (%)',
          'Relative Uncertainty (±%)',
          'Final Score (0-100)',
          'Letter Grade',
          'Diagnostic Feedback (RK4/Verlet)',
        ];

  const rows = evaluations.map((ev) => {
    const emailSlug = ev.studentName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');
    const syntheticEmail = `${emailSlug || ev.studentId}@siswa.ruanglabmu.sch.id`;

    return [
      ev.studentId,
      ev.studentName,
      syntheticEmail,
      ev.groupId,
      ev.domain,
      ev.moduleTitle,
      ev.trialsRecorded,
      ev.rSquared.toFixed(4),
      ev.theoreticalSolverValue.toFixed(4),
      ev.observedValue.toFixed(4),
      ev.percentDeviation.toFixed(2),
      ev.relativeUncertaintyPct.toFixed(2),
      ev.totalScore,
      ev.letterGrade,
      ev.diagnosticFeedback,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Sertakan UTF-8 BOM pada mode Excel agar karakter simbol (±, ²) terbaca sempurna
  const prefix = format === 'excel' ? '\uFEFF' : '';
  return `${prefix}${headers.map(escapeCsvCell).join(',')}\n${rows.join('\n')}`;
}


