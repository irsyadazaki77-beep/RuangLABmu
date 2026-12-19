import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Bot, LineChart, PanelRightClose, Trash2 } from 'lucide-react';
import { DRAWER_RIGHT_VARIANTS, SPRING_LAYOUT_PILL, TAB_PANEL_VARIANTS } from '../../../styles/motionPresets';
import { LiveFormulaCard } from '../../telemetry/LiveFormulaCard';
import { TelemetryGauge } from '../../telemetry/TelemetryGauge';
import { LiveTimeSeriesChart } from '../../telemetry/LiveTimeSeriesChart';
import { labSound } from '../../../utils/soundEngine';
import type { ExperimentRecord } from '../../../utils/scienceEngine';
import type {
  OscilloscopeHudDescriptor,
  TelemetryMetricDescriptor,
} from '../StandardLabViewShell';

export interface SpatialTelemetryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  oscilloscope?: OscilloscopeHudDescriptor;
  telemetryMetrics: TelemetryMetricDescriptor[];
  moduleTitle: string;
  formulaEquation: string;
  domainLabel: string;
  recentRecords: ExperimentRecord[];
  recordsCount: number;
  onProceedToAnalysis?: () => void;
  onDeleteRecord?: (id: string) => void;
  onOpenDrLabMu: () => void;
}

