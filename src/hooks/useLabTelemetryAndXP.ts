import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  AcademicLevel,
  ExperimentRecord,
  LabNotification,
  ScienceDomain,
} from '../utils/scienceEngine';
import { labSound } from '../utils/soundEngine';
import { HypothesisNote } from '../components/ui/HypothesisAndCompareDock';
import { Lab3DSnapshot } from '../components/ui/ScientificEnhancementSuite';
import {
  ExperimentModule,
  EducationTier,
} from '../registry/experimentRegistry';
import { useCollabStore } from '../stores/useCollabStore';
import { recordTelemetryInteraction } from '../utils/telemetryRecorder';
import { evaluateDataPrecisionXP } from '../services/gamificationEngine';
import { aiVoiceAssistant } from '../services/aiVoiceAssistant';
import { computeRecordsRegressionSummary } from '../utils/labTelemetryHelpers';
import { filterRecordsForModule } from '../utils/spatialHudHelpers';
import type { StudentLiveTelemetry } from '../utils/collabProtocol';
import type { LabDomain, UserRole } from '../stores/useLabStore';
import type {
  INITIAL_PHYSICS_PARAMS,
  INITIAL_CHEMISTRY_PARAMS,
  INITIAL_BIOLOGY_CONTEXT,
  INITIAL_ASTRONOMY_PARAMS,
} from '../stores/initialLabParams';

export interface UseLabTelemetryAndXPOptions {
  activeDomain: LabDomain;
  activeScienceDomain: ScienceDomain;
  academicLevel: AcademicLevel;
  userRole: UserRole;
  isLobbyMode: boolean;
  workflowStep: number;
  currentExperimentModule: ExperimentModule;
  currentModuleHypothesis: HypothesisNote;
  currentProfile: { name: string; group: string };
  physicsParams: typeof INITIAL_PHYSICS_PARAMS;
  chemistryParams: typeof INITIAL_CHEMISTRY_PARAMS;
  biologyContext: typeof INITIAL_BIOLOGY_CONTEXT;
  astronomyParams: typeof INITIAL_ASTRONOMY_PARAMS;
  selectedBioModuleId: string;
  records: ExperimentRecord[];
  addRecord: (record: ExperimentRecord) => void;
  pushNotification: (notif: LabNotification) => void;
  syncStudentTelemetry: (telemetry: Omit<StudentLiveTelemetry, 'studentName' | 'lastUpdated'>) => void;
  backendSubmitQuizScore: (studentName: string, score: number, correctCount: number) => void;
}

export interface LksEvaluationSummary {
  score: number;
  correctCount: number;
  totalCount: number;
  diagnosticItems?: Array<{
    title: string;
    badge: string;
    feedback: string;
  }>;
}

