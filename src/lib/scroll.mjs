/**
 * Скролл-математика подложки героя (hero-силуэт).
 *
 * Вынесена из компонента в чистые функции, чтобы проверяться `node --test`
 * без DOM: компонент только читает `getBoundingClientRect()` и пишет CSS-переменные.
 *
 * Две фазы:
 * 1) выход героя из кадра — лёгкий параллакс (подложка «отстаёт», контент идёт над ней);
 * 2) вход секции карты — силуэт растворяется (alpha → 0) и слегка растёт,
 *    передавая эстафету силуэту внутри самой карты.
 */

const ABSORB_LEAD = 0.85; // вливание начинается, когда карта на 85% высоты экрана
const FADE_ON_EXIT = 0.32; // насколько гаснет подложка за время выхода героя
const SCALE_ON_EXIT = 0.05;
const SCALE_ON_ABSORB = 0.1;
const SHIFT_ON_EXIT = 26; // px: подложка отстаёт от контента
const SHIFT_ON_ABSORB = 18; // px: догоняющая карту инерция

/**
 * Ограничивает значение диапазоном [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Параметры подложки для текущей позиции скролла.
 * @param {object} input
 * @param {number} input.heroTop положение верха героя относительно вьюпорта (px, ≤ 0 при скролле)
 * @param {number} input.heroHeight высота героя (px)
 * @param {number} input.viewportH высота вьюпорта (px)
 * @param {number|null} [input.targetTop] верх секции карты относительно вьюпорта (px)
 * @returns {{ alpha: number, scale: number, shift: number }}
 */
export function veilMotion({ heroTop, heroHeight, viewportH, targetTop = null }) {
  const viewport = Math.max(viewportH, 1);
  const exit = clamp(-heroTop / Math.max(heroHeight, 1), 0, 1);
  const absorb =
    targetTop === null ? 0 : clamp(1 - targetTop / (viewport * ABSORB_LEAD), 0, 1);

  return {
    alpha: clamp((1 - exit * FADE_ON_EXIT) * (1 - absorb), 0, 1),
    scale: 1 + exit * SCALE_ON_EXIT + absorb * SCALE_ON_ABSORB,
    shift: exit * SHIFT_ON_EXIT + absorb * SHIFT_ON_ABSORB,
  };
}
