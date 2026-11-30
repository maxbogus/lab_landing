#!/usr/bin/env node
/**
 * Тесты скролл-математики подложки-силуэта: параллакс при выходе героя
 * и «вливание» в секцию карты. Чистые функции — поэтому проверяются без DOM.
 *
 * Запуск: node --test tools/
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { clamp, veilMotion } from '../src/lib/scroll.mjs';

/** Сравнение float с допуском на накопление ошибок. */
function near(actual, expected, epsilon = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) < epsilon,
    `ожидалось ${expected}, получено ${actual}`
  );
}

test('clamp держит значение в диапазоне', () => {
  near(clamp(0.5, 0, 1), 0.5);
  near(clamp(-3, 0, 1), 0);
  near(clamp(4, 0, 1), 1);
  near(clamp(7, 0, 0), 0);
});

test('герой целиком в кадре — подложка в исходном положении', () => {
  const motion = veilMotion({ heroTop: 0, heroHeight: 800, viewportH: 800 });
  near(motion.alpha, 1);
  near(motion.scale, 1);
  near(motion.shift, 0);
});

test('герой прокручен наполовину — лёгкий параллакс и наклон вверх по прозрачности', () => {
  const motion = veilMotion({ heroTop: -400, heroHeight: 800, viewportH: 800 });
  near(motion.alpha, 0.84, 1e-9);
  near(motion.scale, 1.025, 1e-9);
  near(motion.shift, 13, 1e-9);
});

test('герой ушёл, карта далеко — подложка остаётся фоном секций', () => {
  const motion = veilMotion({
    heroTop: -900,
    heroHeight: 800,
    viewportH: 800,
    targetTop: 1200,
  });
  near(motion.alpha, 0.68, 1e-9);
  near(motion.scale, 1.05, 1e-9);
  near(motion.shift, 26, 1e-9);
});

test('карта на экране — силуэт полностью растворяется в секции', () => {
  const motion = veilMotion({
    heroTop: -900,
    heroHeight: 800,
    viewportH: 800,
    targetTop: 0,
  });
  near(motion.alpha, 0);
  near(motion.scale, 1.15, 1e-9);
  near(motion.shift, 44, 1e-9);
});

test('карта ниже экрана — вливание ещё не началось', () => {
  const motion = veilMotion({
    heroTop: 0,
    heroHeight: 800,
    viewportH: 800,
    targetTop: 800,
  });
  near(motion.alpha, 1);
  near(motion.scale, 1);
  near(motion.shift, 0);
});

test('нулевая высота героя и отрицательные входы не дают NaN/Infinity', () => {
  const motion = veilMotion({
    heroTop: -120,
    heroHeight: 0,
    viewportH: 0,
    targetTop: -50,
  });
  for (const value of [motion.alpha, motion.scale, motion.shift]) {
    assert.ok(Number.isFinite(value), `${value} должно быть конечным числом`);
  }
  near(motion.alpha, 0);
});

test('прозрачность монотонно падает по мере скролла', () => {
  const viewportH = 800;
  const heroHeight = 800;
  const samples = [0, -200, -400, -600, -800].map(
    (heroTop) => veilMotion({ heroTop, heroHeight, viewportH }).alpha
  );

  for (let i = 1; i < samples.length; i += 1) {
    assert.ok(samples[i] <= samples[i - 1], `альфа выросла на шаге ${i}`);
  }
});
