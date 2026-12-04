import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Compass,
  Crosshair,
  Glasses,
  PlusCircle,
  Ruler,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { MetrologyToolMode, useUIStore } from '../../stores/useUIStore';
import { labSound } from '../../utils/soundEngine';
import { LAB_EVENTS, emitLabEvent } from '../../utils/labEventBus';

export interface SpatialMetrologyAndVrOverlayProps {
  moduleTitle: string;
  domainLabel: string;
  activeParamsSummary: string;
  onSaveMeasurementNote?: (noteText: string) => void;
}

const TOOL_LABELS: Record<Exclude<MetrologyToolMode, 'none'>, string> = {
  ruler: 'Mistar Kalibrasi Milimeter',
  protractor: 'Busur Derajat Optik',
  probe: 'Probe Telemetri Digital',
};

export const SpatialMetrologyAndVrOverlay: React.FC<SpatialMetrologyAndVrOverlayProps> = ({
  moduleTitle,
  domainLabel,
  activeParamsSummary,
  onSaveMeasurementNote,
}) => {
  const {
    activeMetrologyTool,
    setActiveMetrologyTool,
    vrStereoscopicMode,
    setVrStereoscopicMode,
  } = useUIStore(
    useShallow((s) => ({
      activeMetrologyTool: s.activeMetrologyTool,
      setActiveMetrologyTool: s.setActiveMetrologyTool,
      vrStereoscopicMode: s.vrStereoscopicMode,
      setVrStereoscopicMode: s.setVrStereoscopicMode,
    }))
  );

  // Interactive calibration state for Ruler (cm), Protractor (deg), and Stereoscopic IPD (mm)
  const [rulerLengthCm, setRulerLengthCm] = useState<number>(12.4);
  const [protractorAngleDeg, setProtractorAngleDeg] = useState<number>(45.0);
  const [ipdMm, setIpdMm] = useState<number>(64);
  const [copiedMeasurement, setCopiedMeasurement] = useState<boolean>(false);
  const [recordedMeasurement, setRecordedMeasurement] = useState<boolean>(false);

  const rulerMetrics = useMemo(() => {
    const nstCm = 0.1; // 1 mm = 0.1 cm
    const halfNstCm = 0.05;
    const relUncertaintyPct = (halfNstCm / Math.max(0.1, rulerLengthCm)) * 100;
    return {
      cm: rulerLengthCm.toFixed(2),
      mm: (rulerLengthCm * 10).toFixed(1),
      nstCm: nstCm.toFixed(2),
      halfNstCm: halfNstCm.toFixed(2),
      relPct: relUncertaintyPct.toFixed(2),
    };
  }, [rulerLengthCm]);

  const protractorMetrics = useMemo(() => {
    const halfNstDeg = 0.5;
    const rad = (protractorAngleDeg * Math.PI) / 180;
    return {
      deg: protractorAngleDeg.toFixed(1),
      halfNstDeg: halfNstDeg.toFixed(1),
      rad: rad.toFixed(3),
      sinVal: Math.sin(rad).toFixed(3),
      cosVal: Math.cos(rad).toFixed(3),
    };
  }, [protractorAngleDeg]);

  const buildMeasurementSummary = () => {
    if (activeMetrologyTool === 'ruler') {
      return `[Metrologi 3D · ${moduleTitle}] Pengukuran Mistar: L = (${rulerMetrics.cm} ± ${rulerMetrics.halfNstCm}) cm (${rulerMetrics.mm} mm, NST = 1 mm, KR = ${rulerMetrics.relPct}%).`;
    }
    if (activeMetrologyTool === 'protractor') {
      return `[Metrologi 3D · ${moduleTitle}] Pengukuran Busur Optik: θ = (${protractorMetrics.deg}° ± ${protractorMetrics.halfNstDeg}°) = ${protractorMetrics.rad} rad (sin θ = ${protractorMetrics.sinVal}, cos θ = ${protractorMetrics.cosVal}).`;
    }
    if (activeMetrologyTool === 'probe') {
      return `[Metrologi 3D · ${moduleTitle}] Pembacaan Probe Digital (${domainLabel}): ${activeParamsSummary || 'Terukur stabil pada titik fokus'}.`;
    }
    return '';
  };

  const handleSaveToNotes = () => {
    if (!onSaveMeasurementNote) return;
    labSound.playSuccessChime();
    const summary = buildMeasurementSummary();
    if (summary) {
      onSaveMeasurementNote(summary);
      setCopiedMeasurement(true);
      window.setTimeout(() => setCopiedMeasurement(false), 2200);
    }
  };

  const handleRecordTrialWithMetrology = () => {
    labSound.playRecordSuccess();
    emitLabEvent(LAB_EVENTS.RECORD_TRIAL, { source: 'dock', timestamp: Date.now() });
    const summary = buildMeasurementSummary();
    if (summary && onSaveMeasurementNote) {
      onSaveMeasurementNote(summary);
    }
    setRecordedMeasurement(true);
    window.setTimeout(() => setRecordedMeasurement(false), 1800);
  };

  if (activeMetrologyTool === 'none' && !vrStereoscopicMode) {
    return null;
  }

  return (
    <div
      data-testid="spatial-metrology-vr-layer"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none"
    >
      {/* 0. Subtle Central 3D Optical Metrology Reticle when an instrument is active */}
      {activeMetrologyTool !== 'none' && !vrStereoscopicMode && (
        <div
          data-testid="metrology-optical-reticle"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="relative w-36 h-36 flex items-center justify-center opacity-75">
            <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <line x1="10" y1="60" x2="48" y2="60" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="72" y1="60" x2="110" y2="60" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="60" y1="10" x2="60" y2="48" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="60" y1="72" x2="60" y2="110" stroke="#38bdf8" strokeWidth="1.2" />
              {activeMetrologyTool === 'protractor' && (
                <line
                  x1="60"
                  y1="60"
                  x2={60 + 42 * Math.cos((-protractorAngleDeg * Math.PI) / 180)}
                  y2={60 + 42 * Math.sin((-protractorAngleDeg * Math.PI) / 180)}
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                />
              )}
              <circle cx="60" cy="60" r="2.5" fill="#38bdf8" />
            </svg>
            <span className="absolute -bottom-5 px-2 py-0.5 rounded studio-hud-surface text-[var(--comfort-hud-text)] font-mono text-2xs tabular-nums border border-[var(--comfort-hud-border)] shadow-xs whitespace-nowrap">
              {activeMetrologyTool === 'ruler'
                ? `${rulerMetrics.cm} ± ${rulerMetrics.halfNstCm} cm`
                : activeMetrologyTool === 'protractor'
                ? `${protractorMetrics.deg}° ± ${protractorMetrics.halfNstDeg}°`
                : `Probe ±0.01`}
            </span>
          </div>
        </div>
      )}

      {/* 1. Stereoscopic VR / Google Cardboard Split-View Optical Frame */}
      {vrStereoscopicMode && (
        <div
          data-testid="vr-stereoscopic-overlay"
          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
        >
          {/* Central Stereoscopic septum & Left/Right Optical Reticles */}
          <div className="absolute inset-0 flex">
            <div className="flex-1 border-r-2 border-sky-400/60 relative flex items-center justify-center">
              <div className="w-10 h-10 rounded-full border border-sky-400/45 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-sky-400/80" />
              </div>
              <span className="absolute top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded studio-hud-surface text-[var(--comfort-hud-text)] font-mono text-2xs tabular-nums border border-[var(--comfort-hud-border)]">
                LENSA KIRI (L) · IPD {ipdMm} mm
              </span>
            </div>
            <div className="flex-1 border-l-2 border-sky-400/60 relative flex items-center justify-center">
              <div className="w-10 h-10 rounded-full border border-sky-400/45 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-sky-400/80" />
              </div>
              <span className="absolute top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded studio-hud-surface text-[var(--comfort-hud-text)] font-mono text-2xs tabular-nums border border-[var(--comfort-hud-border)]">
                LENSA KANAN (R) · WebXR Stereo
              </span>
            </div>
          </div>

          {/* Compact Top-Center VR Control Pill */}
          <div className="pointer-events-auto mx-auto mt-14 px-3.5 py-1.5 rounded-xl studio-hud-surface border border-[var(--comfort-hud-border)] text-[var(--comfort-hud-text)] shadow-xl flex flex-wrap items-center gap-3 text-xs z-30">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--comfort-accent)]">
              <Glasses className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mode Stereoskopik VR / Cardboard</span>
            </span>
            <label className="inline-flex items-center gap-1.5 text-2xs font-mono text-[var(--comfort-hud-muted)] tabular-nums">
              <span>IPD:</span>
              <input
                type="range"
                min={56}
                max={72}
                step={1}
                value={ipdMm}
                onChange={(e) => setIpdMm(Number(e.target.value))}
                aria-label="Jarak Antar-Pupil (IPD) VR dalam milimeter"
                className="w-16 h-1 accent-[var(--comfort-accent)] cursor-ew-resize"
              />
              <span className="text-[var(--comfort-hud-text)] font-semibold">{ipdMm}mm</span>
            </label>
            <button
              type="button"
              data-testid="exit-vr-stereoscopic-btn"
              onClick={() => {
                labSound.playClick();
                setVrStereoscopicMode(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-semibold text-2xs cursor-pointer transition-colors"
            >
              Keluar VR (V)
            </button>
          </div>
        </div>
      )}

      {/* 2. Interactive 3D Metrology Instrument Overlay (Ruler / Protractor / Digital Probe) */}
      {activeMetrologyTool !== 'none' && (
        <div
          data-testid={`metrology-overlay-${activeMetrologyTool}`}
          className="pointer-events-auto absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[min(560px,calc(100vw-24px))] rounded-xl studio-hud-surface border border-[var(--comfort-hud-border)] text-[var(--comfort-hud-text)] shadow-xl p-3 space-y-2.5"
        >
          {/* Instrument Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--comfort-hud-border)] pb-2">
            <div className="flex items-center gap-2">
              {activeMetrologyTool === 'ruler' && (
                <Ruler className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
              )}
              {activeMetrologyTool === 'protractor' && (
                <Compass className="w-4 h-4 text-[var(--comfort-warning)] shrink-0" aria-hidden="true" />
              )}
              {activeMetrologyTool === 'probe' && (
                <Crosshair className="w-4 h-4 text-[var(--comfort-success)] shrink-0" aria-hidden="true" />
              )}
              <span className="text-xs font-bold tracking-tight">
                {TOOL_LABELS[activeMetrologyTool]}
              </span>
              <span aria-hidden="true" className="text-[var(--comfort-hud-muted)]">·</span>
              <span className="text-2xs font-mono text-[var(--comfort-accent)] tabular-nums font-semibold">
                Ralat Tipe B (±½ NST)
              </span>
            </div>

            <div className="flex items-center gap-1">
              {(['ruler', 'protractor', 'probe'] as const).map((tool) => (
                <button
                  key={tool}
                  type="button"
                  data-testid={`metrology-switch-${tool}-btn`}
                  onClick={() => {
                    labSound.playClick();
                    setActiveMetrologyTool(tool);
                  }}
                  className={`px-2 py-1 rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                    activeMetrologyTool === tool
                      ? 'comfort-tab-active'
                      : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
                  }`}
                >
                  {tool === 'ruler' ? 'Mistar' : tool === 'protractor' ? 'Busur' : 'Probe'}
                </button>
              ))}
              <button
                type="button"
                data-testid="metrology-close-btn"
                onClick={() => {
                  labSound.playClick();
                  setActiveMetrologyTool('none');
                }}
                aria-label="Tutup Instrumen Ukur 3D"
                className="p-1 rounded-md text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Mode A: Calibrated Millimeter Ruler */}
          {activeMetrologyTool === 'ruler' && (
            <div className="space-y-2">
              {/* SVG Millimeter Scale Visual */}
              <div className="w-full h-9 rounded-lg bg-slate-900 border border-slate-700 px-2 flex items-center">
                <svg
                  viewBox="0 0 300 28"
                  className="w-full h-7 overflow-visible"
                  aria-label="Skala Mistar Milimeter"
                >
                  <line x1="6" y1="22" x2="294" y2="22" stroke="#38bdf8" strokeWidth="1.5" />
                  {Array.from({ length: 31 }).map((_, idx) => {
                    const x = 6 + idx * 9.6;
                    const isMajor = idx % 5 === 0;
                    return (
                      <g key={idx}>
                        <line
                          x1={x}
                          y1={isMajor ? 7 : 14}
                          x2={x}
                          y2={22}
                          stroke={isMajor ? '#7dd3fc' : '#64748b'}
                          strokeWidth={isMajor ? '1.4' : '0.9'}
                        />
                        {isMajor && (
                          <text
                            x={x}
                            y={6}
                            textAnchor="middle"
                            fill="#bae6fd"
                            fontSize="6.5"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {idx}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  {/* Active Marker */}
                  <circle
                    cx={6 + Math.min(30, Math.max(0, rulerLengthCm)) * 9.6}
                    cy={22}
                    r={3.8}
                    fill="#f59e0b"
                  />
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-2xs font-mono tabular-nums">
                <label className="flex items-center gap-2 flex-1 min-w-[180px]">
                  <span className="text-[var(--comfort-hud-muted)]">Rentang Ukur:</span>
                  <input
                    type="range"
                    min={0.5}
                    max={30.0}
                    step={0.1}
                    value={rulerLengthCm}
                    onChange={(e) => setRulerLengthCm(Number(e.target.value))}
                    aria-label="Geser Panjang Mistar 3D (cm)"
                    className="flex-1 h-1.5 accent-[var(--comfort-accent)] cursor-ew-resize"
                  />
                </label>
                <div className="text-[var(--comfort-accent)] font-bold">
                  L = ({rulerMetrics.cm} ± {rulerMetrics.halfNstCm}) cm · KR = {rulerMetrics.relPct}%
                </div>
              </div>
            </div>
          )}

          {/* Mode B: Optical Protractor */}
          {activeMetrologyTool === 'protractor' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3 text-2xs font-mono tabular-nums">
                <label className="flex items-center gap-2 flex-1 min-w-[180px]">
                  <span className="text-[var(--comfort-hud-muted)]">Sudut Optik (θ):</span>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    step={0.5}
                    value={protractorAngleDeg}
                    onChange={(e) => setProtractorAngleDeg(Number(e.target.value))}
                    aria-label="Geser Sudut Busur Derajat 3D"
                    className="flex-1 h-1.5 accent-[var(--comfort-warning)] cursor-ew-resize"
                  />
                </label>
                <div className="text-[var(--comfort-warning)] font-bold">
                  θ = ({protractorMetrics.deg}° ± {protractorMetrics.halfNstDeg}°) · {protractorMetrics.rad} rad
                </div>
              </div>
              <div className="flex items-center justify-between text-2xs font-mono text-[var(--comfort-hud-muted)] tabular-nums bg-[var(--comfort-surface-subtle)] px-2.5 py-1.5 rounded-lg border border-[var(--comfort-hud-border)]">
                <span>NST Busur = 1.0°</span>
                <span>sin(θ) = {protractorMetrics.sinVal}</span>
                <span>cos(θ) = {protractorMetrics.cosVal}</span>
              </div>
            </div>
          )}

          {/* Mode C: Digital Telemetry Probe */}
          {activeMetrologyTool === 'probe' && (
            <div className="space-y-1.5 text-2xs font-mono tabular-nums bg-[var(--comfort-surface-subtle)] p-2.5 rounded-lg border border-[var(--comfort-hud-border)]">
              <div className="flex items-center justify-between text-[var(--comfort-success)] font-bold">
                <span>Sensor Probe Digital Aktif · {domainLabel}</span>
                <span>Resolusi ±0.01 unit</span>
              </div>
              <div className="text-[var(--comfort-hud-text)] truncate">
                Parameter Terukur: {activeParamsSummary || 'Aparatus pada kondisi kesetimbangan awal'}
              </div>
            </div>
          )}

          {/* Action Footer: Record Trial Directly or Save Metrology Reading to Lab Notes */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--comfort-hud-border)] text-2xs">
            <span className="text-[var(--comfort-hud-muted)]">
              Tekan <kbd className="font-mono font-semibold text-[var(--comfort-hud-text)]">I</kbd> ganti alat ·{' '}
              <kbd className="font-mono font-semibold text-[var(--comfort-hud-text)]">V</kbd> mode VR
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="metrology-record-trial-btn"
                onClick={handleRecordTrialWithMetrology}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--comfort-success)] text-white font-semibold cursor-pointer transition-opacity hover:opacity-90"
              >
                {recordedMeasurement ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Titik Data Tercatat</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ukur &amp; Catat Data</span>
                  </>
                )}
              </button>
              {onSaveMeasurementNote && (
                <button
                  type="button"
                  data-testid="metrology-save-note-btn"
                  onClick={handleSaveToNotes}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg comfort-btn-primary font-semibold cursor-pointer transition-colors"
                >
                  {copiedMeasurement ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tersimpan</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Simpan Catatan</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
