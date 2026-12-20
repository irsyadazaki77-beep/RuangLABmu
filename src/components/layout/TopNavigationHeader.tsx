import React, { Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Atom, Award, CheckCircle2, HelpCircle, Search, X, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { ExperimentModule } from '../../registry/experimentRegistry';
import { ExperimentRecord } from '../../utils/scienceEngine';
import { Lab3DSnapshot } from '../ui/ScientificEnhancementSuite';
import { labSound } from '../../utils/soundEngine';
import { useLabStore } from '../../stores/useLabStore';
import { StudentWorkflowStepper } from './StudentWorkflowStepper';
import { useUIStore } from '../../stores/useUIStore';
import { useCollabStore } from '../../stores/useCollabStore';
import { buildShareableModuleUrl } from '../../hooks/useUrlRouterSync';
import { ComfortThemeMode } from '../ui/VisualComfortToolbar';
import {
  GamificationProfile,
  ScientificBadge,
  loadGamificationProfile,
  subscribeGamification,
} from '../../services/gamificationEngine';
import { setAppLanguage } from '../../i18n';
import { useOfflineOutboxStatus } from '../../utils/offlineOutbox';
import { ConnectivityPopover, ConnectivityMode } from './header/ConnectivityPopover';
import { CollabRoomPopover } from './header/CollabRoomPopover';
import { UserSettingsPopover } from './header/UserSettingsPopover';
import { ModalLoadingFallback } from '../common/ModalLoadingFallback';

const TeacherGradebookHub = React.lazy(() => import('../teacher/TeacherGradebookHub'));
const StudentPortfolioModal = React.lazy(() => import('../portfolio/StudentPortfolioModal'));
const BadgeNotificationModal = React.lazy(() =>
  import('../ui/BadgeNotificationModal').then((m) => ({ default: m.BadgeNotificationModal }))
);
const UserAuthModal = React.lazy(() =>
  import('../auth/UserAuthModal').then((m) => ({ default: m.UserAuthModal }))
);
import { usePersistentAuth } from '../../hooks/usePersistentAuth';

export interface TopNavigationHeaderProps {
  experimentModule: ExperimentModule;
  recordsCount: number;
  lksGraded: boolean;
  notificationsCount: number;
  hasLowR2Alert: boolean;
  studentProfiles: Array<{ name: string; group: string }>;
  selectedProfileIdx: number;
  onSelectProfileIdx: (idx: number) => void;
  records?: ExperimentRecord[];
  capturedSnapshots?: Lab3DSnapshot[];
  bestRSquared?: number;
  latestLksScore?: number;
  onLeaveRoom?: () => void;
  onToggleTeacherFreeze?: (isFrozen: boolean) => void;
}

export const TopNavigationHeader: React.FC<TopNavigationHeaderProps> = ({
  experimentModule,
  recordsCount,
  lksGraded,
  notificationsCount,
  hasLowR2Alert,
  studentProfiles,
  selectedProfileIdx,
  records = [],
  capturedSnapshots = [],
  bestRSquared = 0,
  latestLksScore = 0,
  onLeaveRoom,
  onToggleTeacherFreeze,
}) => {
  const { t, i18n } = useTranslation();
  const activeLang: 'id' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'id';
  usePersistentAuth();

  const {
    activeDomain,
    activeModuleId,
    isLobbyMode,
    setIsLobbyMode,
    workflowStep,
    setWorkflowStep,
    userRole,
    setUserRole,
    academicLevel,
  } = useLabStore(
    useShallow((s) => ({
      activeDomain: s.activeDomain,
      activeModuleId: s.activeModuleId,
      isLobbyMode: s.isLobbyMode,
      setIsLobbyMode: s.setIsLobbyMode,
      workflowStep: s.workflowStep,
      setWorkflowStep: s.setWorkflowStep,
      userRole: s.userRole,
      setUserRole: s.setUserRole,
      academicLevel: s.academicLevel,
    }))
  );

  const {
    drawerOpen,
    toggleDrawer,
    setDrawerTab,
    comfortPrefs,
    setComfortPrefs,
    activeModal,
    openModal,
    closeModal,
    setOnboardingTourOpen,
    liteDeviceMode,
    toggleLiteDeviceMode,
    liteModeNotification,
    setLiteModeNotification,
    systemNotice,
    setSystemNotice,
    projectorMode,
    toggleProjectorMode,
    teacherViewMode,
  } = useUIStore(
    useShallow((s) => ({
      drawerOpen: s.drawerOpen,
      toggleDrawer: s.toggleDrawer,
      setDrawerTab: s.setDrawerTab,
      comfortPrefs: s.comfortPrefs,
      setComfortPrefs: s.setComfortPrefs,
      activeModal: s.activeModal,
      openModal: s.openModal,
      closeModal: s.closeModal,
      setOnboardingTourOpen: s.setOnboardingTourOpen,
      liteDeviceMode: s.liteDeviceMode,
      toggleLiteDeviceMode: s.toggleLiteDeviceMode,
      liteModeNotification: s.liteModeNotification,
      setLiteModeNotification: s.setLiteModeNotification,
      systemNotice: s.systemNotice,
      setSystemNotice: s.setSystemNotice,
      projectorMode: s.projectorMode,
      toggleProjectorMode: s.toggleProjectorMode,
      teacherViewMode: s.teacherViewMode,
    }))
  );

  const {
    wsConnected,
    activeRoomId,
    roomPin,
    roomMembers,
    isFrozenByTeacher,
    openRoomModal,
  } = useCollabStore(
    useShallow((s) => ({
      wsConnected: s.wsConnected,
      activeRoomId: s.activeRoomId,
      roomPin: s.roomPin,
      roomMembers: s.roomMembers,
      isFrozenByTeacher: s.isFrozenByTeacher,
      openRoomModal: s.openRoomModal,
    }))
  );

  const tierShortLabel =
    academicLevel === 'smp' ? 'SMP' : academicLevel === 'mahasiswa' ? 'MHS' : 'SMA';

  const [isGradebookOpen, setIsGradebookOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [shareToastState, setShareToastState] = useState<{ ok: boolean; text: string } | null>(null);
  const [isConnectivityTooltipOpen, setIsConnectivityTooltipOpen] = useState(false);

  const prefsContainerRef = useRef<HTMLDivElement>(null);
  const collabContainerRef = useRef<HTMLDivElement>(null);
  const shareToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shareToastTimerRef.current) {
        clearTimeout(shareToastTimerRef.current);
        shareToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!prefsOpen && !collabOpen && !isConnectivityTooltipOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (prefsOpen && prefsContainerRef.current && !prefsContainerRef.current.contains(target)) {
        setPrefsOpen(false);
      }
      if (collabOpen && collabContainerRef.current && !collabContainerRef.current.contains(target)) {
        setCollabOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPrefsOpen(false);
        setCollabOpen(false);
        setIsConnectivityTooltipOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [prefsOpen, collabOpen, isConnectivityTooltipOpen]);

  const [gamificationProfile, setGamificationProfile] = useState<GamificationProfile>(() =>
    loadGamificationProfile()
  );
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
  const [badgeToastVisible, setBadgeToastVisible] = useState(false);
  const [newlyUnlockedBadge, setNewlyUnlockedBadge] = useState<ScientificBadge | null>(null);
  const [recentXpDelta, setRecentXpDelta] = useState<number>(0);
  const badgeToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setGamificationProfile(loadGamificationProfile());
    const unsub = subscribeGamification((updatedProfile, latestBadge, xpDelta) => {
      setGamificationProfile(updatedProfile);
      if (latestBadge) {
        setNewlyUnlockedBadge(latestBadge);
        setRecentXpDelta(xpDelta);
        setBadgeToastVisible(true);
        if (badgeToastTimerRef.current) clearTimeout(badgeToastTimerRef.current);
        badgeToastTimerRef.current = setTimeout(() => {
          badgeToastTimerRef.current = null;
          setBadgeToastVisible(false);
        }, 4800);
      }
    });
    return () => {
      unsub();
      if (badgeToastTimerRef.current) {
        clearTimeout(badgeToastTimerRef.current);
        badgeToastTimerRef.current = null;
      }
    };
  }, []);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const outboxStatus = useOfflineOutboxStatus();

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isLocalLanHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
    hostname.endsWith('.local');

  const connectivityMode: ConnectivityMode =
    wsConnected && isLocalLanHost
      ? 'lan-hotspot'
      : isOnline
      ? 'online-cloud'
      : 'offline-standalone';

  useEffect(() => {
    if (activeModal === 'gradebook') {
      setIsGradebookOpen(true);
    }
  }, [activeModal]);

  useEffect(() => {
    if (isLobbyMode || userRole !== 'siswa') return;

    const handleStageShortcut = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        const targetStep = Number(e.key) as 1 | 2 | 3 | 4;
        labSound.playClick(580);
        setWorkflowStep(targetStep);
      }
    };

    window.addEventListener('keydown', handleStageShortcut);
    return () => window.removeEventListener('keydown', handleStageShortcut);
  }, [isLobbyMode, userRole, setWorkflowStep]);

  const handleShareModuleLink = async () => {
    labSound.playClick(680);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ruanglabmu.app';
    const shareUrl = buildShareableModuleUrl(
      origin,
      activeDomain,
      activeModuleId || experimentModule.id,
      workflowStep,
      activeRoomId
    );
    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const temp = document.createElement('textarea');
        temp.value = shareUrl;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        copied = document.execCommand('copy');
        document.body.removeChild(temp);
      } catch {
        copied = false;
      }
    }
    setShareToastState(
      copied
        ? { ok: true, text: 'Tautan praktikum berhasil disalin!' }
        : { ok: false, text: `Gagal menyalin otomatis. Salin manual: ${shareUrl}` }
    );
    if (shareToastTimerRef.current) clearTimeout(shareToastTimerRef.current);
    shareToastTimerRef.current = setTimeout(() => {
      shareToastTimerRef.current = null;
      setShareToastState(null);
    }, copied ? 2800 : 6000);
  };


  const handleThemeSwitch = (theme: ComfortThemeMode) => {
    labSound.playClick();
    setComfortPrefs({ theme });
  };

  const handleLanguageSwitch = (lang: 'id' | 'en') => {
    labSound.playClick();
    setAppLanguage(lang);
  };

  const isFullBleedActiveLab =
    !isLobbyMode &&
    ((userRole === 'siswa' && workflowStep === 2) ||
      (userRole === 'pengajar' && teacherViewMode === 'lab3d'));

  const memberCount = Object.keys(roomMembers).length;
  const activeProfile = studentProfiles[selectedProfileIdx] ?? studentProfiles[0];

  return (
    <>
      {!isFullBleedActiveLab && (
        <header
          className="sticky top-0 shrink-0 h-14 comfort-header-surface flex flex-nowrap items-center justify-between gap-x-1.5 sm:gap-x-2.5 lg:gap-3 px-2.5 sm:px-5 border-b border-[var(--comfort-border)] text-[var(--comfort-text)] z-40 select-none transition-colors duration-200 overflow-x-clip"
        >
          {/* Zone 1: Brand Wordmark + Concise Module Breadcrumb */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                setIsLobbyMode(true);
              }}
              aria-label="Kembali ke RuangLABmu Lobby"
              className="flex items-center gap-1.5 sm:gap-2 min-h-[36px] shrink-0 cursor-pointer hover:opacity-85 transition-opacity rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-lg bg-[var(--comfort-accent-solid)] flex items-center justify-center shrink-0 shadow-sm ring-1 ring-inset ring-white/25">
                <Atom className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span className="font-bold text-sm sm:text-base tracking-tight whitespace-nowrap">
                RuangLABmu
              </span>
            </button>

            {!isLobbyMode && (
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 pl-1.5 sm:pl-2 border-l border-[var(--comfort-border)] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick();
                    setIsLobbyMode(true);
                  }}
                  aria-label="Kembali ke Katalog Laboratorium"
                  className="font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-accent)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] rounded"
                >
                  {t('nav.backToCatalog')}
                </button>
                <span className="hidden lg:inline text-[var(--comfort-text-muted)]" aria-hidden="true">
                  ·
                </span>
                <span
                  title={experimentModule.title}
                  className="hidden lg:inline font-semibold truncate max-w-[125px] xl:max-w-[155px] 2xl:max-w-[220px]"
                >
                  {experimentModule.title}
                </span>
                <span className="hidden 2xl:inline text-[var(--comfort-text-muted)] font-mono text-2xs shrink-0 tabular-nums">
                  {tierShortLabel}
                </span>
              </div>
            )}
          </div>

          {/* Zone 2: Workflow Stepper (Stages 1/3/4) — Lobby search lives cleanly inside LabLobbyHub */}
          {!isLobbyMode && userRole === 'siswa' && (
            <div className="hidden md:flex flex-1 items-center justify-center min-w-0">
              <StudentWorkflowStepper
                workflowStep={workflowStep}
                setWorkflowStep={setWorkflowStep}
                recordsCount={recordsCount}
                lksGraded={lksGraded}
              />
            </div>
          )}

          {/* Zone 3: Quick Command Palette (Ctrl+K) · Cara Pakai · Connectivity · Meja Bersama · Profile & Settings */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
            <button
              type="button"
              data-testid="top-nav-command-palette-btn"
              onClick={() => {
                labSound.playClick(640);
                openModal('command-palette');
              }}
              aria-label="Cari Cepat & Pintasan (Ctrl+K)"
              title="Cari modul atau jalankan aksi cepat (Pintasan: Ctrl+K)"
              className="inline-flex items-center justify-center gap-1.5 h-8 min-w-[32px] px-1.5 sm:px-2.5 rounded-lg text-xs font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-accent)] hover:bg-[var(--comfort-surface-subtle)] border border-transparent hover:border-[var(--comfort-border)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{t('nav.search')}</span>
              <kbd className="hidden lg:inline-block px-1 py-0.5 rounded bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] font-mono text-2xs leading-none opacity-80">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              data-testid="lobby-help-guide-btn"
              onClick={() => {
                labSound.playClick(620);
                setOnboardingTourOpen(true);
              }}
              aria-label="Buka Panduan Cara Pakai RuangLABmu"
              title="Lihat panduan singkat cara menggunakan laboratorium"
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--comfort-text-muted)] hover:text-[var(--comfort-accent)] hover:bg-[var(--comfort-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)]"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('lobby.helpGuide')}</span>
            </button>

            <ConnectivityPopover
              isOpen={isConnectivityTooltipOpen}
              onToggle={() => setIsConnectivityTooltipOpen((prev) => !prev)}
              onClose={() => setIsConnectivityTooltipOpen(false)}
              connectivityMode={connectivityMode}
              hostname={hostname}
              wsConnected={wsConnected}
              isOnline={isOnline}
              outboxStatus={outboxStatus}
            />

            <CollabRoomPopover
              containerRef={collabContainerRef}
              isOpen={collabOpen}
              onToggle={() => {
                setPrefsOpen(false);
                setCollabOpen((prev) => !prev);
              }}
              onClose={() => setCollabOpen(false)}
              activeRoomId={activeRoomId}
              roomPin={roomPin}
              memberCount={memberCount}
              userRole={userRole}
              isFrozenByTeacher={isFrozenByTeacher}
              onOpenRoomModal={openRoomModal}
              onLeaveRoom={onLeaveRoom}
              onToggleTeacherFreeze={onToggleTeacherFreeze}
            />

            <UserSettingsPopover
              containerRef={prefsContainerRef}
              isOpen={prefsOpen}
              onToggle={() => {
                setCollabOpen(false);
                setPrefsOpen((prev) => !prev);
              }}
              onClose={() => setPrefsOpen(false)}
              userRole={userRole}
              setUserRole={setUserRole}
              activeProfile={activeProfile}
              gamificationProfile={gamificationProfile}
              hasLowR2Alert={hasLowR2Alert}
              notificationsCount={notificationsCount}
              drawerOpen={drawerOpen}
              toggleDrawer={toggleDrawer}
              setDrawerTab={setDrawerTab}
              comfortPrefs={comfortPrefs}
              onThemeSwitch={handleThemeSwitch}
              activeLang={activeLang}
              onLanguageSwitch={handleLanguageSwitch}
              projectorMode={projectorMode}
              toggleProjectorMode={toggleProjectorMode}
              liteDeviceMode={liteDeviceMode}
              toggleLiteDeviceMode={toggleLiteDeviceMode}
              experimentModule={experimentModule}
              onShareModuleLink={handleShareModuleLink}
              onOpenGradebook={() => {
                setIsGradebookOpen(true);
                openModal('gradebook');
              }}
              openModal={openModal}
              setOnboardingTourOpen={setOnboardingTourOpen}
            />
          </div>
        </header>
      )}

      {/* Mobile Compact Workflow Stepper for Stages 1, 3, 4 so phone users always see their stage */}
      {!isFullBleedActiveLab && !isLobbyMode && userRole === 'siswa' && (
        <div
          aria-label="Tahapan Praktikum Mobile"
          className="md:hidden sticky top-14 z-30 comfort-header-surface border-b border-[var(--comfort-border)] px-3 py-1.5 flex items-center justify-center overflow-x-auto no-scrollbar"
        >
          <StudentWorkflowStepper
            workflowStep={workflowStep}
            setWorkflowStep={setWorkflowStep}
            recordsCount={recordsCount}
            lksGraded={lksGraded}
          />
        </div>
      )}

      {shareToastState && (
        <div
          role="status"
          data-testid="share-link-toast"
          className={`fixed top-16 right-4 z-50 max-w-[calc(100vw-32px)] px-3.5 py-2 rounded-lg text-white text-xs font-semibold shadow-lg flex items-center gap-2 ${
            shareToastState.ok ? 'bg-[var(--comfort-accent-solid)]' : 'bg-amber-700'
          }`}
        >
          {shareToastState.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span className="break-all">{shareToastState.text}</span>
        </div>
      )}

      {systemNotice && (
        <div
          role="alert"
          data-testid="system-notice-toast"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)] px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold shadow-lg flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{systemNotice}</span>
          <button
            type="button"
            onClick={() => setSystemNotice(null)}
            className="text-2xs underline opacity-95 hover:opacity-100 shrink-0 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Tutup
          </button>
        </div>
      )}

      {isGradebookOpen && (
        <Suspense fallback={<ModalLoadingFallback label="Membuka Buku Nilai Guru..." />}>
          <TeacherGradebookHub
            isOpen={isGradebookOpen}
            onClose={() => {
              setIsGradebookOpen(false);
              if (activeModal === 'gradebook') closeModal();
            }}
            activeRoomId={activeRoomId || undefined}
          />
        </Suspense>
      )}

      {activeModal === 'portfolio' && (
        <Suspense fallback={<ModalLoadingFallback label="Membuka Portofolio Siswa..." />}>
          <StudentPortfolioModal
            isOpen={activeModal === 'portfolio'}
            onClose={closeModal}
            studentName={activeProfile?.name || 'Siswa'}
            studentGroup={activeProfile?.group || 'Kelompok 1'}
            profile={gamificationProfile}
            records={records}
            snapshots={capturedSnapshots}
            bestRSquared={bestRSquared}
            lksGraded={lksGraded}
            latestLksScore={latestLksScore}
            activeModuleTitle={experimentModule.title}
          />
        </Suspense>
      )}

      {activeModal === 'auth' && (
        <Suspense fallback={<ModalLoadingFallback label="Membuka Portal Akun..." />}>
          <UserAuthModal
            isOpen={activeModal === 'auth'}
            onClose={closeModal}
            defaultDisplayName={activeProfile?.name || ''}
          />
        </Suspense>
      )}

      {/* Calm Non-Blocking Badge Toast positioned bottom-left so it never overlaps Stage 2 HUD drawers or bottom dock */}
      <AnimatePresence>
        {badgeToastVisible && newlyUnlockedBadge && !isBadgeModalOpen && (
          <motion.div
            key="badge-unlocked-toast"
            role="status"
            aria-live="polite"
            data-testid="badge-unlocked-toast"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-16 lg:bottom-3 left-3 sm:left-4 z-50 max-w-[calc(100vw-24px)] sm:max-w-[300px] rounded-xl bg-[var(--comfort-surface)] text-[var(--comfort-text)] border border-[var(--comfort-accent-border)] shadow-lg px-3 py-2 flex items-center gap-2.5"
          >
            <span className="w-7 h-7 rounded-lg bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                Lencana: {newlyUnlockedBadge.title}
              </div>
              <div className="text-2xs text-[var(--comfort-text-muted)] font-mono tabular-nums">
                +{recentXpDelta} XP · Klik Lihat
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                labSound.playClick();
                setBadgeToastVisible(false);
                setIsBadgeModalOpen(true);
              }}
              className="px-2 py-1 rounded-lg bg-[var(--comfort-accent-soft)] text-[var(--comfort-accent)] text-2xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Lihat
            </button>
            <button
              type="button"
              onClick={() => setBadgeToastVisible(false)}
              aria-label="Tutup notifikasi lencana"
              className="p-1 rounded-md text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {isBadgeModalOpen && (
        <Suspense fallback={null}>
          <BadgeNotificationModal
            isOpen={isBadgeModalOpen}
            onClose={() => {
              setIsBadgeModalOpen(false);
              setNewlyUnlockedBadge(null);
            }}
            profile={gamificationProfile}
            newlyUnlockedBadge={newlyUnlockedBadge}
            recentXpDelta={recentXpDelta}
          />
        </Suspense>
      )}

      {liteModeNotification && (
        <div
          role="status"
          data-testid="lite-mode-notification-toast"
          className="fixed bottom-[120px] lg:bottom-[106px] left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[var(--comfort-surface)] text-[var(--comfort-text)] font-semibold text-xs shadow-lg flex items-center gap-2 border border-[var(--comfort-accent-border)] cursor-pointer max-w-[calc(100vw-24px)]"
          onClick={() => setLiteModeNotification(null)}
        >
          <Zap className="w-4 h-4 text-[var(--comfort-warning)] shrink-0" />
          <span>{liteModeNotification}</span>
          <span className="text-2xs text-[var(--comfort-text-muted)] underline ml-1">(Tutup)</span>
        </div>
      )}
    </>
  );
};
