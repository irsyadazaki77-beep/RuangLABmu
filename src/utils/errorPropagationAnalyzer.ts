import { ExperimentRecord, ScienceDomain } from './scienceEngine';

export interface ErrorPropagationSummary {
  sampleCount: number;
  hasEnoughSamples: boolean;
  slope: number;
  intercept: number;
  rSquared: number;
  /** Type A standard error of the regression slope (s_m) */
  typeASlopeStdError: number;
  /** Type B half-least-count instrument uncertainty (0.5 * NST) */
  typeBHalfNst: number;
  /** Combined standard uncertainty sqrt(s_m^2 + typeB^2) */
  combinedUncertainty: number;
  /** Relative uncertainty percentage (KR %) */
  relativeUncertaintyPct: number;
  /** Quality classification for Socratic guidance */
  precisionGrade: 'Sangat Presisi (< 5%)' | 'Presisi Moderat (5–15%)' | 'Deviasi Tinggi (> 15%)' | 'Data Belum Cukup (< 3 titik)';
  /** Formatted Socratic prompt for Dr. LabMu */
  diagnosticPrompt: string;
  /** Ready-to-insert academic report discussion paragraph summarizing Type A & Type B uncertainty */
  reportDiscussionParagraph: string;
}

const DOMAIN_DEFAULT_NST: Record<ScienceDomain, number> = {
  Fisika: 0.1, // 0.1 cm / 0.05 s
  Kimia: 0.05, // 0.05 mL buret / 0.1 °C
  Biologi: 0.1, // 0.1 mm / 0.1 mL spirometer
  Astronomi: 0.02, // 0.02 AU / 0.01 mag
  Kebumian: 0.1,
};

export function formatErrorPropagationReportParagraph(
  summary: Omit<ErrorPropagationSummary, 'reportDiscussionParagraph'>,
  moduleTitle = 'Praktikum Sains 3D',
  domain: ScienceDomain = 'Fisika'
): string {
  if (!summary.hasEnoughSamples) {
    return `[Evaluasi Ralat Pengukuran · ${moduleTitle} (${domain})] Jumlah sampel saat ini (N = ${summary.sampleCount}) belum mencukupi batas minimum regresi linier (N ≥ 3). Ketidakpastian instrumen Tipe B (±½ NST) tercatat sebesar ±${summary.typeBHalfNst.toFixed(4)} satuan.`;
  }
  return `[Evaluasi Propagasi Ralat Tipe A & Tipe B · ${moduleTitle} (${domain})] Berdasarkan analisis regresi kuadrat terkecil (OLS) terhadap N = ${summary.sampleCount} titik pengamatan, diperoleh gradien m = (${summary.slope.toFixed(4)} ± ${summary.combinedUncertainty.toFixed(4)}) dengan koefisien determinasi R² = ${summary.rSquared.toFixed(4)}. Galat baku regresi Tipe A tercatat sebesar s_m = ±${summary.typeASlopeStdError.toFixed(4)} dan ketidakpastian instrumen Tipe B (±½ NST) sebesar ±${summary.typeBHalfNst.toFixed(4)}, menghasilkan ketidakpastian relatif gabungan KR = ${summary.relativeUncertaintyPct.toFixed(2)}% (Kategori: ${summary.precisionGrade}).`;
}

/**
 * Computes Type A (OLS regression slope standard error) and Type B (0.5 * NST)
 * uncertainty propagation from recorded student trials.
 */
