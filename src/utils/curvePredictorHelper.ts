import type { CurveFitResult } from './scienceEngine';

export interface CurveDataPointInput {
  label?: string;
  x: number;
  y1: number;
  y2?: number;
}

export type PredictionRangeMode = 'interpolation' | 'extrapolation_low' | 'extrapolation_high';

export interface CurvePredictionResult {
  queryX: number;
  predictedY: number;
  mode: PredictionRangeMode;
  modeLabel: string;
  minObservedX: number;
  maxObservedX: number;
  rangeSpanX: number;
  /** How far outside [minObservedX, maxObservedX] as % of span (0 for interpolation) */
  extrapolationPct: number;
  nearestPoint: {
    label: string;
    x: number;
    y: number;
    deltaX: number;
    deltaY: number;
  } | null;
  summarySentence: string;
}

/**
 * Pure scientific curve predictor: evaluates any fitted CurveFitResult (linear,
 * quadratic, exponential, or power) at a user-supplied X value, classifies
 * whether the estimate is an interpolation or extrapolation, finds the nearest
 * observed point, and produces an Indonesian analysis sentence ready for LKS.
 */
export function evaluateCurvePrediction(
  points: CurveDataPointInput[],
  regression: Pick<CurveFitResult, 'evaluateAt' | 'equationString' | 'modelLabel' | 'rSquared'>,
  rawQueryX: number
): CurvePredictionResult | null {
  if (!Number.isFinite(rawQueryX)) return null;
  const validPoints = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y1));
  if (validPoints.length < 2) return null;

  const predictedY = regression.evaluateAt(rawQueryX);
  if (!Number.isFinite(predictedY)) return null;

  let minObservedX = Infinity;
  let maxObservedX = -Infinity;
  let nearest: CurveDataPointInput | null = null;
  let nearestIdx = 0;
  let bestDist = Infinity;

  validPoints.forEach((pt, idx) => {
    if (pt.x < minObservedX) minObservedX = pt.x;
    if (pt.x > maxObservedX) maxObservedX = pt.x;
    const dist = Math.abs(pt.x - rawQueryX);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = pt;
      nearestIdx = idx;
    }
  });

  const rangeSpanX = Math.max(1e-9, maxObservedX - minObservedX);
  let mode: PredictionRangeMode = 'interpolation';
  let modeLabel = 'Interpolasi (Dalam Rentang Data)';
  let extrapolationPct = 0;

  if (rawQueryX < minObservedX) {
    mode = 'extrapolation_low';
    modeLabel = 'Ekstrapolasi Bawah (Di Bawah Rentang)';
    extrapolationPct = Number((((minObservedX - rawQueryX) / rangeSpanX) * 100).toFixed(1));
  } else if (rawQueryX > maxObservedX) {
    mode = 'extrapolation_high';
    modeLabel = 'Ekstrapolasi Atas (Di Atas Rentang)';
    extrapolationPct = Number((((rawQueryX - maxObservedX) / rangeSpanX) * 100).toFixed(1));
  }

  const nearestPoint = nearest
    ? {
        label: (nearest as CurveDataPointInput).label || `Titik ${nearestIdx + 1}`,
        x: (nearest as CurveDataPointInput).x,
        y: (nearest as CurveDataPointInput).y1,
        deltaX: Number((rawQueryX - (nearest as CurveDataPointInput).x).toFixed(4)),
        deltaY: Number((predictedY - (nearest as CurveDataPointInput).y1).toFixed(4)),
      }
    : null;

  const modeShort = mode === 'interpolation' ? 'interpolasi' : 'ekstrapolasi';
  const summarySentence = `Berdasarkan model ${regression.modelLabel} (${regression.equationString}, R² = ${regression.rSquared.toFixed(4)}), prediksi ${modeShort} pada X = ${rawQueryX} menghasilkan Ŷ = ${predictedY.toFixed(3)}.`;

  return {
    queryX: rawQueryX,
    predictedY: Number(predictedY.toFixed(4)),
    mode,
    modeLabel,
    minObservedX,
    maxObservedX,
    rangeSpanX,
    extrapolationPct,
    nearestPoint,
    summarySentence,
  };
}

/**
 * Computes a sensible default query X for the curve predictor (midpoint of the
 * observed X range, rounded cleanly) when the student opens the tool.
 */
export function suggestDefaultPredictionX(points: CurveDataPointInput[]): string {
  const validX = points.map((p) => p.x).filter((x) => Number.isFinite(x));
  if (validX.length < 2) return '';
  const minX = Math.min(...validX);
  const maxX = Math.max(...validX);
  const mid = (minX + maxX) / 2;
  const rounded = Math.abs(mid) >= 10 ? Number(mid.toFixed(1)) : Number(mid.toFixed(2));
  return String(rounded);
}