export const SpatialTelemetryDrawer: React.FC<SpatialTelemetryDrawerProps> = ({
  isOpen,
  onClose,
  oscilloscope,
  telemetryMetrics,
  moduleTitle,
  formulaEquation,
  domainLabel,
  recentRecords,
  recordsCount,
  onProceedToAnalysis,
  onDeleteRecord,
  onOpenDrLabMu,
}) => {
  const [activeTab, setActiveTab] = useState<'metrics' | 'chart'>('metrics');
  const primaryMetric = telemetryMetrics[0];
  const secondaryMetric = telemetryMetrics[1];

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          key="spatial-telemetry-hud-panel"
          data-testid="spatial-telemetry-hud-panel"
          variants={DRAWER_RIGHT_VARIANTS}
          initial="closed"
          animate="open"
          exit="closed"
          aria-label="Panel Telemetri, Rumus Hidup & Grafik"
          className="hidden lg:flex flex-col absolute top-[64px] bottom-[var(--lab-dock-clearance,92px)] right-3 w-[248px] xl:w-[300px] 2xl:w-[316px] z-20 rounded-xl studio-hud-surface text-[var(--comfort-text)] overflow-hidden transition-[bottom] duration-200"
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--comfort-border)]/80 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--comfort-text)] min-w-0 truncate tracking-tight">
                <Activity className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
                <span className="truncate">Hasil Pengukuran</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Panel Hasil Pengukuran"
                title="Tutup Panel Hasil Pengukuran (])"
                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
              >
                <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-2xs text-[var(--comfort-text-muted)] leading-snug">
              Angka berubah otomatis mengikuti pengaturan alat.
            </p>
          </div>

          <div className="px-3.5 border-b border-[var(--comfort-border)] flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                setActiveTab('metrics');
              }}
              className={`relative py-2 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'metrics'
                  ? 'text-[var(--comfort-accent)]'
                  : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Angka &amp; Rumus</span>
              {activeTab === 'metrics' && (
                <motion.span
                  layoutId="telemetry-drawer-tab-underline"
                  transition={SPRING_LAYOUT_PILL}
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--comfort-accent)]"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                setActiveTab('chart');
              }}
              className={`relative py-2 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
                activeTab === 'chart'
                  ? 'text-[var(--comfort-accent)]'
                  : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
              }`}
            >
              <LineChart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Grafik &amp; Data ({recordsCount})</span>
              {activeTab === 'chart' && (
                <motion.span
                  layoutId="telemetry-drawer-tab-underline"
                  transition={SPRING_LAYOUT_PILL}
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--comfort-accent)]"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {activeTab === 'metrics' ? (
              <motion.div
                key="telemetry-tab-metrics"
                variants={TAB_PANEL_VARIANTS}
                initial="hidden"
                animate="visible"
                className="space-y-3"
              >
                {oscilloscope && (
                  <div className="pb-2.5 border-b border-[var(--comfort-border)]/70 text-xs text-[var(--comfort-text)] space-y-1">
                    <div className="font-mono text-2xs font-semibold text-[var(--comfort-accent)] leading-snug break-words">
                      {oscilloscope.microscopicStateLabel}
                    </div>
                    <p className="text-2xs text-[var(--comfort-text-muted)] leading-relaxed">
                      {oscilloscope.microscopicDetail}
                    </p>
                    {telemetryMetrics.length === 0 && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 font-mono text-2xs tabular-nums">
                        <span className="truncate text-[var(--comfort-text-muted)]">
                          {oscilloscope.primaryLabel}:{' '}
                          <strong className="text-[var(--comfort-text)]">
                            {Number.isFinite(oscilloscope.primaryValue)
                              ? oscilloscope.primaryValue.toFixed(2)
                              : '0.00'}
                          </strong>{' '}
                          {oscilloscope.primaryUnit}
                        </span>
                        <span className="truncate text-[var(--comfort-text-muted)]">
                          {oscilloscope.secondaryLabel}:{' '}
                          <strong className="text-[var(--comfort-accent)]">
                            {Number.isFinite(oscilloscope.secondaryValue)
                              ? oscilloscope.secondaryValue.toFixed(2)
                              : '0.00'}
                          </strong>{' '}
                          {oscilloscope.secondaryUnit}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {telemetryMetrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {telemetryMetrics.slice(0, 2).map((metric) => (
                      <TelemetryGauge
                        key={metric.id}
                        label={metric.label}
                        value={metric.value}
                        min={metric.min}
                        max={metric.max}
                        unit={metric.unit}
                        decimals={metric.precision ?? 2}
                      />
                    ))}
                  </div>
                )}

                <LiveFormulaCard
                  moduleTitle={moduleTitle}
                  formulaEquation={formulaEquation}
                  domainLabel={domainLabel}
                  telemetryMetrics={telemetryMetrics}
                />
              </motion.div>
            ) : (
              <motion.div
                key="telemetry-tab-chart"
                variants={TAB_PANEL_VARIANTS}
                initial="hidden"
                animate="visible"
                className="space-y-3"
              >
                <LiveTimeSeriesChart
                  primaryLabel={primaryMetric?.label}
                  primaryUnit={primaryMetric?.unit}
                  secondaryLabel={secondaryMetric?.label}
                  secondaryUnit={secondaryMetric?.unit}
                />

                {recentRecords.length > 0 ? (
                  <div className="space-y-1.5 text-xs pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-2xs font-semibold text-[var(--comfort-text-muted)] tabular-nums">
                        Data Tercatat ({recordsCount})
                      </span>
                      {onProceedToAnalysis && (
                        <button
                          type="button"
                          onClick={onProceedToAnalysis}
                          className="text-2xs font-semibold text-[var(--comfort-accent)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Grafik &amp; LKS →
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-[var(--comfort-border)]/70 rounded-lg border border-[var(--comfort-border)] max-h-44 overflow-y-auto">
                      {recentRecords.slice(0, 6).map((rec, idx) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[var(--comfort-surface)] font-mono text-2xs"
                        >
                          <span className="font-bold text-[var(--comfort-accent)] shrink-0 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className="truncate flex-1 text-[var(--comfort-text)]">
                            {rec.parametersSummary}
                          </span>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(rec.id)}
                              aria-label={`Hapus data percobaan ${idx + 1}`}
                              className="text-[var(--comfort-text-muted)] hover:text-[var(--comfort-danger)] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--comfort-border)] p-4 text-center text-2xs text-[var(--comfort-text-muted)]">
                    Belum ada data tercatat. Tekan <strong>Catat Data</strong> atau tombol <kbd className="font-mono font-bold">D</kbd>.
                  </div>
                )}
              </motion.div>
            )}

            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                onOpenDrLabMu();
              }}
              className="w-full py-1.5 px-3 rounded-lg text-[var(--comfort-text-muted)] hover:text-[var(--comfort-accent)] hover:bg-[var(--comfort-surface-subtle)] text-2xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tanya Dr. LabMu tentang hasil ini</span>
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
