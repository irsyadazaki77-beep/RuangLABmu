import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  PhysicsParams,
  AcademicLevel,
  calculatePhysicsMetrics,
  evaluateKinematicsAtTime,
  evaluateSafetyHazard,
  LabNotification,
  ExperimentRecord,
} from '../utils/scienceEngine';
import { LabErrorBoundary } from './common/LabErrorBoundary';
import { labSound } from '../utils/soundEngine';
import { useLabSonification } from '../hooks/useLabSonification';

const PhysicsScene3D = React.lazy(() => import('./PhysicsScene3D'));
import { SpatialCursorPayload, ParameterLockPayload } from '../utils/collabProtocol';
import {
  CollapsibleLabSection,
} from './ui/LabInstruments';
import {
  InteractiveFormulaCard,
} from './ui/InteractiveFormulaCard';
import {
  MysterySampleChallenge,
  MysterySubmissionResult,
} from '../utils/mysteryChallengeEngine';
import {
  HypothesisNote,
} from './ui/HypothesisAndCompareDock';
import { StandardLabViewShell } from './layout/StandardLabViewShell';
import { LAB_EVENTS, subscribeLabEvent } from '../utils/labEventBus';
import { useShallow } from 'zustand/react/shallow';
import { useLabStore } from '../stores/useLabStore';
import { useSimulationWorker } from '../hooks/useSimulationWorker';
import { normalizeEducationLevel } from '../utils/pedagogicalHelpers';
import { useTimelineRecorder } from '../hooks/useTimelineRecorder';
import { useSimulationClock } from '../hooks/useSimulationClock';
import { DualRealityLabViewport } from './ui/DualRealityLabViewport';
import { PrecisionSlider } from './controls/PrecisionSlider';
import { filterRecordsForModule } from '../utils/spatialHudHelpers';
import { LabSidebarActionHeader } from './layout/LabSidebarActionHeader';
import { LabSceneFallback } from './three/LabSceneFallback';
import { LabHazardModal } from './three/LabHazardModal';
import { PhysicsParameterPanel } from './labs/PhysicsParameterPanel';
import { LabPresetAndSweepBar } from './labs/LabPresetAndSweepBar';
import {
  generateAutoSweepSeries,
  getPhysicsPresetsForMode,
} from '../utils/labScenarioPresets';

export interface PhysicsLabViewProps {
  params: PhysicsParams;
  onChangeParams: (next: PhysicsParams) => void;
  onRecordExperiment: (
    title: string,
    paramsSummary: string,
    metrics: Record<string, number | string>,
    notes: string,
    numericCoords?: { x: number; y1: number; y2: number }
  ) => void;
  onPushNotification: (notif: LabNotification) => void;
  onSyncWithGroup?: (summary: string) => void;
  academicLevel?: AcademicLevel | string;
  currentUserId?: string;
  remoteCursors?: Record<string, SpatialCursorPayload>;
  paramLocks?: Record<string, ParameterLockPayload>;
  onEmitCursor?: (
    pos: [number, number, number],
    normal?: [number, number, number],
    hoveredObject?: string
  ) => void;
  onAcquireLock?: (paramKey: string) => void;
  onReleaseLock?: (paramKey: string) => void;
  onSyncParamValue?: (paramKey: string, value: number) => void;
  records?: ExperimentRecord[];
  activeStudentName?: string;
  activeGroupId?: string;
  onDeleteRecord?: (id: string) => void;
  onExportCSV?: () => void;
  onSubmitQuizScore?: (score: number, correctCount: number) => void;
  onProceedToAnalysis?: () => void;
  onBackToCatalog?: () => void;
  activeMysteryChallenge?: MysterySampleChallenge | null;
  onSubmitMysteryExam?: (
    studentName: string,
    result: MysterySubmissionResult,
    title: string
  ) => void;
  hypothesisNote?: HypothesisNote;
  onChangeHypothesisNote?: (next: HypothesisNote) => void;
  zenMode?: boolean;
  onCapture3DSnapshot?: (
    dataUrl: string,
    moduleTitle: string,
    paramsSummary: string,
    primaryMetric: string
  ) => void;
  snapshotCount?: number;
  completedChallengeIds?: string[];
  onCompleteChallenge?: (challenge: any) => void;
}

