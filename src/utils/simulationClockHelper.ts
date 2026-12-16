export interface SimulationClockState {
  /** High-resolution continuous simulation time (seconds), updated every frame for 60 FPS WebGL */
  simTime: number;
  /** Last timestamp (ms) used for delta integration */
  lastFrameMs: number | null;
  /** Last timestamp (ms) when React UI state was committed */
  lastUiCommitMs: number;
}

export interface SimulationClockStepOptions {
  /** Playback speed multiplier (e.g. 0.5, 1, 2) */
  playbackSpeed: number;
  /** Maximum per-frame delta in seconds to avoid physics jumps after lag/tab-switch */
  maxDeltaSec?: number;
  /** Minimum interval (ms) between React HUD state commits (~66ms = ~15 Hz) */
  uiCommitIntervalMs?: number;
}

export interface SimulationClockStepResult {
  nextState: SimulationClockState;
  deltaSec: number;
  /** True when React HUD state should commit simTime for text/chart readouts */
  shouldCommitUi: boolean;
}

export const DEFAULT_MAX_DELTA_SEC = 0.05;
export const DEFAULT_UI_COMMIT_INTERVAL_MS = 66;

/**
 * Pure guard deciding whether the rAF simulation clock should remain active.
 * Ensures 0% idle CPU when paused, time-travel scrubbing, or tab is backgrounded.
 */
export function shouldRunSimulationClock(flags: {
  isPlaying: boolean;
  isTimeTraveling: boolean;
  isDocumentHidden: boolean;
}): boolean {
  return flags.isPlaying && !flags.isTimeTraveling && !flags.isDocumentHidden;
}

/**
 * Advances continuous simulation time at full 60 FPS for WebGL refs while
 * pacing React HUD state commits to ~15 Hz (~66ms) to eliminate 60fps React re-render storms.
 */
export function stepSimulationClockState(
  prev: SimulationClockState,
  nowMs: number,
  options: SimulationClockStepOptions
): SimulationClockStepResult {
  const maxDeltaSec = options.maxDeltaSec ?? DEFAULT_MAX_DELTA_SEC;
  const uiCommitIntervalMs = options.uiCommitIntervalMs ?? DEFAULT_UI_COMMIT_INTERVAL_MS;
  const safeSpeed = Number.isFinite(options.playbackSpeed) && options.playbackSpeed >= 0
    ? options.playbackSpeed
    : 1;

  if (prev.lastFrameMs === null) {
    return {
      nextState: {
        simTime: prev.simTime,
        lastFrameMs: nowMs,
        lastUiCommitMs: prev.lastUiCommitMs || nowMs,
      },
      deltaSec: 0,
      shouldCommitUi: false,
    };
  }

  const rawDt = (nowMs - prev.lastFrameMs) / 1000;
  const clampedDt = Math.max(0, Math.min(rawDt, maxDeltaSec));
  const nextSimTime = Math.max(0, prev.simTime + clampedDt * safeSpeed);
  const elapsedSinceUi = nowMs - prev.lastUiCommitMs;
  const shouldCommitUi = elapsedSinceUi >= uiCommitIntervalMs;

  return {
    nextState: {
      simTime: nextSimTime,
      lastFrameMs: nowMs,
      lastUiCommitMs: shouldCommitUi ? nowMs : prev.lastUiCommitMs,
    },
    deltaSec: clampedDt,
    shouldCommitUi,
  };
}

export interface Scene3DPropsCompareOptions {
  /** Skip simTime changes when a stable simTimeRef object is provided for 60 FPS WebGL reads */
  ignoreClockProps?: boolean;
  /** Additional volatile prop keys derived from simTime (e.g. 'instant') to ignore while simTimeRef drives 3D */
  ignoreKeys?: readonly string[];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function shallowRecordEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  if (a === b) return true;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const k = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}

/**
 * Memo comparator for Three.js Scene3D wrappers.
 * Prevents 15Hz React HUD clock ticks, inline callback identity churn, and
 * value-identical plain record allocations from forcing redundant React reconciliations
 * of WebGL host wrappers, while still re-rendering immediately whenever any scientific
 * parameter, metric, mode, cursor, or camera prop value changes.
 */
export function areScene3DPropsEqual<T extends object>(
  prev: Readonly<T>,
  next: Readonly<T>,
  options: Scene3DPropsCompareOptions = {}
): boolean {
  const ignoreClockProps = options.ignoreClockProps ?? true;
  const prevRec = prev as Record<string, unknown>;
  const nextRec = next as Record<string, unknown>;
  const hasStableSimTimeRef =
    ignoreClockProps &&
    prevRec.simTimeRef !== undefined &&
    prevRec.simTimeRef !== null &&
    prevRec.simTimeRef === nextRec.simTimeRef;

  const ignoredSet =
    options.ignoreKeys && options.ignoreKeys.length > 0 && hasStableSimTimeRef
      ? new Set(options.ignoreKeys)
      : null;

  const keys = new Set([...Object.keys(prevRec), ...Object.keys(nextRec)]);
  for (const key of keys) {
    if (key === 'simTime' && hasStableSimTimeRef) continue;
    if (ignoredSet && ignoredSet.has(key)) continue;

    const prevVal = prevRec[key];
    const nextVal = nextRec[key];

    if (Object.is(prevVal, nextVal)) continue;

    // Ignore inline callback identity churn when presence is unchanged;
    // data prop changes (params, metrics, mode, etc.) trigger re-renders and refresh refs/closures.
    if (typeof prevVal === 'function' && typeof nextVal === 'function') {
      continue;
    }

    if (isPlainRecord(prevVal) && isPlainRecord(nextVal)) {
      if (shallowRecordEqual(prevVal, nextVal)) {
        continue;
      }
    }

    return false;
  }

  return true;
}