export function computeErrorPropagationSummary(
  records: ExperimentRecord[],
  domain: ScienceDomain = 'Fisika',
  moduleTitle = 'Praktikum Sains 3D',
  hypothesisText?: string
): ErrorPropagationSummary {
  const validPoints = records
    .map((r, idx) => ({
      x: typeof r.numericX === 'number' && Number.isFinite(r.numericX) ? r.numericX : idx + 1,
      y: typeof r.numericY1 === 'number' && Number.isFinite(r.numericY1) ? r.numericY1 : 0,
    }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

  const n = validPoints.length;
  const nst = DOMAIN_DEFAULT_NST[domain] ?? 0.1;
  const typeBHalfNst = Number((0.5 * nst).toFixed(4));

  if (n < 3) {
    const baseSummary: Omit<ErrorPropagationSummary, 'reportDiscussionParagraph'> = {
      sampleCount: n,
      hasEnoughSamples: false,
      slope: 0,
      intercept: 0,
      rSquared: 0,
      typeASlopeStdError: 0,
      typeBHalfNst,
      combinedUncertainty: typeBHalfNst,
      relativeUncertaintyPct: 0,
      precisionGrade: 'Data Belum Cukup (< 3 titik)',
      diagnosticPrompt: `Saya sedang mengerjakan modul ${moduleTitle} (${domain}) dan baru mencatat ${n}/3 titik data. Ralat instrumen Tipe B (±½ NST) adalah ±${typeBHalfNst}. Bagaimana strategi menentukan rentang variasi variabel bebas agar analisis ralat Tipe A (regresi OLS) saya nanti presisi?`,
    };
    return {
      ...baseSummary,
      reportDiscussionParagraph: formatErrorPropagationReportParagraph(
        baseSummary,
        moduleTitle,
        domain
      ),
    };
  }

  const meanX = validPoints.reduce((acc, p) => acc + p.x, 0) / n;
  const meanY = validPoints.reduce((acc, p) => acc + p.y, 0) / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of validPoints) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const slope = sxx > 1e-12 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;
  const rSquared =
    sxx > 1e-12 && syy > 1e-12 ? Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy))) : 1;

  let ssr = 0;
  for (const p of validPoints) {
    const predicted = slope * p.x + intercept;
    const err = p.y - predicted;
    ssr += err * err;
  }

  const dof = Math.max(1, n - 2);
  const residualVariance = ssr / dof;
  const typeASlopeStdError =
    sxx > 1e-12 ? Math.sqrt(Math.max(0, residualVariance / sxx)) : 0;

  const combinedUncertainty = Math.sqrt(
    typeASlopeStdError * typeASlopeStdError + typeBHalfNst * typeBHalfNst
  );
  const denom = Math.max(Math.abs(slope), 1e-4);
  const relativeUncertaintyPct = Math.min(100, (combinedUncertainty / denom) * 100);

  let precisionGrade: ErrorPropagationSummary['precisionGrade'];
  if (relativeUncertaintyPct < 5 && rSquared >= 0.95) {
    precisionGrade = 'Sangat Presisi (< 5%)';
  } else if (relativeUncertaintyPct <= 15 && rSquared >= 0.85) {
    precisionGrade = 'Presisi Moderat (5–15%)';
  } else {
    precisionGrade = 'Deviasi Tinggi (> 15%)';
  }

  const hypSnippet = hypothesisText?.trim()
    ? ` Hipotesis awal saya: "${hypothesisText.trim()}".`
    : '';

  const diagnosticPrompt = `Tolong audit kesiapan laporan & propagasi ketidakpastian (Ralat Tipe A & Tipe B) untuk modul ${moduleTitle} (${domain}). Data saya: N = ${n} titik, gradien m = ${slope.toFixed(
    4
  )}, R² = ${rSquared.toFixed(3)}, Ralat Tipe A (s_m) = ±${typeASlopeStdError.toFixed(
    4
  )}, Ralat Tipe B (±½ NST) = ±${typeBHalfNst.toFixed(
    4
  )}, Ketidakpastian Relatif (KR) = ${relativeUncertaintyPct.toFixed(
    2
  )}% (${precisionGrade}).${hypSnippet} Tanpa memberikan jawaban akhir, bagian mana dari analisis ralat dan kesimpulan ilmiah yang perlu saya tajamkan?`;

  const baseSummary: Omit<ErrorPropagationSummary, 'reportDiscussionParagraph'> = {
    sampleCount: n,
    hasEnoughSamples: true,
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(4)),
    rSquared: Number(rSquared.toFixed(4)),
    typeASlopeStdError: Number(typeASlopeStdError.toFixed(4)),
    typeBHalfNst,
    combinedUncertainty: Number(combinedUncertainty.toFixed(4)),
    relativeUncertaintyPct: Number(relativeUncertaintyPct.toFixed(2)),
    precisionGrade,
    diagnosticPrompt,
  };

  return {
    ...baseSummary,
    reportDiscussionParagraph: formatErrorPropagationReportParagraph(
      baseSummary,
      moduleTitle,
      domain
    ),
  };
}
