import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronDown,
  Compass,
  Flame,
  HelpCircle,
  Layers,
  Play,
  Search,
  SearchX,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { LOBBY_BEGINNER_ROADMAP } from '../utils/guidedFlowHelper';
import {
  ACCORDION_BODY_VARIANTS,
  BANNER_SLIDE_VARIANTS,
  EASE_STUDIO,
  SPRING_LAYOUT_PILL,
  SPRING_TACTILE,
} from '../styles/motionPresets';
import {
  ExperimentModule,
  EducationTier,
  EXPERIMENT_CATALOG,
  getExperimentById,
} from '../registry/experimentRegistry';
import {
  CURRICULUM_CHAPTERS,
  CurriculumChapter,
} from '../registry/curriculumChapters';
import { labSound } from '../utils/soundEngine';
import { ComfortThemeMode } from './ui/VisualComfortToolbar';
import {
  ScientificBadge,
  AchievementBadgesStrip,
} from './ui/ScientificEnhancementSuite';
import { useShallow } from 'zustand/react/shallow';
import { useCollabStore } from '../stores/useCollabStore';
import { useLabStore } from '../stores/useLabStore';
import { useUIStore } from '../stores/useUIStore';
import { useAuthStore } from '../stores/useAuthStore';
import {
  loadLastOpenedModuleId,
  saveLastOpenedModuleId,
  loadGamificationProfile,
  subscribeGamification,
  getLevelProgress,
  GamificationProfile,
  SCIENTIFIC_BADGES_CATALOG,
} from '../services/gamificationEngine';
import {
  filterCurriculumChapters,
  filterExperimentModules,
  formatCleanEquation,
} from '../utils/spatialHudHelpers';
import { SciFormula } from './ui/ScientificNotation';
import {
  computeDomainCurriculumProgress,
  loadBookmarkedModuleIds,
  saveBookmarkedModuleIds,
  toggleModuleBookmarkList,
} from '../utils/classAnalyticsEngine';
import {
  DOMAIN_ICONS,
  DOMAIN_PREVIEW_IMAGES,
  chapterMatchesJenjang,
} from './lobby/lobbyFormatters';
import { ChapterCatalogCard, ModuleCatalogCard } from './lobby/ModuleCatalogCard';
import { ScienceDomainExplorerGrid } from './lobby/ScienceDomainExplorerGrid';
import { RoomCollabModal } from './lobby/RoomCollabModal';
import { ChapterDetailModal } from './lobby/ChapterDetailModal';

interface LabLobbyHubProps {
  activeTier: EducationTier;
  studentName: string;
  studentGroup: string;
  completedModuleIds: string[];
  recordsCount: number;
  onTierChange: (tier: EducationTier) => void;
  onSelectExperiment: (experiment: ExperimentModule) => void;
  onOpenMysteryExam?: () => void;
  comfortTheme?: ComfortThemeMode;
  onChangeComfortTheme?: (theme: ComfortThemeMode) => void;
  badges?: ScientificBadge[];
  onCreateRoom?: (
    pin: string,
    domain: 'physics' | 'chemistry' | 'biology' | 'astronomy' | 'earth',
    moduleId: string,
    customRoomId?: string
  ) => void;
  onJoinRoom?: (roomId: string, pin: string, joinAsRole?: 'teacher' | 'student') => void;
  onLeaveRoom?: () => void;
  onToggleTeacherFreeze?: (isFrozen: boolean) => void;
}

