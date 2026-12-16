import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCORDION_BODY_VARIANTS,
  BANNER_SLIDE_VARIANTS,
  DURATION_BASE,
  DURATION_FAST,
  DURATION_STAGE,
  EASE_STUDIO,
  MODAL_BACKDROP_VARIANTS,
  MODAL_POPOVER_VARIANTS,
  SPRING_LAYOUT_PILL,
  SPRING_MODAL,
  SPRING_TACTILE,
  STAGE_VIEW_VARIANTS,
  TAB_PANEL_VARIANTS,
  getCompositorTransition,
  getStaggerDelay,
} from './motionPresets';

test('getStaggerDelay produces bounded non-negative stagger delays', () => {
  assert.equal(getStaggerDelay(0), 0);
  assert.equal(getStaggerDelay(-5), 0);
  assert.equal(getStaggerDelay(Number.NaN), 0);
  assert.ok(getStaggerDelay(1) > 0 && getStaggerDelay(1) < 0.05);
  assert.ok(getStaggerDelay(2) > getStaggerDelay(1));
  // Large indices must cap strictly at maxSec (default 0.18s) for zero-latency feel
  assert.equal(getStaggerDelay(50), 0.18);
  assert.equal(getStaggerDelay(10, 0.03, 0.15), 0.15);
});

test('motion durations strictly respect routine micro-interaction latency budgets', () => {
  assert.ok(DURATION_FAST <= 0.16);
  assert.ok(DURATION_BASE <= 0.2);
  assert.ok(DURATION_STAGE <= 0.2);
  assert.equal(EASE_STUDIO.length, 4);
});

test('getCompositorTransition enforces <= 200ms budget and zero-duration reduced motion', () => {
  const normal = getCompositorTransition(false);
  assert.ok(normal.duration <= 0.2);
  assert.equal(normal.ease.length, 4);

  const reduced = getCompositorTransition(true);
  assert.equal(reduced.duration, 0);
});

test('spring presets avoid sloppy underdamped bounce', () => {
  for (const spring of [SPRING_TACTILE, SPRING_LAYOUT_PILL, SPRING_MODAL]) {
    const s = spring as { type: string; stiffness: number; damping: number; mass: number };
    assert.equal(s.type, 'spring');
    // Damping ratio zeta = c / (2 * sqrt(k * m)); keep zeta >= 0.78 for crisp settling
    const zeta = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
    assert.ok(zeta >= 0.78, `Expected damping ratio >= 0.78, got ${zeta.toFixed(3)}`);
  }
});

test('shared UI choreography variants expose expected state keys', () => {
  assert.ok(STAGE_VIEW_VARIANTS.hidden && STAGE_VIEW_VARIANTS.visible);
  assert.ok(TAB_PANEL_VARIANTS.hidden && TAB_PANEL_VARIANTS.visible && TAB_PANEL_VARIANTS.exit);
  assert.ok(ACCORDION_BODY_VARIANTS.collapsed && ACCORDION_BODY_VARIANTS.expanded);
  assert.ok(MODAL_BACKDROP_VARIANTS.hidden && MODAL_BACKDROP_VARIANTS.visible && MODAL_BACKDROP_VARIANTS.exit);
  assert.ok(MODAL_POPOVER_VARIANTS.hidden && MODAL_POPOVER_VARIANTS.visible && MODAL_POPOVER_VARIANTS.exit);
  assert.ok(BANNER_SLIDE_VARIANTS.hidden && BANNER_SLIDE_VARIANTS.visible && BANNER_SLIDE_VARIANTS.exit);
});