export const PhysicsLabView: React.FC<PhysicsLabViewProps> = ({
  params,
  onChangeParams,
  onRecordExperiment,
  academicLevel,
  remoteCursors,
  onEmitCursor,
  records = [],
  onDeleteRecord,
  onProceedToAnalysis,
  hypothesisNote,
  zenMode = false,
  onCapture3DSnapshot,
  snapshotCount = 0,
}) => {
  const { playbackSpeed, academicLevel: storeAcademicLevel, isTimeTraveling } = useLabStore(
    useShallow((s) => ({
      playbackSpeed: s.playbackSpeed,
      academicLevel: s.academicLevel,
      isTimeTraveling: s.isTimeTraveling,
    }))
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const { simTime, simTimeRef, setSimTimeImmediate } = useSimulationClock({
    isPlaying,
    isTimeTraveling,
    playbackSpeed,
  });
  const [activeCameraPreset, setActiveCameraPreset] = useState<string>('isometric');
  const [showVectorOverlay, setShowVectorOverlay] = useState<boolean>(true);
  const [hazardModalDismissed, setHazardModalDismissed] = useState<boolean>(false);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);
  const [isDualRealityMode, setIsDualRealityMode] = useState<boolean>(false);

  const buildInitialRealityB = (base: PhysicsParams): PhysicsParams => {
    switch (base.mode) {
      case 'pendulum-harmonic':
        return { ...base, pendulumLength: Math.min(2.5, Number(((base.pendulumLength ?? 1.2) + 0.6).toFixed(1))) };
      case 'spring-hooke':
        return { ...base, springConstantK: Math.min(400, Math.round((base.springConstantK || 120) * 1.8)) };
      case 'projectile-gravity':
        return { ...base, initialVelocity: Math.min(50, Math.round((base.initialVelocity || 22) + 10)) };
      case 'collision-momentum':
        return { ...base, restitutionCoeff: base.restitutionCoeff > 0.5 ? 0.2 : 0.95 };
      case 'stokes-viscosity':
        return { ...base, fluidViscosity: Math.min(2.0, Number(((base.fluidViscosity ?? 0.8) + 0.7).toFixed(2))) };
      case 'ohm-wheatstone':
        return { ...base, resistorRx: Math.min(500, (base.resistorRx ?? 100) + 120) };
      case 'optics-young-slit':
        return { ...base, lightWavelength: base.lightWavelength && base.lightWavelength > 580 ? 450 : 650 };
      case 'photoelectric-planck':
        return { ...base, lightWavelength: 260 };
      case 'orbital-gravity':
        return { ...base, separationDistance: Math.max(2, Number((base.separationDistance * 0.65).toFixed(1))) };
      case 'standing-wave-melde':
        return { ...base, waveFrequency: Math.min(120, Math.round((base.waveFrequency ?? 50) + 25)) };
      case 'faraday-induction':
        return { ...base, coilTurnsN: Math.min(400, Math.round((base.coilTurnsN ?? 120) * 1.5)) };
      case 'archimedes-buoyancy':
        return {
          ...base,
          fluidDensity: (base.fluidDensity ?? 1000) < 1100 ? 1260 : 800,
        };
      default:
        return { ...base, mass: Math.min(30, Number((base.mass * 2).toFixed(1))) };
    }
  };

  const [realityBParams, setRealityBParams] = useState<PhysicsParams>(() => buildInitialRealityB(params));
  const prevPhysicsModeRef = useRef(params.mode);
  useEffect(() => {
    if (prevPhysicsModeRef.current !== params.mode) {
      prevPhysicsModeRef.current = params.mode;
      setRealityBParams(buildInitialRealityB(params));
    }
  }, [params]);

  const effectiveEducationLevel = normalizeEducationLevel(
    academicLevel ?? storeAcademicLevel
  );

  // Web Worker for determinism
  const simWorker = useSimulationWorker(params.mode, params as any);

  const metrics = useMemo(() => calculatePhysicsMetrics(params), [params]);
  const instant = evaluateKinematicsAtTime(params, simTime);
  useLabSonification(
    {
      kind: 'physics',
      frequencyHz: params.waveFrequency ?? 440,
      sourceVelocityMs:
        Math.abs(instant.velocityX ?? 0) > 0.2 ? (instant.velocityX ?? 0) : 0,
      speedHz:
        params.mode === 'pendulum-harmonic' && 'pendulumFrequency' in metrics
          ? metrics.pendulumFrequency
          : params.mode === 'spring-hooke' && 'oscillationPeriod' in metrics
          ? 1 / Math.max(0.2, metrics.oscillationPeriod || 1)
          : 1 + Math.min(8, Math.hypot(instant.velocityX ?? 0, instant.velocityY ?? 0) * 0.25),
    },
    isPlaying
  );
  const safetyHazard = evaluateSafetyHazard('Fisika', params);
  const prevHazardRef = useRef<boolean>(false);
  useEffect(() => {
    if (safetyHazard.isHazardous && !prevHazardRef.current) {
      labSound.playHazardAlarm();
    }
    prevHazardRef.current = safetyHazard.isHazardous;
  }, [safetyHazard.isHazardous]);
  const metricsB = useMemo(() => calculatePhysicsMetrics(realityBParams), [realityBParams]);
  const instantB = evaluateKinematicsAtTime(realityBParams, simTime);

  // Mode-adaptive Telemetry Metrics Array
  const telemetryMetrics =
    metrics.mode === 'projectile-gravity'
      ? [
          { id: 'range', label: 'Jangkauan (R)', value: metrics.projectileRange, min: 0, max: 150, unit: 'm', color: '#0ea5e9' },
          { id: 'hmax', label: 'Tinggi Maks (H)', value: metrics.maxProjectileHeight, min: 0, max: 80, unit: 'm', color: '#10b981' },
          { id: 'tof', label: 'Waktu Terbang', value: metrics.timeOfFlight, min: 0, max: 12, unit: 's', color: '#f59e0b' },
        ]
      : metrics.mode === 'spring-hooke'
      ? [
          { id: 'frest', label: 'Gaya Pegas (Fp)', value: metrics.springRestoringForce, min: -400, max: 400, unit: 'N', color: '#0ea5e9' },
          { id: 'ep', label: 'Energi Ep Pegas', value: metrics.springPotentialEnergy, min: 0, max: 300, unit: 'J', color: '#10b981' },
          { id: 'period', label: 'Periode (T)', value: metrics.oscillationPeriod, min: 0, max: 6, unit: 's', color: '#f59e0b' },
        ]
      : metrics.mode === 'pendulum-harmonic'
      ? [
          { id: 'tpend', label: 'Periode Ayun (T)', value: metrics.pendulumPeriod, min: 0, max: 5, unit: 's', color: '#0ea5e9' },
          { id: 'fpend', label: 'Frekuensi (f)', value: metrics.pendulumFrequency, min: 0, max: 3, unit: 'Hz', color: '#10b981' },
          { id: 'angle', label: 'Simpangan θ₀', value: params.pendulumAngle ?? 25, min: 0, max: 90, unit: '°', color: '#f59e0b' },
        ]
      : metrics.mode === 'stokes-viscosity'
      ? [
          { id: 'vt', label: 'Kecepatan Terminal', value: metrics.stokesTerminalVelocity, min: 0, max: 5, unit: 'm/s', color: '#0ea5e9' },
          { id: 'fdrag', label: 'Gaya Gesek Stokes', value: metrics.stokesDragForce, min: 0, max: 2, unit: 'N', color: '#10b981' },
          { id: 'visc', label: 'Viskositas (η)', value: params.fluidViscosity ?? 0.8, min: 0, max: 2, unit: 'Pa·s', color: '#f59e0b' },
        ]
      : metrics.mode === 'ohm-wheatstone'
      ? [
          { id: 'ig', label: 'Arus Galvanometer', value: metrics.galvanometerCurrent, min: -50, max: 50, unit: 'mA', color: '#0ea5e9' },
          { id: 'itot', label: 'Arus Rangkaian', value: metrics.circuitCurrent, min: 0, max: 5, unit: 'A', color: '#10b981' },
          { id: 'rx', label: 'Hambatan Rx', value: params.resistorRx ?? 100, min: 10, max: 1000, unit: 'Ω', color: '#f59e0b' },
        ]
      : metrics.mode === 'optics-young-slit'
      ? [
          { id: 'dy', label: 'Jarak Pita (Δy)', value: metrics.fringeSpacingMm, min: 0, max: 15, unit: 'mm', color: '#0ea5e9' },
          { id: 'wl', label: 'Panjang Gelombang', value: params.lightWavelength ?? 532, min: 380, max: 700, unit: 'nm', color: '#10b981' },
          { id: 'slit', label: 'Celah (d)', value: params.slitDistance ?? 0.25, min: 0.05, max: 1.0, unit: 'mm', color: '#f59e0b' },
        ]
      : metrics.mode === 'photoelectric-planck'
      ? [
          { id: 'ke', label: 'Ek Maks Fotoelektron', value: metrics.photoelectricMaxKe, min: 0, max: 5, unit: 'eV', color: '#0ea5e9' },
          { id: 'v0', label: 'Potensial Henti V₀', value: metrics.photoelectricStoppingVoltage, min: 0, max: 5, unit: 'V', color: '#10b981' },
          { id: 'wf', label: 'Fungsi Kerja (W)', value: params.targetMetalWorkFunction ?? 2.3, min: 2, max: 5.5, unit: 'eV', color: '#f59e0b' },
        ]
      : metrics.mode === 'standing-wave-melde'
      ? [
          { id: 'vwave', label: 'Cepat Rambat (v)', value: metrics.meldeWaveSpeed, min: 0, max: 120, unit: 'm/s', color: '#0ea5e9' },
          { id: 'lambda', label: 'Panjang Gelombang (λ)', value: metrics.meldeWavelength, min: 0, max: 3, unit: 'm', color: '#10b981' },
          { id: 'harm', label: 'Orde Harmonik (n)', value: metrics.meldeHarmonicNumber, min: 0.5, max: 8, unit: 'perut', color: '#f59e0b' },
        ]
      : metrics.mode === 'faraday-induction'
      ? [
          { id: 'emf', label: 'GGL Puncak (εₘₐₓ)', value: metrics.faradayPeakEmfV, min: 0, max: 15, unit: 'V', color: '#0ea5e9' },
          { id: 'imax', label: 'Arus Induksi (Iₘₐₓ)', value: metrics.faradayPeakCurrentMa, min: 0, max: 1000, unit: 'mA', color: '#10b981' },
          { id: 'flux', label: 'Fluks Puncak (Φₘₐₓ)', value: metrics.faradayPeakFluxMwb, min: 0, max: 10, unit: 'mWb', color: '#f59e0b' },
        ]
      : metrics.mode === 'archimedes-buoyancy'
      ? [
          { id: 'buoy', label: 'Gaya Apung (Fₐ)', value: metrics.archimedesBuoyantForceN, min: 0, max: 80, unit: 'N', color: '#0ea5e9' },
          { id: 'wapp', label: 'Berat Semu (W\')', value: metrics.archimedesApparentWeightN, min: 0, max: 120, unit: 'N', color: '#10b981' },
          { id: 'subpct', label: 'Fraksi Tercelup', value: metrics.archimedesSubmergedPct, min: 0, max: 100, unit: '%', color: '#f59e0b' },
        ]
      : [
          { id: 'accel', label: 'Percepatan (a)', value: metrics.acceleration, min: -20, max: 35, unit: 'm/s²', color: '#0ea5e9' },
          { id: 'netf', label: 'Resultan ΣF', value: metrics.netForce, min: -150, max: 250, unit: 'N', color: '#10b981' },
          { id: 'speed', label: 'Kecepatan v(t)', value: instant.speed, min: 0, max: 50, unit: 'm/s', color: '#f59e0b' },
        ];

  useTimelineRecorder<PhysicsParams, { primary: number; secondary: number }>({
    domain: 'physics',
    simTime,
    simTimeRef,
    isPlaying,
    params,
    stateSnapshot: {
      primary: telemetryMetrics[0]?.value ?? metrics.acceleration,
      secondary: telemetryMetrics[1]?.value ?? metrics.netForce,
    },
    onRestoreFrame: (frame) => {
      setIsPlaying(false);
      setSimTimeImmediate(frame.simTime);
      onChangeParams(frame.parameters);
    },
  });

  const simWorkerRef = useRef(simWorker);
  simWorkerRef.current = simWorker;

  // Subscribe to Global Lab Events
  useEffect(() => {
    const unsubToggle = subscribeLabEvent(LAB_EVENTS.TOGGLE_SIMULATION, (data: any) => {
      setIsPlaying((prev) => (data?.isSimulating !== undefined ? data.isSimulating : !prev));
    });
    const unsubReset = subscribeLabEvent(LAB_EVENTS.RESET_TRIAL, () => {
      setSimTimeImmediate(0);
      simWorkerRef.current.reset();
    });
    const unsubCapture = subscribeLabEvent(LAB_EVENTS.CAPTURE_SNAPSHOT, () => {
      setShutterFlash(true);
      setTimeout(() => setShutterFlash(false), 240);
    });

    return () => {
      unsubToggle();
      unsubReset();
      unsubCapture();
    };
  }, []);

  const handleParamUpdate = (patch: Partial<PhysicsParams>) => {
    const next = { ...params, ...patch };
    if (patch.mode && patch.mode === 'projectile-gravity' && next.initialVelocity <= 0) {
      next.initialVelocity = 22;
    }
    if (patch.mode && patch.mode === 'collision-momentum' && next.initialVelocity <= 0) {
      next.initialVelocity = 10;
    }
    onChangeParams(next);
  };

  const modeToCatalogId: Record<string, string> = {
    'newton-incline': 'newton-incline',
    'projectile-gravity': 'projectile-motion',
    'spring-hooke': 'spring-hooke',
    'pendulum-harmonic': 'pendulum-harmonic',
    'collision-momentum': 'collision-momentum',
    'stokes-viscosity': 'stokes-viscosity',
    'ohm-wheatstone': 'ohm-wheatstone',
    'optics-young-slit': 'optics-young-slit',
    'photoelectric-planck': 'photoelectric-planck',
    'orbital-gravity': 'gravity-orbital',
    'standing-wave-melde': 'standing-wave-melde',
    'faraday-induction': 'faraday-induction',
    'archimedes-buoyancy': 'archimedes-buoyancy',
  };
  const moduleRecords = filterRecordsForModule(records, 'Fisika', modeToCatalogId[params.mode]);

  const scenarioPresets = useMemo(
    () => getPhysicsPresetsForMode(params.mode),
    [params.mode]
  );
  const sweepSteps = useMemo(
    () => generateAutoSweepSeries('Fisika', params.mode, 5),
    [params.mode]
  );

  const handleRecordTrial = (overrideParams?: PhysicsParams, noteOverride?: string) => {
    const p = overrideParams ?? params;
    const m = overrideParams ? calculatePhysicsMetrics(overrideParams) : metrics;
    const inst = overrideParams ? evaluateKinematicsAtTime(overrideParams, Math.max(1, simTime)) : instant;
    labSound.playRecordSuccess();
    const titleMap: Record<string, string> = {
      'newton-incline': 'Uji Bidang Miring Newton',
      'projectile-gravity': 'Uji Kinematika Parabola',
      'spring-hooke': 'Uji Osilasi Pegas Hooke',
      'pendulum-harmonic': 'Uji Bandul Sederhana Harmonis',
      'collision-momentum': 'Uji Tumbukan 1D & Momentum',
      'stokes-viscosity': 'Uji Viskositas Fluida Stokes',
      'ohm-wheatstone': 'Uji Jembatan Wheatstone & Hukum Ohm',
      'optics-young-slit': 'Uji Interferensi Celah Ganda Young',
      'photoelectric-planck': 'Uji Efek Fotolistrik Planck',
      'orbital-gravity': 'Uji Gravitasi Universal Newton',
      'standing-wave-melde': 'Uji Resonansi Dawai Melde',
      'faraday-induction': 'Uji Induksi Elektromagnetik Faraday–Lenz',
      'archimedes-buoyancy': 'Uji Hukum Archimedes & Gaya Apung',
    };
    const title = titleMap[p.mode] || 'Uji Eksperimen Fisika';

    let pSum = `m=${p.mass}kg, F=${p.appliedForce}N, θ=${p.inclineAngle}°`;
    let numX = p.appliedForce;
    let numY1 = m.acceleration;

    if (m.mode === 'projectile-gravity') {
      pSum = `v₀=${p.initialVelocity}m/s, θ=${p.launchAngle}°, g=${p.gravity}m/s²`;
      numX = p.initialVelocity;
      numY1 = m.projectileRange;
    } else if (m.mode === 'spring-hooke') {
      pSum = `k=${p.springConstantK}N/m, Δx=${p.springDisplacement}m, m=${p.mass}kg`;
      numX = p.springDisplacement;
      numY1 = Math.abs(m.springRestoringForce);
    } else if (m.mode === 'pendulum-harmonic') {
      pSum = `L=${p.pendulumLength ?? 1.2}m, θ₀=${p.pendulumAngle ?? 25}°, g=${p.gravity}m/s²`;
      numX = p.pendulumLength ?? 1.2;
      numY1 = m.pendulumPeriod;
    } else if (m.mode === 'collision-momentum') {
      pSum = `m₁=${p.mass}kg, v₁=${p.initialVelocity}m/s, m₂=${p.collisionMass2}kg, e=${p.restitutionCoeff}`;
      numX = p.initialVelocity;
      numY1 = m.v1Final;
    } else if (m.mode === 'stokes-viscosity') {
      pSum = `η=${p.fluidViscosity ?? 0.8}Pa·s, r=${p.sphereRadius ?? 5}mm`;
      numX = p.sphereRadius ?? 5;
      numY1 = m.stokesTerminalVelocity;
    } else if (m.mode === 'ohm-wheatstone') {
      pSum = `V=${p.circuitVoltage ?? 12}V, Rx=${p.resistorRx ?? 100}Ω`;
      numX = p.resistorRx ?? 100;
      numY1 = m.galvanometerCurrent;
    } else if (m.mode === 'optics-young-slit') {
      pSum = `λ=${p.lightWavelength ?? 532}nm, d=${p.slitDistance ?? 0.25}mm, L=${p.screenDistance ?? 1.5}m`;
      numX = p.lightWavelength ?? 532;
      numY1 = m.fringeSpacingMm;
    } else if (m.mode === 'photoelectric-planck') {
      pSum = `λ=${p.lightWavelength ?? 400}nm, W=${p.targetMetalWorkFunction ?? 2.3}eV`;
      numX = p.lightWavelength ?? 400;
      numY1 = m.photoelectricMaxKe;
    } else if (m.mode === 'orbital-gravity') {
      pSum = `M₁=${p.mass}kg, M₂=${p.secondaryMass}kg, r=${p.separationDistance}m`;
      numX = p.separationDistance;
      numY1 = m.universalGravityForce;
    } else if (m.mode === 'standing-wave-melde') {
      pSum = `m=${p.mass}kg, L=${p.stringLength ?? 1.2}m, f=${p.waveFrequency ?? 50}Hz`;
      numX = p.mass;
      numY1 = m.meldeWaveSpeed;
    } else if (m.mode === 'faraday-induction') {
      pSum = `N=${p.coilTurnsN ?? 120}, B=${p.magneticFieldTesla ?? 0.45}T, f=${p.magnetOscillationHz ?? 1.2}Hz`;
      numX = p.coilTurnsN ?? 120;
      numY1 = m.faradayPeakEmfV;
    } else if (m.mode === 'archimedes-buoyancy') {
      pSum = `ρf=${p.fluidDensity ?? 1000}kg/m³, ρb=${p.objectDensity ?? 1800}kg/m³, V=${p.objectVolumeL ?? 1.5}L`;
      numX = p.objectDensity ?? 1800;
      numY1 = m.archimedesBuoyantForceN;
    }

    const recordMetrics: Record<string, number | string> =
      m.mode === 'faraday-induction'
        ? {
            'GGL Puncak (εₘₐₓ)': `${m.faradayPeakEmfV} V`,
            'Arus Induksi (Iₘₐₓ)': `${m.faradayPeakCurrentMa} mA`,
            'Fluks Puncak (Φₘₐₓ)': `${m.faradayPeakFluxMwb} mWb`,
          }
        : m.mode === 'archimedes-buoyancy'
        ? {
            'Gaya Apung (Fₐ)': `${m.archimedesBuoyantForceN} N`,
            'Berat Semu (W\')': `${m.archimedesApparentWeightN} N`,
            'Volume Tercelup': `${m.archimedesSubmergedPct} %`,
          }
        : {
            'Percepatan (a)': `${m.acceleration} m/s²`,
            'Kecepatan v(t)': `${inst.speed} m/s`,
            'Jangkauan (R)': m.mode === 'projectile-gravity' ? `${m.projectileRange} m` : '0 m',
          };

    onRecordExperiment(
      title,
      pSum,
      recordMetrics,
      noteOverride ?? (hypothesisNote?.hypothesisText || ''),
      {
        x: numX,
        y1: numY1,
        y2:
          m.mode === 'faraday-induction'
            ? m.faradayPeakCurrentMa
            : m.mode === 'archimedes-buoyancy'
            ? m.archimedesApparentWeightN
            : inst.speed,
      }
    );
  };

  return (
    <StandardLabViewShell
      domain="Fisika"
      recordsCount={moduleRecords.length}
      hypothesisText={hypothesisNote?.hypothesisText}
      recentRecords={moduleRecords}
      onProceedToAnalysis={onProceedToAnalysis}
      onDeleteRecord={onDeleteRecord}
      onBackToPreLab={() => useLabStore.getState().setWorkflowStep(1)}
      telemetryMetrics={telemetryMetrics}
      oscilloscope={(() => {
        const primaryTxt = `${telemetryMetrics[0].label} = ${telemetryMetrics[0].value} ${telemetryMetrics[0].unit}`;
        const secondaryTxt = `${telemetryMetrics[1].label} = ${telemetryMetrics[1].value} ${telemetryMetrics[1].unit}`;
        const modeHint = (() => {
          switch (metrics.mode) {
            case 'pendulum-harmonic':
              return {
                label: `Bandul Harmonis: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Periode osilasi bergantung pada panjang tali L dan percepatan gravitasi g (T = 2π√(L/g)).`,
              };
            case 'spring-hooke':
              return {
                label: `Pegas Hooke: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Gaya pemulih berbanding lurus dengan konstanta pegas k dan simpangan Δx.`,
              };
            case 'projectile-gravity':
              return {
                label: `Gerak Parabola: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Komponen horizontal GLB berpadu dengan komponen vertikal GLBB akibat gravitasi.`,
              };
            case 'collision-momentum':
              return {
                label: `Tumbukan: ${primaryTxt} · e = ${params.restitutionCoeff}`,
                detail: `Hukum kekekalan momentum berlaku pada sistem terisolasi sebelum dan sesudah tumbukan.`,
              };
            case 'stokes-viscosity':
              return {
                label: `Viskositas Stokes: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Keseimbangan gaya berat, gaya apung Archimedes, dan gaya gesek fluida Stokes.`,
              };
            case 'ohm-wheatstone':
              return {
                label: `Rangkaian Listrik: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Hukum Ohm (V = I · R) dan jembatan Wheatstone menentukan kesetimbangan arus.`,
              };
            case 'optics-young-slit':
              return {
                label: `Interferensi Young: ${primaryTxt}`,
                detail: `Beda lintasan cahaya monokromatik menghasilkan pola pita terang-gelap teratur.`,
              };
            case 'photoelectric-planck':
              return {
                label: `Efek Fotolistrik: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Foton berenergi h·f melepaskan elektron jika melampaui fungsi kerja logam Φ.`,
              };
            case 'orbital-gravity':
              return {
                label: `Gravitasi Orbital: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Gaya gravitasi Newton berperan sebagai gaya sentripetal penjaga orbit.`,
              };
            case 'standing-wave-melde':
              return {
                label: `Gelombang Melde: ${primaryTxt} · ${secondaryTxt}`,
                detail: `Cepat rambat gelombang pada dawai bergantung pada tegangan F dan rapat massa μ.`,
              };
            case 'faraday-induction':
              return {
                label: `Hukum Faraday–Lenz: ${primaryTxt} · ${secondaryTxt}`,
                detail: `GGL induksi ε = -N·(dΦ/dt) menghasilkan arus bolak-balik yang melawan perubahan fluks magnetik.`,
              };
            case 'archimedes-buoyancy': {
              const rhoObj = params.objectDensity ?? 1800;
              const rhoFlu = params.fluidDensity ?? 1000;
              const stateText =
                rhoObj < rhoFlu
                  ? 'Mengapung (ρ benda < ρ fluida)'
                  : Math.abs(rhoObj - rhoFlu) <= 25
                  ? 'Melayang (ρ benda ≈ ρ fluida)'
                  : 'Tenggelam (ρ benda > ρ fluida)';
              return {
                label: `Hukum Archimedes · ${stateText}`,
                detail: `Gaya apung Fₐ = ρf · g · Vcelup (${metrics.archimedesBuoyantForceN} N) mengurangi berat benda di udara (${metrics.archimedesWeightN} N).`,
              };
            }
            default:
              return {
                label: `ΣF = ${metrics.netForce} N (fk = ${Math.abs(metrics.frictionForce)} N)`,
                detail: `W∥ = ${metrics.gravityParallel} N dan gaya normal N = ${metrics.normalForce} N.`,
              };
          }
        })();
        return {
          primaryLabel: telemetryMetrics[0].label,
          primaryValue: telemetryMetrics[0].value,
          primaryUnit: telemetryMetrics[0].unit,
          secondaryLabel: telemetryMetrics[1].label,
          secondaryValue: telemetryMetrics[1].value,
          secondaryUnit: telemetryMetrics[1].unit,
          microscopicStateLabel: modeHint.label,
          microscopicDetail: modeHint.detail,
          accentColor: '#0ea5e9',
        };
      })()}
      isHazardous={safetyHazard.isHazardous}
      shutterFlash={shutterFlash}
      zenMode={zenMode}
      activeCameraPreset={activeCameraPreset}
      onSelectCameraPreset={setActiveCameraPreset}
      dualModeActive={isDualRealityMode}
      onToggleDualMode={() => setIsDualRealityMode((prev) => !prev)}
      dualViewport={
        isDualRealityMode ? (() => {
          const primaryVar = (() => {
            if (metrics.mode === 'pendulum-harmonic' && metricsB.mode === 'pendulum-harmonic') {
              const deltaT = metricsB.pendulumPeriod - metrics.pendulumPeriod;
              return {
                key: 'pendulumLength' as const,
                label: 'Panjang Tali L (B)',
                unit: 'm',
                min: 0.3,
                max: 2.5,
                step: 0.1,
                valA: params.pendulumLength ?? 1.2,
                valB: realityBParams.pendulumLength ?? 1.8,
                summaryA: `L=${(params.pendulumLength ?? 1.2).toFixed(1)}m · T=${metrics.pendulumPeriod.toFixed(2)}s`,
                summaryB: `L=${(realityBParams.pendulumLength ?? 1.8).toFixed(1)}m · T=${metricsB.pendulumPeriod.toFixed(2)}s`,
                delta: `ΔT = ${(deltaT >= 0 ? '+' : '')}${deltaT.toFixed(2)} s`,
              };
            }
            if (metrics.mode === 'spring-hooke' && metricsB.mode === 'spring-hooke') {
              const deltaT = metricsB.oscillationPeriod - metrics.oscillationPeriod;
              return {
                key: 'springConstantK' as const,
                label: 'Konstanta k (B)',
                unit: 'N/m',
                min: 10,
                max: 400,
                step: 5,
                valA: params.springConstantK,
                valB: realityBParams.springConstantK,
                summaryA: `k=${params.springConstantK}N/m · T=${metrics.oscillationPeriod}s`,
                summaryB: `k=${realityBParams.springConstantK}N/m · T=${metricsB.oscillationPeriod}s`,
                delta: `ΔT = ${(deltaT >= 0 ? '+' : '')}${deltaT.toFixed(2)} s`,
              };
            }
            if (metrics.mode === 'projectile-gravity' && metricsB.mode === 'projectile-gravity') {
              const deltaR = metricsB.projectileRange - metrics.projectileRange;
              return {
                key: 'initialVelocity' as const,
                label: 'v₀ Peluncur (B)',
                unit: 'm/s',
                min: 5,
                max: 50,
                step: 1,
                valA: params.initialVelocity,
                valB: realityBParams.initialVelocity,
                summaryA: `v₀=${params.initialVelocity}m/s · R=${metrics.projectileRange}m`,
                summaryB: `v₀=${realityBParams.initialVelocity}m/s · R=${metricsB.projectileRange}m`,
                delta: `ΔR = ${(deltaR >= 0 ? '+' : '')}${deltaR.toFixed(1)} m`,
              };
            }
            if (metrics.mode === 'standing-wave-melde' && metricsB.mode === 'standing-wave-melde') {
              const deltaN = metricsB.meldeHarmonicNumber - metrics.meldeHarmonicNumber;
              return {
                key: 'waveFrequency' as const,
                label: 'Frekuensi f (B)',
                unit: 'Hz',
                min: 10,
                max: 120,
                step: 1,
                valA: params.waveFrequency ?? 50,
                valB: realityBParams.waveFrequency ?? 75,
                summaryA: `f=${params.waveFrequency ?? 50}Hz · n=${metrics.meldeHarmonicNumber}`,
                summaryB: `f=${realityBParams.waveFrequency ?? 75}Hz · n=${metricsB.meldeHarmonicNumber}`,
                delta: `Δn = ${(deltaN >= 0 ? '+' : '')}${deltaN.toFixed(2)} perut`,
              };
            }
            if (metrics.mode === 'faraday-induction' && metricsB.mode === 'faraday-induction') {
              const deltaEmf = metricsB.faradayPeakEmfV - metrics.faradayPeakEmfV;
              return {
                key: 'coilTurnsN' as const,
                label: 'Jumlah Lilitan N (B)',
                unit: 'lilitan',
                min: 20,
                max: 400,
                step: 10,
                valA: params.coilTurnsN ?? 120,
                valB: realityBParams.coilTurnsN ?? 180,
                summaryA: `N=${params.coilTurnsN ?? 120} · εₘₐₓ=${metrics.faradayPeakEmfV}V`,
                summaryB: `N=${realityBParams.coilTurnsN ?? 180} · εₘₐₓ=${metricsB.faradayPeakEmfV}V`,
                delta: `Δε = ${(deltaEmf >= 0 ? '+' : '')}${deltaEmf.toFixed(2)} V`,
              };
            }
            if (metrics.mode === 'archimedes-buoyancy' && metricsB.mode === 'archimedes-buoyancy') {
              const deltaFa = metricsB.archimedesBuoyantForceN - metrics.archimedesBuoyantForceN;
              return {
                key: 'fluidDensity' as const,
                label: 'Massa Jenis Fluida ρf (B)',
                unit: 'kg/m³',
                min: 600,
                max: 2000,
                step: 25,
                valA: params.fluidDensity ?? 1000,
                valB: realityBParams.fluidDensity ?? 1260,
                summaryA: `ρf=${params.fluidDensity ?? 1000} · Fₐ=${metrics.archimedesBuoyantForceN}N`,
                summaryB: `ρf=${realityBParams.fluidDensity ?? 1260} · Fₐ=${metricsB.archimedesBuoyantForceN}N`,
                delta: `ΔFₐ = ${(deltaFa >= 0 ? '+' : '')}${deltaFa.toFixed(2)} N`,
              };
            }
            const deltaA = metricsB.acceleration - metrics.acceleration;
            return {
              key: 'mass' as const,
              label: 'Massa m (B)',
              unit: 'kg',
              min: 0.5,
              max: 30,
              step: 0.5,
              valA: params.mass,
              valB: realityBParams.mass,
              summaryA: `m=${params.mass}kg · a=${metrics.acceleration}m/s²`,
              summaryB: `m=${realityBParams.mass}kg · a=${metricsB.acceleration}m/s²`,
              delta: `Δa = ${(deltaA >= 0 ? '+' : '')}${deltaA.toFixed(2)} m/s²`,
            };
          })();

          return (
            <DualRealityLabViewport
              domain="Fisika"
              moduleTitle={params.mode}
              realityASummary={primaryVar.summaryA}
              realityBSummary={primaryVar.summaryB}
              deltaSummary={primaryVar.delta}
              onResetBToMatchA={() => setRealityBParams({ ...params })}
              onRecordComparison={() => {
                handleRecordTrial(params, '[Komparasi A · Kontrol]');
                handleRecordTrial(realityBParams, '[Komparasi B · Uji Variabel]');
              }}
              onClose={() => setIsDualRealityMode(false)}
              realityBControls={
                <div className="w-full min-w-[240px]">
                  <PrecisionSlider
                    compact
                    syncToLiveFormula={false}
                    accentColor="amber"
                    label={primaryVar.label}
                    unit={primaryVar.unit}
                    min={primaryVar.min}
                    max={primaryVar.max}
                    step={primaryVar.step}
                    value={primaryVar.valB}
                    defaultValue={primaryVar.valA}
                    onChange={(nextVal) =>
                      setRealityBParams((prev) => ({ ...prev, [primaryVar.key]: nextVal }))
                    }
                  />
                </div>
              }
              renderViewport={(side, syncProps) => (
                <LabErrorBoundary domain="Fisika" sceneName={`PhysicsScene3D-${side}`}>
                  <Suspense
                    fallback={
                      <LabSceneFallback compact label={`Menyiapkan Realitas ${side}...`} />
                    }
                  >
                    <PhysicsScene3D
                      params={side === 'A' ? params : realityBParams}
                      metrics={side === 'A' ? metrics : metricsB}
                      instant={side === 'A' ? instant : instantB}
                      simTime={simTime}
                      simTimeRef={simTimeRef}
                      showVectorOverlay={showVectorOverlay}
                      simFrame={side === 'A' ? simWorker.currentFrame : undefined}
                      cameraSyncPose={syncProps.cameraSyncPose}
                      onCameraSyncChange={syncProps.onCameraSyncChange}
                    />
                  </Suspense>
                </LabErrorBoundary>
              )}
            />
          );
        })() : undefined
      }
      canvas={
        <LabErrorBoundary domain="Fisika" sceneName="PhysicsScene3D">
          <Suspense fallback={<LabSceneFallback accentColor="sky" />}>
            <PhysicsScene3D
              params={params}
              metrics={metrics}
              instant={instant}
              simTime={simTime}
              simTimeRef={simTimeRef}
              showVectorOverlay={showVectorOverlay}
              onToggleVectorOverlay={() => setShowVectorOverlay((prev) => !prev)}
              simFrame={simWorker.currentFrame}
              remoteCursors={remoteCursors}
              onEmitCursor={onEmitCursor}
              onUpdateParam={(key, val) => handleParamUpdate({ [key]: val })}
              snapshotCount={snapshotCount}
              onCaptureSnapshot={(dataUrl) => {
                setShutterFlash(true);
                setTimeout(() => setShutterFlash(false), 240);
                onCapture3DSnapshot?.(
                  dataUrl,
                  'Hukum Newton & Mekanika 3D',
                  `m=${params.mass}kg, F=${params.appliedForce}N`,
                  `a = ${metrics.acceleration} m/s²`
                );
              }}
            />
          </Suspense>
        </LabErrorBoundary>
      }
      safetyModal={
        safetyHazard.isHazardous && !hazardModalDismissed ? (
          <LabHazardModal
            domainLabel="FISIKA"
            hazard={safetyHazard}
            onDismiss={() => setHazardModalDismissed(true)}
            onRestoreSafe={() => {
              handleParamUpdate({
                mass: 10,
                appliedForce: 50,
                pendulumAngle: 30,
                springDisplacement: 0.8,
              });
              setHazardModalDismissed(false);
            }}
          />
        ) : null
      }
      sidebar={
        <>
          <LabSidebarActionHeader
            recordsCount={moduleRecords.length}
            accentColor="sky"
            onRecordTrial={handleRecordTrial}
            onProceedToAnalysis={onProceedToAnalysis}
          />

          <div className="space-y-1.5">
            <label className="text-2xs font-bold text-[var(--comfort-text-muted)] uppercase tracking-wider">
              Mode Modul Fisika:
            </label>
            <select
              aria-label="Mode Modul Fisika"
              value={params.mode}
              onChange={(e) => {
                const nextMode = e.target.value as PhysicsParams['mode'];
                labSound.playClick();
                handleParamUpdate({ mode: nextMode });
                if (modeToCatalogId[nextMode]) {
                  useLabStore.getState().setActiveModule(modeToCatalogId[nextMode]);
                }
              }}
              className="w-full text-xs p-2 rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] font-semibold"
            >
              <option value="newton-incline">Hukum II Newton &amp; Bidang Miring</option>
              <option value="projectile-gravity">Gerak Parabola (Kinematika Proyektil)</option>
              <option value="spring-hooke">Osilasi Pegas Hooke &amp; Energi Ep</option>
              <option value="pendulum-harmonic">Bandul Sederhana Harmonis</option>
              <option value="collision-momentum">Tumbukan 1D &amp; Momentum</option>
              <option value="stokes-viscosity">Viskositas Fluida &amp; Hukum Stokes</option>
              <option value="ohm-wheatstone">Hukum Ohm &amp; Jembatan Wheatstone</option>
              <option value="optics-young-slit">Interferensi Celah Ganda Young</option>
              <option value="photoelectric-planck">Efek Fotolistrik &amp; Konstanta Planck</option>
              <option value="orbital-gravity">Gravitasi Universal &amp; Orbit Satelit</option>
              <option value="standing-wave-melde">Gelombang Berdiri &amp; Resonansi Dawai Melde</option>
              <option value="faraday-induction">Induksi Elektromagnetik Faraday–Lenz &amp; Fluks</option>
              <option value="archimedes-buoyancy">Hukum Archimedes, Gaya Apung &amp; Hidrometer</option>
            </select>
          </div>

          <LabPresetAndSweepBar
            presets={scenarioPresets}
            sweepSteps={sweepSteps}
            accentColor="sky"
            currentParams={params as unknown as Record<string, unknown>}
            onApplyPreset={(preset) => handleParamUpdate(preset.patch)}
            onSweepStep={(step) => {
              const nextParams = { ...params, ...(step.patch as Partial<PhysicsParams>) };
              onChangeParams(nextParams);
              handleRecordTrial(nextParams, step.label);
            }}
          />

          <PhysicsParameterPanel
            params={params}
            educationLevel={effectiveEducationLevel}
            onParamUpdate={handleParamUpdate}
          />

          <CollapsibleLabSection title="Rumus & Kalkulator Interaktif" defaultOpen={false}>
            <InteractiveFormulaCard
              title="Hukum Fisika & Analisis Kuantitatif"
              tokens={telemetryMetrics.map((tm) => ({
                symbol: tm.label.split(' ')[0],
                value: tm.value,
                unit: tm.unit,
                description: tm.label,
              }))}
            />
          </CollapsibleLabSection>
        </>
      }
    />
  );
};
