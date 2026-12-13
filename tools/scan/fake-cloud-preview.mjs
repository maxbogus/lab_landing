#!/usr/bin/env node
/**
 * Рендерит превью «фейкового» облака точек из обзора скана — артефакт для
 * согласования (P1-2). Использует тот же модуль src/lib/pointcloud.mjs, что и
 * WebGL-сцена, поэтому картинка и сцена показывают одни и те же точки.
 *
 * Источник — уже собранный src/assets/scan-novokirochny/overview-1600.webp.
 * Рендер — через sharp (входит в node_modules как зависимость Astro), без новых
 * пакетов. Результат — tools/scan/fake-cloud-preview.webp.
 *
 * Запуск (после tools/scan/build-scan-assets.py):
 *   node tools/scan/fake-cloud-preview.mjs
 */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { stat } from 'node:fs/promises';
import sharp from 'sharp';

import { buildPointCloud, chooseStep } from '../../src/lib/pointcloud.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = join(root, 'src/assets/scan-novokirochny/overview-1600.webp');
const OUTPUT = join(root, 'tools/scan/fake-cloud-preview.webp');

const OUT_WIDTH = 1400;
// Фон сцены и цвет точек — вне палитры компонентов: это не UI, а «тёмный зал
// сканера». Близко к тону исходного скриншота, чтобы точки читались.
const BG = [14, 17, 22];
const POINT_NEAR = [255, 255, 255];
const POINT_FAR = [65, 150, 240];

/** Линейная интерполяция двух RGB-цветов. */
function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

async function main() {
  const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const image = { width: info.width, height: info.height, data };

  const step = chooseStep(image.width, image.height, 60000);
  const cloud = buildPointCloud(image, { step, threshold: 150, seed: 0x5eed });
  if (cloud.count === 0) throw new Error('облако пустое: порог яркости не поймал точки');

  const outHeight = Math.round(OUT_WIDTH / cloud.aspect);
  const buffer = Buffer.alloc(OUT_WIDTH * outHeight * 4);
  for (let i = 0; i < OUT_WIDTH * outHeight; i++) {
    buffer[i * 4] = BG[0];
    buffer[i * 4 + 1] = BG[1];
    buffer[i * 4 + 2] = BG[2];
    buffer[i * 4 + 3] = 255;
  }

  const put = (x, y, color) => {
    if (x < 0 || y < 0 || x >= OUT_WIDTH || y >= outHeight) return;
    const i = (y * OUT_WIDTH + x) * 4;
    buffer[i] = color[0];
    buffer[i + 1] = color[1];
    buffer[i + 2] = color[2];
  };

  // Дальние точки рисуем первыми, ближние — поверх: грубая сортировка по Z.
  const order = Array.from({ length: cloud.count }, (_, i) => i).sort(
    (a, b) => cloud.positions[a * 3 + 2] - cloud.positions[b * 3 + 2]
  );

  for (const index of order) {
    const nx = cloud.positions[index * 3];
    const ny = cloud.positions[index * 3 + 1];
    const x = Math.round(((nx + 1) / 2) * (OUT_WIDTH - 1));
    const y = Math.round(((1 - ny) / 2) * (outHeight - 1));
    const color = mix(POINT_FAR, POINT_NEAR, cloud.shade[index]);
    // Точка 2×2, чтобы облако читалось после даунскейла в WebP.
    put(x, y, color);
    put(x + 1, y, color);
    put(x, y + 1, color);
    put(x + 1, y + 1, color);
  }

  await sharp(buffer, { raw: { width: OUT_WIDTH, height: outHeight, channels: 4 } })
    .webp({ quality: 82, method: 6 })
    .toFile(OUTPUT);

  // PNG-дубликат рядом (без бюджета 300 КБ — lossless).
  const pngOutput = OUTPUT.replace(/\.webp$/, '.png');
  await sharp(buffer, { raw: { width: OUT_WIDTH, height: outHeight, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(pngOutput);

  console.log(`точек: ${cloud.count} (шаг ${step})`);
  console.log(`превью: ${OUTPUT.replace(root + '/', '')} ${OUT_WIDTH}×${outHeight}`);
  const { size } = await stat(OUTPUT);
  console.log(`размер: ${(size / 1024).toFixed(0)} КБ`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
