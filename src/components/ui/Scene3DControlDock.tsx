import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Contrast,
  Glasses,
  Info,
  Magnet,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useUIStore } from '../../stores/useUIStore';
import { labSound } from '../../utils/soundEngine';
import { ConceptLabelToggleButton } from './ConceptLabelsOverlay';
import { PostProcessingPopoverButton } from './PostProcessingPopoverButton';
import type { StudioCameraPreset } from '../../utils/studio3DCatalog';
import { useSceneEmbedMode } from '../../contexts/SceneEmbedModeContext';

export interface Scene3DToolAction {
  id: string;
  testId?: string;
  label: string;
  title?: string;
  active: boolean;
  icon: React.ReactNode;
  activeClass?: string;
  onClick: () => void;
}

export interface Scene3DControlDockProps {
  accentTone?: 'sky' | 'teal' | 'emerald' | 'indigo' | 'rose';
  activePreset?: StudioCameraPreset;
  frontLabel?: string;
  onResetCamera: () => void;
  onSelectPreset: (preset: 'isometric' | 'front' | 'top' | 'focus') => void;
  tools?: Scene3DToolAction[];
  showConceptLabelsToggle?: boolean;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
  onOpenInspector?: () => void;
  inspectorActive?: boolean;
  onEnterVR?: () => void;
  isVRSupported?: boolean;
  isVRActive?: boolean;
  onSnapApparatus?: () => void;
  snapActive?: boolean;
  extraControl?: React.ReactNode;
}

const ACCENT_ACTIVE: Record<NonNullable<Scene3DControlDockProps['accentTone']>, string> = {
  sky: 'bg-sky-600 text-white font-semibold',
  teal: 'bg-teal-600 text-white font-semibold',
  emerald: 'bg-emerald-600 text-white font-semibold',
  indigo: 'bg-indigo-600 text-white font-semibold',
  rose: 'bg-rose-600 text-white font-semibold',
};

/**
 * Clean, collapsible bottom 3D camera dock positioned inside the open center
 * corridor. Secondary tools (instruments, labels, lighting, post-processing,
 * inspector, VR) live inside a tidy "Alat 3D" popover to keep the viewport calm.
 */
