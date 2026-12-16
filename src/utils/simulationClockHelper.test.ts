import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  areScene3DPropsEqual,
  DEFAULT_MAX_DELTA_SEC,
  DEFAULT_UI_COMMIT_INTERVAL_MS,
  shouldRunSimulationClock,
  stepSimulationClockState,
  type SimulationClockState,
} from './simulationClockHelper.ts';

describe('shouldRunSimulationClock', () => {
  it('runs only when playing, not time-traveling, and tab is visible', () => {
    assert.equal(
      shouldRunSimulationClock({ isPlaying: true, isTimeTraveling: false, isDocumentHidden: false }),
      true
    );
    assert.equal(
      shouldRunSimulationClock({ isPlaying: false, isTimeTraveling: false, isDocumentHidden: false }),
      false
    );
    assert.equal(
      shouldRunSimulationClock({ isPlaying: true, isTimeTraveling: true, isDocumentHidden: false }),
      false
    );
    assert.equal(
      shouldRunSimulationClock({ isPlaying: true, isTimeTraveling: false, isDocumentHidden: true }),
      false
    );
  });
});

describe('stepSimulationClockState', () => {
  it('seeds initial frame timestamp without jumping simTime or committing UI', () => {
    const initial: SimulationClockState = { simTime: 2.5, lastFrameMs: null, lastUiCommitMs: 0 };
    const result = stepSimulationClockState(initial, 1000, { playbackSpeed: 1 });

    assert.equal(result.deltaSec, 0);
    assert.equal(result.shouldCommitUi, false);
    assert.equal(result.nextState.simTime, 2.5);
    assert.equal(result.nextState.lastFrameMs, 1000);
    assert.equal(result.nextState.lastUiCommitMs, 1000);
  });

  it('advances simTime every 60fps tick while throttling React UI commits to ~15Hz', () => {
    let state: SimulationClockState = { simTime: 0, lastFrameMs: 1000, lastUiCommitMs: 1000 };
    let uiCommits = 0;

    // Simulate 12 frames at ~60fps (16.67ms each = ~200ms total)
    for (let i = 1; i <= 12; i++) {
      const nowMs = 1000 + i * 16.67;
      const step = stepSimulationClockState(state, nowMs, {
        playbackSpeed: 1,
        uiCommitIntervalMs: DEFAULT_UI_COMMIT_INTERVAL_MS,
      });
      state = step.nextState;
      if (step.shouldCommitUi) uiCommits++;
    }

    assert.ok(Math.abs(state.simTime - 0.2) < 0.005, `Expected ~0.20s simTime, got ${state.simTime}`);
    assert.equal(uiCommits, 3, `Expected 3 throttled UI commits over 200ms, got ${uiCommits}`);
  });

  it('clamps lag spikes and tab-resume gaps to maxDeltaSec', () => {
    const prev: SimulationClockState = { simTime: 1.0, lastFrameMs: 1000, lastUiCommitMs: 1000 };
    const step = stepSimulationClockState(prev, 5500, { playbackSpeed: 1 });

    assert.equal(step.deltaSec, DEFAULT_MAX_DELTA_SEC);
    assert.ok(Math.abs(step.nextState.simTime - 1.05) < 1e-6);
    assert.equal(step.shouldCommitUi, true);
  });

  it('respects playbackSpeed multipliers and sanitizes invalid speed/backward timestamps', () => {
    const prev: SimulationClockState = { simTime: 0.5, lastFrameMs: 1000, lastUiCommitMs: 1000 };

    const fast = stepSimulationClockState(prev, 1020, { playbackSpeed: 2 });
    assert.ok(Math.abs(fast.nextState.simTime - 0.54) < 1e-6);

    const slow = stepSimulationClockState(prev, 1020, { playbackSpeed: 0.5 });
    assert.ok(Math.abs(slow.nextState.simTime - 0.51) < 1e-6);

    const invalidSpeed = stepSimulationClockState(prev, 1020, { playbackSpeed: Number.NaN });
    assert.ok(Math.abs(invalidSpeed.nextState.simTime - 0.52) < 1e-6);

    const backward = stepSimulationClockState(prev, 980, { playbackSpeed: 1 });
    assert.equal(backward.deltaSec, 0);
    assert.equal(backward.nextState.simTime, 0.5);
  });
});

