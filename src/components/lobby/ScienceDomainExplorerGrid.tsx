import React from 'react';
import { motion } from 'motion/react';
import type { ScienceDomain } from '../../registry/experimentRegistry';
import { labSound } from '../../utils/soundEngine';
import { DOMAIN_ICONS, DOMAIN_SHOWCASE_META } from './lobbyFormatters';
import { EASE_STUDIO, SPRING_TACTILE, getStaggerDelay } from '../../styles/motionPresets';

export interface DomainProgressItem {
  domain: ScienceDomain;
  label: string;
  completedCount: number;
  totalCount: number;
  pct: number;
}

export interface ScienceDomainExplorerGridProps {
  domains: DomainProgressItem[];
  selectedDomain: ScienceDomain | 'all';
  brokenImages: Record<string, boolean>;
  onMarkBrokenImage: (imageKey: string) => void;
  onSelectDomain: (domain: ScienceDomain | 'all') => void;
}

const DOMAIN_ICON_STYLES: Record<ScienceDomain, string> = {
  fisika: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
  kimia: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
  biologi: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  astronomi: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
  kebumian: 'bg-amber-500/12 text-amber-700 dark:text-amber-400',
};

const DOMAIN_ACTIVE_RINGS: Record<ScienceDomain, string> = {
  fisika: 'border-sky-500/60 bg-sky-500/[0.06] dark:bg-sky-400/[0.10]',
  kimia: 'border-teal-500/60 bg-teal-500/[0.06] dark:bg-teal-400/[0.10]',
  biologi: 'border-emerald-500/60 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.10]',
  astronomi: 'border-indigo-500/60 bg-indigo-500/[0.06] dark:bg-indigo-400/[0.10]',
  kebumian: 'border-amber-500/60 bg-amber-500/[0.06] dark:bg-amber-400/[0.10]',
};

const DOMAIN_SHORT_LABELS: Record<ScienceDomain, string> = {
  fisika: 'Fisika',
  kimia: 'Kimia',
  biologi: 'Biologi',
  astronomi: 'Astronomi',
  kebumian: 'Kebumian',
};

export const ScienceDomainExplorerGrid: React.FC<ScienceDomainExplorerGridProps> = ({
  domains,
  selectedDomain,
  onSelectDomain,
}) => {
  return (
    <section
      data-testid="science-domain-explorer-grid"
      aria-label="Eksplorasi 5 Bidang Sains"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
    >
      {domains.map((dom, idx) => {
        const domainKey = dom.domain;
        const isSelected = selectedDomain === domainKey;
        const DomainIcon = DOMAIN_ICONS[domainKey];
        const meta = DOMAIN_SHOWCASE_META[domainKey];
        const iconStyle = DOMAIN_ICON_STYLES[domainKey] || DOMAIN_ICON_STYLES.fisika;
        const activeRing = DOMAIN_ACTIVE_RINGS[domainKey] || DOMAIN_ACTIVE_RINGS.fisika;
        const shortLabel = DOMAIN_SHORT_LABELS[domainKey] || meta.title;
        const barRatio = Math.max(dom.pct, dom.completedCount > 0 ? 10 : isSelected ? 18 : 0) / 100;

        return (
          <motion.button
            key={domainKey}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.98 }}
            transition={{
              opacity: { duration: 0.2, delay: getStaggerDelay(idx, 0.03, 0.14), ease: EASE_STUDIO },
              y: { duration: 0.2, delay: getStaggerDelay(idx, 0.03, 0.14), ease: EASE_STUDIO },
              scale: SPRING_TACTILE,
            }}
            data-testid={`domain-explorer-card-${domainKey}`}
            aria-pressed={isSelected}
            onClick={() => {
              labSound.playClick();
              onSelectDomain(isSelected ? 'all' : domainKey);
            }}
            className={`group text-left rounded-xl border px-3.5 py-3 transition-[transform,border-color,background-color,box-shadow] duration-150 cursor-pointer flex flex-col justify-between gap-2.5 last:col-span-2 sm:last:col-span-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--comfort-accent)] hover:-translate-y-0.5 ${
              isSelected
                ? `${activeRing} shadow-xs`
                : 'border-[var(--comfort-border)] bg-[var(--comfort-surface)] hover:border-[var(--comfort-accent-border)] shadow-2xs'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    isSelected
                      ? 'bg-[var(--comfort-accent-solid)] text-white shadow-xs'
                      : iconStyle
                  }`}
                >
                  <DomainIcon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-mono text-2xs font-semibold text-[var(--comfort-text-muted)] tabular-nums shrink-0">
                  {dom.completedCount}/{dom.totalCount}
                </span>
              </div>

              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-bold tracking-tight text-[var(--comfort-text)] truncate sm:hidden">
                  {shortLabel}
                </div>
                <div className="hidden sm:block text-xs font-bold tracking-tight text-[var(--comfort-text)] truncate group-hover:text-[var(--comfort-accent)] transition-colors">
                  {meta.title}
                </div>
                <p className="hidden lg:block text-2xs text-[var(--comfort-text-muted)] truncate leading-snug">
                  {meta.tagline}
                </p>
              </div>
            </div>

            <div className="w-full h-1 rounded-full bg-[var(--comfort-surface-subtle)] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.min(1, Math.max(0, barRatio)) }}
                transition={{ duration: 0.34, delay: getStaggerDelay(idx, 0.03, 0.14), ease: EASE_STUDIO }}
                style={{ transformOrigin: 'left center' }}
                className={`h-full w-full rounded-full transition-colors duration-200 ${
                  isSelected ? 'bg-[var(--comfort-accent-solid)]' : meta.barClass
                }`}
              />
            </div>
          </motion.button>
        );
      })}
    </section>
  );
};
