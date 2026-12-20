import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Globe2, RotateCcw } from 'lucide-react';
import { ExperimentRecord } from '../utils/scienceEngine';
import { EARTH_SCIENCE_MODULES } from '../registry/modules/earthScienceModules';
import { useLabStore } from '../stores/useLabStore';
import {
  StandardLabViewShell,
  TelemetryMetricDescriptor,
} from './layout/StandardLabViewShell';
import { LabErrorBoundary } from './common/LabErrorBoundary';
import { LabSceneFallback } from './three/LabSceneFallback';
import { labSound } from '../utils/soundEngine';
import { useLabSonification } from '../hooks/useLabSonification';
import { WebGLErrorBoundary } from './three/WebGLErrorBoundary';
import { PrecisionSlider } from './controls/PrecisionSlider';
import { CollapsibleLabSection } from './ui/LabInstruments';
import { InteractiveFormulaCard } from './ui/InteractiveFormulaCard';
import { LabPresetAndSweepBar } from './labs/LabPresetAndSweepBar';
import { LabSidebarActionHeader } from './layout/LabSidebarActionHeader';
import { DualRealityLabViewport } from './ui/DualRealityLabViewport';
import { useTimelineRecorder } from '../hooks/useTimelineRecorder';
import { useSimulationClock } from '../hooks/useSimulationClock';
import { LAB_EVENTS, subscribeLabEvent } from '../utils/labEventBus';
import { filterRecordsForModule } from '../utils/spatialHudHelpers';
import {
  generateAutoSweepSeries,
  getEarthPresetsForMode,
} from '../utils/labScenarioPresets';

const EarthScienceScene3D = React.lazy(() =>
  import('./EarthScienceScene3D').then((m) => ({ default: m.EarthScienceScene3D }))
);

export interface EarthScienceLabViewProps {
  records: ExperimentRecord[];
  onDeleteRecord: (id: string) => void;
  onProceedToAnalysis: () => void;
  onRecordExperiment: (
    title: string,
    paramsSummary: string,
    metrics: Record<string, number | string>,
    notes: string,
    numericCoords?: { x: number; y1: number; y2: number }
  ) => void;
  hypothesisNote?: string;
  zenMode?: boolean;
  onCapture3DSnapshot?: (
    dataUrl: string,
    moduleTitle: string,
    paramsSummary: string,
    primaryMetric: string
  ) => void;
  snapshotCount?: number;
}

