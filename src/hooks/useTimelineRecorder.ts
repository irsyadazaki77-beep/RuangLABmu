import { useEffect, useRef } from 'react';
import {
  getDomainTimelineBuffer,
  SimulationTimelineBuffer,
  TimelineFrame,
} from '../utils/simulationTimelineBuffer';
import { LAB_EVENTS, subscribeLabEvent } from '../utils/labEventBus';
import { useLabStore } from '../stores/useLabStore';
import { decimateTelemetryFrames } from '../utils/spatialHudHelpers';

export interface UseTimelineRecorderOptions<TParams, TState> {
  domain: string;
  simTime: number;
  simTimeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  params: TParams;
  stateSnapshot: TState;
  onRestoreFrame: (frame: TimelineFrame<TParams, TState>) => void;
}

/**
 * Samples up to `maxPoints` frames directly from `SimulationTimelineBuffer` by stride
 * without allocating a 600-element intermediate array or per-frame wrapper objects on every 100ms tick.
 */
export function sampleDecimatedTimelineFrames<TParams, TState>(
  buf: SimulationTimelineBuffer<TParams, TState>,
  maxPoints = 96
): ReturnType<typeof decimateTelemetryFrames> {
  const count = buf.getCount();
  if (count === 0 || maxPoints <= 0) return [];

  if (count <= maxPoints) {
    const frames: Array<TimelineFrame<TParams, TState>> = [];
    for (let i = 0; i < count; i += 1) {
      const frame = buf.getAt(i);
      if (frame) frames.push(frame);
    }
    return decimateTelemetryFrames(frames, maxPoints);
  }

  const sampled: Array<TimelineFrame<TParams, TState>> = [];
  const step = (count - 1) / Math.max(1, maxPoints - 1);
  let prevIdx = -1;
  for (let i = 0; i < maxPoints; i += 1) {
    const idx = i === maxPoints - 1 ? count - 1 : Math.min(count - 1, Math.round(i * step));
    if (idx !== prevIdx) {
      const frame = buf.getAt(idx);
      if (frame) {
        sampled.push(frame);
        prevIdx = idx;
      }
    }
  }
  return decimateTelemetryFrames(sampled, maxPoints);
}

function syncDecimatedTelemetry<TParams, TState>(
  buf: SimulationTimelineBuffer<TParams, TState>
): void {
  if (buf.getCount() === 0) {
    useLabStore.getState().setLiveTelemetrySeries([]);
    return;
  }
  useLabStore.getState().setLiveTelemetrySeries(sampleDecimatedTimelineFrames(buf, 96));
}

/**
 * Records simulation snapshots into the 600-frame ring buffer (~30Hz = 20s)
 * and synchronizes Time-Travel scrubbing, decimated telemetry series, & branching resume.
 */
export function useTimelineRecorder<TParams, TState>({
  domain,
  simTime,
  simTimeRef,
  isPlaying,
  params,
  stateSnapshot,
  onRestoreFrame,
}: UseTimelineRecorderOptions<TParams, TState>): void {
  const latestRef = useRef({
    params,
    stateSnapshot,
    onRestoreFrame,
    isPlaying,
  });
  latestRef.current = { params, stateSnapshot, onRestoreFrame, isPlaying };

  const lastPushMsRef = useRef<number>(0);
  const lastUiSyncMsRef = useRef<number>(0);

  // Clear buffer when switching lab domain
  useEffect(() => {
    const buf = getDomainTimelineBuffer<TParams, TState>(domain);
    buf.clear();
    lastPushMsRef.current = 0;
    lastUiSyncMsRef.current = 0;
    useLabStore.getState().resetTimelineState();
    return () => {
      buf.clear();
    };
  }, [domain]);

  // Capture frames at ~30Hz (33ms) while simulation is running forward.
  // Reads `params` and `stateSnapshot` from `latestRef.current` so inline `stateSnapshot`
  // literals in parent LabViews do not re-trigger this effect when `simTime` has not advanced.
  useEffect(() => {
    const storeState = useLabStore.getState();
    if (!isPlaying || storeState.isTimeTraveling) return;

    const nowMs = performance.now();
    if (nowMs - lastPushMsRef.current < 33) return;
    lastPushMsRef.current = nowMs;

    const buf = getDomainTimelineBuffer<TParams, TState>(domain);
    const safeSimTime = Math.max(0, Number.isFinite(simTime) ? simTime : 0);
    buf.push(safeSimTime, latestRef.current.params, latestRef.current.stateSnapshot);

    if (nowMs - lastUiSyncMsRef.current >= 140 || buf.getCount() <= 2) {
      lastUiSyncMsRef.current = nowMs;
      const range = buf.getRange();
      storeState.setTimelineStatus({
        timelineCount: range.count,
        timelineCursor: Math.max(0, range.count - 1),
        timelineMinTime: Math.max(0, range.minTime),
        timelineMaxTime: Math.max(0, range.maxTime),
        timelineCurrentTime: safeSimTime,
      });
      syncDecimatedTelemetry(buf);
    }
  }, [domain, simTime, isPlaying]);

  // Subscribe to Time-Travel Seek, Branching Resume, and Reset
  useEffect(() => {
    const unsubSeek = subscribeLabEvent(LAB_EVENTS.SEEK_TIMELINE, (detail) => {
      if (!detail) return;
      const buf = getDomainTimelineBuffer<TParams, TState>(domain);
      const frame = buf.getAt(detail.cursorIndex);
      if (!frame) return;

      simTimeRef.current = frame.simTime;
      latestRef.current.onRestoreFrame(frame);

      const range = buf.getRange();
      useLabStore.getState().setTimelineStatus({
        timelineCount: range.count,
        timelineCursor: Math.max(0, Math.min(range.count - 1, detail.cursorIndex)),
        timelineMinTime: range.minTime,
        timelineMaxTime: range.maxTime,
        timelineCurrentTime: frame.simTime,
        isTimeTraveling: true,
      });
    });

    const unsubResume = subscribeLabEvent(LAB_EVENTS.RESUME_FROM_TIMELINE, (detail) => {
      const buf = getDomainTimelineBuffer<TParams, TState>(domain);
      if (detail && buf.getCount() > 0) {
        buf.truncateAfter(detail.cursorIndex);
      }
      const range = buf.getRange();
      lastPushMsRef.current = 0;
      useLabStore.getState().setTimelineStatus({
        timelineCount: range.count,
        timelineCursor: Math.max(0, range.count - 1),
        timelineMinTime: range.minTime,
        timelineMaxTime: range.maxTime,
        timelineCurrentTime: range.maxTime,
        isTimeTraveling: false,
      });
      syncDecimatedTelemetry(buf);
    });

    const unsubReset = subscribeLabEvent(LAB_EVENTS.RESET_TRIAL, () => {
      const buf = getDomainTimelineBuffer<TParams, TState>(domain);
      buf.clear();
      lastPushMsRef.current = 0;
      lastUiSyncMsRef.current = 0;
      useLabStore.getState().resetTimelineState();
    });

    return () => {
      unsubSeek();
      unsubResume();
      unsubReset();
    };
  }, [domain, simTimeRef]);
}
