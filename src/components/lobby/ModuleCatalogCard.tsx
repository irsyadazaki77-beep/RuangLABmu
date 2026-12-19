import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Atom, CheckCircle2, Star } from 'lucide-react';
import {
  EducationTier,
  ExperimentModule,
  ScienceDomain,
  getExperimentById,
} from '../../registry/experimentRegistry';
import { CurriculumChapter } from '../../registry/curriculumChapters';
import { ModuleSchematicIllustration } from '../ui/ModuleSchematicIllustration';
import { SciFormula } from '../ui/ScientificNotation';
import { labSound } from '../../utils/soundEngine';
import { EASE_STUDIO, getStaggerDelay } from '../../styles/motionPresets';
import {
  DOMAIN_ICONS,
  DOMAIN_SHOWCASE_META,
  formatCleanCardEquation,
  getShortJenjangLabel,
  resolveMerdekaPhaseLabel,
  stripRedundantChapterPrefix,
} from './lobbyFormatters';

export interface ModuleCatalogCardProps {
  exp: ExperimentModule;
  isCompleted: boolean;
  isBookmarked?: boolean;
  onToggleBookmark?: (moduleId: string) => void;
  tierLabel: EducationTier;
  onSelect: (exp: ExperimentModule) => void;
  animationIndex?: number;
}

const DOMAIN_TEXT_CLASSES: Record<ScienceDomain, string> = {
  fisika: 'text-sky-700 dark:text-sky-300',
  kimia: 'text-teal-700 dark:text-teal-300',
  biologi: 'text-emerald-700 dark:text-emerald-300',
  astronomi: 'text-indigo-700 dark:text-indigo-300',
  kebumian: 'text-amber-700 dark:text-amber-300',
};

const DOMAIN_HEADER_WASH: Record<ScienceDomain, string> = {
  fisika: 'from-sky-500/10 via-sky-500/[0.02] to-transparent',
  kimia: 'from-teal-500/10 via-teal-500/[0.02] to-transparent',
  biologi: 'from-emerald-500/10 via-emerald-500/[0.02] to-transparent',
  astronomi: 'from-indigo-500/12 via-indigo-500/[0.03] to-transparent',
  kebumian: 'from-amber-500/10 via-amber-500/[0.02] to-transparent',
};