export function useLabTelemetryAndXP({
  activeDomain,
  activeScienceDomain,
  academicLevel,
  userRole,
  isLobbyMode,
  workflowStep,
  currentExperimentModule,
  currentModuleHypothesis,
  currentProfile,
  physicsParams,
  chemistryParams,
  biologyContext,
  astronomyParams,
  selectedBioModuleId,
  records,
  addRecord,
  pushNotification,
  syncStudentTelemetry,
  backendSubmitQuizScore,
}: UseLabTelemetryAndXPOptions) {
  const [lksGraded, setLksGraded] = useState<boolean>(false);
  const [latestLksScore, setLatestLksScore] = useState<number>(0);
  const [lksEvaluationByModule, setLksEvaluationByModule] = useState<
    Record<string, LksEvaluationSummary>
  >({});
  const [completedChallengeIds, setCompletedChallengeIds] = useState<string[]>([]);
  const [capturedSnapshots, setCapturedSnapshots] = useState<Lab3DSnapshot[]>([]);

  const latestLksEvaluation = lksEvaluationByModule[currentExperimentModule.id] ?? null;

  const activeTierLabel: EducationTier =
    academicLevel === 'smp' ? 'SMP' : academicLevel === 'mahasiswa' ? 'Mahasiswa' : 'SMA';

  // Sync live student telemetry to room when parameters or records change (debounced for smooth slider drags)
  useEffect(() => {
    const activeRoomId = useCollabStore.getState().activeRoomId;
    if (!activeRoomId || userRole !== 'siswa') return;

    const timer = window.setTimeout(() => {
      const currentParams: Record<string, number | string | boolean> =
        activeDomain === 'physics'
          ? {
              mode: physicsParams.mode,
              mass: physicsParams.mass,
              appliedForce: physicsParams.appliedForce,
              inclineAngle: physicsParams.inclineAngle,
              gravity: physicsParams.gravity,
            }
          : activeDomain === 'chemistry'
          ? {
              mode: chemistryParams.mode,
              initialTempC: chemistryParams.initialTempC,
              reactantConcentration: chemistryParams.reactantConcentration,
              titrantAddedMl: chemistryParams.titrantAddedMl,
            }
          : activeDomain === 'biology'
          ? {
              moduleId: selectedBioModuleId,
              ...biologyContext.params,
            }
          : {
              mode: astronomyParams.mode,
              semiMajorAxis: astronomyParams.customSemiMajorAxisAu,
              starMass: astronomyParams.centralStarMassSolar,
            };

      const modRecords = filterRecordsForModule(records, activeScienceDomain, currentExperimentModule.id);
      const regSummary = modRecords.length >= 2 ? computeRecordsRegressionSummary(modRecords) : null;
      const realRSquared = regSummary && Number.isFinite(regSummary.rSquared) ? regSummary.rSquared : 0;

      syncStudentTelemetry({
        domain: activeDomain,
        topic: currentExperimentModule.title,
        moduleId: currentExperimentModule.id,
        moduleTitle: currentExperimentModule.title,
        trialsCount: modRecords.length,
        recordsCount: modRecords.length,
        currentParameters: currentParams,
        rSquared: realRSquared,
        currentActivity: modRecords.length >= 3 ? 'Selesai' : 'Aktif',
        status: modRecords.length >= 3 ? 'Selesai' : 'Aktif',
      });
    }, 160);

    return () => window.clearTimeout(timer);
  }, [
    activeDomain,
    currentExperimentModule,
    physicsParams.mode,
    physicsParams.mass,
    physicsParams.appliedForce,
    physicsParams.inclineAngle,
    physicsParams.gravity,
    chemistryParams.mode,
    chemistryParams.initialTempC,
    chemistryParams.reactantConcentration,
    chemistryParams.titrantAddedMl,
    selectedBioModuleId,
    biologyContext.params,
    astronomyParams.mode,
    astronomyParams.customSemiMajorAxisAu,
    astronomyParams.centralStarMassSolar,
    records.length,
    userRole,
    syncStudentTelemetry,
  ]);

  // Record slider parameter changes into chronological replay buffer (debounced to prevent drag stutter)
  useEffect(() => {
    if (userRole !== 'siswa' || isLobbyMode) return;
    const timer = window.setTimeout(() => {
      if (activeDomain === 'physics') {
        recordTelemetryInteraction('appliedForce', physicsParams.appliedForce, workflowStep, {
          domain: 'Fisika',
          eventType: 'slider',
          note: `Mengubah gaya F = ${physicsParams.appliedForce} N (θ = ${physicsParams.inclineAngle}°)`,
        });
      } else if (activeDomain === 'chemistry') {
        recordTelemetryInteraction('titrantAddedMl', chemistryParams.titrantAddedMl, workflowStep, {
          domain: 'Kimia',
          eventType: 'titration',
          note: `Meneteskan larutan titran (${chemistryParams.titrantAddedMl} mL, T = ${chemistryParams.initialTempC}°C)`,
        });
      } else if (activeDomain === 'astronomy') {
        recordTelemetryInteraction('semiMajorAxisAu', astronomyParams.customSemiMajorAxisAu, workflowStep, {
          domain: 'Astronomi',
          eventType: 'slider',
          note: `Mengubah sumbu semi-mayor orbit (${astronomyParams.customSemiMajorAxisAu} AU)`,
        });
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [
    userRole,
    isLobbyMode,
    activeDomain,
    workflowStep,
    physicsParams.appliedForce,
    physicsParams.inclineAngle,
    chemistryParams.titrantAddedMl,
    chemistryParams.initialTempC,
    astronomyParams.customSemiMajorAxisAu,
  ]);

  // Sync live telemetry context to Full-Duplex Voice Mentor (debounced for 60 FPS slider scrubbing)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      aiVoiceAssistant.updateLiveLabContext({
        domain: activeScienceDomain,
        academicLevel,
        physicsParams,
        chemistryParams,
        astronomyParams,
        biologyContext,
        records,
      });
    }, 220);

    return () => window.clearTimeout(timer);
  }, [
    activeScienceDomain,
    academicLevel,
    physicsParams,
    chemistryParams,
    astronomyParams,
    biologyContext,
    records,
  ]);

  const handleRecordExperiment = useCallback(
    (
      domain: ScienceDomain,
      title: string,
      paramsSummary: string,
      keyMetrics: Record<string, number | string>,
      noteText: string,
      numericCoords?: { x: number; y1: number; y2: number }
    ) => {
      const existingModRecords = filterRecordsForModule(records, domain, currentExperimentModule.id);
      const isDuplicate = existingModRecords.some(
        (r) => r.parametersSummary === paramsSummary && r.numericX === numericCoords?.x
      );

      if (isDuplicate) {
        pushNotification({
          id: `notif-dup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          severity: 'elevated',
          domain,
          title: 'Data Duplikat Terdeteksi',
          message: `Kombinasi parameter (${paramsSummary}) sudah tercatat sebelumnya. Ubah salah satu slider agar variasi data lebih akurat untuk grafik regresi.`,
        });
        return;
      }

      const newRecord: ExperimentRecord = {
        id: `EXP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.toUpperCase(),
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        studentName: currentProfile.name,
        groupId: currentProfile.group,
        domain,
        moduleId: currentExperimentModule.id,
        experimentTitle: title,
        parametersSummary: paramsSummary,
        keyMetrics,
        numericX: numericCoords?.x,
        numericY1: numericCoords?.y1,
        numericY2: numericCoords?.y2,
        notes: noteText,
      };
      addRecord(newRecord);
      labSound.playRecordSuccess();

      recordTelemetryInteraction(
        numericCoords ? `Data(${numericCoords.x})` : title,
        numericCoords?.y1 ?? records.length + 1,
        workflowStep,
        {
          domain,
          eventType: 'record',
          note: `Mencatat data ${title} (${paramsSummary})`,
          force: true,
        }
      );

      const updatedModRecords = [...existingModRecords, newRecord];
      if (updatedModRecords.length >= 3) {
        const reg = computeRecordsRegressionSummary(updatedModRecords);
        if (reg && Number.isFinite(reg.rSquared) && reg.rSquared >= 0.95) {
          evaluateDataPrecisionXP(reg.rSquared, domain, currentExperimentModule.id);
        }
      }
    },
    [addRecord, currentExperimentModule.id, currentProfile.group, currentProfile.name, pushNotification, records, workflowStep]
  );

  const handleCapture3DSnapshot = useCallback(
    (
      domain: ScienceDomain,
      dataUrl: string,
      modTitle: string,
      pSum: string,
      pMetric: string
    ) => {
      const newSnap: Lab3DSnapshot = {
        id: `snap-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        dataUrl,
        moduleTitle: modTitle,
        domain,
        paramsSummary: pSum,
        primaryMetric: pMetric,
      };
      setCapturedSnapshots((prev) => [newSnap, ...prev]);
      pushNotification({
        id: `notif-snap-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        severity: 'nominal',
        domain,
        title: 'Tangkapan Layar 3D WebGL Tersimpan',
        message: `Snapshot visual untuk ${modTitle} berhasil ditambahkan ke galeri laporan.`,
      });
    },
    [pushNotification]
  );

  const submitQuizScore = useCallback(
    (
      studentName: string,
      score: number,
      correctCount: number,
      totalCount?: number,
      diagnosticItems?: Array<{ title: string; badge: string; feedback: string }>
    ) => {
      setLatestLksScore(score);
      setLksGraded(true);
      setLksEvaluationByModule((prev) => ({
        ...prev,
        [currentExperimentModule.id]: {
          score,
          correctCount,
          totalCount: totalCount && totalCount > 0 ? totalCount : Math.max(correctCount, 4),
          diagnosticItems,
        },
      }));
      backendSubmitQuizScore(studentName, score, correctCount);
    },
    [backendSubmitQuizScore, currentExperimentModule.id]
  );

  const reportData = useMemo(() => {
    return {
      studentName: currentProfile.name,
      studentId: currentProfile.name.toLowerCase().replace(/\s+/g, '-'),
      groupId: currentProfile.group,
      tier: activeTierLabel,
      dateStr: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      timeStr: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      dateString: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      academicLevel: activeTierLabel,
      experimentTitle: currentExperimentModule.title,
      domain: currentExperimentModule.domain,
      hypothesisText: currentModuleHypothesis.hypothesisText,
      reflectionText: currentModuleHypothesis.reflectionText,
      records,
      lksScore: latestLksScore,
      snapshotDataUrl: capturedSnapshots[0]?.dataUrl,
    };
  }, [
    currentProfile,
    activeTierLabel,
    currentExperimentModule,
    currentModuleHypothesis,
    records,
    latestLksScore,
    capturedSnapshots,
  ]);

  return {
    activeTierLabel,
    lksGraded,
    setLksGraded,
    latestLksScore,
    setLatestLksScore,
    latestLksEvaluation,
    completedChallengeIds,
    setCompletedChallengeIds,
    capturedSnapshots,
    setCapturedSnapshots,
    reportData,
    handleRecordExperiment,
    handleCapture3DSnapshot,
    submitQuizScore,
  };
}