export const Scene3DControlDock: React.FC<Scene3DControlDockProps> = ({
  accentTone = 'sky',
  activePreset = 'isometric',
  frontLabel = 'Depan',
  onResetCamera,
  onSelectPreset,
  tools = [],
  showConceptLabelsToggle = true,
  onToggleFullscreen,
  isFullscreen = false,
  onOpenInspector,
  inspectorActive = false,
  onEnterVR,
  isVRSupported = false,
  isVRActive = false,
  onSnapApparatus,
  snapActive = false,
  extraControl,
}) => {
  const { leftDrawerOpen, rightTelemetryOpen, zenMode, mobileTab, comfortTheme, setComfortPrefs } =
    useUIStore(
      useShallow((s) => ({
        leftDrawerOpen: s.leftDrawerOpen,
        rightTelemetryOpen: s.rightTelemetryOpen,
        zenMode: s.zenMode,
        mobileTab: s.mobileTab,
        comfortTheme: s.comfortPrefs.theme,
        setComfortPrefs: s.setComfortPrefs,
      }))
    );

  const embedMode = useSceneEmbedMode();
  const [collapsed, setCollapsed] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);

  const isLeftOpen = !zenMode && leftDrawerOpen;
  const isRightOpen = !zenMode && rightTelemetryOpen;
  const isMobileSheetOpen = mobileTab === 'variables' || mobileTab === 'telemetry';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && toolsOpen) {
        setToolsOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toolsOpen]);

  const corridorClass = [
    'left-2.5 right-2.5 sm:left-3 sm:right-3',
    isLeftOpen ? 'lg:left-[264px] xl:left-[316px] 2xl:left-[332px]' : 'lg:left-3',
    isRightOpen ? 'lg:right-[264px] xl:right-[320px] 2xl:right-[336px]' : 'lg:right-3',
  ].join(' ');

  const activeBtnClass = ACCENT_ACTIVE[accentTone];
  const idleBtnClass =
    'text-[var(--comfort-hud-text)]/80 hover:text-[var(--comfort-hud-text)] hover:bg-[var(--comfort-surface-subtle)] font-medium';

  const activeToolsCount =
    tools.filter((t) => t.active).length +
    (snapActive ? 1 : 0) +
    (inspectorActive ? 1 : 0) +
    (isVRActive ? 1 : 0);

  if (embedMode !== 'full') {
    return null;
  }

  return (
    <div
      data-testid="scene-3d-control-dock"
      className={`pointer-events-none absolute bottom-[var(--lab-dock-clearance,118px)] lg:bottom-[var(--lab-dock-clearance,92px)] z-20 justify-center transition-[left,right,bottom] duration-200 ${
        isMobileSheetOpen ? 'hidden lg:flex' : 'flex'
      } ${corridorClass}`}
    >
      {collapsed ? (
        <button
          type="button"
          data-testid="toggle-3d-dock-btn"
          onClick={() => {
            labSound.playClick(620);
            setCollapsed(false);
          }}
          title="Tampilkan Kontrol Kamera & Alat 3D (H)"
          className="pointer-events-auto studio-hud-surface px-3 py-1 rounded-xl text-2xs font-semibold text-[var(--comfort-hud-text)] shadow-sm flex items-center gap-1.5 cursor-pointer hover:border-[var(--comfort-accent-border)] transition-colors"
        >
          <Camera className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
          <span>Kamera 3D</span>
          <ChevronUp className="w-3.5 h-3.5 opacity-70 shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <div className="pointer-events-auto relative studio-hud-surface rounded-xl px-1.5 py-1 shadow-sm flex items-center gap-0.5">
          {/* Secondary Tools Popover */}
          {toolsOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setToolsOpen(false)} />
              <div
                data-testid="scene-3d-tools-popover"
                className="absolute bottom-11 right-0 z-40 w-[264px] rounded-xl bg-[var(--comfort-surface)] text-[var(--comfort-text)] border border-[var(--comfort-border)] shadow-xl p-3 space-y-2.5 animate-fade-in"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-[var(--comfort-border)]/70">
                  <span className="text-xs font-semibold text-[var(--comfort-text)]">
                    Alat &amp; Tampilan 3D
                  </span>
                  <button
                    type="button"
                    data-testid="scene-3d-orientation-gimbal"
                    onClick={() => {
                      labSound.playClick(640);
                      const nextCycle: 'isometric' | 'front' | 'top' | 'focus' =
                        activePreset === 'isometric'
                          ? 'front'
                          : activePreset === 'front' || activePreset === 'ecliptic'
                          ? 'top'
                          : activePreset === 'top'
                          ? 'focus'
                          : 'isometric';
                      onSelectPreset(nextCycle);
                    }}
                    title="Putar sudut kamera berikutnya"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--comfort-surface-subtle)] text-2xs font-mono font-semibold text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] cursor-pointer"
                  >
                    <span>
                      {activePreset === 'top'
                        ? 'Y-Atas'
                        : activePreset === 'front' || activePreset === 'ecliptic'
                        ? 'Z-Depan'
                        : activePreset === 'focus'
                        ? 'Zoom'
                        : 'XYZ'}
                    </span>
                  </button>
                </div>

                {/* Module-specific instrument tools */}
                {(extraControl || tools.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {extraControl}
                    {tools.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        data-testid={tool.testId}
                        onClick={tool.onClick}
                        aria-pressed={tool.active}
                        title={tool.title || tool.label}
                        className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          tool.active
                            ? tool.activeClass || activeBtnClass
                            : 'bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60'
                        }`}
                      >
                        {tool.icon}
                        <span>{tool.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Common 3D helpers */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--comfort-border)]/60">
                  {onSnapApparatus && (
                    <button
                      type="button"
                      data-testid="snap-dock-apparatus-btn"
                      onClick={onSnapApparatus}
                      title="Rapatkan dan pusatkan alat praktikum di meja"
                      className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        snapActive
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60'
                      }`}
                    >
                      <Magnet className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Rapatkan Alat</span>
                    </button>
                  )}

                  {showConceptLabelsToggle && (
                    <ConceptLabelToggleButton accentClass={activeBtnClass} />
                  )}

                  {onOpenInspector && (
                    <button
                      type="button"
                      data-testid="toggle-3d-inspector-btn"
                      onClick={() => {
                        labSound.playClick(650);
                        onOpenInspector();
                        setToolsOpen(false);
                      }}
                      aria-pressed={inspectorActive}
                      title="Inspeksi konsep dan rumus alat 3D aktif"
                      className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        inspectorActive
                          ? activeBtnClass
                          : 'bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60'
                      }`}
                    >
                      <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Info Alat</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="scene-3d-lighting-toggle-btn"
                    onClick={() => {
                      labSound.playClick(610);
                      const nextTheme =
                        comfortTheme === 'light'
                          ? 'sepia'
                          : comfortTheme === 'sepia'
                          ? 'dark'
                          : 'light';
                      setComfortPrefs({ theme: nextTheme });
                    }}
                    title="Ubah Pencahayaan Kanvas 3D"
                    className="px-2 py-1 text-2xs rounded-lg bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {comfortTheme === 'dark' ? (
                      <Moon className="w-3 h-3 text-indigo-400 shrink-0" aria-hidden="true" />
                    ) : comfortTheme === 'sepia' ? (
                      <Contrast className="w-3 h-3 text-amber-500 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sun className="w-3 h-3 text-amber-500 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {comfortTheme === 'dark'
                        ? 'Gelap'
                        : comfortTheme === 'sepia'
                        ? 'Hangat'
                        : 'Terang'}
                    </span>
                  </button>

                  <PostProcessingPopoverButton
                    activeClass={activeBtnClass}
                    idleClass="bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60"
                  />

                  {isVRSupported && onEnterVR && (
                    <button
                      type="button"
                      data-testid="enter-vr-lab-btn"
                      onClick={onEnterVR}
                      title="Masuk ke mode Imersif WebXR / VR"
                      className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        isVRActive
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text)] hover:bg-[var(--comfort-border)]/60'
                      }`}
                    >
                      <Glasses className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{isVRActive ? 'Keluar VR' : 'Mode VR'}</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Essential Camera Controls */}
          <div
            role="toolbar"
            aria-label="Kontrol Kamera 3D"
            className="flex items-center gap-0.5"
          >
            <button
              type="button"
              data-testid="camera-reset-btn"
              onClick={() => {
                labSound.playClick(540);
                onResetCamera();
              }}
              aria-label="Reset View Kamera 3D"
              title="Reset sudut pandang kamera"
              className={`px-1.5 py-1 rounded-lg text-2xs transition-colors cursor-pointer flex items-center ${idleBtnClass}`}
            >
              <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                onSelectPreset('isometric');
              }}
              className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer shrink-0 ${
                activePreset === 'isometric' ? activeBtnClass : idleBtnClass
              }`}
            >
              3D
            </button>

            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                onSelectPreset('front');
              }}
              className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer shrink-0 ${
                activePreset === 'front' || activePreset === 'ecliptic'
                  ? activeBtnClass
                  : idleBtnClass
              }`}
            >
              {frontLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                onSelectPreset('top');
              }}
              className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer shrink-0 ${
                activePreset === 'top' ? activeBtnClass : idleBtnClass
              }`}
            >
              Atas
            </button>

            <button
              type="button"
              onClick={() => {
                labSound.playClick(600);
                onSelectPreset('focus');
              }}
              className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer shrink-0 ${
                activePreset === 'focus' ? activeBtnClass : idleBtnClass
              }`}
            >
              Fokus
            </button>

            <span className="h-3.5 w-px bg-[var(--comfort-border)] mx-0.5 shrink-0" aria-hidden="true" />

            <button
              type="button"
              data-testid="scene-3d-tools-popover-btn"
              onClick={() => {
                labSound.playClick(600);
                setToolsOpen((prev) => !prev);
              }}
              aria-expanded={toolsOpen}
              title="Alat 3D, Label Konsep, Inspektor & Pencahayaan"
              className={`px-2 py-1 text-2xs rounded-lg transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                toolsOpen || activeToolsCount > 0 ? activeBtnClass : idleBtnClass
              }`}
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Alat</span>
              {activeToolsCount > 0 && (
                <span className="font-mono text-2xs opacity-90">{activeToolsCount}</span>
              )}
            </button>

            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh 3D'}
                title={isFullscreen ? 'Keluar Layar Penuh' : 'Perluas Layar Penuh 3D'}
                className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${idleBtnClass}`}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              data-testid="toggle-3d-dock-btn"
              onClick={() => {
                labSound.playClick(500);
                setToolsOpen(false);
                setCollapsed(true);
              }}
              aria-label="Sembunyikan Dok Kontrol 3D"
              title="Sembunyikan dok kamera (H)"
              className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${idleBtnClass}`}
            >
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
