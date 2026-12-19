import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Volume2,
  VolumeX,
  Camera,
  Play,
  Pause,
  RotateCcw,
  Gauge,
  Mic,
  MicOff,
  X,
  History,
  PlusCircle,
  Check,
  Keyboard,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Ruler,
  Glasses,
  SlidersHorizontal,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useLabStore } from '../../stores/useLabStore';
import { useUIStore } from '../../stores/useUIStore';
import { labSound } from '../../utils/soundEngine';
import { LAB_EVENTS, emitLabEvent } from '../../utils/labEventBus';
import { useTranslation } from 'react-i18next';
import { aiVoiceAssistant, VoiceAssistantState } from '../../services/aiVoiceAssistant';
import {
  ACCORDION_BODY_VARIANTS,
  BANNER_SLIDE_VARIANTS,
  MODAL_POPOVER_VARIANTS,
  SPRING_TACTILE,
} from '../../styles/motionPresets';

export interface LabControlDockProps {
  notificationsCount?: number;
  hasLowR2Alert?: boolean;
  snapshotCount?: number;
  recordsCount?: number;
}

const SPEED_OPTIONS = [0.5, 1, 2] as const;

const KEYBOARD_SHORTCUTS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: 'D', label: 'Catat data pengamatan saat ini' },
  { keys: 'Spasi', label: 'Jalankan / jeda simulasi 3D' },
  { keys: 'R', label: 'Reset percobaan ke kondisi awal' },
  { keys: 'S', label: 'Tangkap snapshot kanvas 3D' },
  { keys: 'I', label: 'Ganti Instrumen Ukur 3D (Mistar / Busur / Probe)' },
  { keys: 'V', label: 'Mode Stereoskopik VR / Cardboard' },
  { keys: '1–4', label: 'Pindah sudut preset kamera 3D' },
  { keys: '[ / ]', label: 'Buka/tutup panel Parameter / Telemetri' },
  { keys: 'H', label: 'Sembunyikan / tampilkan dok kontrol 3D' },
  { keys: 'Z', label: 'Mode Fokus 3D (sembunyikan panel)' },
  { keys: 'M', label: 'Bisukan / nyalakan efek suara' },
  { keys: 'A', label: 'Buka / tutup panel Dr. LabMu' },
];

