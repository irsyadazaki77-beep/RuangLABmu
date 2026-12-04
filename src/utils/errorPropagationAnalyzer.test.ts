import test from 'node:test';
import assert from 'node:assert/strict';
import { computeErrorPropagationSummary } from './errorPropagationAnalyzer';
import type { ExperimentRecord } from './scienceEngine';

function makeRecord(id: string, x: number, y1: number): ExperimentRecord {
  return {
    id,
    timestamp: '10:00:00',
    studentName: 'Alya Pratama',
    groupId: 'Kelompok 1',
    domain: 'Fisika',
    moduleId: 'phys-newton2-incline',
    experimentTitle: 'Hukum II Newton',
    parametersSummary: `x=${x}`,
    keyMetrics: { y: y1 },
    notes: '',
    numericX: x,
    numericY1: y1,
  };
}

test('computeErrorPropagationSummary handles < 3 samples gracefully', () => {
  const summary = computeErrorPropagationSummary(
    [makeRecord('1', 1, 2), makeRecord('2', 2, 4)],
    'Fisika',
    'Hukum II Newton'
  );
  assert.equal(summary.sampleCount, 2);
  assert.equal(summary.hasEnoughSamples, false);
  assert.equal(summary.typeBHalfNst, 0.05);
  assert.equal(summary.precisionGrade, 'Data Belum Cukup (< 3 titik)');
  assert.match(summary.diagnosticPrompt, /2\/3 titik data/);
  assert.match(summary.reportDiscussionParagraph, /belum mencukupi batas minimum regresi linier/);
});

test('computeErrorPropagationSummary computes Type A and Type B uncertainty for linear trials', () => {
  const records = [
    makeRecord('1', 1, 2.0),
    makeRecord('2', 2, 4.02),
    makeRecord('3', 3, 5.99),
    makeRecord('4', 4, 8.01),
    makeRecord('5', 5, 10.0),
  ];
  const summary = computeErrorPropagationSummary(
    records,
    'Fisika',
    'Hukum II Newton',
    'Percepatan berbanding lurus dengan gaya'
  );
  assert.equal(summary.sampleCount, 5);
  assert.equal(summary.hasEnoughSamples, true);
  assert.ok(summary.rSquared > 0.999);
  assert.ok(Math.abs(summary.slope - 2.0) < 0.02);
  assert.ok(summary.typeASlopeStdError >= 0 && summary.typeASlopeStdError < 0.05);
  assert.equal(summary.typeBHalfNst, 0.05);
  assert.equal(summary.precisionGrade, 'Sangat Presisi (< 5%)');
  assert.match(summary.diagnosticPrompt, /Ralat Tipe A/);
  assert.match(
    summary.reportDiscussionParagraph,
    /Evaluasi Propagasi Ralat Tipe A & Tipe B · Hukum II Newton/
  );
});
