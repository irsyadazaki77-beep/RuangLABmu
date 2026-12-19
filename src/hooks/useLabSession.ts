import { useState, useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { exportRecordsToCSV } from '../utils/scienceEngine';
import { ExperimentModule } from '../registry/experimentRegistry';
import { useLabStore } from '../stores/useLabStore';
import { useUIStore } from '../stores/useUIStore';
import { useCollabStore } from '../stores/useCollabStore';
import { STUDENT_PROFILES } from '../stores/initialLabParams';
import { saveLastOpenedModuleId } from '../services/gamificationEngine';
import { useLabParamsSync } from './useLabParamsSync';
import { useLabCollabBridge } from './useLabCollabBridge';
import { useLabTelemetryAndXP } from './useLabTelemetryAndXP';
import { useLabSessionAutoSave } from './useLabSessionAutoSave';
import { useRoomSocket } from './useRoomSocket';
import { useSimulationSync } from './useSimulationSync';
import { useGradebookSubmit } from './useGradebookSubmit';
import { shouldShowConceptLabelsByDefault } from '../utils/pedagogicalHelpers';

export function useLabSession() {
  const {
    activeDomain,
    setActiveDomain,
    activeModuleId,
    setActiveModule,
    soundEnabled,
    workflowStep,
    setWorkflowStep,
    userRole,
    isLobbyMode,
    setIsLobbyMode,
    academicLevel,
  } = useLabStore(
    useShallow((s) => ({
      activeDomain: s.activeDomain,
      setActiveDomain: s.setActiveDomain,
      activeModuleId: s.activeModuleId,
      setActiveModule: s.setActiveModule,
      soundEnabled: s.soundEnabled,
      workflowStep: s.workflowStep,
      setWorkflowStep: s.setWorkflowStep,
      userRole: s.userRole,
      isLobbyMode: s.isLobbyMode,
      setIsLobbyMode: s.setIsLobbyMode,
      academicLevel: s.academicLevel,
    }))
  );

  const activeRoom = useCollabStore((s) => s.activeRoom);
  const setShowConceptLabels = useUIStore((s) => s.setShowConceptLabels);

  useEffect(() => {
    setShowConceptLabels(shouldShowConceptLabelsByDefault(academicLevel));
  }, [academicLevel, setShowConceptLabels]);

  const [selectedProfileIdx, setSelectedProfileIdxState] = useState<number>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ruanglab:selected_profile_idx') : null;
      const idx = saved ? Number(saved) : 0;
      return Number.isInteger(idx) && idx >= 0 && idx < STUDENT_PROFILES.length ? idx : 0;
    } catch {
      return 0;
    }
  });
  const setSelectedProfileIdx = useCallback((idx: number) => {
    setSelectedProfileIdxState(idx);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('ruanglab:selected_profile_idx', String(idx));
      }
    } catch {
      // ignore storage errors
    }
  }, []);
  const currentProfile = STUDENT_PROFILES[selectedProfileIdx] ?? STUDENT_PROFILES[0];

  const [clientDeviceId] = useState<string>(() => {
    try {
      const key = 'ruanglab:client_device_id';
      const existing = typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
      if (existing) return existing;
      const generated = `u-${Math.random().toString(36).slice(2, 10)}`;
      if (typeof window !== 'undefined') window.sessionStorage.setItem(key, generated);
      return generated;
    } catch {
      return `u-${Math.random().toString(36).slice(2, 10)}`;
    }
  });

  const [lksAnswersByModule, setLksAnswersByModule] = useState<
    Record<string, Record<string, string>>
  >(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem('ruanglab:lks_answers_by_module') : null;
      return raw ? (JSON.parse(raw) as Record<string, Record<string, string>>) : {};
    } catch {
      return {};
    }
  });

  const lksAnswers = lksAnswersByModule[activeModuleId] ?? {};
  const setLksAnswers = useCallback(
    (next: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)) => {
      setLksAnswersByModule((prevMap) => {
        const prev = prevMap[activeModuleId] ?? {};
        const resolved = typeof next === 'function' ? next(prev) : next;
        const updated = { ...prevMap, [activeModuleId]: resolved };
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('ruanglab:lks_answers_by_module', JSON.stringify(updated));
          }
        } catch {
          // ignore storage errors
        }
        return updated;
      });
    },
    [activeModuleId]
  );

  const paramsSync = useLabParamsSync({
    activeDomain,
    activeModuleId,
    soundEnabled,
    setActiveDomain,
    setActiveModule,
    setIsLobbyMode,
    setWorkflowStep,
  });

  const collabBridge = useLabCollabBridge({
    studentName: currentProfile.name,
    groupName: currentProfile.group,
    userRole,
    activeDomain,
    setPhysicsParams: paramsSync.setPhysicsParams,
    setChemistryParams: paramsSync.setChemistryParams,
    setAstronomyParams: paramsSync.setAstronomyParams,
  });

  const sendWsMessage = useCallback(
    (type: string, payload: unknown) => {
      if (collabBridge.ws && collabBridge.ws.readyState === WebSocket.OPEN) {
        collabBridge.ws.send(JSON.stringify({ type, payload }));
      }
    },
    [collabBridge.ws]
  );

  const handleSnapshotRestored = useCallback(
    (restoredParams: Record<string, unknown>) => {
      if (restoredParams.physicsParams && typeof restoredParams.physicsParams === 'object') {
        paramsSync.setPhysicsParams((prev) => ({
          ...prev,
          ...(restoredParams.physicsParams as Record<string, number>),
        }));
      }
      if (
        restoredParams.chemistryParams &&
        typeof restoredParams.chemistryParams === 'object'
      ) {
        paramsSync.setChemistryParams((prev) => ({
          ...prev,
          ...(restoredParams.chemistryParams as Record<string, number>),
        }));
      }
      if (
        restoredParams.astronomyParams &&
        typeof restoredParams.astronomyParams === 'object'
      ) {
        paramsSync.setAstronomyParams((prev) => ({
          ...prev,
          ...(restoredParams.astronomyParams as Record<string, number>),
        }));
      }
    },
    [paramsSync]
  );

  const roomSocket = useRoomSocket({
    activeRoom,
    currentUserId: `${currentProfile.name.toLowerCase().replace(/\s+/g, '-')}-${clientDeviceId}`,
    currentUserName: currentProfile.name,
    currentUserRole: userRole,
    activeGroupId: currentProfile.group,
    sendMessage: sendWsMessage,
    onSnapshotRestored: handleSnapshotRestored,
  });

  const simulationSync = useSimulationSync({
    roomPin: roomSocket.roomPin,
    roomId: roomSocket.roomId,
    sendMessage: sendWsMessage,
  });

  const gradebookSubmit = useGradebookSubmit();

  useEffect(() => {
    if (!roomSocket.roomPin) return;
    simulationSync.scheduleSnapshotSync({
      domain: activeDomain,
      moduleId: activeModuleId,
      physicsParams: paramsSync.physicsParams,
      chemistryParams: paramsSync.chemistryParams,
      astronomyParams: paramsSync.astronomyParams,
    });
  }, [
    roomSocket.roomPin,
    activeDomain,
    activeModuleId,
    paramsSync.physicsParams,
    paramsSync.chemistryParams,
    paramsSync.astronomyParams,
    simulationSync,
  ]);

  const telemetry = useLabTelemetryAndXP({
    activeDomain,
    activeScienceDomain: paramsSync.activeScienceDomain,
    academicLevel,
    userRole,
    isLobbyMode,
    workflowStep,
    currentExperimentModule: paramsSync.currentExperimentModule,
    currentModuleHypothesis: paramsSync.currentModuleHypothesis,
    currentProfile,
    physicsParams: paramsSync.physicsParams,
    chemistryParams: paramsSync.chemistryParams,
    biologyContext: paramsSync.biologyContext,
    astronomyParams: paramsSync.astronomyParams,
    selectedBioModuleId: paramsSync.selectedBioModuleId,
    records: collabBridge.records,
    addRecord: collabBridge.addRecord,
    pushNotification: collabBridge.pushNotification,
    syncStudentTelemetry: collabBridge.syncStudentTelemetry,
    backendSubmitQuizScore: collabBridge.submitQuizScore,
  });

  const autoSave = useLabSessionAutoSave({
    studentId: currentProfile.name,
    activeModuleId,
    activeWorkflowStep: workflowStep,
    recordedTrials: collabBridge.records,
    lksAnswers,
    safetyPledgeAgreed: workflowStep > 1,
    physicsParams: paramsSync.physicsParams,
    chemistryParams: paramsSync.chemistryParams,
    astronomyParams: paramsSync.astronomyParams,
    isLobbyMode,
  });

  const handleSelectCatalogModule = useCallback(
    (mod: ExperimentModule) => {
      paramsSync.handleSelectCatalogModule(mod, saveLastOpenedModuleId);
    },
    [paramsSync]
  );

  const handleRotateGroup = useCallback(
    (nextStudentName: string, nextGroupId: string) => {
      collabBridge.clearRecords();
      telemetry.setLksGraded(false);
      telemetry.setLatestLksScore(0);
      const foundIdx = STUDENT_PROFILES.findIndex(
        (p) =>
          p.group.toLowerCase().includes(nextGroupId.toLowerCase()) ||
          p.name.toLowerCase().includes(nextStudentName.toLowerCase())
      );
      if (foundIdx !== -1) {
        setSelectedProfileIdx(foundIdx);
      }
    },
    [collabBridge, setSelectedProfileIdx, telemetry]
  );

  return {
    currentExperimentModule: paramsSync.currentExperimentModule,
    activeScienceDomain: paramsSync.activeScienceDomain,
    activeTierLabel: telemetry.activeTierLabel,
    currentProfile,
    selectedProfileIdx,
    setSelectedProfileIdx,
    records: collabBridge.records,
    tasks: collabBridge.tasks,
    notes: collabBridge.notes,
    students: collabBridge.students,
    notifications: collabBridge.notifications,
    lksGraded: telemetry.lksGraded,
    setLksGraded: telemetry.setLksGraded,
    latestLksScore: telemetry.latestLksScore,
    latestLksEvaluation: telemetry.latestLksEvaluation,
    capturedSnapshots: telemetry.capturedSnapshots,
    setCapturedSnapshots: telemetry.setCapturedSnapshots,
    completedChallengeIds: telemetry.completedChallengeIds,
    setCompletedChallengeIds: telemetry.setCompletedChallengeIds,
    currentModuleHypothesis: paramsSync.currentModuleHypothesis,
    physicsParams: paramsSync.physicsParams,
    setPhysicsParams: paramsSync.setPhysicsParams,
    chemistryParams: paramsSync.chemistryParams,
    setChemistryParams: paramsSync.setChemistryParams,
    biologyContext: paramsSync.biologyContext,
    setBiologyContext: paramsSync.setBiologyContext,
    astronomyParams: paramsSync.astronomyParams,
    setAstronomyParams: paramsSync.setAstronomyParams,
    selectedBioModuleId: paramsSync.selectedBioModuleId,
    setSelectedBioModuleId: paramsSync.setSelectedBioModuleId,
    activeMysteryChallenge: collabBridge.activeMysteryChallenge,
    mysterySubmissions: collabBridge.mysterySubmissions,
    remoteCursors: collabBridge.remoteCursors,
    paramLocks: collabBridge.paramLocks,
    emitCursor3D: collabBridge.emitCursor3D,
    acquireParamLock: collabBridge.acquireParamLock,
    releaseParamLock: collabBridge.releaseParamLock,
    externalDrLabMuPrompt: paramsSync.externalDrLabMuPrompt,
    setExternalDrLabMuPrompt: paramsSync.setExternalDrLabMuPrompt,
    reportData: telemetry.reportData,
    addRecord: collabBridge.addRecord,
    updateRecord: collabBridge.updateRecord,
    deleteRecord: collabBridge.deleteRecord,
    clearRecords: collabBridge.clearRecords,
    lksAnswers,
    setLksAnswers,
    handleRotateGroup,
    exportRecordsToCSV,
    submitQuizScore: telemetry.submitQuizScore,
    handleRecordExperiment: telemetry.handleRecordExperiment,
    pushNotification: collabBridge.pushNotification,
    broadcastTeacherFeedback: collabBridge.broadcastTeacherFeedback,
    gradeOverrides: collabBridge.gradeOverrides,
    saveTeacherGradeOverride: collabBridge.saveTeacherGradeOverride,
    pendingWsOutboxCount: collabBridge.pendingWsOutboxCount,
    isHelpRequested: collabBridge.isHelpRequested,
    activeHelpReason: collabBridge.activeHelpReason,
    latestTeacherGuidance: collabBridge.latestTeacherGuidance,
    requestTeacherHelp: collabBridge.requestTeacherHelp,
    resolveTeacherHelp: collabBridge.resolveTeacherHelp,
    dismissTeacherGuidance: collabBridge.dismissTeacherGuidance,
    broadcastMysteryChallenge: collabBridge.broadcastMysteryChallenge,
    activateMysteryChallenge: collabBridge.activateMysteryChallenge,
    createNote: collabBridge.createNote,
    createTask: collabBridge.createTask,
    toggleTask: collabBridge.toggleTask,
    handleCapture3DSnapshot: telemetry.handleCapture3DSnapshot,
    submitMysteryExam: collabBridge.submitMysteryExam,
    dismissMysteryChallenge: collabBridge.dismissMysteryChallenge,
    handleUpdateCurrentHypothesis: paramsSync.handleUpdateCurrentHypothesis,
    handleSelectCatalogModule,
    createRoom: collabBridge.createRoom,
    joinRoom: collabBridge.joinRoom,
    leaveRoom: collabBridge.leaveRoom,
    toggleTeacherFreeze: collabBridge.toggleTeacherFreeze,
    syncStudentTelemetry: collabBridge.syncStudentTelemetry,
    ws: collabBridge.ws,
    autoSave,
    roomSocket,
    simulationSync,
    gradebookSubmit,
  };
}