export const LabLobbyHub: React.FC<LabLobbyHubProps> = ({
  activeTier,
  studentName,
  studentGroup,
  completedModuleIds,
  recordsCount,
  onTierChange,
  onSelectExperiment,
  onOpenMysteryExam,
  badges = [],
  onCreateRoom,
  onJoinRoom,
}) => {
  const { t } = useTranslation();
  const [jenjangFilter, setJenjangFilter] = useState<'all' | EducationTier>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'completed' | 'bookmarked'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadBookmarkedModuleIds());
  const [detailChapter, setDetailChapter] = useState<CurriculumChapter | null>(null);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState<boolean>(false);
  const [roadmapExpanded, setRoadmapExpanded] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ruanglab:lobby_roadmap_hidden') === 'false';
    } catch {
      return false;
    }
  });
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [gamificationProfile, setGamificationProfile] = useState<GamificationProfile>(() =>
    loadGamificationProfile()
  );
  const inlineSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGamificationProfile(loadGamificationProfile());
    return subscribeGamification((updated) => {
      setGamificationProfile(updated);
    });
  }, []);

  const handleToggleBookmark = (moduleId: string) => {
    setBookmarkedIds((prev) => {
      const next = toggleModuleBookmarkList(prev, moduleId);
      saveBookmarkedModuleIds(next);
      return next;
    });
  };

  const { userRole, setUserRole, setActiveSandboxMode } = useLabStore(
    useShallow((s) => ({
      userRole: s.userRole,
      setUserRole: s.setUserRole,
      setActiveSandboxMode: s.setActiveSandboxMode,
    }))
  );

  const {
    openModal,
    setOnboardingTourOpen,
    lobbySearchQuery,
    setLobbySearchQuery,
    lobbyViewMode,
    setLobbyViewMode,
    lobbySelectedDomain,
    setLobbySelectedDomain,
  } = useUIStore(
    useShallow((s) => ({
      openModal: s.openModal,
      setOnboardingTourOpen: s.setOnboardingTourOpen,
      lobbySearchQuery: s.lobbySearchQuery,
      setLobbySearchQuery: s.setLobbySearchQuery,
      lobbyViewMode: s.lobbyViewMode,
      setLobbyViewMode: s.setLobbyViewMode,
      lobbySelectedDomain: s.lobbySelectedDomain,
      setLobbySelectedDomain: s.setLobbySelectedDomain,
    }))
  );

  const {
    activeCustomMission,
    isRoomModalOpen,
    roomModalMode,
    roomError,
    openRoomModal,
    closeRoomModal,
    setRoomError,
  } = useCollabStore(
    useShallow((s) => ({
      activeCustomMission: s.activeCustomMission,
      isRoomModalOpen: s.isRoomModalOpen,
      roomModalMode: s.roomModalMode,
      roomError: s.roomError,
      openRoomModal: s.openRoomModal,
      closeRoomModal: s.closeRoomModal,
      setRoomError: s.setRoomError,
    }))
  );

  const [lastModuleId, setLastModuleId] = useState<string | null>(() =>
    loadLastOpenedModuleId()
  );
  const [dailyChallengeToast, setDailyChallengeToast] = useState<string | null>(null);
  const [pendingDailyModule, setPendingDailyModule] = useState<ExperimentModule | null>(null);
  const [lanInfo, setLanInfo] = useState<{
    ip: string;
    port: number;
    localUrl: string;
    allLanIps: string[];
  } | null>(null);

  useEffect(() => {
    setLastModuleId(loadLastOpenedModuleId());
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('.run.app')) {
      return;
    }
    fetch('/api/lan-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || data.isLocalHotspotReady === false) return;
        const primary = String(data.primaryLanIp || data.primaryIp || data.ip || '');
        if (
          primary &&
          !primary.startsWith('169.254.') &&
          !primary.startsWith('0.') &&
          primary !== '127.0.0.1'
        ) {
          const port = data.port || 3000;
          const allIps =
            Array.isArray(data.allLanIps) && data.allLanIps.length > 0
              ? data.allLanIps.filter(
                  (ip: string) => ip && !ip.startsWith('169.254.') && !ip.startsWith('0.')
                )
              : [primary];
          setLanInfo({
            ip: primary,
            port,
            localUrl: `http://${primary}:${port}`,
            allLanIps: allIps.length > 0 ? allIps : [primary],
          });
        }
      })
      .catch(() => {
        // Silently ignore when offline
      });
  }, []);

  useEffect(() => {
    if (!detailChapter) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailChapter(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailChapter]);

  // Global '/' shortcut to focus Lobby inline search
  useEffect(() => {
    const onSlashKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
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
      e.preventDefault();
      inlineSearchRef.current?.focus();
    };
    window.addEventListener('keydown', onSlashKey);
    return () => window.removeEventListener('keydown', onSlashKey);
  }, []);

  const lastOpenedModule = useMemo(() => {
    if (!lastModuleId) return null;
    return getExperimentById(lastModuleId) || null;
  }, [lastModuleId]);

  const handleSelectAndTrackExperiment = (exp: ExperimentModule) => {
    saveLastOpenedModuleId(exp.id);
    setLastModuleId(exp.id);
    setDetailChapter(null);
    onSelectExperiment(exp);
  };

  const handleStartDailyLabChallenge = () => {
    labSound.playClick(640);
    const candidates = EXPERIMENT_CATALOG.filter((m) =>
      m.supportedTiers.includes(activeTier)
    );
    const pool = candidates.length > 0 ? candidates : EXPERIMENT_CATALOG;
    const randomIdx = Math.floor(Math.random() * pool.length);
    const chosenModule = pool[randomIdx] || EXPERIMENT_CATALOG[0];

    setPendingDailyModule(chosenModule);
    setDailyChallengeToast(
      `Tantangan hari ini: ${chosenModule.title}. Selesaikan praktikum untuk mendapatkan XP!`
    );
  };

  const filteredChapters = useMemo(() => {
    const byDomainAndQuery = filterCurriculumChapters(CURRICULUM_CHAPTERS, {
      domain: lobbySelectedDomain,
      searchQuery: lobbySearchQuery,
      modules: EXPERIMENT_CATALOG,
    });
    return byDomainAndQuery.filter((ch) => {
      if (!chapterMatchesJenjang(ch, jenjangFilter)) return false;
      if (statusFilter === 'all' && difficultyFilter === 'all') return true;
      const chapterMods = ch.moduleIds
        .map((id) => getExperimentById(id))
        .filter((m): m is ExperimentModule => Boolean(m));
      return chapterMods.some((mod) => {
        if (difficultyFilter !== 'all' && mod.difficulty !== difficultyFilter) return false;
        if (statusFilter === 'completed' && !completedModuleIds.includes(mod.id)) return false;
        if (statusFilter === 'todo' && completedModuleIds.includes(mod.id)) return false;
        if (statusFilter === 'bookmarked' && !bookmarkedIds.includes(mod.id)) return false;
        return true;
      });
    });
  }, [lobbySelectedDomain, lobbySearchQuery, jenjangFilter, statusFilter, difficultyFilter, completedModuleIds, bookmarkedIds]);

  const domainCurriculumProgress = useMemo(
    () => computeDomainCurriculumProgress(EXPERIMENT_CATALOG, completedModuleIds),
    [completedModuleIds]
  );

  const filteredModules = useMemo(() => {
    const base = filterExperimentModules(EXPERIMENT_CATALOG, {
      domain: lobbySelectedDomain,
      activeTier: jenjangFilter === 'all' ? activeTier : jenjangFilter,
      searchQuery: lobbySearchQuery,
      respectTierFilter: jenjangFilter !== 'all',
    });
    return base.filter((mod) => {
      if (difficultyFilter !== 'all' && mod.difficulty !== difficultyFilter) {
        return false;
      }
      if (statusFilter === 'completed' && !completedModuleIds.includes(mod.id)) {
        return false;
      }
      if (statusFilter === 'todo' && completedModuleIds.includes(mod.id)) {
        return false;
      }
      if (statusFilter === 'bookmarked' && !bookmarkedIds.includes(mod.id)) {
        return false;
      }
      return true;
    });
  }, [
    lobbySelectedDomain,
    activeTier,
    lobbySearchQuery,
    jenjangFilter,
    difficultyFilter,
    statusFilter,
    completedModuleIds,
    bookmarkedIds,
  ]);

  const detailChapterModules = useMemo(() => {
    if (!detailChapter) return [];
    return detailChapter.moduleIds
      .map((id) => getExperimentById(id))
      .filter((m): m is ExperimentModule => Boolean(m));
  }, [detailChapter]);

  const continueTargetModule = useMemo(() => {
    if (lastOpenedModule) return lastOpenedModule;
    if (lobbySelectedDomain !== 'all') {
      const domainMatch = EXPERIMENT_CATALOG.find(
        (m) => m.domain === lobbySelectedDomain && m.supportedTiers.includes(activeTier)
      );
      if (domainMatch) return domainMatch;
    }
    return (
      EXPERIMENT_CATALOG.find((m) => m.supportedTiers.includes(activeTier)) ||
      EXPERIMENT_CATALOG[0]
    );
  }, [lastOpenedModule, lobbySelectedDomain, activeTier]);

  const cardTierLabel = jenjangFilter === 'all' ? activeTier : jenjangFilter;
  const hasActiveFilters = Boolean(
    lobbySearchQuery.trim() ||
      lobbySelectedDomain !== 'all' ||
      jenjangFilter !== 'all' ||
      statusFilter !== 'all' ||
      difficultyFilter !== 'all'
  );

  const levelInfo = useMemo(
    () => getLevelProgress(gamificationProfile.xp),
    [gamificationProfile.xp]
  );

  const spotlightPreviewUrl = DOMAIN_PREVIEW_IMAGES[continueTargetModule.domain];
  const spotlightDesc =
    continueTargetModule.theorySummary.split('.')[0]?.trim() + '.' ||
    continueTargetModule.theorySummary;
  const spotlightEquation = continueTargetModule.keyEquations?.[0] || '';
  const SpotlightDomainIcon = DOMAIN_ICONS[continueTargetModule.domain];

  const handleResetAllFilters = () => {
    labSound.playClick();
    setLobbySearchQuery('');
    setLobbySelectedDomain('all');
    setJenjangFilter('all');
    setStatusFilter('all');
    setDifficultyFilter('all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6 select-text">
      {isRoomModalOpen && (
        <RoomCollabModal
          isOpen={isRoomModalOpen}
          mode={roomModalMode}
          roomError={roomError}
          userRole={userRole}
          lanInfo={lanInfo}
          onOpenMode={openRoomModal}
          onClose={closeRoomModal}
          onSetRoomError={setRoomError}
          onSetUserRole={setUserRole}
          onCreateRoom={onCreateRoom}
          onJoinRoom={onJoinRoom}
        />
      )}

      {detailChapter && (
        <ChapterDetailModal
          chapter={detailChapter}
          modules={detailChapterModules}
          completedModuleIds={completedModuleIds}
          onClose={() => setDetailChapter(null)}
          onSelectExperiment={handleSelectAndTrackExperiment}
        />
      )}

      {/* Active Room Custom AI Mission Banner */}
      {activeCustomMission && (
        <div
          data-testid="active-room-custom-mission-card"
          className="rounded-xl bg-[var(--comfort-surface)] border border-[var(--comfort-accent-border)] p-4 sm:p-5 text-[var(--comfort-text)] space-y-3 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-2xs font-mono text-[var(--comfort-accent)] font-semibold">
                <span>Misi Studi Kasus AI · Room {activeCustomMission.roomId}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--comfort-text)] tabular-nums">
                  Target {activeCustomMission.targetVariable.variableLabel}:{' '}
                  {activeCustomMission.targetVariable.minSuccessValue}–
                  {activeCustomMission.targetVariable.maxSuccessValue}{' '}
                  {activeCustomMission.targetVariable.unit}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--comfort-text)]">
                {activeCustomMission.title}
              </h3>
              <p className="text-xs text-[var(--comfort-text-muted)] leading-relaxed comfort-prose">
                {activeCustomMission.narrative}
              </p>
            </div>

            <button
              type="button"
              data-testid="start-room-custom-mission-btn"
              onClick={() => {
                labSound.playClick(640);
                const targetMod =
                  getExperimentById(activeCustomMission.moduleId) || EXPERIMENT_CATALOG[0];
                handleSelectAndTrackExperiment(targetMod);
              }}
              className="px-4 py-2 rounded-lg comfort-btn-primary font-semibold text-xs cursor-pointer shrink-0 transition-colors whitespace-nowrap"
            >
              Kerjakan Misi Ini →
            </button>
          </div>
        </div>
      )}

      {/* Flagship Editorial Hero Spotlight */}
      <section
        data-testid="quick-start-hero-bar"
        aria-label="Sorotan Eksperimen & Progres Belajar Siswa"
        className="studio-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        {/* Left 7 Cols: Editorial Display Headline, Governing Formula, Primary CTA Pair, Quiet Utility Row */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 relative">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2 text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums">
              <SpotlightDomainIcon
                className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-sans font-semibold text-[var(--comfort-accent)]">
                {lastOpenedModule ? t('lobby.continueLab') : t('lobby.featuredLab')}
              </span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="capitalize font-sans">{continueTargetModule.domain}</span>
              {continueTargetModule.chapterNumber && (
                <>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span>Bab {continueTargetModule.chapterNumber}</span>
                </>
              )}
              <span aria-hidden="true" className="opacity-35">·</span>
              <span>{continueTargetModule.estimatedMinutes} mnt</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--comfort-text)] leading-[1.16] text-balance">
              {continueTargetModule.title}
            </h1>

            <p className="text-xs sm:text-sm text-[var(--comfort-text-muted)] line-clamp-2 leading-relaxed comfort-prose">
              {spotlightDesc}
            </p>

            {spotlightEquation && (
              <div className="inline-flex items-center gap-2 pt-0.5 text-xs font-mono text-[var(--comfort-text-muted)]">
                <span className="text-2xs font-sans font-medium opacity-75">Persamaan kunci:</span>
                <span className="font-semibold text-[var(--comfort-accent)]">
                  <SciFormula text={formatCleanEquation(spotlightEquation)} wrap />
                </span>
              </div>
            )}

            <AnimatePresence>
              {dailyChallengeToast && (
                <motion.div
                  key="daily-challenge-toast"
                  variants={BANNER_SLIDE_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="px-3 py-2 rounded-lg bg-[var(--comfort-success-soft)] border border-[var(--comfort-success-border)] text-2xs font-semibold text-[var(--comfort-success)] flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{dailyChallengeToast}</span>
                  {pendingDailyModule && (
                    <button
                      type="button"
                      data-testid="launch-daily-challenge-btn"
                      onClick={() => handleSelectAndTrackExperiment(pendingDailyModule)}
                      className="px-2.5 py-1 rounded-md comfort-btn-primary text-2xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('lobby.openChallenge')} →
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="space-y-4">
            {/* Primary + Secondary CTA Pair */}
            <div className="flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                transition={SPRING_TACTILE}
                data-testid="quick-start-resume-btn"
                onClick={() => {
                  labSound.playClick();
                  handleSelectAndTrackExperiment(continueTargetModule);
                }}
                className="min-h-[42px] px-5 py-2.5 rounded-xl comfort-btn-primary font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>{lastOpenedModule ? t('lobby.continueLab') : t('lobby.startLab')}</span>
              </motion.button>

              <button
                type="button"
                data-testid="open-sandbox-workbench-btn"
                onClick={() => {
                  labSound.playClick(660);
                  setActiveSandboxMode(true);
                }}
                className="min-h-[42px] px-4 py-2.5 rounded-xl comfort-btn-secondary font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                title="Rakit rangkaian listrik, optik, dan percobaan bebas tanpa batas"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
                <span>{t('lobby.freeExperiment')}</span>
              </button>
            </div>

            {/* Quiet Secondary Utility Links */}
            <div className="pt-3.5 border-t border-[var(--comfort-border)]/75 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--comfort-text-muted)]">
              <button
                type="button"
                data-testid="lobby-open-beginner-tour-btn"
                onClick={() => {
                  labSound.playClick(620);
                  setOnboardingTourOpen(true);
                }}
                className="min-h-[32px] py-1 px-1 inline-flex items-center gap-1.5 font-semibold text-[var(--comfort-accent)] hover:underline transition-colors cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('lobby.beginnerGuide')}</span>
              </button>

              <button
                type="button"
                data-testid="daily-lab-challenge-btn"
                onClick={handleStartDailyLabChallenge}
                className="min-h-[32px] py-1 px-1 inline-flex items-center gap-1.5 font-medium hover:text-[var(--comfort-text)] transition-colors cursor-pointer whitespace-nowrap"
                title="Kerjakan tantangan eksperimen acak hari ini dan raih +250 XP"
              >
                <Flame className="w-3.5 h-3.5 text-[var(--comfort-warning)] shrink-0" aria-hidden="true" />
                <span>{t('lobby.dailyChallenge')}</span>
              </button>

              {onOpenMysteryExam && (
                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick();
                    onOpenMysteryExam();
                  }}
                  className="min-h-[32px] py-1 px-1 inline-flex items-center gap-1 font-medium hover:text-[var(--comfort-text)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{t('lobby.practicalExam')}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="lobby-open-ai-mission-builder-btn"
                onClick={() => {
                  labSound.playClick(620);
                  if (!useAuthStore.getState().isTeacherAuthenticated()) {
                    openModal('auth');
                    return;
                  }
                  if (userRole !== 'pengajar') {
                    setUserRole('pengajar');
                  }
                  openModal('ai-mission-builder');
                }}
                className="min-h-[32px] py-1 px-1 inline-flex items-center gap-1.5 font-medium hover:text-[var(--comfort-text)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                <span>{t('lobby.teacherMission')}</span>
              </button>

              <button
                type="button"
                data-testid="lobby-open-stem-portfolio-btn"
                onClick={() => {
                  labSound.playClick();
                  openModal('portfolio');
                }}
                className="min-h-[32px] py-1 px-1 inline-flex items-center gap-1.5 font-medium hover:text-[var(--comfort-text)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                <span>{t('lobby.achievements')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Full-Height Studio Photography + Frosted Telemetry Strip */}
        <div
          data-testid="student-progress-xp-deck"
          className="lg:col-span-5 relative min-h-[240px] lg:h-full bg-slate-900 border-t lg:border-t-0 lg:border-l border-[var(--comfort-border)] flex flex-col justify-end overflow-hidden group"
        >
          {!brokenImages[`hero-${continueTargetModule.domain}`] ? (
            <img
              src={spotlightPreviewUrl}
              alt={`Studio Laboratorium ${continueTargetModule.domain}`}
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenImages((prev) => ({
                  ...prev,
                  [`hero-${continueTargetModule.domain}`]: true,
                }))
              }
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950"
            />
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/10"
          />

          {/* Calibrated Frosted Student Progress Card */}
          <div className="relative z-10 m-3.5 sm:m-4 rounded-xl bg-slate-950/72 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 text-white space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-2xs font-mono text-slate-300 truncate tabular-nums">
                  {studentName || 'Praktikan Sains'} · {studentGroup || 'Kelompok 1'} · {activeTier}
                </div>
                <div className="text-sm font-bold tracking-tight truncate mt-0.5">
                  Lv. {levelInfo.level} · {levelInfo.rankTitle}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-sm font-bold text-teal-300">
                  {gamificationProfile.xp} XP
                </div>
                <div className="text-2xs text-slate-300">
                  {completedModuleIds.length}/{EXPERIMENT_CATALOG.length} modul
                </div>
              </div>
            </div>

            <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.min(1, Math.max(0.04, levelInfo.progressPct / 100)) }}
                transition={{ duration: 0.42, ease: EASE_STUDIO }}
                style={{ transformOrigin: 'left center' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-300"
              />
            </div>

            <div className="flex items-center justify-between text-2xs font-mono text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-teal-300 shrink-0" aria-hidden="true" />
                <span>
                  {recordsCount} {t('lobby.observations')} · {gamificationProfile.unlockedBadges.length}/{SCIENTIFIC_BADGES_CATALOG.length} {t('nav.badges').toLowerCase()}
                </span>
              </span>
              <span className="font-semibold text-white">{t('lobby.curriculum')} {domainCurriculumProgress.overallPct}%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Ultra-Compact Collapsible 4-Step Beginner Orientation Ribbon */}
      <section
        data-testid="lobby-beginner-roadmap"
        aria-label="Alur Praktikum dalam 4 Langkah Mudah"
        className="rounded-xl border border-[var(--comfort-border)] bg-[var(--comfort-surface)]/85 overflow-hidden"
      >
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-4 h-4 text-[var(--comfort-accent)] shrink-0" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-[var(--comfort-text)] truncate">
              {t('lobby.roadmapTitle')}
            </h2>
            {!roadmapExpanded && (
              <span className="hidden md:inline text-2xs text-[var(--comfort-text-muted)] truncate">
                {t('lobby.roadmapSummary')}
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="toggle-lobby-roadmap-btn"
            aria-expanded={roadmapExpanded}
            onClick={() => {
              labSound.playClick();
              setRoadmapExpanded((prev) => {
                const next = !prev;
                try {
                  window.localStorage.setItem('ruanglab:lobby_roadmap_hidden', next ? 'false' : 'true');
                } catch {
                  // ignore storage errors
                }
                return next;
              });
            }}
            className="min-h-[32px] px-2 text-2xs font-semibold text-[var(--comfort-accent)] hover:underline transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {roadmapExpanded ? t('lobby.collapse') : t('lobby.viewDetail')}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {roadmapExpanded && (
            <motion.div
              key="lobby-roadmap-body"
              variants={ACCORDION_BODY_VARIANTS}
              initial="collapsed"
              animate="expanded"
              exit="collapsed"
              className="overflow-hidden"
            >
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[var(--comfort-border)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--comfort-border)]">
                {LOBBY_BEGINNER_ROADMAP.map((step) => (
                  <li key={step.stepNumber} className="px-4 py-3 flex items-start gap-2.5">
                    <span className="font-mono text-2xs font-bold text-[var(--comfort-accent)] shrink-0 mt-0.5 tabular-nums">
                      0{step.stepNumber}.
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-[var(--comfort-text)]">
                        {step.title}
                      </div>
                      <p className="text-2xs text-[var(--comfort-text-muted)] leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Clear Section Cue for Choosing Subject & Topic */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 pt-1">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--comfort-text)] tracking-tight">
            {t('lobby.pickSubjectTitle')}
          </h2>
          <p className="text-xs text-[var(--comfort-text-muted)]">
            {t('lobby.pickSubjectSubtitle')}
          </p>
        </div>
      </div>

      {/* 5 Science Domains Minimal Switcher */}
      <ScienceDomainExplorerGrid
        domains={domainCurriculumProgress.domains}
        selectedDomain={lobbySelectedDomain}
        brokenImages={brokenImages}
        onMarkBrokenImage={(imageKey) =>
          setBrokenImages((prev) => ({ ...prev, [imageKey]: true }))
        }
        onSelectDomain={setLobbySelectedDomain}
      />

      {/* Crisp Single-Row Workspace Filter & Search Bar */}
      <div className="rounded-xl studio-surface divide-y divide-[var(--comfort-border)]">
        <div
          data-testid="lobby-compact-filter-bar"
          className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 px-3 py-2"
        >
          {/* Left: Inline Search + Active Domain Reset */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex items-center w-full md:max-w-xs">
              <Search
                className="w-3.5 h-3.5 text-[var(--comfort-text-muted)] absolute left-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inlineSearchRef}
                type="text"
                data-testid="lobby-inline-search-input"
                value={lobbySearchQuery}
                onChange={(e) => setLobbySearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setLobbySearchQuery('');
                    inlineSearchRef.current?.blur();
                  }
                }}
                placeholder={t('lobby.searchPlaceholder')}
                aria-label="Cari modul praktikum di lobi"
                className="w-full h-9 pl-8 pr-8 rounded-lg bg-[var(--comfort-surface-subtle)]/70 border border-transparent focus:border-[var(--comfort-accent)] focus:bg-[var(--comfort-surface)] focus:outline-none text-xs text-[var(--comfort-text)] placeholder-[var(--comfort-text-muted)] transition-colors"
              />
              {lobbySearchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    labSound.playClick();
                    setLobbySearchQuery('');
                    inlineSearchRef.current?.focus();
                  }}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1.5 p-1 rounded-md text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="hidden sm:inline-block absolute right-2 px-1.5 py-0.5 rounded bg-[var(--comfort-surface)] border border-[var(--comfort-border)] font-mono text-2xs text-[var(--comfort-text-muted)] leading-none pointer-events-none"
                >
                  /
                </kbd>
              )}
            </div>

            {lobbySelectedDomain !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  labSound.playClick();
                  setLobbySelectedDomain('all');
                }}
                className="h-8 px-2.5 rounded-lg comfort-accent-soft border text-2xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 capitalize"
              >
                <span>{lobbySelectedDomain}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Right: View Mode + Jenjang + Advanced Filters */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            {/* View Mode Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--comfort-surface-subtle)] shrink-0">
              {(
                [
                  { id: 'chapters', label: t('lobby.chaptersTab'), Icon: BookOpen },
                  { id: 'all', label: t('lobby.allModulesTab'), Icon: Layers },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = lobbyViewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      labSound.playClick();
                      setLobbyViewMode(id);
                    }}
                    className={`relative min-h-[32px] px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[var(--comfort-text)]'
                        : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="lobby-view-mode-pill"
                        transition={SPRING_LAYOUT_PILL}
                        className="pointer-events-none absolute inset-0 rounded-md bg-[var(--comfort-surface)] shadow-2xs"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 relative z-10 text-[var(--comfort-accent)]" aria-hidden="true" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <span className="hidden md:block w-px h-4 bg-[var(--comfort-border)] shrink-0" aria-hidden="true" />

            {/* Jenjang Selector */}
            <div
              role="group"
              aria-label="Filter Jenjang Pendidikan"
              className="flex items-center gap-0.5 shrink-0 overflow-x-auto no-scrollbar"
            >
              {(['Semua', 'SMP', 'SMA', 'Mahasiswa'] as const).map((tierLabel) => {
                const targetValue: 'all' | EducationTier =
                  tierLabel === 'Semua' ? 'all' : tierLabel;
                const active = jenjangFilter === targetValue;
                return (
                  <button
                    key={tierLabel}
                    type="button"
                    onClick={() => {
                      labSound.playClick();
                      setJenjangFilter(targetValue);
                      if (targetValue !== 'all') {
                        onTierChange(targetValue);
                      }
                    }}
                    className={`relative min-h-[32px] px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-[var(--comfort-accent)] font-semibold'
                        : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="lobby-tier-active-pill"
                        transition={SPRING_LAYOUT_PILL}
                        className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--comfort-accent-soft)]"
                      />
                    )}
                    <span className="relative z-10">
                      {tierLabel === 'Semua' ? t('domains.all') : tierLabel === 'Mahasiswa' ? t('lobby.university') : tierLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="lobby-advanced-filters-toggle"
              onClick={() => {
                labSound.playClick();
                setAdvancedFiltersOpen((prev) => !prev);
              }}
              aria-expanded={advancedFiltersOpen}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                advancedFiltersOpen || statusFilter !== 'all' || difficultyFilter !== 'all'
                  ? 'comfort-accent-soft'
                  : 'border-[var(--comfort-border)] bg-[var(--comfort-surface)] text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter</span>
              {(statusFilter !== 'all' || difficultyFilter !== 'all') && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--comfort-accent)]" aria-hidden="true" />
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  advancedFiltersOpen
                    ? 'rotate-180'
                    : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Row 2: Domain Curriculum Progress & Status/Difficulty Micro-Filters (collapsed by default) */}
        <AnimatePresence initial={false}>
          {advancedFiltersOpen && (
            <motion.div
              key="lobby-advanced-filters-body"
              variants={ACCORDION_BODY_VARIANTS}
              initial="collapsed"
              animate="expanded"
              exit="collapsed"
              className="overflow-hidden"
            >
              <div
                data-testid="lobby-domain-progress-strip"
                className="px-4 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs bg-[var(--comfort-surface)]"
              >
            {/* Per-domain Curriculum Progress Bars */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-2xs font-mono font-semibold text-[var(--comfort-text-muted)] tabular-nums shrink-0">
                Kurikulum {domainCurriculumProgress.totalCompleted}/{domainCurriculumProgress.totalModules} ({domainCurriculumProgress.overallPct}%)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {domainCurriculumProgress.domains.map((dom) => {
                  const isActive = lobbySelectedDomain === dom.domain;
                  return (
                    <button
                      key={dom.domain}
                      type="button"
                      onClick={() => {
                        labSound.playClick();
                        setLobbySelectedDomain(isActive ? 'all' : dom.domain);
                      }}
                      className={`flex items-center gap-2 px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'comfort-accent-soft text-[var(--comfort-text)]'
                          : 'border-transparent hover:bg-[var(--comfort-surface-subtle)] text-[var(--comfort-text-muted)]'
                      }`}
                      title={`Filter domain ${dom.label} (${dom.completedCount}/${dom.totalCount} selesai)`}
                    >
                      <span className="font-semibold text-2xs text-[var(--comfort-text)]">
                        {dom.label}
                      </span>
                      <div className="w-12 h-1.5 rounded-full bg-[var(--comfort-surface-subtle)] overflow-hidden border border-[var(--comfort-border)]">
                        <div
                          className="h-full rounded-full bg-[var(--comfort-accent-solid)] transition-all"
                          style={{ width: `${dom.pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-2xs tabular-nums">
                        {dom.completedCount}/{dom.totalCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status & Difficulty Compact Selectors */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label="Filter Status Modul"
                className="inline-flex items-center gap-1 bg-[var(--comfort-surface-subtle)] p-0.5 rounded-lg border border-[var(--comfort-border)]"
              >
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'todo', label: 'Belum' },
                    { id: 'completed', label: 'Selesai' },
                    { id: 'bookmarked', label: `Favorit (${bookmarkedIds.length})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`lobby-status-filter-${item.id}`}
                    onClick={() => {
                      labSound.playClick();
                      setStatusFilter(item.id);
                      if (item.id !== 'all' && lobbyViewMode === 'chapters') {
                        setLobbyViewMode('all');
                      }
                    }}
                    className={`px-2 py-1 rounded-md text-2xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                      statusFilter === item.id
                        ? 'comfort-tab-active'
                        : 'text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)]'
                    }`}
                  >
                    {item.id === 'bookmarked' && (
                      <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                    )}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <select
                data-testid="lobby-difficulty-filter"
                aria-label="Filter Tingkat Kesulitan Modul"
                value={difficultyFilter}
                onChange={(e) => {
                  labSound.playClick();
                  const val = e.target.value === 'all' ? 'all' : (Number(e.target.value) as 1 | 2 | 3);
                  setDifficultyFilter(val);
                  if (val !== 'all' && lobbyViewMode === 'chapters') {
                    setLobbyViewMode('all');
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-[var(--comfort-border)] bg-[var(--comfort-surface-subtle)] text-2xs font-semibold text-[var(--comfort-text)] cursor-pointer"
              >
                <option value="all">Semua Level</option>
                <option value="1">Dasar</option>
                <option value="2">Menengah</option>
                <option value="3">Lanjut</option>
              </select>
            </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Filter Summary Strip (only visible when filtering/searching) */}
        <AnimatePresence initial={false}>
          {hasActiveFilters && (
            <motion.div
              key="lobby-active-filter-strip"
              variants={ACCORDION_BODY_VARIANTS}
              initial="collapsed"
              animate="expanded"
              exit="collapsed"
              className="overflow-hidden"
            >
              <div
                data-testid="lobby-active-filter-strip"
                className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 bg-[var(--comfort-surface-subtle)]/70 text-2xs"
              >
            <div className="flex flex-wrap items-center gap-2 text-[var(--comfort-text-muted)]">
              <span className="font-mono font-semibold text-[var(--comfort-text)] tabular-nums">
                Menampilkan{' '}
                {lobbyViewMode === 'chapters' && !lobbySearchQuery.trim()
                  ? `${filteredChapters.length} bab`
                  : `${filteredModules.length} modul`}
              </span>
              {lobbySearchQuery.trim() && (
                <span>
                  · Kata kunci: <strong className="text-[var(--comfort-accent)]">&ldquo;{lobbySearchQuery.trim()}&rdquo;</strong>
                </span>
              )}
              {lobbySelectedDomain !== 'all' && (
                <span className="capitalize">
                  · Domain: <strong className="text-[var(--comfort-text)]">{lobbySelectedDomain}</strong>
                </span>
              )}
              {jenjangFilter !== 'all' && (
                <span>
                  · Jenjang: <strong className="text-[var(--comfort-text)]">{jenjangFilter}</strong>
                </span>
              )}
              {statusFilter !== 'all' && (
                <span>
                  · Status:{' '}
                  <strong className="text-[var(--comfort-text)]">
                    {statusFilter === 'todo'
                      ? 'Belum'
                      : statusFilter === 'completed'
                      ? 'Selesai'
                      : 'Favorit'}
                  </strong>
                </span>
              )}
              {difficultyFilter !== 'all' && (
                <span>
                  · Level:{' '}
                  <strong className="text-[var(--comfort-text)]">
                    {difficultyFilter === 1 ? 'Dasar' : difficultyFilter === 2 ? 'Menengah' : 'Lanjut'}
                  </strong>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="px-2.5 py-1 rounded-lg comfort-btn-secondary text-2xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
            >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {badges.length > 0 && <AchievementBadgesStrip badges={badges} />}

      {/* Main Catalog Grid */}
      {lobbyViewMode === 'chapters' ? (
        <div className="space-y-5">
          {filteredChapters.length === 0 && filteredModules.length === 0 ? (
            <div className="p-10 text-center rounded-xl border border-dashed border-[var(--comfort-border)] bg-[var(--comfort-surface)] space-y-3">
              <SearchX className="w-8 h-8 text-[var(--comfort-text-muted)] mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--comfort-text)]">
                  Tidak ada bab atau modul yang sesuai dengan filter saat ini.
                </p>
                <p className="text-xs text-[var(--comfort-text-muted)]">
                  Ubah kata kunci pencarian atau pilih domain sains lainnya di atas.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="min-h-[36px] px-4 py-2 text-xs font-semibold rounded-lg comfort-btn-primary cursor-pointer"
              >
                {t('lobby.resetFilter')}
              </button>
            </div>
          ) : (
            <>
              {!lobbySearchQuery.trim() && filteredChapters.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredChapters.map((ch, idx) => (
                    <ChapterCatalogCard
                      key={ch.id}
                      chapter={ch}
                      completedModuleIds={completedModuleIds}
                      onOpenChapter={setDetailChapter}
                      animationIndex={idx}
                    />
                  ))}
                </div>
              )}

              {lobbySearchQuery.trim() && filteredModules.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--comfort-text-muted)]">
                    Hasil Modul untuk &ldquo;{lobbySearchQuery.trim()}&rdquo; ({filteredModules.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {filteredModules.map((exp, idx) => (
                      <ModuleCatalogCard
                        key={exp.id}
                        exp={exp}
                        isCompleted={completedModuleIds.includes(exp.id)}
                        isBookmarked={bookmarkedIds.includes(exp.id)}
                        onToggleBookmark={handleToggleBookmark}
                        tierLabel={cardTierLabel}
                        onSelect={handleSelectAndTrackExperiment}
                        animationIndex={idx}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : filteredModules.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-[var(--comfort-border)] bg-[var(--comfort-surface)] space-y-3">
          <SearchX className="w-8 h-8 text-[var(--comfort-text-muted)] mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--comfort-text)]">
              Tidak ada modul eksperimen yang sesuai dengan pencarian atau filter Anda.
            </p>
            <p className="text-xs text-[var(--comfort-text-muted)]">
              Coba hapus kata kunci atau tampilkan seluruh bidang sains.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLobbySearchQuery('');
              setLobbySelectedDomain('all');
              setJenjangFilter('all');
              setStatusFilter('all');
              setDifficultyFilter('all');
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg comfort-btn-primary cursor-pointer"
          >
            Tampilkan Semua Modul
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredModules.map((exp, idx) => (
            <ModuleCatalogCard
              key={exp.id}
              exp={exp}
              isCompleted={completedModuleIds.includes(exp.id)}
              isBookmarked={bookmarkedIds.includes(exp.id)}
              onToggleBookmark={handleToggleBookmark}
              tierLabel={cardTierLabel}
              onSelect={handleSelectAndTrackExperiment}
              animationIndex={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
};
