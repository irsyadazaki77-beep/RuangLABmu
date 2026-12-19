import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Columns2,
  Copy,
  Cpu,
  Hand,
  HelpCircle,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import { MODAL_POPOVER_VARIANTS, SPRING_TACTILE } from '../../../styles/motionPresets';
import { labSound } from '../../../utils/soundEngine';
import { useUIStore } from '../../../stores/useUIStore';
import type { ComfortThemeMode } from '../../ui/VisualComfortToolbar';

export interface SpatialHudTopBarProps {
  domainLabel: string;
  moduleTitle: string;
  activeRoomId: string | null;
  copiedPin: boolean;
  onCopyRoomPin: () => void;
  onRequestExitToLobby: () => void;
  onBackToPreLab?: () => void;
  isOnline: boolean;
  wsConnected: boolean;
  outboxSyncStatus: string;
  outboxPendingCount: number;
  outboxLabel: string;
  liteDeviceMode: boolean;
  onToggleLiteDeviceMode: () => void;
  fps: number;
  qualityTier: string;
  qualityMode: 'auto' | '3t-saver' | 'high';
  onChangeQualityMode: (mode: 'auto' | '3t-saver' | 'high') => void;
  prefer2DFallback: boolean;
  onToggle2DFallback: () => void;
  dualModeActive: boolean;
  onToggleDualMode?: () => void;
  isLeftVisible: boolean;
  onToggleLeftDrawer: () => void;
  isRightVisible: boolean;
  onToggleRightDrawer: () => void;
  zenMode: boolean;
  onToggleFocus3D: () => void;
  sonificationEnabled?: boolean;
  onToggleSonification?: () => void;
  onOpenDrLabMu: () => void;
  recordsCount?: number;
  onProceedToAnalysis?: () => void;
  onOpenHelpGuide?: () => void;
  isStudentRole?: boolean;
  isHelpRequested?: boolean;
  activeHelpReason?: string | null;
  onRequestTeacherHelp?: (reason: string) => void;
  onResolveTeacherHelp?: () => void;
}

const QUICK_HELP_REASONS: ReadonlyArray<string> = [
  'Bingung kalibrasi alat atau variabel 3D',
  'Data pengamatan dan regresi melenceng',
  'Perlu arahan langkah pengerjaan LKS',
];