export const EarthScienceLabView: React.FC<EarthScienceLabViewProps> = ({
  records,
  onDeleteRecord,
  onProceedToAnalysis,
  onRecordExperiment,
  hypothesisNote,
  zenMode,
  onCapture3DSnapshot,
  snapshotCount = 0,
}) => {
  const activeModuleId = useLabStore((s) => s.activeModuleId);
  const setActiveModule = useLabStore((s) => s.setActiveModule);
  const playbackSpeed = useLabStore((s) => s.playbackSpeed);
  const isTimeTraveling = useLabStore((s) => s.isTimeTraveling);
  const [isPlaying, setIsPlaying] = useState(true);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [activeCameraPreset, setActiveCameraPreset] = useState<string>('isometric');
  const [isDualRealityMode, setIsDualRealityMode] = useState(false);

  const activeMod = useMemo(() => {
    return (
      EARTH_SCIENCE_MODULES.find((m) => m.id === activeModuleId) ??
      EARTH_SCIENCE_MODULES[0]
    );
  }, [activeModuleId]);

  const buildDefaultParams = (mod: typeof activeMod): Record<string, number> => {
    const init: Record<string, number> = {};
    for (const p of mod.parameters) init[p.key] = p.defaultValue;
    return init;
  };

  const [params, setParams] = useState<Record<string, number>>(() => buildDefaultParams(activeMod));
  const [realityBParams, setRealityBParams] = useState<Record<string, number>>(() => {
    const base = buildDefaultParams(activeMod);
    const p0 = activeMod.parameters[0];
    if (p0) {
      base[p0.key] = Number(Math.min(p0.max, p0.defaultValue + (p0.max - p0.min) * 0.35).toFixed(2));
    }
    return base;
  });

  useEffect(() => {
    const base = buildDefaultParams(activeMod);
    setParams(base);
    const p0 = activeMod.parameters[0];
    setRealityBParams({
      ...base,
      ...(p0
        ? { [p0.key]: Number(Math.min(p0.max, p0.defaultValue + (p0.max - p0.min) * 0.35).toFixed(2)) }
        : {}),
    });
  }, [activeMod]);

  const { simTime, simTimeRef, setSimTimeImmediate } = useSimulationClock({
    isPlaying,
    isTimeTraveling,
    playbackSpeed,
  });

  const outputs = useMemo(
    () => activeMod.computeStep(params, Math.max(0.1, simTime)),
    [activeMod, params, simTime]
  );

  const outputsB = useMemo(
    () => activeMod.computeStep(realityBParams, Math.max(0.1, simTime)),
    [activeMod, realityBParams, simTime]
  );

  useLabSonification(
    {
      kind: 'earth',
      magnitude: Number(params.magnitude ?? outputs.surfaceTempC ?? 5.5),
    },
    isPlaying
  );

  const telemetryMetrics: TelemetryMetricDescriptor[] = useMemo(() => {
    const EARTH_GAUGE_RANGES: Record<string, [number, number]> = {
      pArrivalSec: [0, 120],
      sArrivalSec: [0, 200],
      spLagSec: [0, 90],
      waveAmplitudeMm: [0, 600],
      surfaceTempC: [-40, 60],
      equilibriumTempC: [-50, 20],
      greenhouseDeltaC: [0, 65],
      radiativeForcingWm2: [-5, 15],
      darcyFluxMPerDay: [0, 20],
      dischargeM3PerDay: [0, 400],
      hydraulicGradient: [0, 0.6],
      remainingPercent: [0, 100],
      remainingAtoms: [0, 10000],
      activityRate: [0, 600],
      estimatedAgeKyr: [0, 35],
      logViscosityPaS: [2, 10],
      plumeHeightKm: [0, 40],
      veiIndex: [0, 7],
      magmaPressureMpa: [0, 450],
      deepWaveSpeedMs: [0, 300],
      coastalWaveHeightM: [0, 30],
      shoalingFactor: [0, 12],
      etaMinutes: [0, 180],
    };
    return activeMod.outputs.map((out, idx) => {
      const val = outputs[out.key] ?? 0;
      const range = EARTH_GAUGE_RANGES[out.key];
      const min = range ? range[0] : 0;
      const max = range ? Math.max(range[1], val * 1.1) : Math.max(10, Math.pow(10, Math.ceil(Math.log10(Math.max(1, Math.abs(val) + 1)))));
      return {
        id: out.key,
        label: out.label,
        value: val,
        min,
        max,
        unit: out.unit,
        precision: out.precision,
        color: idx === 0 ? '#10b981' : idx === 1 ? '#38bdf8' : '#f59e0b',
      };
    });
  }, [activeMod, outputs]);

  const moduleRecords = filterRecordsForModule(records, 'Kebumian', activeMod.id);

  useTimelineRecorder<Record<string, number>, { primary: number; secondary?: number }>({
    domain: 'earth',
    simTime,
    simTimeRef,
    isPlaying,
    params,
    stateSnapshot: {
      primary: telemetryMetrics[0]?.value ?? 0,
      secondary: telemetryMetrics[1]?.value,
    },
    onRestoreFrame: (frame) => {
      setIsPlaying(false);
      setSimTimeImmediate(frame.simTime);
      setParams(frame.parameters);
    },
  });

  const handleRecordSample = (
    overrideParams?: Record<string, number>,
    noteOverride?: string
  ) => {
    const pState = overrideParams ?? params;
    const outs = overrideParams
      ? activeMod.computeStep(overrideParams, Math.max(0.5, simTime))
      : outputs;
    labSound.playRecordSuccess();

    const xKey = activeMod.defaultRegressionAxes.xKey;
    const yKey = activeMod.defaultRegressionAxes.yKey;
    const ySecondKey = activeMod.outputs[1]?.key ?? yKey;
    const xVal = pState[xKey] ?? 0;
    const y1Val = outs[yKey] ?? 0;
    const y2Val = outs[ySecondKey] ?? y1Val;

    const paramSummary = activeMod.parameters
      .map((p) => `${p.label}: ${pState[p.key] ?? p.defaultValue} ${p.unit}`.trim())
      .join(' | ');
    const metricsRecord: Record<string, number | string> = {};
    for (const o of activeMod.outputs) {
      metricsRecord[o.key] = Number((outs[o.key] ?? 0).toFixed(o.precision));
    }

    onRecordExperiment(
      activeMod.title,
      paramSummary,
      metricsRecord,
      noteOverride ?? (hypothesisNote || `${activeMod.subCategory} · Sampel Kebumian`),
      {
        x: xVal,
        y1: y1Val,
        y2: y2Val,
      }
    );
  };

  const handleRecordRef = useRef(handleRecordSample);
  handleRecordRef.current = handleRecordSample;

  useEffect(() => {
    const unsubToggle = subscribeLabEvent(LAB_EVENTS.TOGGLE_SIMULATION, (data: any) => {
      setIsPlaying((prev) => (data?.isSimulating !== undefined ? data.isSimulating : !prev));
    });
    const unsubReset = subscribeLabEvent(LAB_EVENTS.RESET_TRIAL, () => {
      setSimTimeImmediate(0);
      setIsPlaying(false);
    });
    const unsubCapture = subscribeLabEvent(LAB_EVENTS.CAPTURE_SNAPSHOT, () => {
      setShutterFlash(true);
      setTimeout(() => setShutterFlash(false), 240);
    });
    const unsubRecord = subscribeLabEvent(LAB_EVENTS.RECORD_TRIAL, () => {
      handleRecordRef.current();
    });
    return () => {
      unsubToggle();
      unsubReset();
      unsubCapture();
      unsubRecord();
    };
  }, []);

  const scenarioPresets = useMemo(
    () => getEarthPresetsForMode(activeMod.id),
    [activeMod.id]
  );
  const sweepSteps = useMemo(
    () => generateAutoSweepSeries('Kebumian', activeMod.id, 5),
    [activeMod.id]
  );

  const sidebar = (
    <>
      <LabSidebarActionHeader
        recordsCount={moduleRecords.length}
        accentColor="emerald"
        onRecordTrial={() => handleRecordSample()}
        onProceedToAnalysis={onProceedToAnalysis}
      />

      <div className="space-y-1.5">
        <div className="text-2xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
          <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Modul Ilmu Kebumian</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {EARTH_SCIENCE_MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                labSound.playClick(600);
                setActiveModule(m.id);
              }}
              className={`px-2.5 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                m.id === activeMod.id
                  ? 'bg-emerald-600/15 border-emerald-500/60 text-emerald-600 dark:text-emerald-300 font-bold'
                  : 'bg-[var(--comfort-surface-subtle)] border-[var(--comfort-border)] hover:border-emerald-500/40'
              }`}
            >
              <div className="text-xs truncate">{m.title}</div>
              <div className="text-2xs text-[var(--comfort-text-muted)]">{m.subCategory}</div>
            </button>
          ))}
        </div>
      </div>

      <LabPresetAndSweepBar
        presets={scenarioPresets}
        sweepSteps={sweepSteps}
        accentColor="emerald"
        currentParams={params}
        onApplyPreset={(preset) => {
          setParams((prev) => ({ ...prev, ...(preset.patch as Record<string, number>) }));
        }}
        onSweepStep={(step) => {
          const nextParams: Record<string, number> = { ...params };
          for (const [key, val] of Object.entries(step.patch)) {
            if (typeof val === 'number') {
              nextParams[key] = val;
            }
          }
          setParams(nextParams);
          handleRecordSample(nextParams, step.label);
        }}
      />

      <CollapsibleLabSection title="Variabel & Parameter Kebumian" defaultOpen>
        <div className="space-y-2.5">
          {activeMod.parameters.map((p) => {
            const val = params[p.key] ?? p.defaultValue;
            return (
              <PrecisionSlider
                key={p.key}
                label={p.label}
                value={val}
                min={p.min}
                max={p.max}
                step={p.step}
                unit={p.unit}
                defaultValue={p.defaultValue}
                accentColor="emerald"
                onChange={(nextVal) =>
                  setParams((prev) => ({ ...prev, [p.key]: nextVal }))
                }
              />
            );
          })}
          <button
            type="button"
            onClick={() => {
              labSound.playClick(420);
              setParams(buildDefaultParams(activeMod));
              setSimTimeImmediate(0);
            }}
            className="w-full py-1.5 px-3 rounded-lg border border-[var(--comfort-border)] hover:bg-[var(--comfort-surface-subtle)] text-2xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Parameter Bawaan</span>
          </button>
        </div>
      </CollapsibleLabSection>

      <CollapsibleLabSection title="Rumus & Kalkulator Interaktif" defaultOpen={false}>
        <InteractiveFormulaCard
          title={activeMod.title}
          tokens={activeMod.parameters.slice(0, 3).map((p) => {
            const symMatch = p.label.match(/\(([^)]+)\)/);
            const symbol = symMatch ? symMatch[1].trim() : p.unit || p.label.split(' ')[0];
            return {
              symbol,
              value: params[p.key] ?? p.defaultValue,
              unit: p.unit,
              description: p.label,
            };
          })}
        />
      </CollapsibleLabSection>
    </>
  );

  return (
    <StandardLabViewShell
      domain="Kebumian"
      recordsCount={moduleRecords.length}
      hypothesisText={hypothesisNote}
      recentRecords={moduleRecords}
      onProceedToAnalysis={onProceedToAnalysis}
      onDeleteRecord={onDeleteRecord}
      onBackToPreLab={() => useLabStore.getState().setWorkflowStep(1)}
      telemetryMetrics={telemetryMetrics}
      oscilloscope={(() => {
        const out0 = activeMod.outputs[0];
        const p0 = activeMod.parameters[0];
        const primaryVal = outputs[out0?.key || ''] ?? 0;
        const secondaryVal = params[p0?.key || ''] ?? 0;
        const formattedPrimary = Number(primaryVal.toFixed(out0?.precision ?? 2));
        return {
          primaryLabel: out0?.label || 'Keluaran',
          primaryValue: primaryVal,
          primaryUnit: out0?.unit || '',
          secondaryLabel: p0?.label || 'Input',
          secondaryValue: secondaryVal,
          secondaryUnit: p0?.unit || '',
          microscopicStateLabel: `${activeMod.title}: ${out0?.label || 'Respons'} = ${formattedPrimary} ${out0?.unit || ''}`.trim(),
          microscopicDetail: `Mengamati pengaruh ${p0?.label || 'parameter'} terhadap ${out0?.label || 'sistem kebumian'}.`,
          accentColor: '#10b981',
        };
      })()}
      shutterFlash={shutterFlash}
      zenMode={zenMode}
      activeCameraPreset={activeCameraPreset}
      onSelectCameraPreset={setActiveCameraPreset}
      dualModeActive={isDualRealityMode}
      onToggleDualMode={() => setIsDualRealityMode((prev) => !prev)}
      dualViewport={
        isDualRealityMode
          ? (() => {
              const p0 = activeMod.parameters[0];
              const out0 = activeMod.outputs[0];
              const valA = p0 ? (params[p0.key] ?? p0.defaultValue) : 0;
              const valB = p0 ? (realityBParams[p0.key] ?? p0.defaultValue) : 0;
              const resA = out0 ? (outputs[out0.key] ?? 0) : 0;
              const resB = out0 ? (outputsB[out0.key] ?? 0) : 0;
              const deltaVal = resB - resA;
              return (
                <DualRealityLabViewport
                  domain="Kebumian"
                  moduleTitle={activeMod.title}
                  realityASummary={
                    p0 && out0
                      ? `${p0.label.split(' ')[0]}=${valA}${p0.unit} · ${out0.label.split(' ')[0]}=${resA.toFixed(1)}${out0.unit}`
                      : activeMod.title
                  }
                  realityBSummary={
                    p0 && out0
                      ? `${p0.label.split(' ')[0]}=${valB}${p0.unit} · ${out0.label.split(' ')[0]}=${resB.toFixed(1)}${out0.unit}`
                      : activeMod.title
                  }
                  deltaSummary={
                    out0
                      ? `Δ${out0.label.split(' ')[0]} = ${deltaVal >= 0 ? '+' : ''}${deltaVal.toFixed(1)} ${out0.unit}`
                      : undefined
                  }
                  onResetBToMatchA={() => setRealityBParams({ ...params })}
                  onRecordComparison={() => {
                    handleRecordSample(params, '[Komparasi A · Kontrol]');
                    handleRecordSample(realityBParams, '[Komparasi B · Uji Variabel]');
                  }}
                  onClose={() => setIsDualRealityMode(false)}
                  realityBControls={
                    p0 ? (
                      <div className="w-full max-w-md">
                        <PrecisionSlider
                          compact
                          syncToLiveFormula={false}
                          accentColor="amber"
                          label={`${p0.label} (B)`}
                          min={p0.min}
                          max={p0.max}
                          step={p0.step}
                          unit={p0.unit}
                          value={valB}
                          defaultValue={p0.defaultValue}
                          onChange={(nextVal) =>
                            setRealityBParams((prev) => ({ ...prev, [p0.key]: nextVal }))
                          }
                        />
                      </div>
                    ) : undefined
                  }
                  renderViewport={(side, syncProps) => (
                    <LabErrorBoundary domain="Kebumian" sceneName={`EarthScienceScene3D-${side}`}>
                      <Suspense
                        fallback={
                          <LabSceneFallback compact label={`Menyiapkan Realitas ${side}...`} />
                        }
                      >
                        <EarthScienceScene3D
                          moduleId={activeMod.id}
                          params={side === 'A' ? params : realityBParams}
                          outputs={side === 'A' ? outputs : outputsB}
                          cameraSyncPose={syncProps.cameraSyncPose}
                          onCameraSyncChange={syncProps.onCameraSyncChange}
                        />
                      </Suspense>
                    </LabErrorBoundary>
                  )}
                />
              );
            })()
          : undefined
      }
      canvas={
        <WebGLErrorBoundary domain="Kebumian">
          <Suspense fallback={<LabSceneFallback accentColor="emerald" />}>
            <EarthScienceScene3D
              moduleId={activeMod.id}
              params={params}
              outputs={outputs}
              snapshotCount={snapshotCount}
              onUpdateParam={(key, val) =>
                setParams((prev) => ({ ...prev, [key]: val }))
              }
              onCaptureSnapshot={(dataUrl) => {
                setShutterFlash(true);
                setTimeout(() => setShutterFlash(false), 240);
                const realParamsSummary = activeMod.parameters
                  .map((p) => `${p.label}: ${params[p.key] ?? p.defaultValue} ${p.unit}`.trim())
                  .join(' · ');
                onCapture3DSnapshot?.(
                  dataUrl,
                  activeMod.title,
                  realParamsSummary || activeMod.subCategory,
                  `${activeMod.outputs[0]?.label} = ${(outputs[activeMod.outputs[0]?.key] ?? 0).toFixed(activeMod.outputs[0]?.precision ?? 2)}`
                );
              }}
            />
          </Suspense>
        </WebGLErrorBoundary>
      }
      sidebar={sidebar}
    />
  );
};
