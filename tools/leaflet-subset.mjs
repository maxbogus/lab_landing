#!/usr/bin/env node
/* =========================================================================
   tools/leaflet-subset.mjs — генерация src/styles/leaflet-subset.css
   из официального leaflet.css (v1.9.4). Вырезаны неиспользуемые секции:
   layers control, default icon URLs, printing. Остальное сохраняется 1:1,
   чтобы поведение Leaflet не отличалось от эталонного.
   Запуск: node tools/leaflet-subset.mjs
   ========================================================================= */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'node_modules/leaflet/dist/leaflet.css');
const OUT = join(root, 'src/styles/leaflet-subset.css');

const HEADER = `/* =========================================================================
   Leaflet 1.9.4 — subset CSS (сгенерирован tools/leaflet-subset.mjs).
   GeoJSON-карте «Лаборатория Наследие» не нужны: layers control, дефолтные
   marker-иконки, @media print. Всё остальное оставлено 1:1.
   Original: (c) 2010-2023 Vladimir Agafonkin, BSD-2-Clause.
   ========================================================================= */
`;

// [начало, конец) по якорям комментариев оригинала
const DROP_ANCHORS = [
  ['/* layers control */', '/* Default icon URLs */'],
  ['/* Default icon URLs */', '/* attribution and scale controls */'],
  ['/* Printing */', null], // до конца файла
];

let css = readFileSync(SRC, 'utf8');
for (const [from, to] of DROP_ANCHORS) {
  const i = css.indexOf(from);
  if (i === -1) continue;
  const j = to ? css.indexOf(to, i) : css.length;
  if (j === -1) continue;
  css = css.slice(0, i) + css.slice(j);
}

writeFileSync(OUT, HEADER + '\n' + css.trim() + '\n', 'utf8');
console.log(`[leaflet-subset] -> ${OUT} (${Buffer.byteLength(css)} bytes raw)`);
