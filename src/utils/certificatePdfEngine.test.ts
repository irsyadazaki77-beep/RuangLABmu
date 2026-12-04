import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCertificateVerificationCode,
  buildStudentCertificateDoc,
  computeDomainMasteryBreakdown,
} from './certificatePdfEngine';
import type { ExperimentRecord } from './scienceEngine';

test('buildCertificateVerificationCode is deterministic and follows RLM-CERT format', () => {
  const c1 = buildCertificateVerificationCode('Nadia Kusuma', 'Hukum II Newton', 92, 450);
  const c2 = buildCertificateVerificationCode('nadia kusuma', 'Hukum II Newton', 92, 450);
  const c3 = buildCertificateVerificationCode('Nadia Kusuma', 'Titrasi Asam-Basa', 92, 450);

  assert.match(c1, /^RLM-CERT-[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.equal(c1, c2);
  assert.notEqual(c1, c3);
});

test('computeDomainMasteryBreakdown covers all 5 STEM domains accurately', () => {
  const mockRecords: ExperimentRecord[] = [
    {
      id: 'EXP-1',
      timestamp: '09:00:00',
      studentName: 'Budi',
      groupId: 'Kelompok A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton',
      parametersSummary: 'F=100N',
      keyMetrics: { a: 2.5 },
      numericX: 100,
      numericY1: 2.5,
      notes: '',
    },
    {
      id: 'EXP-2',
      timestamp: '09:02:00',
      studentName: 'Budi',
      groupId: 'Kelompok A',
      domain: 'Fisika',
      moduleId: 'newton-incline',
      experimentTitle: 'Hukum II Newton',
      parametersSummary: 'F=150N',
      keyMetrics: { a: 3.75 },
      numericX: 150,
      numericY1: 3.75,
      notes: '',
    },
    {
      id: 'EXP-3',
      timestamp: '09:05:00',
      studentName: 'Budi',
      groupId: 'Kelompok A',
      domain: 'Kimia',
      moduleId: 'chem-titration',
      experimentTitle: 'Titrasi Asam-Basa',
      parametersSummary: 'V=25mL',
      keyMetrics: { pH: 7.0 },
      numericX: 25,
      numericY1: 7.0,
      notes: '',
    },
  ];

  const breakdown = computeDomainMasteryBreakdown(mockRecords, ['lks_perfect:astro-kepler']);
  assert.equal(breakdown.length, 5);

  const fisika = breakdown.find((d) => d.domain === 'Fisika');
  const kimia = breakdown.find((d) => d.domain === 'Kimia');
  const biologi = breakdown.find((d) => d.domain === 'Biologi');

  const totalCatalogCount = breakdown.reduce((sum, item) => sum + item.totalCatalogModules, 0);
  assert.ok(totalCatalogCount >= 40, `expected all catalog modules mapped, got ${totalCatalogCount}`);

  assert.ok(fisika && kimia && biologi);
  assert.equal(fisika.recordsCount, 2);
  assert.equal(fisika.exploredModulesCount, 1);
  assert.ok(fisika.totalCatalogModules >= 5);
  assert.equal(kimia.recordsCount, 1);
  assert.equal(kimia.exploredModulesCount, 1);
  assert.equal(biologi.recordsCount, 0);
  assert.equal(biologi.completionPct, 0);
});

test('buildStudentCertificateDoc generates a valid landscape A4 PDF with safe filename', () => {
  const { doc, filename, verificationCode } = buildStudentCertificateDoc({
    studentName: 'Alya Putri',
    studentClass: 'XI IPA 2',
    schoolName: 'SMA Negeri 1 Nusantara',
    groupId: 'Kelompok A',
    rankTitle: 'Analis Presisi',
    rankLevel: 4,
    xp: 620,
    experimentTitle: 'Hukum II Newton & $F = m \\cdot a$',
    domain: 'Fisika',
    tier: 'SMA',
    overallStemIndex: 88,
    rSquared: 0.9982,
    totalObservations: 6,
    unlockedBadgesCount: 3,
    stemAxes: [
      { label: 'Akurasi R²', score: 99 },
      { label: 'Kepatuhan K3', score: 92 },
      { label: 'Eksplorasi', score: 80 },
      { label: 'Ketuntasan LKS', score: 90 },
      { label: 'Kecepatan', score: 78 },
    ],
    issuedDateStr: '2 Desember 2026',
  });

  assert.equal(filename, 'Sertifikat-RuangLABmu-alya-putri.pdf');
  assert.match(verificationCode, /^RLM-CERT-[0-9A-F]{4}-[0-9A-F]{4}$/);

  const pageSize = doc.internal.pageSize;
  assert.ok(Math.abs(pageSize.getWidth() - 297) < 1, 'expected landscape A4 width 297mm');
  assert.ok(Math.abs(pageSize.getHeight() - 210) < 1, 'expected landscape A4 height 210mm');

  const pdfText = doc.output('datauristring');
  assert.ok(pdfText.startsWith('data:application/pdf;'), 'expected valid PDF data URI');
  assert.ok(pdfText.length > 2500, 'expected non-trivial certificate PDF payload');
});