export const ModuleCatalogCard: React.FC<ModuleCatalogCardProps> = ({
  exp,
  isCompleted,
  isBookmarked = false,
  onToggleBookmark,
  tierLabel,
  onSelect,
  animationIndex = 0,
}) => {
  const DomainIcon = DOMAIN_ICONS[exp.domain] || Atom;
  const domainTextClass =
    DOMAIN_TEXT_CLASSES[exp.domain] || 'text-[var(--comfort-accent)]';
  const headerWash = DOMAIN_HEADER_WASH[exp.domain] || DOMAIN_HEADER_WASH.fisika;
  const domainMeta = DOMAIN_SHOWCASE_META[exp.domain] || DOMAIN_SHOWCASE_META.fisika;
  const conciseDesc =
    exp.theorySummary.split('.')[0]?.trim() + '.' || exp.theorySummary;
  const primaryEquation = formatCleanCardEquation(exp.keyEquations[0] || '');
  const difficultyLabel =
    exp.difficulty === 1 ? 'Dasar' : exp.difficulty === 2 ? 'Menengah' : 'Lanjut';

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.2,
        delay: getStaggerDelay(animationIndex, 0.025, 0.16),
        ease: EASE_STUDIO,
      }}
      data-testid={`module-catalog-card-${exp.id}`}
      className="lab-card-interactive relative text-[var(--comfort-text)] rounded-2xl overflow-hidden flex flex-col justify-between group"
    >
      <button
        type="button"
        aria-label={`Buka praktikum ${exp.title}`}
        onClick={() => {
          labSound.playClick();
          onSelect(exp);
        }}
        className="absolute inset-0 z-10 w-full h-full cursor-pointer rounded-2xl bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--comfort-accent)]"
      />
      <div className="pointer-events-none">
        <div className="relative h-[120px] w-full overflow-hidden border-b border-[var(--comfort-border)]/70 bg-[var(--comfort-surface-subtle)]/55 lab-schematic-grid flex items-center justify-center px-4">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${headerWash}`}
          />

          <ModuleSchematicIllustration
            moduleId={exp.id}
            domain={exp.domain}
            title={exp.title}
            subCategory={exp.subCategory}
            className="relative z-10 transition-transform duration-200 group-hover:scale-[1.04]"
          />

          {onToggleBookmark && (
            <button
              type="button"
              data-testid={`bookmark-module-${exp.id}`}
              aria-label={
                isBookmarked
                  ? `Hapus ${exp.title} dari favorit`
                  : `Tandai ${exp.title} sebagai favorit`
              }
              aria-pressed={isBookmarked}
              onClick={(e) => {
                e.stopPropagation();
                labSound.playClick();
                onToggleBookmark(exp.id);
              }}
              className={`pointer-events-auto absolute top-2.5 right-2.5 z-20 w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] ${
                isBookmarked
                  ? 'bg-[var(--comfort-warning-soft)] text-[var(--comfort-warning)]'
                  : 'text-[var(--comfort-text-muted)]/75 hover:text-[var(--comfort-warning)] hover:bg-[var(--comfort-surface)]/85'
              }`}
              title={isBookmarked ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
            >
              <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 pb-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-2xs text-[var(--comfort-text-muted)]">
            <div className="flex items-center gap-1.5 min-w-0 font-mono tabular-nums truncate">
              <DomainIcon
                className={`w-3.5 h-3.5 shrink-0 ${domainTextClass}`}
                aria-hidden="true"
              />
              <span className={`capitalize font-sans font-semibold shrink-0 ${domainTextClass}`}>
                {exp.domain}
              </span>
              {exp.chapterNumber && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="shrink-0">Bab {exp.chapterNumber}</span>
                </>
              )}
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="shrink-0">{difficultyLabel}</span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="shrink-0">{exp.estimatedMinutes} mnt</span>
            </div>

            {isCompleted && (
              <CheckCircle2
                className="w-3.5 h-3.5 text-[var(--comfort-success)] shrink-0"
                aria-label="Selesai"
              />
            )}
          </div>

          <h3 className="text-[0.9375rem] font-bold leading-snug tracking-tight group-hover:text-[var(--comfort-accent)] transition-colors text-balance">
            {exp.title}
          </h3>

          <p className="text-xs text-[var(--comfort-text-muted)] line-clamp-2 leading-relaxed comfort-prose">
            {conciseDesc}
          </p>
        </div>
      </div>

      <div className="pointer-events-none px-4 sm:px-5 py-3 border-t border-[var(--comfort-border)]/60 bg-[var(--comfort-surface-subtle)]/25 flex items-center justify-between gap-3">
        {primaryEquation ? (
          <div
            className="min-w-0 flex-1 text-2xs font-mono text-[var(--comfort-text-muted)] overflow-hidden text-ellipsis whitespace-nowrap select-text"
            title={`${primaryEquation} (${tierLabel})`}
          >
            <SciFormula text={primaryEquation} />
          </div>
        ) : (
          <div className="flex-1 font-mono text-2xs text-[var(--comfort-text-muted)]">
            {domainMeta.title} · {tierLabel}
          </div>
        )}

        <span className="text-xs font-semibold text-[var(--comfort-accent)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
          <span>Mulai</span>
          <ArrowRight
            className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </motion.article>
  );
};

export interface ChapterCatalogCardProps {
  chapter: CurriculumChapter;
  completedModuleIds?: string[];
  onOpenChapter: (ch: CurriculumChapter) => void;
  animationIndex?: number;
}

export const ChapterCatalogCard: React.FC<ChapterCatalogCardProps> = ({
  chapter,
  completedModuleIds = [],
  onOpenChapter,
  animationIndex = 0,
}) => {
  const domain = chapter.domain as ScienceDomain;
  const DomainIcon = DOMAIN_ICONS[domain] || Atom;
  const domainTextClass =
    DOMAIN_TEXT_CLASSES[domain] || 'text-[var(--comfort-accent)]';
  const headerWash = DOMAIN_HEADER_WASH[domain] || DOMAIN_HEADER_WASH.fisika;
  const domainMeta = DOMAIN_SHOWCASE_META[domain] || DOMAIN_SHOWCASE_META.fisika;

  const primaryModuleId = chapter.moduleIds[0] || `${domain}-1`;
  const primaryModule = getExperimentById(primaryModuleId);
  const completedInChapter = chapter.moduleIds.filter((id) =>
    completedModuleIds.includes(id)
  ).length;
  const totalInChapter = Math.max(1, chapter.moduleIds.length);
  const completionPct = Math.round((completedInChapter / totalInChapter) * 100);
  const cleanTitle = stripRedundantChapterPrefix(chapter.title, chapter.chapterNumber);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.2,
        delay: getStaggerDelay(animationIndex, 0.025, 0.16),
        ease: EASE_STUDIO,
      }}
      role="button"
      tabIndex={0}
      aria-label={`Buka Bab ${chapter.chapterNumber}: ${cleanTitle}`}
      data-testid={`diet-chapter-card-${chapter.chapterNumber}`}
      onClick={() => {
        labSound.playClick();
        onOpenChapter(chapter);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          labSound.playClick();
          onOpenChapter(chapter);
        }
      }}
      className="lab-card-interactive relative rounded-2xl text-[var(--comfort-text)] overflow-hidden flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] cursor-pointer group"
    >
      {/* Unobstructed Drafting-Grid Schematic Banner */}
      <div className="relative h-[112px] w-full overflow-hidden border-b border-[var(--comfort-border)]/70 bg-[var(--comfort-surface-subtle)]/55 lab-schematic-grid flex items-center justify-center px-4">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${headerWash}`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-3.5 font-mono text-2xs font-bold text-[var(--comfort-text-muted)]/70 tabular-nums"
        >
          {String(chapter.chapterNumber).padStart(2, '0')}
        </span>
        <ModuleSchematicIllustration
          moduleId={primaryModuleId}
          domain={domain}
          title={primaryModule?.title || cleanTitle}
          subCategory={primaryModule?.subCategory || cleanTitle}
          className="relative z-10 transition-transform duration-200 group-hover:scale-[1.04]"
        />
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
        <div className="space-y-2">
          {/* Single clean inline metadata row */}
          <div className="flex items-center justify-between gap-2 text-2xs text-[var(--comfort-text-muted)]">
            <div className="flex items-center gap-1.5 min-w-0 font-mono tabular-nums truncate">
              <DomainIcon
                className={`w-3.5 h-3.5 shrink-0 ${domainTextClass}`}
                aria-hidden="true"
              />
              <span className={`font-sans font-semibold shrink-0 ${domainTextClass}`}>
                Bab {chapter.chapterNumber}
              </span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="capitalize font-sans">{chapter.domain}</span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span>{getShortJenjangLabel(chapter)}</span>
              <span aria-hidden="true" className="opacity-40 hidden sm:inline">·</span>
              <span className="hidden sm:inline truncate">{resolveMerdekaPhaseLabel(chapter)}</span>
            </div>

            {completedInChapter > 0 && (
              <CheckCircle2
                className="w-3.5 h-3.5 text-[var(--comfort-success)] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>

          <h3 className="text-[0.9375rem] font-bold leading-snug tracking-tight group-hover:text-[var(--comfort-accent)] transition-colors text-balance">
            {cleanTitle}
          </h3>

          <p className="text-xs text-[var(--comfort-text-muted)] line-clamp-2 leading-relaxed comfort-prose">
            {chapter.overviewDescription}
          </p>
        </div>

        {/* Minimal Footer: Precision Progress Rail + Directional Action */}
        <div className="pt-3 border-t border-[var(--comfort-border)]/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-16 h-1.5 rounded-full bg-[var(--comfort-surface-subtle)] overflow-hidden shrink-0">
              <div
                className={`h-full rounded-full transition-all duration-300 ${domainMeta.barClass}`}
                style={{ width: `${Math.max(completionPct, completedInChapter > 0 ? 12 : 0)}%` }}
              />
            </div>
            <span className="text-2xs font-mono text-[var(--comfort-text-muted)] tabular-nums truncate">
              {completedInChapter}/{chapter.moduleIds.length} modul
            </span>
          </div>

          <span className="text-xs font-semibold text-[var(--comfort-accent)] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
            <span>Jelajahi</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </motion.div>
  );
};
