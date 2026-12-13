#!/usr/bin/env node
/**
 * Тесты генератора «фейкового» облака точек (фаза 1, P1-2).
 *
 * Проверяют то, от чего зависят и WebGL-сцена, и превью: детерминизм по seed,
 * отбор светлых «точек здания», границы нормализованных координат и форму
 * выходных типизированных массивов.
 *
 * Запуск: node --test tools/
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { buildPointCloud, chooseStep, mixMorph, mixRgb, mulberry32 } from '../src/lib/pointcloud.mjs';

/**
 * Синтетическая RGBA-картинка: тёмный фон (#333) и заданные светлые пиксели.
 * @param {number} width
 * @param {number} height
 * @param {Array<[number, number]>} light координаты светлых пикселей
 */
function syntheticImage(width, height, light) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 51;
    data[i * 4 + 1] = 51;
    data[i * 4 + 2] = 51;
    data[i * 4 + 3] = 255;
  }
  for (const [x, y] of light) {
    const i = (y * width + x) * 4;
    data[i] = 230;
    data[i + 1] = 230;
    data[i + 2] = 230;
  }
  return { width, height, data };
}

test('mulberry32 детерминирован по seed', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const seqA = [a(), a(), a()];
  const seqB = [b(), b(), b()];
  assert.deepEqual(seqA, seqB);

  for (const value of seqA) {
    assert.ok(value >= 0 && value < 1);
  }
  // Другой seed — другая последовательность.
  assert.notEqual(mulberry32(7)(), mulberry32(42)());
});

test('chooseStep растёт с разрешением и не меньше 1', () => {
  assert.equal(chooseStep(0, 0), 1);
  assert.ok(chooseStep(1600, 929, 60000) >= 1);
  // При фиксированном бюджете большее изображение требует большего шага.
  assert.ok(chooseStep(3200, 929, 60000) >= chooseStep(1600, 929, 60000));
});

test('buildPointCloud берёт только светлые пиксели (шаг 1)', () => {
  const light = [
    [1, 1],
    [3, 2],
    [0, 3],
  ];
  const cloud = buildPointCloud(syntheticImage(4, 4, light), {
    step: 1,
    threshold: 150,
    seed: 1,
  });
  assert.equal(cloud.count, light.length);
  assert.equal(cloud.positions.length, light.length * 3);
  assert.equal(cloud.scatter.length, light.length * 3);
  assert.equal(cloud.shade.length, light.length);
});

test('buildPointCloud: координаты нормализованы, shade в [0,1]', () => {
  const cloud = buildPointCloud(syntheticImage(8, 6, [[0, 0], [7, 0], [4, 3], [7, 5]]), {
    step: 1,
    seed: 9,
  });
  assert.ok(cloud.count > 0);
  assert.equal(cloud.aspect, 8 / 6);

  for (let i = 0; i < cloud.count; i++) {
    const x = cloud.positions[i * 3];
    const y = cloud.positions[i * 3 + 1];
    const z = cloud.positions[i * 3 + 2];
    assert.ok(x >= -1 && x <= 1, `x вне [-1,1]: ${x}`);
    assert.ok(y >= -1 && y <= 1, `y вне [-1,1]: ${y}`);
    assert.ok(z >= -1 && z <= 1, `z вне [-1,1]: ${z}`);
    const s = cloud.shade[i];
    assert.ok(s >= 0 && s <= 1, `shade вне [0,1]: ${s}`);
  }

  // Верх кадра (y=0) должен дать +1, низ (y=height) — -1.
  assert.equal(cloud.positions[0 * 3 + 1], 1); // пиксель (0,0)
});

test('buildPointCloud детерминирован при одном seed', () => {
  const image = syntheticImage(10, 10, [[2, 2], [5, 5], [8, 1], [9, 9]]);
  const a = buildPointCloud(image, { step: 1, seed: 123 });
  const b = buildPointCloud(image, { step: 1, seed: 123 });
  assert.deepEqual(Array.from(a.positions), Array.from(b.positions));
  assert.deepEqual(Array.from(a.scatter), Array.from(b.scatter));
});

test('mixMorph интерполирует «разлёт → здание» по прогрессу', () => {
  assert.equal(mixMorph(0, 1, 0), 0);
  assert.equal(mixMorph(0, 1, 1), 1);
  assert.equal(mixMorph(0, 1, 0.5), 0.5);
  assert.equal(mixMorph(-2, 2, 0.25), -1);
});

test('mixRgb интерполирует «старое → новое» покомпонентно', () => {
  const oldColor = [1, 0.6, 0.2];
  const newColor = [0, 0.4, 1];
  assert.deepEqual(mixRgb(oldColor, newColor, 0), oldColor);
  assert.deepEqual(mixRgb(oldColor, newColor, 1), newColor);
  assert.deepEqual(mixRgb([0, 0, 0], [1, 1, 1], 0.5), [0.5, 0.5, 0.5]);
});
