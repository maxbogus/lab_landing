#!/usr/bin/env node
/**
 * Трассировка маски логотипа в SVG-путь (potrace).
 *
 * potrace ставится разово и вне проекта — в git он не нужен:
 *     mkdir -p /tmp/trace && npm install --prefix /tmp/trace potrace
 *
 * Вход:  tools/brand/logo-mask.png (чёрный знак на белом, готовит build-assets.py)
 * Выход: tools/brand/logo.path.txt — нормализованный атрибут d (2 знака),
 *        из него путь попадает в src/components/ui/Logo.astro.
 *
 * Параметры подобраны так, чтобы путь остался компактным (~4 КБ, 9 контуров):
 * сглаживание 2 px, высота маски 300 px, optTolerance 0.8.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/tmp/trace/');
const potrace = require('potrace');

const HERE = dirname(fileURLToPath(import.meta.url));
const mask = resolve(HERE, 'logo-mask.png');
const out = resolve(HERE, 'logo.path.txt');

const trace = new potrace.Potrace({
  threshold: 128,
  turdSize: 8,
  alphaMax: 1.3,
  optCurve: true,
  optTolerance: 0.8,
  turnPolicy: 'minority',
});

trace.loadImage(mask, (error) => {
  if (error) throw error;
  const svg = trace.getSVG();
  const raw = svg.match(/<path[^>]*d="([^"]+)"/)?.[1];
  if (!raw) throw new Error('potrace: в SVG нет атрибута d');

  const path = raw
    .replace(/-?\d+\.\d+/g, (number) => String(Math.round(Number(number) * 10) / 10))
    .replace(/\s+/g, ' ')
    .trim();

  writeFileSync(out, `${path}\n`, 'utf8');
  console.log(`✔ ${path.length} байт · контуров ${(path.match(/M/g) ?? []).length} → ${out}`);
});