export const SpatialHudTopBar: React.FC<SpatialHudTopBarProps> = ({
  domainLabel,
  moduleTitle,
  activeRoomId,
  copiedPin,
  onCopyRoomPin,
  onRequestExitToLobby,
  onBackToPreLab,
  isOnline,
  wsConnected,
  outboxSyncStatus,
  outboxPendingCount,
  outboxLabel,
  liteDeviceMode,
  onToggleLiteDeviceMode,
  fps,
  qualityTier,
  qualityMode,
  onChangeQualityMode,
  prefer2DFallback,
  onToggle2DFallback,
  dualModeActive,
  onToggleDualMode,
  isLeftVisible,
  onToggleLeftDrawer,
  isRightVisible,
  onToggleRightDrawer,
  zenMode,
  onToggleFocus3D,
  sonificationEnabled = false,
  onToggleSonification,
  onOpenDrLabMu,
  recordsCount = 0,
  onProceedToAnalysis,
  onOpenHelpGuide,
  isStudentRole = true,
  isHelpRequested = false,
  activeHelpReason = null,
  onRequestTeacherHelp,
  onResolveTeacherHelp,
}) => {
  const [displayPopoverOpen, setDisplayPopoverOpen] = useState(false);
  const [helpPopoverOpen, setHelpPopoverOpen] = useState(false);
  const [customHelpReason, setCustomHelpReason] = useState('');
  const comfortTheme = useUIStore((s) => s.comfortPrefs.theme);
  const setComfortPrefs = useUIStore((s) => s.setComfortPrefs);
  const displayPopoverRef = useRef<HTMLDivElement>(null);
  const helpPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!displayPopoverOpen && !helpPopoverOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        displayPopoverOpen &&
        displayPopoverRef.current &&
        !displayPopoverRef.current.contains(e.target as Node)
      ) {
        setDisplayPopoverOpen(false);
      }
      if (
        helpPopoverOpen &&
        helpPopoverRef.current &&
        !helpPopoverRef.current.contains(e.target as Node)
      ) {
        setHelpPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDisplayPopoverOpen(false);
        setHelpPopoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [displayPopoverOpen, helpPopoverOpen]);

  const hasCustomDisplayActive =
    liteDeviceMode || prefer2DFallback || dualModeActive || sonificationEnabled;

  return (
    <div
      data-testid="spatial-hud-top-bar"
      className="absolute top-2.5 left-2.5 right-2.5 sm:left-3 sm:right-3 z-30 flex items-center justify-between gap-2 rounded-xl studio-hud-surface px-2.5 sm:px-3 py-1.5"
    >
      {/* Left: Plain Navigation Breadcrumb + Stage 2 Indicator */}
      <nav
        aria-label="Breadcrumb Ruang Praktikum"
        className="flex items-center gap-1.5 text-xs min-w-0 flex-1"
      >
        {onBackToPreLab && (
          <button
            type="button"
            onClick={() => {
              labSound.playClick();
              onBackToPreLab();
            }}
            title="Kembali ke Tahap 1: Persiapan & Keselamatan"
            aria-label="Kembali ke Tahap 1 Persiapan"
            className="h-8 px-2 rounded-lg flex items-center gap-1 hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline font-medium">Persiapan</span>
          </button>
        )}
        <button
          type="button"
          onClick={onRequestExitToLobby}
          aria-label="Kembali ke Beranda Laboratorium"
          className="min-h-[32px] px-1.5 font-medium text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-accent)] transition-colors cursor-pointer shrink-0 rounded whitespace-nowrap inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
        >
          Beranda
        </button>
        <span className="text-[var(--comfort-hud-muted)] opacity-35 shrink-0" aria-hidden="true">/</span>
        <span className="hidden 2xl:inline font-mono text-2xs font-semibold text-[var(--comfort-accent)] shrink-0 whitespace-nowrap tabular-nums">
          Tahap 2/4
        </span>
        <span className="hidden 2xl:inline text-[var(--comfort-hud-muted)] opacity-35 shrink-0" aria-hidden="true">·</span>
        <span
          title={moduleTitle}
          className="font-semibold text-[var(--comfort-hud-text)] truncate min-w-0 max-w-[130px] sm:max-w-[210px] xl:max-w-[300px]"
        >
          {moduleTitle}
        </span>
        <span className="sr-only">{domainLabel}</span>
      </nav>

      {/* Right: Clear Plain Controls */}
      <div className="flex items-center gap-1 shrink-0">
        {activeRoomId && (
          <button
            type="button"
            onClick={onCopyRoomPin}
            title="Salin PIN Room Kolaborasi"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--comfort-success-soft)] text-[var(--comfort-success)] font-mono text-2xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>PIN: {activeRoomId}</span>
            {copiedPin ? (
              <Check className="w-3 h-3" />
            ) : (
              <Copy className="w-3 h-3 opacity-80" />
            )}
          </button>
        )}

        {/* Quiet sync status (only visibly rendered when offline or syncing pending items) */}
        <span
          data-testid="hud-3t-connection-pill"
          className={`inline-flex items-center gap-1 text-2xs font-medium whitespace-nowrap shrink-0 ${
            !isOnline || outboxPendingCount > 0 || outboxSyncStatus === 'syncing'
              ? 'px-1.5 py-1 text-[var(--comfort-warning)]'
              : 'sr-only'
          }`}
          title={
            isOnline
              ? wsConnected
                ? `Sinkronisasi Real-Time Aktif · ${outboxLabel}`
                : `Online (PWA 3T Siap) · ${outboxLabel}`
              : `Mode Luring 3T Aktif · ${outboxLabel}`
          }
        >
          {!isOnline && <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span
            data-testid="hud-3t-sync-status-label"
            className={
              !isOnline || outboxPendingCount > 0 || outboxSyncStatus === 'syncing'
                ? 'hidden md:inline'
                : 'sr-only'
            }
          >
            {outboxLabel}
          </span>
        </span>

        {/* Drawer Toggles (Desktop) */}
        <button
          type="button"
          onClick={onToggleLeftDrawer}
          aria-label="Buka atau Tutup Panel Atur Alat ([)"
          aria-pressed={isLeftVisible}
          title="Buka/Tutup Panel Atur Alat & Variabel ([)"
          className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            isLeftVisible
              ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold'
              : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          {isLeftVisible ? (
            <PanelLeftClose className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <PanelLeftOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Atur Alat</span>
        </button>

        <button
          type="button"
          onClick={onToggleRightDrawer}
          aria-label="Buka atau Tutup Panel Hasil Ukur (])"
          aria-pressed={isRightVisible}
          title="Buka/Tutup Panel Hasil Pengukuran & Rumus (])"
          className={`hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            isRightVisible
              ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold'
              : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          {isRightVisible ? (
            <PanelRightClose className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Hasil Ukur</span>
        </button>

        {/* Focus 3D Icon Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          transition={SPRING_TACTILE}
          onClick={onToggleFocus3D}
          data-testid="focus-3d-toggle-btn"
          aria-pressed={zenMode}
          aria-label={zenMode ? 'Keluar Focus 3D' : 'Mode Focus 3D Penuh'}
          title={zenMode ? 'Keluar Focus 3D' : 'Focus 3D Penuh (Sembunyikan Panel)'}
          className={`inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            zenMode
              ? 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)] font-semibold'
              : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          {zenMode ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar Focus</span>
            </>
          ) : (
            <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
        </motion.button>

        {/* Unified Display, Quality, Audio & A/B Settings Popover */}
        <div ref={displayPopoverRef} className="relative shrink-0">
          <button
            type="button"
            data-testid="hud-display-settings-btn"
            onClick={() => {
              labSound.playClick();
              setDisplayPopoverOpen((prev) => !prev);
            }}
            aria-expanded={displayPopoverOpen}
            aria-label="Pengaturan Tampilan 3D & Mode 3T"
            title="Tampilan 3D, Kualitas, Audio & Mode A/B"
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
              displayPopoverOpen || hasCustomDisplayActive
                ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] font-semibold'
                : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Tampilan</span>
          </button>

          <AnimatePresence>
            {displayPopoverOpen && (
              <motion.div
                key="hud-display-popover"
                variants={MODAL_POPOVER_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute right-0 mt-2 w-64 rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-elevated)] text-[var(--comfort-text)] shadow-xl p-3.5 space-y-3 z-40"
              >
              <div className="flex items-center justify-between text-xs font-semibold border-b border-[var(--comfort-border)] pb-2">
                <span>Tampilan &amp; Performa</span>
                <span
                  data-testid="hud-fps-quality-badge"
                  className="font-mono text-2xs text-[var(--comfort-text-muted)] tabular-nums"
                >
                  {Math.round(fps)} FPS · {qualityTier}
                </span>
              </div>

              <div className="space-y-1">
                <label className="block text-2xs font-medium text-[var(--comfort-text-muted)]">
                  Tema Kenyamanan Mata
                </label>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)]">
                  {(
                    [
                      { id: 'light', label: 'Terang' },
                      { id: 'sepia', label: 'Sepia' },
                      { id: 'dark', label: 'Gelap' },
                    ] as Array<{ id: ComfortThemeMode; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`hud-theme-btn-${item.id}`}
                      aria-pressed={comfortTheme === item.id}
                      onClick={() => {
                        labSound.playClick();
                        setComfortPrefs({ theme: item.id });
                      }}
                      className={`min-h-[30px] rounded-md text-2xs font-semibold cursor-pointer transition-colors ${
                        comfortTheme === item.id
                          ? 'comfort-tab-active'
                          : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-2xs font-medium text-[var(--comfort-text-muted)]">
                  Kualitas Grafis 3D
                </label>
                <select
                  data-testid="hud-quality-mode-select"
                  aria-label="Pilih Kualitas Grafis 3D"
                  value={qualityMode}
                  onChange={(e) => {
                    labSound.playClick();
                    onChangeQualityMode(e.target.value as 'auto' | '3t-saver' | 'high');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-xs font-medium text-[var(--comfort-text)]"
                >
                  <option value="auto">Otomatis</option>
                  <option value="3t-saver">Hemat Baterai 3T</option>
                  <option value="high">Tinggi</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="hud-lite-mode-toggle-btn"
                  aria-pressed={liteDeviceMode}
                  onClick={() => {
                    labSound.playClick(liteDeviceMode ? 680 : 520);
                    onToggleLiteDeviceMode();
                  }}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg border text-2xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1 transition-colors ${
                    liteDeviceMode
                      ? 'comfort-accent-soft'
                      : 'bg-[var(--comfort-surface-subtle)] border-transparent text-[var(--comfort-text)] hover:border-[var(--comfort-border)]'
                  }`}
                >
                  {liteDeviceMode ? (
                    <Zap className="w-3 h-3 text-[var(--comfort-warning)] shrink-0" />
                  ) : (
                    <Cpu className="w-3 h-3 shrink-0 opacity-70" />
                  )}
                  <span>{liteDeviceMode ? 'Lite: ON' : 'Mode Lite'}</span>
                </button>

                <button
                  type="button"
                  data-testid="hud-2d-fallback-toggle-btn"
                  aria-pressed={prefer2DFallback}
                  onClick={() => {
                    labSound.playClick();
                    onToggle2DFallback();
                  }}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg border text-2xs font-semibold cursor-pointer transition-colors ${
                    prefer2DFallback
                      ? 'comfort-accent-soft'
                      : 'bg-[var(--comfort-surface-subtle)] border-transparent text-[var(--comfort-text)] hover:border-[var(--comfort-border)]'
                  }`}
                >
                  {prefer2DFallback ? 'Kembali 3D' : 'Mode 2D'}
                </button>
              </div>

              {(onToggleSonification || onToggleDualMode) && (
                <div className="pt-2 border-t border-[var(--comfort-border)] space-y-1.5">
                  {onToggleSonification && (
                    <button
                      type="button"
                      data-testid="hud-sonification-toggle-btn"
                      aria-pressed={sonificationEnabled}
                      onClick={() => {
                        labSound.playClick(sonificationEnabled ? 460 : 660);
                        onToggleSonification();
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-2xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                        sonificationEnabled
                          ? 'comfort-accent-soft'
                          : 'border-transparent hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {sonificationEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-[var(--comfort-accent)]" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 opacity-70" />
                        )}
                        <span>Sonifikasi Audio Fisis</span>
                      </span>
                      <span className="font-mono text-2xs">
                        {sonificationEnabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}

                  {onToggleDualMode && (
                    <button
                      type="button"
                      aria-pressed={dualModeActive}
                      onClick={() => {
                        labSound.playClick();
                        onToggleDualMode();
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-2xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                        dualModeActive
                          ? 'bg-[var(--comfort-warning-soft)] border-[var(--comfort-warning-border)] text-[var(--comfort-warning)]'
                          : 'border-transparent hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Columns2 className="w-3.5 h-3.5 opacity-80" />
                        <span>Bandingkan Realitas (A/B)</span>
                      </span>
                      <span className="font-mono text-2xs">
                        {dualModeActive ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}
                </div>
              )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {onOpenHelpGuide && (
          <button
            type="button"
            data-testid="spatial-hud-help-btn"
            onClick={onOpenHelpGuide}
            aria-label="Panduan Cara Pakai Laboratorium"
            title="Lihat panduan singkat cara menggunakan alat"
            className="inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-xs font-medium text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Cara Pakai</span>
          </button>
        )}

        {onProceedToAnalysis && (
          <button
            type="button"
            data-testid="spatial-hud-next-stage-btn"
            onClick={() => {
              labSound.playClick(640);
              onProceedToAnalysis();
            }}
            title={
              recordsCount >= 3
                ? 'Data sudah cukup! Lanjut ke Tahap 3: Hasil & LKS'
                : `Ke Tahap 3: Hasil & LKS (disarankan catat minimal 3 data, saat ini ${recordsCount}/3)`
            }
            className={`hidden md:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
              recordsCount >= 3
                ? 'bg-[var(--comfort-success)] text-white hover:opacity-95'
                : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
            }`}
          >
            <span>Hasil &amp; LKS</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}

        <span className="hidden sm:block w-px h-4 bg-[var(--comfort-border)]/70 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Student Real-Time Hand-Raise / Request Teacher Help */}
        {isStudentRole && onRequestTeacherHelp && (
          <div ref={helpPopoverRef} className="relative shrink-0">
            <button
              type="button"
              data-testid="hud-raise-hand-btn"
              aria-expanded={helpPopoverOpen}
              aria-pressed={isHelpRequested}
              onClick={() => {
                labSound.playClick(isHelpRequested ? 520 : 620);
                setHelpPopoverOpen((prev) => !prev);
                setDisplayPopoverOpen(false);
              }}
              title={
                isHelpRequested
                  ? 'Permintaan bantuan terkirim ke guru — klik untuk melihat atau membatalkan'
                  : 'Angkat tangan untuk meminta arahan guru secara langsung'
              }
              className={`inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
                isHelpRequested
                  ? 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)] border border-[var(--comfort-warning-border)]'
                  : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
              }`}
            >
              <Hand className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">
                {isHelpRequested ? 'Menunggu Guru' : 'Minta Bantuan'}
              </span>
            </button>

            <AnimatePresence>
              {helpPopoverOpen && (
                <motion.div
                  key="hud-raise-hand-popover"
                  data-testid="hud-raise-hand-popover"
                  variants={MODAL_POPOVER_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="absolute right-0 mt-2 w-72 rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-elevated)] text-[var(--comfort-text)] shadow-xl p-3.5 space-y-2.5 z-40"
                >
                  <div className="flex items-center justify-between border-b border-[var(--comfort-border)] pb-2">
                    <span className="text-xs font-semibold">
                      {isHelpRequested ? 'Status Bantuan Aktif' : 'Angkat Tangan ke Guru'}
                    </span>
                    <span className="text-2xs text-[var(--comfort-text-muted)]">
                      {isHelpRequested ? 'Butuh Bantuan' : 'Real-Time'}
                    </span>
                  </div>

                  {isHelpRequested ? (
                    <div className="space-y-2.5">
                      <p className="text-xs text-[var(--comfort-text-muted)] leading-relaxed">
                        Guru telah menerima sinyal bantuan Anda:
                      </p>
                      <div className="rounded-lg bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] px-2.5 py-2 text-xs text-[var(--comfort-text)]">
                        {activeHelpReason || 'Membutuhkan arahan pengajar pada eksperimen.'}
                      </div>
                      {onResolveTeacherHelp && (
                        <button
                          type="button"
                          data-testid="hud-help-cancel-btn"
                          onClick={() => {
                            labSound.playClick(500);
                            onResolveTeacherHelp();
                            setHelpPopoverOpen(false);
                          }}
                          className="w-full min-h-[36px] px-3 py-1.5 rounded-lg comfort-btn-secondary text-xs font-semibold cursor-pointer"
                        >
                          Batalkan Permintaan Bantuan
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        {QUICK_HELP_REASONS.map((reason, idx) => (
                          <button
                            key={reason}
                            type="button"
                            data-testid={`hud-help-quick-reason-${idx}`}
                            onClick={() => {
                              labSound.playClick(660);
                              onRequestTeacherHelp(reason);
                              setCustomHelpReason('');
                              setHelpPopoverOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] hover:border-[var(--comfort-accent)] text-xs text-[var(--comfort-text)] transition-colors cursor-pointer"
                          >
                            {reason}
                          </button>
                        ))}
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <input
                          type="text"
                          data-testid="hud-help-reason-input"
                          maxLength={160}
                          value={customHelpReason}
                          onChange={(e) => setCustomHelpReason(e.target.value)}
                          placeholder="Atau tulis kendala singkat..."
                          className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface)] text-xs text-[var(--comfort-text)] placeholder:text-[var(--comfort-text-muted)] focus:outline-none focus:border-[var(--comfort-accent)]"
                        />
                        <button
                          type="button"
                          data-testid="hud-help-submit-btn"
                          onClick={() => {
                            labSound.playClick(680);
                            onRequestTeacherHelp(
                              customHelpReason.trim() ||
                                'Membutuhkan arahan pengajar pada eksperimen.'
                            );
                            setCustomHelpReason('');
                            setHelpPopoverOpen(false);
                          }}
                          className="w-full min-h-[36px] px-3 py-1.5 rounded-lg comfort-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Kirim ke Guru</span>
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Quick Dr. LabMu Assistant Button */}
        <button
          type="button"
          data-testid="spatial-hud-dr-labmu-btn"
          data-onboarding="dr-labmu-trigger"
          onClick={onOpenDrLabMu}
          aria-label="Tanya Guru AI Dr. LabMu"
          title="Tanya Asisten Dr. LabMu jika ada langkah yang membingungkan (Tombol A)"
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg comfort-btn-primary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
        >
          <Bot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Tanya AI</span>
        </button>
      </div>
    </div>
  );
};
