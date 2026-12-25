#!/usr/bin/env node
/**
 * Тесты геомодуля: стадии объектов, группировка для легенды, кластеризация
 * близких точек (Москва) и проекция контура в SVG для hero-силуэта.
 *
 * Запуск: node --test tools/
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  clusterObjects,
  groupByStage,
  mainlandBox,
  parseObjects,
  parseRussiaGeo,
  silhouetteToSvg,
} from '../src/lib/geo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Минимальный валидный объект для фикстур. */
function object(overrides = {}) {
  return {
    id: 'test-object',
    name: 'Тестовый объект',
    lat: 55.75,
    lon: 37.6,
    status: 'okn-regional',
    stage: 'done',
    ...overrides,
  };
}

test('parseObjects требует известную стадию', () => {
  assert.equal(parseObjects([object()])[0].stage, 'done');
  assert.equal(parseObjects([object({ stage: 'in-progress' })])[0].stage, 'in-progress');

  assert.throws(() => parseObjects([object({ stage: 'unknown' })]), /неизвестная стадия/);
  const { stage, ...withoutStage } = object();
  assert.throws(() => parseObjects([withoutStage]), /неизвестная стадия/);
});

test('groupByStage делит объекты на две группы легенды', () => {
  const groups = groupByStage([
    object({ id: 'a', stage: 'done' }),
    object({ id: 'b', stage: 'in-progress' }),
    object({ id: 'c', stage: 'done' }),
  ]);

  assert.deepEqual(groups.done.map((o) => o.id), ['a', 'c']);
  assert.deepEqual(groups['in-progress'].map((o) => o.id), ['b']);
});

test('clusterObjects склеивает близкие точки и не трогает далёкие', () => {
  const objects = [
    object({ id: 'msk-1', lat: 55.7564, lon: 37.60423 }),
    object({ id: 'msk-2', lat: 55.75817, lon: 37.59631 }),
    object({ id: 'msk-3', lat: 55.755, lon: 37.603 }),
    object({ id: 'krd', lat: 45.0355, lon: 38.975 }),
    object({ id: 'nsk', lat: 55.0084, lon: 82.9357 }),
  ];

  const clusters = clusterObjects(objects, 0.25);
  const moscow = clusters.find((c) => c.objects.length === 3);

  assert.equal(clusters.length, 3);
  assert.ok(moscow, 'три московских объекта должны попасть в один кластер');
  assert.deepEqual(moscow.objects.map((o) => o.id), ['msk-1', 'msk-2', 'msk-3']);
  assert.ok(Math.abs(moscow.lat - 55.7565) < 0.01);
  assert.ok(Math.abs(moscow.lon - 37.6012) < 0.01);

  // Детерминизм: повторный вызов даёт тот же результат.
  assert.deepEqual(clusterObjects(objects, 0.25), clusters);
});

test('mainlandBox отбрасывает вынос за антимеридиан', () => {
  const multi = [
    [
      [
        [30, 40],
        [30, 50],
        [100, 50],
        [100, 40],
        [30, 40],
      ],
    ],
    [
      [
        [-179, 65],
        [-179, 70],
        [-170, 70],
        [-170, 65],
        [-179, 65],
      ],
    ],
  ];

  assert.deepEqual(mainlandBox(multi), { west: 30, east: 100, south: 40, north: 50 });
  assert.equal(mainlandBox([]), null);
});

test('боевые данные: контур разорван антимеридианом, кадр — по основной части', () => {
  const geo = parseRussiaGeo(readFileSync(join(root, 'src/data/russia.geojson'), 'utf8'));
  const box = mainlandBox(geo.country.geometry.coordinates);

  assert.ok(box, 'габариты основной части должны посчитаться');
  assert.ok(Math.abs(box.west - 19.66) < 0.5, `западная граница: ${box.west}`);
  assert.equal(box.east, 180);
  assert.ok(Math.abs(box.south - 41.15) < 0.5, `юг: ${box.south}`);
  assert.ok(Math.abs(box.north - 81.25) < 0.5, `север: ${box.north}`);
  // Ключевое: без фильтра ширина была бы 360° (весь мир) — отсюда «письмо в конверте».
  assert.ok(box.east - box.west < 200, `ширина основной части: ${box.east - box.west}`);
});

test('silhouetteToSvg строит путь и маркеры внутри viewBox', () => {

  const multi = [
    [
      [
        [30, 40],
        [30, 50],
        [100, 50],
        [100, 40],
        [30, 40],
      ],
    ],
  ];
  const objects = [object({ lat: 45, lon: 40 }), object({ lat: 48, lon: 90 })];
  const svg = silhouetteToSvg(multi, objects, { width: 200, height: 100, padding: 0 });

  assert.equal(svg.viewBox, '0 0 200 100');
  assert.match(svg.path, /^M/);
  assert.equal(svg.markers.length, 2);
  for (const marker of svg.markers) {
    assert.ok(marker.x >= 0 && marker.x <= 200, `x вне viewBox: ${marker.x}`);
    assert.ok(marker.y >= 0 && marker.y <= 100, `y вне viewBox: ${marker.y}`);
  }
});

test('боевые данные: 35 объектов, 19 реализовано, 16 в работе, Москва — кластер', () => {
  const geo = parseRussiaGeo(readFileSync(join(root, 'src/data/russia.geojson'), 'utf8'));

  assert.equal(geo.objects.length, 35);
  const groups = groupByStage(geo.objects);
  assert.equal(groups.done.length, 19);
  assert.equal(groups['in-progress'].length, 16);
  assert.equal(new Set(geo.objects.map((o) => o.location)).size, 10);
  assert.ok(
    geo.objects.every((o) => o.locationGenitive),
    'у каждого объекта должна быть падежная форма локации'
  );

  const clusters = clusterObjects(geo.objects, 0.25);
  assert.equal(clusters.length, 10);
  // Все московские объекты (и старые, и новые) склеиваются в один кластер.
  const moscow = clusters.find((c) => c.objects.length > 3);
  assert.ok(moscow);
  assert.equal(moscow.objects.length, 26);
  assert.ok(moscow.objects.every((o) => o.location === 'Москва'));
  for (const id of ['gitis', 'mosconsv', 'ryabushinsky']) {
    assert.ok(moscow.objects.some((o) => o.id === id), `в кластере должен быть ${id}`);
  }
});
