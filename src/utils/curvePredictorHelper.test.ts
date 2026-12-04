import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCurveFitting } from './scienceEngine';
import {
  evaluateCurvePrediction,
  suggestDefaultPredictionX,
} from './curvePredictorHelper';

const LINEAR_SAMPLE = [
  { label: 'Uji 1', x: 50, y1: 8.6 },
  { label: 'Uji 2', x: 100, y1: 21.1 },
  { label: 'Uji 3', x: 150, y1: 33.6 },
  { label: 'Uji 4', x: 200, y1: 46.1 },
];

test('evaluateCurvePrediction accurately interpolates inside observed X range', () => {
  const reg = calculateCurveFitting(
    LINEAR_SAMPLE.map((p) => ({ x: p.x, y: p.y1 })),
    'linear'
  );
  const res = evaluateCurvePrediction(LINEAR_SAMPLE, reg, 125);
  assert.ok(res, 'expected valid prediction result');
  assert.equal(res.mode, 'interpolation');
  assert.equal(res.extrapolationPct, 0);
  assert.ok(Math.abs(res.predictedY - 27.35) < 0.05, `expected ~27.35, got ${res.predictedY}`);
  assert.equal(res.minObservedX, 50);
  assert.equal(res.maxObservedX, 200);
  assert.ok(res.nearestPoint, 'expected nearest observed point');
  assert.ok(res.summarySentence.includes('interpolasi'));
});

test('evaluateCurvePrediction classifies upper and lower extrapolation with percentage', () => {
  const reg = calculateCurveFitting(
    LINEAR_SAMPLE.map((p) => ({ x: p.x, y: p.y1 })),
    'linear'
  );
  const high = evaluateCurvePrediction(LINEAR_SAMPLE, reg, 230);
  assert.ok(high);
  assert.equal(high.mode, 'extrapolation_high');
  assert.equal(high.extrapolationPct, 20);
  assert.ok(Math.abs(high.predictedY - 53.6) < 0.1);
  assert.equal(high.nearestPoint?.label, 'Uji 4');
  assert.ok(high.summarySentence.includes('ekstrapolasi'));

  const low = evaluateCurvePrediction(LINEAR_SAMPLE, reg, 20);
  assert.ok(low);
  assert.equal(low.mode, 'extrapolation_low');
  assert.equal(low.extrapolationPct, 20);
  assert.equal(low.nearestPoint?.label, 'Uji 1');
});

test('evaluateCurvePrediction supports nonlinear quadratic curve fitting', () => {
  const quadPoints = [
    { label: 't=1', x: 1, y1: 4.9 },
    { label: 't=2', x: 2, y1: 19.6 },
    { label: 't=3', x: 3, y1: 44.1 },
    { label: 't=4', x: 4, y1: 78.4 },
  ];
  const reg = calculateCurveFitting(
    quadPoints.map((p) => ({ x: p.x, y: p.y1 })),
    'quadratic'
  );
  const res = evaluateCurvePrediction(quadPoints, reg, 2.5);
  assert.ok(res);
  assert.equal(res.mode, 'interpolation');
  // 0.5 * 9.8 * 2.5^2 = 30.625
  assert.ok(Math.abs(res.predictedY - 30.625) < 0.15, `expected ~30.625, got ${res.predictedY}`);
});

test('evaluateCurvePrediction handles invalid queryX or insufficient points gracefully', () => {
  const reg = calculateCurveFitting(
    LINEAR_SAMPLE.map((p) => ({ x: p.x, y: p.y1 })),
    'linear'
  );
  assert.equal(evaluateCurvePrediction(LINEAR_SAMPLE, reg, Number.NaN), null);
  assert.equal(evaluateCurvePrediction(LINEAR_SAMPLE, reg, Number.POSITIVE_INFINITY), null);
  assert.equal(evaluateCurvePrediction([LINEAR_SAMPLE[0]], reg, 100), null);
});

test('suggestDefaultPredictionX returns midpoint of observed X range', () => {
  assert.equal(suggestDefaultPredictionX(LINEAR_SAMPLE), '125');
  assert.equal(suggestDefaultPredictionX([{ x: 1, y1: 2 }]), '');
});
