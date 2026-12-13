#!/usr/bin/env node
/**
 * Тесты декодирования настоящего облака точек (LAS/LAZ) через laz-perf (WASM).
 *
 * Проверяют весь путь «байты → точки» на синтетическом несжатом LAS: загрузку
 * WASM-модуля, чтение записей через `LASZip.getPoint`, применение масштаба
 * заголовка и нормировку в куб [-1, 1] с перестановкой осей (Z скана → Y сцены).
 *
 * Реальные данные придут как LAZ из ReCap → E57 → децимация; тот же
 * `LASZip.open` читает и сжатый LAZ (WASM-путь идентичен).
 *
 * Запуск: node --test tools/
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { loadLazPerf, parsePointCloud } from '../src/lib/cloud.mjs';

const require = createRequire(import.meta.url);

/**
 * Собирает маленький несжатый LAS 1.2 (point format 0). Точки — [x,y,z,intensity]
 * в целых единицах (до масштаба). Заголовок — 227 байт, запись — 20 байт.
 * @param {Array<[number, number, number, number]>} points
 * @returns {Uint8Array}
 */
function makeLas(points) {
  const pointLength = 20;
  const headerLength = 227;
  const bytes = new Uint8Array(headerLength + points.length * pointLength);
  const dv = new DataView(bytes.buffer);

  for (let i = 0; i < 4; i += 1) bytes[i] = 'LASF'.charCodeAt(i);
  dv.setUint8(24, 1); // major
  dv.setUint8(25, 2); // minor
  dv.setUint32(96, headerLength, true); // offset to point data
  dv.setUint8(104, 0); // point format
  dv.setUint16(105, pointLength, true);
  dv.setUint32(107, points.length, true);
  dv.setFloat64(131, 0.01, true); // scale X
  dv.setFloat64(139, 0.01, true); // scale Y
  dv.setFloat64(147, 0.01, true); // scale Z

  let offset = headerLength;
  for (const [x, y, z, intensity] of points) {
    dv.setInt32(offset, x, true);
    dv.setInt32(offset + 4, y, true);
    dv.setInt32(offset + 8, z, true);
    dv.setUint16(offset + 12, intensity, true);
    offset += pointLength;
  }
  return bytes;
}

test('loadLazPerf поднимает WASM-модуль с LASZip', async () => {
  const lazPerf = await loadLazPerf();
  assert.equal(typeof lazPerf.LASZip, 'function');
  assert.equal(typeof lazPerf._malloc, 'function');
  assert.ok(lazPerf.HEAPU8 instanceof Uint8Array);
});

test('parsePointCloud декодирует LAS и нормирует в [-1,1]', async () => {
  const lazPerf = await loadLazPerf();
  const las = makeLas([
    [0, 0, 0, 0], // низ, левый
    [1000, 0, 0, 65535], // восток, самый яркий
    [0, 0, 2000, 30000], // верх (Z скана высокий)
  ]);

  const cloud = parsePointCloud(las, lazPerf);
  assert.equal(cloud.count, 3);
  assert.equal(cloud.positions.length, 3 * 3);
  assert.equal(cloud.shade.length, 3);

  for (const value of cloud.positions) {
    assert.ok(value >= -1 && value <= 1, `координата вне [-1,1]: ${value}`);
  }

  // Z скана (высота) уходит в Y сцены: точка [0,0,2000] должна быть выше всех.
  const ys = [cloud.positions[1], cloud.positions[4], cloud.positions[7]];
  assert.equal(cloud.positions[7], Math.max(...ys));

  // Интенсивность нормирована по диапазону: минимум → 0, максимум → 1.
  assert.equal(cloud.shade[0], 0);
  assert.equal(cloud.shade[1], 1);
});
