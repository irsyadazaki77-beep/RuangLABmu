import type { Transition, Variants } from 'motion/react';

/**
 * Standardized Framer Motion Presets for RuangLABmu Scientific Studio
 * Calibrated for crisp, tactile instrument responsiveness (<= 220ms settle),
 * zero-bounce critical damping, and compositor-only GPU animations.
 */

export const EASE_STUDIO = [0.16, 1, 0.3, 1] as const;
export const EASE_EXIT = [0.4, 0, 1, 1] as const;

export const DURATION_FAST = 0.14;
export const DURATION_BASE = 0.18;
export const DURATION_STAGE = 0.2;

export function getCompositorTransition(reducedMotion = false): {
  duration: number;
  ease: typeof EASE_STUDIO;
} {
  if (reducedMotion) {
    return { duration: 0, ease: EASE_STUDIO };
  }
  return {
    duration: DURATION_BASE,
    ease: EASE_STUDIO,
  };
}

export const SPRING_TACTILE: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
};

export const SPRING_DRAWER: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.88,
};

export const SPRING_LAYOUT_PILL: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 32,
  mass: 0.82,
};

export const SPRING_MODAL: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.86,
};

/**
 * Computes a tightly bounded stagger delay (in seconds) for grid/list entries.
 * Always capped at `maxSec` (default 0.18s) so content stays immediately available
 * even in long catalogs (zero-latency content availability).
 */
export function getStaggerDelay(
  index: number,
  stepSec = 0.026,
  maxSec = 0.18
): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  const safeStep = Math.max(0, Number.isFinite(stepSec) ? stepSec : 0);
  const safeMax = Math.max(0, Number.isFinite(maxSec) ? maxSec : 0);
  return Math.min(index * safeStep, safeMax);
}

export const DRAWER_LEFT_VARIANTS: Variants = {
  open: {
    x: 0,
    opacity: 1,
    transition: SPRING_DRAWER,
  },
  closed: {
    x: -28,
    opacity: 0,
    transition: { duration: 0.16, ease: EASE_EXIT },
  },
};

export const DRAWER_RIGHT_VARIANTS: Variants = {
  open: {
    x: 0,
    opacity: 1,
    transition: SPRING_DRAWER,
  },
  closed: {
    x: 28,
    opacity: 0,
    transition: { duration: 0.16, ease: EASE_EXIT },
  },
};

export const MODAL_BACKDROP_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
  },
  visible: {
    opacity: 1,
    transition: { duration: 0.16, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.13, ease: 'easeIn' },
  },
};

export const MODAL_POPOVER_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.965,
    y: 8,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_MODAL,
  },
  exit: {
    opacity: 0,
    scale: 0.975,
    y: 6,
    transition: { duration: DURATION_FAST, ease: EASE_EXIT },
  },
};

export const STAGE_VIEW_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION_STAGE,
      ease: EASE_STUDIO,
    },
  },
};

export const TAB_PANEL_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    y: 6,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION_BASE,
      ease: EASE_STUDIO,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: 0.12,
      ease: EASE_EXIT,
    },
  },
};

export const ACCORDION_BODY_VARIANTS: Variants = {
  collapsed: {
    height: 0,
    opacity: 0,
    transition: {
      height: { duration: 0.18, ease: EASE_EXIT },
      opacity: { duration: 0.12, ease: 'linear' },
    },
  },
  expanded: {
    height: 'auto',
    opacity: 1,
    transition: {
      height: { duration: DURATION_STAGE, ease: EASE_STUDIO },
      opacity: { duration: 0.16, delay: 0.04, ease: 'easeOut' },
    },
  },
};

export const BANNER_SLIDE_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    y: -6,
    scale: 0.99,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: DURATION_BASE,
      ease: EASE_STUDIO,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.99,
    transition: {
      duration: 0.12,
      ease: EASE_EXIT,
    },
  },
};

export const CHECK_POP_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.65,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: SPRING_TACTILE,
  },
};

export const TACTILE_BUTTON_MOTION = {
  whileHover: { scale: 1.015 },
  whileTap: { scale: 0.975 },
  transition: SPRING_TACTILE,
} as const;
