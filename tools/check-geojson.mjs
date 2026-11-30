#!/usr/bin/env node
/**
 * check-geojson — проверка src/data/russia.geojson без браузера.
 *
 * Ловит ровно тот класс ошибок, из-за которого карта падала с
 * «Invalid LatLng object: (undefined, undefined)»: неверная глубина координат,
 * точки объектов вне контура, неизвестные статусы.
 *
 * Запуск: node tools/check-geojson.mjs (в том числе в CI перед сборкой).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRussiaGeo, pointInMultiPolygon, toMultiPolygon, groupByStage } from '../src/lib/geo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'src/data/russia.geojson');

let geo;
try {
  geo = parseRussiaGeo(readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`[check-geojson] ${error.message}`);
  process.exit(1);
}

const multi = geo.country.geometry.coordinates;

// 1. Каждый объект должен лежать внутри контура РФ.
const outside = geo.objects.filter((object) => !pointInMultiPolygon(object.lon, object.lat, multi));
if (outside.length) {
  console.error(`[check-geojson] объекты вне контура: ${outside.map((o) => o.id).join(', ')}`);
  process.exit(1);
}

// 2. Совместимость: данные старого формата (глубина 3) нормализуются.
const legacy = { type: 'MultiPolygon', coordinates: multi.map(([ring]) => ring) };
const normalized = toMultiPolygon(legacy);
if (!normalized || normalized.length !== multi.length || !Array.isArray(normalized[0][0][0])) {
  console.error('[check-geojson] toMultiPolygon не исправил глубину 3');
  process.exit(1);
}

// 3. Polygon приводится к MultiPolygon.
if (toMultiPolygon({ type: 'Polygon', coordinates: multi[0] })?.length !== 1) {
  console.error('[check-geojson] Polygon не преобразован в MultiPolygon');
  process.exit(1);
}

// 4. Стадии: обе группы легенды должны быть непустыми.
const groups = groupByStage(geo.objects);
if (!groups.done.length || !groups['in-progress'].length) {
  console.error(
    `[check-geojson] обе группы легенды должны быть непустыми: done=${groups.done.length} in-progress=${groups['in-progress'].length}`
  );
  process.exit(1);
}

console.log(
  `[check-geojson] ok: polygons=${multi.length} objects=${geo.objects.length} done=${groups.done.length} in-progress=${groups['in-progress'].length}`
);
