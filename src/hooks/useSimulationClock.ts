import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_UI_COMMIT_INTERVAL_MS,
  shouldRunSimulationClock,
  stepSimulationClockState,
  type SimulationClockState,
} from '../utils/simulationClockHelper';

export interface UseSimulationClockOptions {
  isPlaying: boolean;
  isTimeTraveling: boolean;
  playbackSpeed: number;
  /** Interval in ms between React state updates for HUD readouts (default 66ms ≈ 15 Hz) */
  uiCommitIntervalMs?: number;
}

export interface UseSimulationClockReturn {
  /** Throttled (~15 Hz) simulation time for React HUD readouts & timeline recorder */
  simTime: number;
  /** Full 60 FPS mutable simulation time ref read directly by Three.js WebGL scenes */
  simTimeRef: React.MutableRefObject<number>;
  /** Immediately set both simTime state and simTimeRef (used for Reset & Time-Travel seek) */
  setSimTimeImmediate: (nextTime: number) => void;
}

/**
 * High-smoothness simulation clock shared by all 5 science lab views:
 * - Updates simTimeRef.current at full 60 FPS for silky Three.js kinematics.
 * - Commits React simTime state at ~15 Hz (~66ms) to slash React reconciliation overhead by ~75%.
 * - Automatically suspends requestAnimationFrame when paused, time-traveling, or browser tab is hidden.
 */
export function useSimulationClock({
  isPlaying,
  isTimeTraveling,
  playbackSpeed,
  uiCommitIntervalMs = DEFAULT_UI_COMMIT_INTERVAL_MS,
}: UseSimulationClockOptions): UseSimulationClockReturn {
  const [simTime, setSimTime] = useState<number>(0);
  const simTimeRef = useRef<number>(0);

  const clockStateRef = useRef<SimulationClockState>({
    simTime: 0,
    lastFrameMs: null,
    lastUiCommitMs: 0,
  });

  const setSimTimeImmediate = useCallback((nextTime: number) => {
    const safe = Math.max(0, Number.isFinite(nextTime) ? nextTime : 0);
    simTimeRef.current = safe;
    clockStateRef.current.simTime = safe;
    clockStateRef.current.lastFrameMs = null;
    clockStateRef.current.lastUiCommitMs =
      typeof performance !== 'undefined' ? performance.now() : 0;
    setSimTime(safe);
  }, []);

  useEffect(() => {
    let animId = 0;
    let active = false;

    const getIsHidden = () =>
      typeof document !== 'undefined' ? Boolean(document.hidden) : false;

    const stopLoop = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
      active = false;
      // Flush exact current ref value to React when pausing so HUD matches final 3D frame
      if (clockStateRef.current.simTime !== simTimeRef.current) {
        clockStateRef.current.simTime = simTimeRef.current;
      }
      clockStateRef.current.lastFrameMs = null;
    };

    const tick = (stamp: number) => {
      if (!active) return;
      const step = stepSimulationClockState(clockStateRef.current, stamp, {
        playbackSpeed,
        uiCommitIntervalMs,
      });
      clockStateRef.current = step.nextState;
      simTimeRef.current = step.nextState.simTime;

      if (step.shouldCommitUi) {
        setSimTime(step.nextState.simTime);
      }

      animId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (active) return;
      if (
        !shouldRunSimulationClock({
          isPlaying,
          isTimeTraveling,
          isDocumentHidden: getIsHidden(),
        })
      ) {
        return;
      }
      active = true;
      clockStateRef.current.simTime = simTimeRef.current;
      clockStateRef.current.lastFrameMs = null;
      animId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (getIsHidden()) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    if (
      shouldRunSimulationClock({
        isPlaying,
        isTimeTraveling,
        isDocumentHidden: getIsHidden(),
      })
    ) {
      startLoop();
    } else {
      // Ensure HUD reflects exact paused frame
      setSimTime(simTimeRef.current);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      stopLoop();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [isPlaying, isTimeTraveling, playbackSpeed, uiCommitIntervalMs]);

  return {
    simTime,
    simTimeRef,
    setSimTimeImmediate,
  };
}
