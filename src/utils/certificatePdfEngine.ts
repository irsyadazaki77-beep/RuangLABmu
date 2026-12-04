import { jsPDF } from 'jspdf';
import { EXPERIMENT_CATALOG } from '../registry/experimentRegistry';
import type { ExperimentRecord, ScienceDomain } from './scienceEngine';
import { formatLatexToReadableMath } from './mathTextFormatter';

export interface DomainMasteryItem {
  domain: ScienceDomain;
  totalCatalogModules: number;
  exploredModulesCount: number;
  recordsCount: number;
  completionPct: number;
}

export interface StudentCertificatePayload {
  studentName: string;
  studentClass: string;
  schoolName: string;
  groupId: string;
  rankTitle: string;
  rankLevel: number;
  xp: number;
  experimentTitle: string;
  domain: string;
  tier: string;
  overallStemIndex: number;
  rSquared: number;
  totalObservations: number;
  unlockedBadgesCount: number;
  stemAxes: Array<{
    label: string;
    score: number;
  }>;
  issuedDateStr?: string;
}

export interface CertificatePdfBuildResult {
  doc: jsPDF;
  filename: string;
  verificationCode: string;
}

const CORE_DOMAINS: ScienceDomain[] = [
  'Fisika',
  'Kimia',
  'Biologi',
  'Astronomi',
  'Kebumian',
];

const REGISTRY_TO_SCIENCE_DOMAIN: Record<string, ScienceDomain> = {
  fisika: 'Fisika',
  kimia: 'Kimia',
  biologi: 'Biologi',
  astronomi: 'Astronomi',
  kebumian: 'Kebumian',
};

/**
 * Computes per-domain mastery progress across all 5 STEM domains from recorded
 * observations and completed gamification action keys.
 */
export function computeDomainMasteryBreakdown(
  records: ExperimentRecord[],
  completedActionKeys: string[] = []
): DomainMasteryItem[] {
  const catalogByDomain = new Map<ScienceDomain, Set<string>>();
  for (const dom of CORE_DOMAINS) {
    catalogByDomain.set(dom, new Set());
  }
  for (const mod of EXPERIMENT_CATALOG) {
    const normalized =
      REGISTRY_TO_SCIENCE_DOMAIN[String(mod.domain).toLowerCase()] ??
      (mod.domain as unknown as ScienceDomain);
    const bucket = catalogByDomain.get(normalized);
    if (bucket) bucket.add(mod.id);
  }

  return CORE_DOMAINS.map((domain) => {
    const catalogIds = catalogByDomain.get(domain) ?? new Set<string>();
    const domainRecords = records.filter((r) => r.domain === domain);
    const explored = new Set<string>();

    for (const rec of domainRecords) {
      if (rec.moduleId) {
        explored.add(rec.moduleId);
      } else if (rec.experimentTitle) {
        explored.add(rec.experimentTitle.toLowerCase());
      }
    }

    for (const key of completedActionKeys) {
      for (const modId of catalogIds) {
        if (key.includes(modId)) {
          explored.add(modId);
        }
      }
    }

    const totalCatalogModules = Math.max(1, catalogIds.size);
    const exploredModulesCount = Math.min(totalCatalogModules, explored.size);
    const completionPct = Math.round((exploredModulesCount / totalCatalogModules) * 100);

    return {
      domain,
      totalCatalogModules,
      exploredModulesCount,
      recordsCount: domainRecords.length,
      completionPct,
    };
  });
}

/**
 * Generates a deterministic verification code for a student's certificate
 * so printed and downloaded certificates share an auditable fingerprint.
 */