export const LabControlDock: React.FC<LabControlDockProps> = ({
  snapshotCount = 0,
  recordsCount = 0,
}) => {
  const { t } = useTranslation();
  const {
    soundEnabled,
    toggleSound,
    isLobbyMode,
    workflowStep,
    setWorkflowStep,
    userRole,
    isSimulating,
    playbackSpeed,
    setPlaybackSpeed,
    toggleSimulation,
    triggerResetTrial,
    triggerCaptureSnapshot,
    isTimeTraveling,
    timelineCount,
    timelineCursor,
    timelineMinTime,
    timelineMaxTime,
    timelineCurrentTime,
    seekTimelineCursor,
  } = useLabStore(
    useShallow((s) => ({
      soundEnabled: s.soundEnabled,
      toggleSound: s.toggleSound,
      isLobbyMode: s.isLobbyMode,
      workflowStep: s.workflowStep,
      setWorkflowStep: s.setWorkflowStep,
      userRole: s.userRole,
      isSimulating: s.isSimulating,
      playbackSpeed: s.playbackSpeed,
      setPlaybackSpeed: s.setPlaybackSpeed,
      toggleSimulation: s.toggleSimulation,
      triggerResetTrial: s.triggerResetTrial,
      triggerCaptureSnapshot: s.triggerCaptureSnapshot,
      isTimeTraveling: s.isTimeTraveling,
      timelineCount: s.timelineCount,
      timelineCursor: s.timelineCursor,
      timelineMinTime: s.timelineMinTime,
      timelineMaxTime: s.timelineMaxTime,
      timelineCurrentTime: s.timelineCurrentTime,
      seekTimelineCursor: s.seekTimelineCursor,
    }))
  );

  const {
    mobileTab,
    activeMetrologyTool,
    cycleMetrologyTool,
    vrStereoscopicMode,
    toggleVrStereoscopicMode,
  } = useUIStore(
    useShallow((s) => ({
      mobileTab: s.mobileTab,
      activeMetrologyTool: s.activeMetrologyTool,
      cycleMetrologyTool: s.cycleMetrologyTool,
      vrStereoscopicMode: s.vrStereoscopicMode,
      toggleVrStereoscopicMode: s.toggleVrStereoscopicMode,
    }))
  );

  const [snapshotPulse, setSnapshotPulse] = useState<boolean>(false);
  const [recordPulse, setRecordPulse] = useState<boolean>(false);
  const [recordToastLabel, setRecordToastLabel] = useState<string | null>(null);
  const [isScrubberOpen, setIsScrubberOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [gestureHintDismissed, setGestureHintDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ruanglab:gesture_hint_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [hasRecordedInSession, setHasRecordedInSession] = useState<boolean>(false);
  const [voiceState, setVoiceState] = useState<VoiceAssistantState>(() =>
    aiVoiceAssistant.getState()
  );

  const prevRecordsCountRef = useRef<number>(recordsCount);
  const recordPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dockContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = aiVoiceAssistant.subscribe((next) => setVoiceState(next));
    return unsub;
  }, []);

  useEffect(() => {
    if (recordsCount > prevRecordsCountRef.current) {
      setHasRecordedInSession(true);
      setRecordPulse(true);
      setRecordToastLabel(`Data #${recordsCount} tercatat`);
      if (recordPulseTimerRef.current) clearTimeout(recordPulseTimerRef.current);
      recordPulseTimerRef.current = setTimeout(() => {
        setRecordPulse(false);
        setRecordToastLabel(null);
        recordPulseTimerRef.current = null;
      }, 1500);
    }
    prevRecordsCountRef.current = recordsCount;
  }, [recordsCount]);

  useEffect(() => {
    return () => {
      if (recordPulseTimerRef.current) {
        clearTimeout(recordPulseTimerRef.current);
        recordPulseTimerRef.current = null;
      }
      if (snapshotPulseTimerRef.current) {
        clearTimeout(snapshotPulseTimerRef.current);
        snapshotPulseTimerRef.current = null;
      }
    };
  }, []);

  const teacherViewMode = useUIStore((s) => s.teacherViewMode);
  const is3DStageActive =
    !isLobbyMode &&
    ((userRole === 'siswa' && workflowStep === 2) ||
      (userRole === 'pengajar' && teacherViewMode === 'lab3d'));

  const handleToggleSimulation = () => {
    labSound.playClick();
    toggleSimulation();
  };

  const handleResetTrial = () => {
    labSound.playClick(460);
    triggerResetTrial();
  };

  const handleRecordTrial = (source: 'dock' | 'keyboard' = 'dock') => {
    labSound.playRecordSuccess();
    setRecordPulse(true);
    emitLabEvent(LAB_EVENTS.RECORD_TRIAL, { source, timestamp: Date.now() });
    if (recordPulseTimerRef.current) clearTimeout(recordPulseTimerRef.current);
    recordPulseTimerRef.current = setTimeout(() => {
      setRecordPulse(false);
      recordPulseTimerRef.current = null;
    }, 900);
  };

  const triggerSnapshotPulse = () => {
    setSnapshotPulse(true);
    if (snapshotPulseTimerRef.current) clearTimeout(snapshotPulseTimerRef.current);
    snapshotPulseTimerRef.current = setTimeout(() => {
      setSnapshotPulse(false);
      snapshotPulseTimerRef.current = null;
    }, 350);
  };

  const handleCapture3DSnapshot = () => {
    labSound.playRecordSuccess();
    triggerSnapshotPulse();
    triggerCaptureSnapshot();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl) {
        const tag = activeEl.tagName.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          activeEl.isContentEditable
        ) {
          return;
        }
      }

      if (e.key === '?' && is3DStageActive) {
        e.preventDefault();
        labSound.playClick();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape' && isShortcutsOpen) {
        setIsShortcutsOpen(false);
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'z') {
        e.preventDefault();
        labSound.playClick();
        useUIStore.getState().toggleZenMode();
      } else if (key === 'm') {
        e.preventDefault();
        const currentSound = useLabStore.getState().soundEnabled;
        useLabStore.getState().toggleSound();
        labSound.setEnabled(!currentSound);
      } else if (key === 'a') {
        e.preventDefault();
        labSound.playClick();
        useUIStore.getState().toggleDrawer();
      } else if (key === 'd' && is3DStageActive) {
        e.preventDefault();
        handleRecordTrial('keyboard');
      } else if (key === 'r' && is3DStageActive) {
        e.preventDefault();
        labSound.playClick(460);
        useLabStore.getState().triggerResetTrial();
      } else if (key === 's' && is3DStageActive) {
        e.preventDefault();
        labSound.playRecordSuccess();
        triggerSnapshotPulse();
        useLabStore.getState().triggerCaptureSnapshot();
      } else if (e.code === 'Space' && is3DStageActive) {
        if (activeEl && activeEl.tagName.toLowerCase() === 'button') return;
        e.preventDefault();
        labSound.playClick();
        useLabStore.getState().toggleSimulation();
      } else if (key === 'h' && is3DStageActive) {
        e.preventDefault();
        labSound.playClick(540);
        setIsDockCollapsed((prev) => !prev);
      } else if (key === 'i' && is3DStageActive) {
        e.preventDefault();
        labSound.playClick(620);
        useUIStore.getState().cycleMetrologyTool();
      } else if (key === 'v' && is3DStageActive) {
        e.preventDefault();
        labSound.playClick(660);
        useUIStore.getState().toggleVrStereoscopicMode();
      } else if (
        is3DStageActive &&
        (key === '1' || key === '2' || key === '3' || key === '4')
      ) {
        e.preventDefault();
        labSound.playClick();
        const presetIdx = (Number(key) - 1) as 0 | 1 | 2 | 3;
        emitLabEvent(LAB_EVENTS.SET_CAMERA_PRESET, { index: presetIdx });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [is3DStageActive, isShortcutsOpen]);

  const safeTimelineMaxIdx = Math.max(0, timelineCount - 1);
  const safeTimelineVal = Math.max(0, Math.min(safeTimelineMaxIdx, timelineCursor));
  const isReadyForAnalysis = recordsCount >= 3;
  const isMobileSheetOpen = mobileTab === 'variables' || mobileTab === 'telemetry';
  const showScrubberRow = timelineCount > 1 && (isScrubberOpen || isTimeTraveling);

  useEffect(() => {
    if (!is3DStageActive) {
      document.documentElement.style.removeProperty('--lab-dock-clearance');
      return;
    }
    const el = dockContainerRef.current;
    if (!el) return;

    const updateClearance = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0 || rect.width <= 0) {
        document.documentElement.style.setProperty(
          '--lab-dock-clearance',
          window.innerWidth >= 1024 ? '14px' : '64px'
        );
        return;
      }
      const clearance = Math.max(12, Math.ceil(window.innerHeight - rect.top + 8));
      document.documentElement.style.setProperty('--lab-dock-clearance', `${clearance}px`);
    };

    updateClearance();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateClearance) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateClearance);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateClearance);
      document.documentElement.style.removeProperty('--lab-dock-clearance');
    };
  }, [is3DStageActive, isDockCollapsed, isMobileSheetOpen, showScrubberRow, gestureHintDismissed, hasRecordedInSession, recordsCount, recordToastLabel, isMobileToolsOpen]);

  if (!is3DStageActive) {
    return null;
  }

  if (isDockCollapsed) {
    return (
      <div
        ref={dockContainerRef}
        data-testid="lab-control-dock-collapsed"
        className={`${
          isMobileSheetOpen ? 'hidden lg:flex' : 'flex'
        } fixed bottom-[60px] lg:bottom-3 inset-x-0 mx-auto w-fit z-20 lg:z-40 items-center gap-1.5 px-2.5 py-1.5 rounded-full lab-dock-shell select-none`}
      >
        <button
          type="button"
          data-testid="dock-record-trial-btn"
          onClick={() => handleRecordTrial('dock')}
          title="[D] Catat Data Pengamatan 3D Saat Ini"
          aria-label="+ Catat Data Pengamatan 3D (Shortcut D)"
          className="px-2.5 py-1 rounded-full comfort-btn-primary text-2xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">Catat ({isReadyForAnalysis ? `${recordsCount}✓` : `${recordsCount}/3`})</span>
        </button>
        <button
          type="button"
          data-testid="dock-collapse-toggle-btn"
          onClick={() => {
            labSound.playClick(600);
            setIsDockCollapsed(false);
          }}
          aria-expanded={false}
          title="[H] Tampilkan dok kontrol 3D lengkap"
          className="px-2.5 py-1 rounded-full text-2xs font-semibold text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Kontrol</span>
          <kbd className="hidden sm:inline-block font-mono text-2xs opacity-65">H</kbd>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={dockContainerRef}
      role="toolbar"
      data-testid="lab-control-dock"
      aria-label="Dock Kontrol Cepat RuangLABmu"
      className={`${
        isMobileSheetOpen ? 'hidden lg:flex' : 'flex'
      } fixed bottom-[60px] lg:bottom-3 inset-x-0 mx-auto w-fit z-20 lg:z-40 max-w-[calc(100vw-16px)] lg:max-w-[calc(100vw-24px)] flex-col items-stretch gap-1 px-2.5 py-1.5 rounded-2xl lab-dock-shell transition-all duration-200 select-none`}
    >
      {/* Floating Instant Confirmation Toast above Dock */}
      <AnimatePresence>
        {recordToastLabel && (
          <motion.div
            key="dock-record-confirmation"
            role="status"
            aria-live="polite"
            data-testid="dock-record-confirmation"
            variants={BANNER_SLIDE_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-[var(--comfort-success)] text-white text-2xs font-bold shadow-md flex items-center gap-1.5 whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{recordToastLabel}</span>
            {isReadyForAnalysis && (
              <span className="opacity-90 font-normal">· Siap ke Hasil &amp; LKS</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gentle First-Time Interaction Cue (auto-hides once user records a trial or dismisses) */}
      {!recordToastLabel && !gestureHintDismissed && !hasRecordedInSession && !showScrubberRow && (
        <div
          data-testid="dock-beginner-gesture-hint"
          className="hidden sm:flex items-center justify-between gap-2 px-2 pb-1 text-2xs text-[var(--comfort-hud-muted)] border-b border-[var(--comfort-border)]/50"
        >
          <span className="truncate">
            Seret untuk memutar · Gulir untuk zoom · Tekan <kbd className="font-mono font-bold text-[var(--comfort-hud-text)]">D</kbd> untuk catat data
          </span>
          <button
            type="button"
            onClick={() => {
              setGestureHintDismissed(true);
              try {
                window.localStorage.setItem('ruanglab:gesture_hint_dismissed', 'true');
              } catch {
                // ignore storage errors
              }
            }}
            aria-label="Tutup petunjuk singkat"
            className="p-0.5 rounded hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Contextual Next-Step Progress Cue when 1 or 2 trials are recorded */}
      {!recordToastLabel && recordsCount > 0 && recordsCount < 3 && userRole === 'siswa' && !showScrubberRow && (
        <div
          data-testid="dock-next-step-guidance"
          className="hidden sm:flex items-center justify-between gap-2 px-2 pb-1 text-2xs text-[var(--comfort-hud-muted)] border-b border-[var(--comfort-border)]/50 tabular-nums"
        >
          <span className="truncate">
            Progres <strong className="font-mono text-[var(--comfort-hud-text)]">{recordsCount}/3</strong> · Ubah nilai variabel lalu tekan <kbd className="font-mono font-bold text-[var(--comfort-hud-text)]">D</kbd> ({3 - recordsCount} variasi lagi untuk regresi)
          </span>
          <button
            type="button"
            onClick={() => {
              labSound.playClick();
              setWorkflowStep(3);
            }}
            className="text-[var(--comfort-accent)] hover:underline font-semibold cursor-pointer shrink-0 whitespace-nowrap"
          >
            Lihat Grafik →
          </button>
        </div>
      )}

      {/* Keyboard Shortcuts Popover (rendered outside overflow-x-auto container so it never clips) */}
      <AnimatePresence>
        {isShortcutsOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsShortcutsOpen(false)} />
            <motion.div
              key="lab-shortcuts-popover"
              data-testid="lab-shortcuts-popover"
              variants={MODAL_POPOVER_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute bottom-12 right-0 w-72 rounded-xl bg-[var(--comfort-surface)] text-[var(--comfort-text)] border border-[var(--comfort-border)] shadow-xl p-3.5 z-50 text-xs space-y-2"
            >
              <div className="flex items-center justify-between border-b border-[var(--comfort-border)] pb-2">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--comfort-text)]">
                  <Keyboard className="w-4 h-4 text-[var(--comfort-accent)]" aria-hidden="true" />
                  <span>Pintasan Keyboard</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShortcutsOpen(false)}
                  aria-label="Tutup daftar pintasan"
                  className="p-1 rounded-md text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <ul className="space-y-1.5">
                {KEYBOARD_SHORTCUTS.map((item) => (
                  <li
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-2xs"
                  >
                    <span className="text-[var(--comfort-text-muted)]">{item.label}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] font-mono font-semibold text-[var(--comfort-text)] shrink-0">
                      {item.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* On-Demand Time-Travel Scrubber Strip */}
      <AnimatePresence initial={false}>
        {showScrubberRow && (
          <motion.div
            key="time-travel-scrubber-bar"
            data-testid="time-travel-scrubber-bar"
            variants={ACCORDION_BODY_VARIANTS}
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            className="overflow-hidden"
          >
            <div
              className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-2xs font-mono transition-colors ${
                isTimeTraveling
                  ? 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)]'
                  : 'text-[var(--comfort-hud-muted)]'
              }`}
            >
              <span className="flex items-center gap-1 font-bold shrink-0">
                <History
                  className={`w-3 h-3 ${
                    isTimeTraveling ? 'text-[var(--comfort-warning)]' : 'text-[var(--comfort-accent)]'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden md:inline">{isTimeTraveling ? 'Time-Travel' : 'Linimasa'}</span>
              </span>
              <input
                type="range"
                data-testid="time-travel-scrubber"
                aria-label="Time-Travel Scrubber Simulasi 3D"
                min={0}
                max={safeTimelineMaxIdx}
                step={1}
                value={safeTimelineVal}
                onChange={(e) => {
                  seekTimelineCursor(Number(e.target.value));
                }}
                className="flex-1 min-w-[88px] sm:min-w-[140px] h-1 accent-[var(--comfort-accent)] cursor-ew-resize"
              />
              <span className="tabular-nums font-bold shrink-0 text-[var(--comfort-hud-text)]">
                t={Math.max(0, timelineCurrentTime).toFixed(2)}s
                <span className="opacity-65 hidden xl:inline">
                  {' '}
                  ({Math.max(0, timelineMinTime).toFixed(1)}–{Math.max(0, timelineMaxTime).toFixed(1)}s)
                </span>
              </span>
              <button
                type="button"
                onClick={() => setIsScrubberOpen(false)}
                title="Sembunyikan scrubber linimasa"
                aria-label="Sembunyikan scrubber linimasa"
                className="p-0.5 rounded hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive Mobile 3D Tools Tray (Progressive Disclosure for < sm viewports) */}
      <AnimatePresence initial={false}>
        {isMobileToolsOpen && (
          <motion.div
            key="dock-mobile-tools-tray"
            data-testid="dock-mobile-tools-tray"
            variants={ACCORDION_BODY_VARIANTS}
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            className="sm:hidden overflow-hidden border-b border-[var(--comfort-border)]/70 pb-1.5 mb-0.5"
          >
            <div className="pt-1 px-1 space-y-2 text-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--comfort-hud-muted)]">
                  Alat Bantu &amp; Pengaturan Meja 3D
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileToolsOpen(false)}
                  aria-label="Tutup baki alat 3D"
                  className="p-1 rounded-md text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Row 1: Speed + Reset + Time Scrubber */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div
                  className="flex items-center gap-1 bg-[var(--comfort-surface-subtle)] p-0.5 rounded-lg"
                  role="group"
                  aria-label="Kecepatan Simulasi Mobile"
                >
                  {SPEED_OPTIONS.map((spd) => {
                    const isActive = Math.abs(playbackSpeed - spd) < 0.05;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => {
                          labSound.playClick();
                          setPlaybackSpeed(spd);
                        }}
                        className={`min-h-[32px] px-2.5 py-1 rounded-md text-2xs font-mono font-bold transition-colors cursor-pointer tabular-nums ${
                          isActive
                            ? 'comfort-tab-active'
                            : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)]'
                        }`}
                      >
                        {spd}x
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleResetTrial}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-text)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
                    <span>{t('controls.reset')}</span>
                  </button>

                  {timelineCount > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        labSound.playClick(580);
                        setIsScrubberOpen((prev) => !prev);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border font-mono font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        showScrubberRow
                          ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border-[var(--comfort-accent)]/40'
                          : 'border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-text)]'
                      }`}
                    >
                      <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Linimasa</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Metrology, VR, Snapshot, Audio & Voice Mentor */}
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick(620);
                    cycleMetrologyTool();
                  }}
                  className={`min-h-[36px] px-2 py-1 rounded-lg border font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    activeMetrologyTool !== 'none'
                      ? 'comfort-tab-active border-transparent'
                      : 'border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-text)]'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {activeMetrologyTool === 'none'
                      ? 'Ukur'
                      : activeMetrologyTool === 'ruler'
                      ? 'Mistar'
                      : activeMetrologyTool === 'protractor'
                      ? 'Busur'
                      : 'Probe'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick(660);
                    toggleVrStereoscopicMode();
                  }}
                  className={`min-h-[36px] px-2 py-1 rounded-lg border font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    vrStereoscopicMode
                      ? 'comfort-tab-active border-transparent'
                      : 'border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-text)]'
                  }`}
                >
                  <Glasses className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>VR 3D</span>
                </button>

                <button
                  type="button"
                  onClick={handleCapture3DSnapshot}
                  className="min-h-[36px] px-2 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-text)] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
                  <span>Foto{snapshotCount > 0 ? ` (${snapshotCount})` : ''}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      toggleSound();
                      labSound.setEnabled(!soundEnabled);
                    }}
                    aria-label={soundEnabled ? 'Bisukan efek suara' : 'Nyalakan efek suara'}
                    className={`flex-1 min-h-[36px] rounded-lg border flex items-center justify-center cursor-pointer ${
                      soundEnabled
                        ? 'border-[var(--comfort-accent)]/40 bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)]'
                        : 'border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-muted)]'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      labSound.playClick(voiceState.fullDuplexEnabled ? 440 : 720);
                      aiVoiceAssistant.toggleFullDuplexSession();
                    }}
                    aria-label="Asisten Suara Dr. LabMu"
                    className={`flex-1 min-h-[36px] rounded-lg border flex items-center justify-center cursor-pointer ${
                      voiceState.fullDuplexEnabled
                        ? 'bg-[var(--comfort-danger)] text-white border-transparent'
                        : 'border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-[var(--comfort-hud-muted)]'
                    }`}
                  >
                    {voiceState.fullDuplexEnabled ? <Mic className="w-3.5 h-3.5" aria-hidden="true" /> : <MicOff className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-nowrap items-center justify-start gap-1 overflow-x-auto no-scrollbar">
        {/* 0. Quick Record Data CTA ([D]) — Priority #1 */}
        <button
          type="button"
          data-testid="dock-record-trial-btn"
          onClick={() => handleRecordTrial('dock')}
          title="[D] Catat Data Pengamatan 3D Saat Ini"
          aria-label="+ Catat Data Pengamatan 3D (Shortcut D)"
          className={`min-h-[36px] sm:min-h-[34px] px-3 py-1 rounded-xl text-2xs sm:text-xs font-semibold flex items-center gap-1.5 transition-transform active:scale-[0.96] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            recordPulse
              ? 'bg-[var(--comfort-success)] text-white'
              : 'comfort-btn-primary'
          }`}
        >
          {recordPulse ? (
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>Catat</span>
          <span className="hidden sm:inline">Data</span>
          <span className="font-mono text-2xs px-1.5 py-0.5 rounded-md bg-white/15 tabular-nums leading-none">
            {isReadyForAnalysis ? `${recordsCount}✓` : `${recordsCount}/3`}
          </span>
          <kbd className="hidden xl:inline-block font-mono text-2xs px-1 py-0.5 rounded bg-black/15 text-white/85 leading-none">
            D
          </kbd>
        </button>

        {/* 0.25. Proceed to Analysis CTA once >= 3 records are captured (visible on mobile & desktop) */}
        {isReadyForAnalysis && userRole === 'siswa' && (
          <button
            type="button"
            data-testid="dock-proceed-analysis-btn"
            onClick={() => {
              labSound.playSuccessChime();
              setWorkflowStep(3);
            }}
            title="Data minimal terpenuhi — lanjut ke Hasil & LKS"
            className="flex min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-2xs font-semibold items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Hasil &amp; LKS</span>
            <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
          </button>
        )}

        <div className="hidden sm:block w-px h-4 bg-[var(--comfort-border)]/70 mx-0.5 shrink-0" aria-hidden="true" />

        {/* 1. Play/Pause */}
        <button
          type="button"
          onClick={handleToggleSimulation}
          title="[Space] Jalankan atau Jeda Percobaan"
          aria-label="Jalankan atau Jeda Simulasi 3D (Shortcut Space)"
          className="min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-lg text-2xs sm:text-xs font-medium text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
        >
          {isSimulating ? (
            <Pause className="w-3.5 h-3.5 text-[var(--comfort-accent)]" aria-hidden="true" />
          ) : (
            <Play className="w-3.5 h-3.5 text-[var(--comfort-warning)]" aria-hidden="true" />
          )}
          <span>{isSimulating ? t('controls.pause') : t('controls.play')}</span>
        </button>

        {/* Mobile Compact Tools Tray Toggle (< sm only) */}
        <button
          type="button"
          data-testid="dock-mobile-tools-toggle-btn"
          aria-expanded={isMobileToolsOpen}
          onClick={() => {
            labSound.playClick(580);
            setIsMobileToolsOpen((prev) => !prev);
          }}
          title="Buka alat bantu meja 3D (Kecepatan, Ukur, VR, Foto, Suara)"
          className={`sm:hidden min-h-[36px] px-2.5 py-1 rounded-lg text-2xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isMobileToolsOpen || activeMetrologyTool !== 'none' || vrStereoscopicMode || Math.abs(playbackSpeed - 1) > 0.05
              ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border border-[var(--comfort-accent)]/40'
              : 'text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Alat 3D</span>
        </button>

        {/* 2. Reset (inline on sm+) */}
        <button
          type="button"
          onClick={handleResetTrial}
          title="[R] Ulangi Percobaan dari Awal"
          aria-label="Ulangi Percobaan dari Awal (Shortcut R)"
          className="hidden sm:flex min-h-[32px] px-1.5 sm:px-2 py-1 rounded-lg text-xs font-medium items-center gap-1 text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden md:inline">{t('controls.reset')}</span>
        </button>

        {/* 2.5. Time-Travel Scrubber Toggle (inline on sm+) */}
        {timelineCount > 1 && (
          <button
            type="button"
            data-testid="toggle-time-scrubber-btn"
            onClick={() => {
              labSound.playClick(580);
              setIsScrubberOpen((prev) => !prev);
            }}
            aria-pressed={showScrubberRow}
            title="Buka / tutup Linimasa Time-Travel Simulasi 3D"
            className={`hidden sm:flex min-h-[32px] px-1.5 py-1 rounded-lg text-2xs font-mono font-semibold items-center gap-1 transition-colors cursor-pointer shrink-0 ${
              showScrubberRow
                ? 'bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] border border-[var(--comfort-accent)]/40'
                : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline tabular-nums">{Math.max(0, timelineCurrentTime).toFixed(1)}s</span>
          </button>
        )}

        <div className="hidden sm:block w-px h-4 bg-[var(--comfort-border)]/70 mx-0.5 shrink-0" aria-hidden="true" />

        {/* 3. Speed Selector (inline on sm+) */}
        <div
          className="hidden sm:flex items-center gap-0.5 bg-[var(--comfort-surface-subtle)]/70 p-0.5 rounded-lg shrink-0"
          role="group"
          aria-label={t('controls.speed')}
        >
          <Gauge className="w-3.5 h-3.5 text-[var(--comfort-hud-muted)] ml-1 mr-0.5 hidden 2xl:inline" aria-hidden="true" />
          {SPEED_OPTIONS.map((spd) => {
            const isActive = Math.abs(playbackSpeed - spd) < 0.05;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => {
                  labSound.playClick();
                  setPlaybackSpeed(spd);
                }}
                className={`min-h-[26px] px-1 sm:px-1.5 py-0.5 rounded-md text-2xs font-mono font-bold transition-colors cursor-pointer tabular-nums ${
                  isActive
                    ? 'comfort-tab-active'
                    : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
                }`}
                title={`${t('controls.speed')} ${spd}x`}
              >
                {spd}x
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block w-px h-4 bg-[var(--comfort-border)] mx-0.5 shrink-0" aria-hidden="true" />

        {/* 4. Sound Toggle (inline on sm+) */}
        <button
          type="button"
          onClick={() => {
            toggleSound();
            labSound.setEnabled(!soundEnabled);
          }}
          title={`[M] ${soundEnabled ? t('controls.mute') : t('controls.unmute')}`}
          aria-label={soundEnabled ? 'Bisukan suara laboratorium (Shortcut M)' : 'Nyalakan suara laboratorium (Shortcut M)'}
          className={`hidden sm:flex min-h-[32px] px-1.5 py-1 rounded-lg text-xs font-semibold items-center gap-1 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            soundEnabled
              ? 'text-[var(--comfort-accent)] hover:bg-[var(--comfort-surface-subtle)]'
              : 'text-[var(--comfort-hud-muted)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" aria-hidden="true" /> : <VolumeX className="w-4 h-4" aria-hidden="true" />}
        </button>

        {/* 5. Snapshot (inline on sm+) */}
        <button
          type="button"
          onClick={handleCapture3DSnapshot}
          title="[S] Ambil Foto Alat untuk Laporan"
          aria-label="Ambil Foto Alat 3D untuk Laporan (Shortcut S)"
          className={`hidden sm:flex min-h-[32px] px-2 py-1 rounded-lg text-xs font-semibold items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            snapshotPulse
              ? 'comfort-tab-active'
              : 'text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          <Camera className={`w-4 h-4 ${snapshotPulse ? 'text-white' : 'text-[var(--comfort-accent)]'}`} aria-hidden="true" />
          <span className="hidden md:inline">{t('controls.snapshot')}</span>
          {snapshotCount > 0 && (
            <span className="font-mono text-2xs font-bold text-[var(--comfort-accent)] tabular-nums">
              · {snapshotCount}
            </span>
          )}
        </button>

        {/* 5.5. 3D Metrology Instrument Trigger ([I], inline on sm+) */}
        <button
          type="button"
          data-testid="dock-metrology-tool-btn"
          onClick={() => {
            labSound.playClick(620);
            cycleMetrologyTool();
          }}
          aria-pressed={activeMetrologyTool !== 'none'}
          title="[I] Instrumen Ukur 3D (Mistar / Busur / Probe)"
          aria-label="Ganti Instrumen Ukur 3D (Shortcut I)"
          className={`hidden sm:flex min-h-[32px] px-2 py-1 rounded-lg text-2xs sm:text-xs font-semibold items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            activeMetrologyTool !== 'none'
              ? 'comfort-tab-active'
              : 'text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          <Ruler
            className={`w-3.5 h-3.5 shrink-0 ${
              activeMetrologyTool !== 'none' ? 'text-white' : 'text-[var(--comfort-accent)]'
            }`}
            aria-hidden="true"
          />
          <span className="hidden md:inline">
            {activeMetrologyTool === 'none'
              ? 'Ukur 3D'
              : activeMetrologyTool === 'ruler'
              ? 'Mistar'
              : activeMetrologyTool === 'protractor'
              ? 'Busur'
              : 'Probe'}
          </span>
        </button>

        {/* 5.75. Stereoscopic VR / Cardboard Split Mode ([V], inline on sm+) */}
        <button
          type="button"
          data-testid="dock-vr-stereo-btn"
          onClick={() => {
            labSound.playClick(660);
            toggleVrStereoscopicMode();
          }}
          aria-pressed={vrStereoscopicMode}
          title="[V] Mode Stereoskopik VR / Cardboard"
          aria-label="Mode Stereoskopik VR / Cardboard (Shortcut V)"
          className={`hidden sm:flex min-h-[32px] px-2 py-1 rounded-lg text-2xs sm:text-xs font-semibold items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            vrStereoscopicMode
              ? 'comfort-tab-active'
              : 'text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          <Glasses
            className={`w-3.5 h-3.5 shrink-0 ${
              vrStereoscopicMode ? 'text-white' : 'text-[var(--comfort-accent)]'
            }`}
            aria-hidden="true"
          />
          <span className="hidden xl:inline">VR</span>
        </button>

        {/* 6. Keyboard Shortcuts Popover Trigger (?) */}
        <button
          type="button"
          data-testid="dock-shortcuts-btn"
          onClick={() => {
            labSound.playClick();
            setIsShortcutsOpen((prev) => !prev);
          }}
          aria-expanded={isShortcutsOpen}
          aria-label="Pintasan Keyboard Laboratorium (?)"
          title="[?] Daftar Pintasan Keyboard"
          className={`hidden lg:flex min-h-[32px] px-2 py-1 rounded-lg text-xs font-semibold items-center gap-1 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            isShortcutsOpen
              ? 'comfort-tab-active'
              : 'text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)]'
          }`}
        >
          <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <div className="hidden sm:block w-px h-4 bg-[var(--comfort-border)] mx-0.5 shrink-0" aria-hidden="true" />

        {/* 7. Voice Assistant Button (inline on sm+) */}
        <button
          type="button"
          data-testid="voice-lab-mentor-dock"
          onClick={() => {
            labSound.playClick(voiceState.fullDuplexEnabled ? 440 : 720);
            aiVoiceAssistant.toggleFullDuplexSession();
          }}
          aria-label={
            voiceState.fullDuplexEnabled
              ? 'Matikan Suara Dr. LabMu'
              : 'Tanya Dr. LabMu via Suara (Full-Duplex)'
          }
          title={
            voiceState.fullDuplexEnabled
              ? 'Suara Dr. LabMu Aktif (Klik untuk matikan)'
              : 'Tanya Dr. LabMu via Suara Interaktif'
          }
          className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors cursor-pointer relative shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
            voiceState.fullDuplexEnabled
              ? 'bg-[var(--comfort-danger)] text-white shadow-sm ring-2 ring-[var(--comfort-danger)]/40'
              : 'text-[var(--comfort-hud-muted)] hover:bg-[var(--comfort-surface-subtle)] hover:text-[var(--comfort-danger)]'
          }`}
        >
          {voiceState.fullDuplexEnabled ? (
            <Mic className="w-4 h-4" aria-hidden="true" />
          ) : (
            <MicOff className="w-4 h-4 opacity-70" aria-hidden="true" />
          )}
          {voiceState.fullDuplexEnabled && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--comfort-danger)] border border-[var(--comfort-surface)]" />
            </span>
          )}
        </button>

        {/* 8. Collapse Dock Toggle ([H]) for Unobstructed 3D View */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={SPRING_TACTILE}
          data-testid="dock-collapse-toggle-btn"
          onClick={() => {
            labSound.playClick(540);
            setIsShortcutsOpen(false);
            setIsMobileToolsOpen(false);
            setIsDockCollapsed(true);
          }}
          aria-expanded={true}
          aria-label="Sembunyikan dok kontrol 3D (Shortcut H)"
          title="[H] Kecilkan dok kontrol untuk pandangan 3D lebih lega"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--comfort-hud-muted)] hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
        >
          <ChevronDown className="w-4 h-4" aria-hidden="true" />
        </motion.button>
      </div>
    </div>
  );
};