describe('areScene3DPropsEqual', () => {
  it('skips re-render when only simTime, ignored volatile keys, or inline callbacks change', () => {
    const simTimeRef = { current: 1.2 };
    const params = { mass: 4, inclineAngle: 30 };
    const metrics = { acceleration: 3.1 };

    const prev = {
      params,
      metrics,
      instant: { speed: 1.5, displacement: 0.9 },
      simTime: 1.2,
      simTimeRef,
      onUpdateParam: () => 'v1',
      onCaptureSnapshot: () => 's1',
    };
    const next = {
      params,
      metrics,
      instant: { speed: 2.1, displacement: 1.4 },
      simTime: 1.33,
      simTimeRef,
      onUpdateParam: () => 'v2',
      onCaptureSnapshot: () => 's2',
    };

    assert.equal(areScene3DPropsEqual(prev, next, { ignoreKeys: ['instant'] }), true);
  });

  it('re-renders immediately when scientific params, mode, or callback presence changes', () => {
    const simTimeRef = { current: 1.2 };
    const base = {
      params: { mass: 4 },
      simTime: 1.2,
      simTimeRef,
      showVectorOverlay: true,
      onToggleVectorOverlay: (() => {}) as (() => void) | undefined,
    };

    assert.equal(
      areScene3DPropsEqual(base, { ...base, params: { mass: 5 } }),
      false
    );
    assert.equal(
      areScene3DPropsEqual(base, { ...base, showVectorOverlay: false }),
      false
    );
    assert.equal(
      areScene3DPropsEqual(base, { ...base, onToggleVectorOverlay: undefined }),
      false
    );
  });

  it('re-renders on simTime changes when simTimeRef is not provided', () => {
    const prev = { params: { mass: 4 }, simTime: 1.0 };
    const next = { params: { mass: 4 }, simTime: 1.1 };
    assert.equal(areScene3DPropsEqual(prev, next), false);
  });

  it('skips re-render when plain record props (params, outputs, metrics) are fresh allocations with identical values', () => {
    const simTimeRef = { current: 2.4 };
    const prev = {
      moduleId: 'earth-hydrology-darcy',
      params: { hydraulicHeadDiff: 8, hydraulicConductivity: 12 },
      outputs: { darcyFluxMPerDay: 0.96, dischargeM3PerDay: 24 },
      simTime: 2.4,
      simTimeRef,
    };
    const next = {
      moduleId: 'earth-hydrology-darcy',
      params: { hydraulicHeadDiff: 8, hydraulicConductivity: 12 },
      outputs: { darcyFluxMPerDay: 0.96, dischargeM3PerDay: 24 },
      simTime: 2.47,
      simTimeRef,
    };

    assert.equal(areScene3DPropsEqual(prev, next), true);
    assert.equal(
      areScene3DPropsEqual(prev, {
        ...next,
        outputs: { darcyFluxMPerDay: 0.96, dischargeM3PerDay: 25 },
      }),
      false
    );
  });
});

describe('WebGL HUD compositor smoothness guard', () => {
  it('does not apply backdrop-filter blur to persistent WebGL overlay HUD surfaces', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    const protectedSelectors = [
      '.studio-hud-surface',
      '.comfort-header-surface',
      '.lab-dock-shell',
      '.lab-glass-panel',
    ];

    for (const selector of protectedSelectors) {
      const startIdx = css.indexOf(`${selector} {`);
      assert.ok(startIdx !== -1, `Expected ${selector} rule in src/index.css`);
      const endIdx = css.indexOf('}', startIdx);
      const block = css.slice(startIdx, endIdx);
      assert.equal(
        /backdrop-filter/i.test(block),
        false,
        `${selector} must not use backdrop-filter over active WebGL canvases`
      );
    }
  });
});