export function buildCertificateVerificationCode(
  studentName: string,
  experimentTitle: string,
  overallStemIndex: number,
  xp: number
): string {
  const seed = `${studentName.trim().toLowerCase()}|${experimentTitle.trim().toLowerCase()}|${Math.round(overallStemIndex)}|${Math.round(xp)}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `RLM-CERT-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

function sanitizePdfText(raw: string): string {
  return formatLatexToReadableMath(raw || '')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/±/g, '+/-')
    .replace(/·/g, '*')
    .replace(/—|–/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds a vector-crisp landscape A4 PDF certificate of laboratory competence
 * using jsPDF (no popup windows, works reliably offline and in iframes).
 */
export function buildStudentCertificateDoc(
  payload: StudentCertificatePayload
): CertificatePdfBuildResult {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth(); // 297mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm
  const verificationCode = buildCertificateVerificationCode(
    payload.studentName,
    payload.experimentTitle,
    payload.overallStemIndex,
    payload.xp
  );

  const issuedDate =
    payload.issuedDateStr ||
    new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  // 1. Paper surface + double architectural border frame
  doc.setFillColor(252, 253, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setDrawColor(15, 23, 42); // Slate-900 outer border
  doc.setLineWidth(1.2);
  doc.rect(10, 10, pageW - 20, pageH - 20);

  doc.setDrawColor(2, 132, 199); // Sky-600 inner hairline
  doc.setLineWidth(0.45);
  doc.rect(13.5, 13.5, pageW - 27, pageH - 27);

  // Subtle corner accent brackets
  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(1.4);
  const bLen = 8;
  // Top-left
  doc.line(13.5, 13.5 + bLen, 13.5, 13.5);
  doc.line(13.5, 13.5, 13.5 + bLen, 13.5);
  // Top-right
  doc.line(pageW - 13.5 - bLen, 13.5, pageW - 13.5, 13.5);
  doc.line(pageW - 13.5, 13.5, pageW - 13.5, 13.5 + bLen);
  // Bottom-left
  doc.line(13.5, pageH - 13.5 - bLen, 13.5, pageH - 13.5);
  doc.line(13.5, pageH - 13.5, 13.5 + bLen, pageH - 13.5);
  // Bottom-right
  doc.line(pageW - 13.5 - bLen, pageH - 13.5, pageW - 13.5, pageH - 13.5);
  doc.line(pageW - 13.5, pageH - 13.5 - bLen, pageW - 13.5, pageH - 13.5);

  // 2. Institutional Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(2, 132, 199);
  doc.text('RUANGLABMU  -  LABORATORIUM SAINS VIRTUAL TERPADU', pageW / 2, 26, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(15, 23, 42);
  doc.text('SERTIFIKAT KOMPETENSI PRAKTIKUM', pageW / 2, 38, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('Diberikan sebagai pengakuan atas capaian eksperimen ilmiah dan analisis data kuantitatif kepada:', pageW / 2, 47, {
    align: 'center',
  });

  // 3. Recipient Name
  const safeName = sanitizePdfText(payload.studentName || 'Praktikan RuangLABmu');
  doc.setFont('times', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(15, 23, 42);
  doc.text(safeName, pageW / 2, 60, { align: 'center' });

  // Name underline rule
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(pageW / 2 - 68, 63.5, pageW / 2 + 68, 63.5);

  // Identity meta line
  const identityMeta = [
    sanitizePdfText(payload.studentClass || 'Kelas Umum'),
    sanitizePdfText(payload.schoolName || 'Sekolah Mitra'),
    sanitizePdfText(payload.groupId || 'Kelompok Lab'),
    `Jenjang ${sanitizePdfText(payload.tier || 'SMA')}`,
  ].join('  |  ');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(identityMeta, pageW / 2, 70, { align: 'center' });

  // 4. Achievement Statement
  const safeTitle = sanitizePdfText(payload.experimentTitle || 'Praktikum Sains Terpadu');
  const safeDomain = sanitizePdfText(payload.domain || 'Sains');
  const safeRank = sanitizePdfText(payload.rankTitle || 'Peneliti Muda');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const statement = `Telah menyelesaikan rangkaian eksperimen virtual modul "${safeTitle}" (${safeDomain}) dengan pangkat ${safeRank} (Level ${payload.rankLevel}, ${payload.xp} XP) serta menunjukkan kompetensi analisis kurva dan metode ilmiah.`;
  const wrappedStatement = doc.splitTextToSize(statement, pageW - 64);
  doc.text(wrappedStatement, pageW / 2, 81, { align: 'center', lineHeightFactor: 1.4 });

  // 5. Four Key Performance Metric Cards (Clean Hairline Grid)
  const cardsY = 98;
  const cardH = 22;
  const marginX = 24;
  const gap = 5;
  const cardW = (pageW - marginX * 2 - gap * 3) / 4;

  const metrics = [
    {
      label: 'INDEKS KOMPETENSI STEM',
      value: `${Math.round(payload.overallStemIndex)} / 100`,
      sub: 'Rerata 5 Pilar Kompetensi',
    },
    {
      label: 'PRESISI REGRESI (R^2)',
      value: payload.rSquared > 0 ? payload.rSquared.toFixed(4) : 'Terverifikasi',
      sub: `${payload.totalObservations} Data Observasi`,
    },
    {
      label: 'PERINGKAT PENELITI',
      value: `Lv.${payload.rankLevel} (${payload.xp} XP)`,
      sub: safeRank,
    },
    {
      label: 'LENCANA SAINS DIRAIH',
      value: `${payload.unlockedBadgesCount} Lencana`,
      sub: 'Rekam Jejak Portofolio',
    },
  ];

  metrics.forEach((m, idx) => {
    const cx = marginX + idx * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(cx, cardsY, cardW, cardH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, cx + cardW / 2, cardsY + 6, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(2, 132, 199);
    doc.text(sanitizePdfText(m.value), cx + cardW / 2, cardsY + 13.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(m.sub), cx + cardW / 2, cardsY + 18.8, { align: 'center' });
  });

  // 6. 5-Axis STEM Breakdown Bar Strip
  const axesY = 128;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('PROFIL KOMPETENSI 5 PILAR STEM', marginX, axesY);

  const axes = payload.stemAxes.slice(0, 5);
  const axisGap = 4;
  const axisW = axes.length > 0 ? (pageW - marginX * 2 - axisGap * (axes.length - 1)) / axes.length : 45;

  axes.forEach((ax, idx) => {
    const axX = marginX + idx * (axisW + axisGap);
    const barY = axesY + 4;
    const score = Math.max(0, Math.min(100, Math.round(ax.score)));

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(ax.label), axX, barY + 3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${score}%`, axX + axisW, barY + 3, { align: 'right' });

    // Track
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(axX, barY + 5.5, axisW, 2.8, 1, 1, 'F');
    // Fill
    doc.setFillColor(2, 132, 199);
    const fillW = Math.max(2, (axisW * score) / 100);
    doc.roundedRect(axX, barY + 5.5, fillW, 2.8, 1, 1, 'F');
  });

  // 7. Signature & Verification Footer
  const footerY = 160;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, footerY - 6, pageW - marginX, footerY - 6);

  // Left: Date & Verification Code
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Diterbitkan pada: ${sanitizePdfText(issuedDate)}`, marginX, footerY + 2);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(2, 132, 199);
  doc.text(`Kode Verifikasi: ${verificationCode}`, marginX, footerY + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Dokumen digital resmi dihasilkan otomatis oleh RuangLABmu', marginX, footerY + 14);

  // Center: Digital Seal Stamp
  const sealX = pageW / 2;
  const sealY = footerY + 8;
  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(0.7);
  doc.circle(sealX, sealY, 12, 'S');
  doc.setLineWidth(0.3);
  doc.circle(sealX, sealY, 9.8, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(2, 132, 199);
  doc.text('TERVERIFIKASI', sealX, sealY - 1.2, { align: 'center' });
  doc.setFontSize(6);
  doc.text('RUANGLABMU', sealX, sealY + 3, { align: 'center' });

  // Right: Instructor Signature Block
  const sigX = pageW - marginX - 62;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Mengetahui, Guru Pembimbing / Pengampu', sigX + 31, footerY + 2, { align: 'center' });

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.line(sigX, footerY + 17, sigX + 62, footerY + 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(payload.schoolName || 'Laboratorium Sains Terpadu'), sigX + 31, footerY + 22, {
    align: 'center',
  });

  const slugName = (payload.studentName || 'siswa')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const filename = `Sertifikat-RuangLABmu-${slugName || 'praktikan'}.pdf`;

  return { doc, filename, verificationCode };
}

/**
 * Generates and immediately triggers a browser download of the landscape A4
 * student competency PDF certificate.
 */
export function downloadStudentCertificatePdf(
  payload: StudentCertificatePayload
): { filename: string; verificationCode: string } {
  const { doc, filename, verificationCode } = buildStudentCertificateDoc(payload);
  doc.save(filename);
  return { filename, verificationCode };
}
