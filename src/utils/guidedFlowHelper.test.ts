import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOBBY_BEGINNER_ROADMAP,
  MIN_RECOMMENDED_RECORDS,
  computeGuidedStepCue,
  getStageGuidance,
} from './guidedFlowHelper';

describe('guidedFlowHelper', () => {
  it('exposes exactly 4 clear sequential roadmap steps for the lobby', () => {
    assert.equal(LOBBY_BEGINNER_ROADMAP.length, 4);
    assert.deepEqual(
      LOBBY_BEGINNER_ROADMAP.map((s) => s.stepNumber),
      [1, 2, 3, 4]
    );
    for (const step of LOBBY_BEGINNER_ROADMAP) {
      assert.ok(step.title.length > 0);
      assert.ok(step.description.length > 10);
    }
  });

  it('computes beginner guidance accurately across stages 1 to 4', () => {
    const s1 = getStageGuidance({ stage: 1, recordsCount: 0, k3Complied: false });
    assert.equal(s1.stageNumber, 1);
    assert.equal(s1.shortLabel, 'Persiapan');
    assert.equal(s1.isReadyToAdvance, true);

    const s2Zero = getStageGuidance({ stage: 2, recordsCount: 0 });
    assert.equal(s2Zero.isReadyToAdvance, false);
    assert.match(s2Zero.progressLabel, /0 dari 3/);

    const s2Mid = getStageGuidance({ stage: 2, recordsCount: 2 });
    assert.equal(s2Mid.isReadyToAdvance, false);
    assert.match(s2Mid.instruction, /1 kali lagi/);

    const s2Ready = getStageGuidance({ stage: 2, recordsCount: MIN_RECOMMENDED_RECORDS });
    assert.equal(s2Ready.isReadyToAdvance, true);
    assert.match(s2Ready.nextActionLabel, /Hasil & LKS/);

    const s3 = getStageGuidance({ stage: 3, recordsCount: 3, lksGraded: true });
    assert.equal(s3.shortLabel, 'Hasil & LKS');
    assert.match(s3.progressLabel, /sudah diperiksa/i);

    const s4 = getStageGuidance({ stage: 4, recordsCount: 4 });
    assert.equal(s4.shortLabel, 'Laporan');
    assert.match(s4.progressLabel, /4 data/);
  });

  it('computes active lab step cues with automatic record progress and manual overrides', () => {
    const steps = [
      '1. Atur massa beban pada panel kiri.',
      '2. Jalankan simulasi dan amati percepatan.',
      '3. Catat data percobaan sebanyak 3 variasi.',
    ];

    const initial = computeGuidedStepCue({ steps, recordsCount: 0 });
    assert.equal(initial.activeStepIdx, 0);
    assert.equal(initial.completedCount, 0);
    assert.equal(initial.progressPct, 0);
    assert.equal(initial.activeStepText, 'Atur massa beban pada panel kiri.');
    assert.equal(initial.suggestedAction, 'open-controls');

    const oneRecorded = computeGuidedStepCue({ steps, recordsCount: 1 });
    assert.equal(oneRecorded.activeStepIdx, 1);
    assert.equal(oneRecorded.completedCount, 1);
    assert.equal(oneRecorded.suggestedAction, 'record-data');

    const threeRecorded = computeGuidedStepCue({ steps, recordsCount: 3 });
    assert.equal(threeRecorded.completedCount, 3);
    assert.equal(threeRecorded.progressPct, 100);
    assert.equal(threeRecorded.suggestedAction, 'go-to-analysis');

    // Manual uncheck overrides automatic completion
    const overridden = computeGuidedStepCue({
      steps,
      recordsCount: 3,
      manualStepChecks: { 1: false },
    });
    assert.equal(overridden.activeStepIdx, 1);
    assert.equal(overridden.completedCount, 2);
    assert.equal(overridden.completedMap[1], false);
  });

  it('handles negative record counts and empty step arrays safely', () => {
    const neg = getStageGuidance({ stage: 2, recordsCount: -5 });
    assert.match(neg.progressLabel, /0 dari 3/);

    const emptyCue = computeGuidedStepCue({ steps: [], recordsCount: 0 });
    assert.equal(emptyCue.activeStepText, '');
    assert.equal(emptyCue.progressPct, 0);
  });
});
