import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cpu, Globe, HardDrive, RefreshCw, Wifi, X, Zap } from 'lucide-react';
import { MODAL_POPOVER_VARIANTS } from '../../../styles/motionPresets';
import { labSound } from '../../../utils/soundEngine';
import { useUIStore } from '../../../stores/useUIStore';
import { flushOfflineOutbox } from '../../../utils/offlineOutbox';

export type ConnectivityMode = 'online-cloud' | 'lan-hotspot' | 'offline-standalone';

export interface ConnectivityPopoverProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  connectivityMode: ConnectivityMode;
  hostname: string;
  wsConnected: boolean;
  isOnline: boolean;
  outboxStatus: {
    syncStatus: string;
    pendingCount: number;
    label: string;
  };
}

export const ConnectivityPopover: React.FC<ConnectivityPopoverProps> = ({
  isOpen,
  onToggle,
  onClose,
  connectivityMode,
  hostname,
  wsConnected,
  isOnline,
  outboxStatus,
}) => {
  const livePerfStats = useUIStore((s) => s.livePerfStats);
  const liteDeviceMode = useUIStore((s) => s.liteDeviceMode);
  const toggleLiteDeviceMode = useUIStore((s) => s.toggleLiteDeviceMode);
  const [isManualFlushing, setIsManualFlushing] = useState(false);

  const statusLabel =
    connectivityMode === 'online-cloud'
      ? 'Online'
      : connectivityMode === 'lan-hotspot'
      ? 'LAN Kelas'
      : 'Luring';

  const statusToneClass =
    connectivityMode === 'online-cloud'
      ? 'text-[var(--comfort-success)]'
      : connectivityMode === 'lan-hotspot'
      ? 'text-[var(--comfort-accent)]'
      : 'text-[var(--comfort-warning)]';

  const dotClass =
    connectivityMode === 'online-cloud'
      ? 'bg-[var(--comfort-success)]'
      : connectivityMode === 'lan-hotspot'
      ? 'bg-[var(--comfort-accent)]'
      : 'bg-[var(--comfort-warning)]';

  const handleManualFlush = async () => {
    if (isManualFlushing) return;
    labSound.playClick();
    setIsManualFlushing(true);
    try {
      await flushOfflineOutbox({ force: true });
    } finally {
      setIsManualFlushing(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="tri-state-connectivity-badge"
        onClick={() => {
          labSound.playClick();
          onToggle();
        }}
        aria-expanded={isOpen}
        aria-label={`Status Konektivitas: ${statusLabel}`}
        title={`${statusLabel} · ${outboxStatus.label}`}
        className={`h-8 min-w-[32px] px-1.5 sm:px-2 flex items-center justify-center gap-1.5 rounded-lg hover:bg-[var(--comfort-surface-subtle)] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${statusToneClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
        <span className="hidden sm:inline font-medium text-[var(--comfort-text-muted)]">{statusLabel}</span>
        <span
          data-testid="outbox-sync-status-label"
          className={
            outboxStatus.syncStatus === 'syncing' || outboxStatus.pendingCount > 0 || !isOnline
              ? 'hidden sm:inline text-2xs text-[var(--comfort-warning)] tabular-nums'
              : 'sr-only'
          }
        >
          · {outboxStatus.label}
        </span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <motion.div
              variants={MODAL_POPOVER_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              data-testid="connectivity-status-tooltip"
              className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl bg-[var(--comfort-surface)] text-[var(--comfort-text)] border border-[var(--comfort-border)] shadow-xl p-4 z-50 text-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[var(--comfort-border)] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      connectivityMode === 'online-cloud'
                        ? 'bg-[var(--comfort-success-soft)] text-[var(--comfort-success)]'
                        : connectivityMode === 'lan-hotspot'
                        ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)]'
                        : 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)]'
                    }`}
                  >
                    {connectivityMode === 'online-cloud' && <Globe className="w-4 h-4" />}
                    {connectivityMode === 'lan-hotspot' && <Wifi className="w-4 h-4" />}
                    {connectivityMode === 'offline-standalone' && <HardDrive className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="font-semibold text-xs">
                      {connectivityMode === 'online-cloud'
                        ? 'Mode Online 3T Siap'
                        : connectivityMode === 'lan-hotspot'
                        ? 'Mode LAN Kelas (Tanpa Kuota)'
                        : 'Mode Luring Mandiri'}
                    </div>
                    <div className="text-2xs text-[var(--comfort-text-muted)] font-mono tabular-nums">
                      {hostname || 'localhost'} · {wsConnected ? 'Sync Aktif' : 'Cache Lokal'} · {outboxStatus.label}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Detail Konektivitas"
                  className="text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] p-1 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[var(--comfort-text-muted)]">
                {connectivityMode === 'lan-hotspot'
                  ? 'Terhubung ke server laptop Guru via Wi-Fi lokal kelas tanpa kuota internet. Data & nilai tersinkron ke Buku Nilai Guru.'
                  : connectivityMode === 'online-cloud'
                  ? 'Koneksi jaringan aktif. Modul simulasi tetap dicache otomatis di perangkat (PWA) untuk ketahanan sinyal 3T.'
                  : 'Berjalan 100% di memori lokal perangkat (PWA + Offline Dr. LabMu). Seluruh data pengamatan dan LKS aman tersimpan lokal.'}
              </p>

              {/* 3T Device & Outbox Diagnostics */}
              <div
                data-testid="connectivity-3t-diagnostics"
                className="rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between text-2xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--comfort-text)]">
                    <Cpu className="w-3.5 h-3.5 text-[var(--comfort-accent)]" />
                    Diagnostik Perangkat 3T
                  </span>
                  <span className="font-mono tabular-nums text-[var(--comfort-text-muted)]">
                    {livePerfStats.fps} FPS · Tier:{' '}
                    <strong className="text-[var(--comfort-text)] uppercase">
                      {livePerfStats.qualityTier}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--comfort-border)]">
                  <button
                    type="button"
                    data-testid="popover-toggle-lite-3t-btn"
                    onClick={() => {
                      labSound.playClick();
                      toggleLiteDeviceMode();
                    }}
                    className={`flex-1 px-2.5 py-1.5 rounded-md text-2xs font-semibold inline-flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                      liteDeviceMode
                        ? 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)] border-[var(--comfort-warning)]'
                        : 'bg-[var(--comfort-surface)] text-[var(--comfort-text)] border-[var(--comfort-border)] hover:border-[var(--comfort-accent)]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    {liteDeviceMode ? 'Mode Hemat 3T: AKTIF' : 'Aktifkan Hemat 3T'}
                  </button>

                  {outboxStatus.pendingCount > 0 && (
                    <button
                      type="button"
                      data-testid="popover-manual-outbox-flush-btn"
                      disabled={!isOnline || isManualFlushing}
                      onClick={() => {
                        void handleManualFlush();
                      }}
                      className="px-2.5 py-1.5 rounded-md text-2xs font-semibold inline-flex items-center gap-1 bg-[var(--comfort-accent)] text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isManualFlushing ? 'animate-spin' : ''}`} />
                      Sinkronkan ({outboxStatus.pendingCount})
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
