#!/usr/bin/env node
/**
 * Рендерит морфинг облака точек «старое → новое» (P1-5) в анимированный WebP —
 * артефакт для согласования с заказчиком.
 *
 * Использует тот же src/lib/pointcloud.mjs, что и WebGL-сцена (общие
 * mixMorph/mixRgb), поэтому превью честно повторяет то, что видит пользователь:
 * точки собираются из «разлёта» в здание, а цвет ведёт переход
 * «тёплая охра → фирменный лазурный».
 *
 * Источник — src/assets/scan-novokirochny/overview-1600.webp.
 * Рендер — sharp (зависимость Astro), без новых пакетов и без браузера.
 * Результат — tools/scan/morph-preview.webp (анимация) + .png (кадр «новое»).
 *
 * Запуск (после tools/scan/build-scan-assets.py):
 *   node tools/scan/morph-frames.mjs
 */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { stat } from 'node:fs/promises';
import sharp from 'sharp';

import { buildPointCloud, chooseStep, mixMorph, mixRgb } from '../../src/lib/pointcloud.mjs';
import { DS_COLORS } from '../../src/data/design-system.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = join(root, 'src/assets/scan-novokirochny/overview-1600.webp');
const OUTPUT = join(root, 'tools/scan/morph-preview.webp');

const OUT_WIDTH = 800;
const FRAMES = 120; // 120 кадров × 100 мс = 12 с (критерий: 10–15 с)
const FPS = 10;
const DELAY_MS = Math.round(1000 / FPS);
const SCALE = 0.92; // как uScale в сцене
const BG = [14, 17, 22];

/** #rrggbb → [r, g, b] в 0..1. */
function hexToRgb01(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

// «Старое → новое» из токенов DS — те же цвета, что читает компонент.
const COLOR_OLD = hexToRgb01(DS_COLORS.warning.straw); // #ffc670, тёплая охра
const COLOR_NEW = hexToRgb01(DS_COLORS.primary.azure); // #4196f0, лазурный

async function main() {
  const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const image = { width: info.width, height: info.height, data };

  const step = chooseStep(image.width, image.height, 60000);
  const cloud = buildPointCloud(image, { step, threshold: 150, seed: 0x5eed });
  if (cloud.count === 0) throw new Error('облако пустое: порог яркости не поймал точки');

  const height = Math.round(OUT_WIDTH / cloud.aspect);
  const frameBytes = OUT_WIDTH * height * 4;
  // Один большой буфер: кадры лежат стопкой сверху вниз, sharp режет его на
  // страницы по pageHeight — это и есть анимированный WebP (без ffmpeg).
  const stack = Buffer.alloc(frameBytes * FRAMES);

  // Фон «зала сканера» один раз на весь буфер; точки перезапишут нужные пиксели.
  for (let i = 0; i < stack.length; i += 4) {
    stack[i] = BG[0];
    stack[i + 1] = BG[1];
    stack[i + 2] = BG[2];
    stack[i + 3] = 255;
  }

  // Дальние (меньший z) рисуем первыми, ближние — поверх (грубая сортировка по Z).
  const order = Array.from({ length: cloud.count }, (_, i) => i).sort(
    (a, b) => cloud.positions[a * 3 + 2] - cloud.positions[b * 3 + 2]
  );

  for (let f = 0; f < FRAMES; f++) {
    const t = FRAMES === 1 ? 1 : f / (FRAMES - 1);
    const baseOffset = f * frameBytes;
    const rot = 0.3 * Math.sin(t * Math.PI); // мягкое покачивание, как в сцене
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const base = mixRgb(COLOR_OLD, COLOR_NEW, t).map((v) => v * 255);

    const put = (x, y, color) => {
      if (x < 0 || y < 0 || x >= OUT_WIDTH || y >= height) return;
      const i = baseOffset + (y * OUT_WIDTH + x) * 4;
      stack[i] = color[0];
      stack[i + 1] = color[1];
      stack[i + 2] = color[2];
    };

    for (const index of order) {
      const px = mixMorph(cloud.scatter[index * 3], cloud.positions[index * 3], t);
      const py = mixMorph(cloud.scatter[index * 3 + 1], cloud.positions[index * 3 + 1], t);
      const pz = mixMorph(cloud.scatter[index * 3 + 2], cloud.positions[index * 3 + 2], t);

      const rx = (px * cos + pz * sin) * SCALE;
      const ry = py * SCALE;
      const x = Math.round(((rx + 1) / 2) * (OUT_WIDTH - 1));
      const y = Math.round(((1 - ry) / 2) * (height - 1));

      // Глубина как в шейдере: `base * mix(0.6, 1.0, vShade)`.
      const depth = 0.6 + 0.4 * cloud.shade[index];
      const color = base.map((v) => Math.round(v * depth));

      // Точка 2×2, чтобы облако читалось после даунскейла в WebP.
      put(x, y, color);
      put(x + 1, y, color);
      put(x, y + 1, color);
      put(x + 1, y + 1, color);
    }
  }

  await sharp(stack, {
    raw: { width: OUT_WIDTH, height: height * FRAMES, channels: 4, pageHeight: height },
  })
    .webp({ loop: 0, delay: DELAY_MS, quality: 78, method: 4 })
    .toFile(OUTPUT);

  // Статичный кадр «новое» (последний) рядом — для документации/превью.
  const lastFrame = stack.subarray((FRAMES - 1) * frameBytes, FRAMES * frameBytes);
  await sharp(lastFrame, { raw: { width: OUT_WIDTH, height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(OUTPUT.replace(/\.webp$/, '.png'));

  const seconds = (FRAMES / FPS).toFixed(1);
  const { size } = await stat(OUTPUT);
  console.log(`точек: ${cloud.count} (шаг ${step})`);
  console.log(`морфинг: ${FRAMES} кадров × ${DELAY_MS} мс ≈ ${seconds} c`);
  console.log(`анимация: ${OUTPUT.replace(root + '/', '')} ${OUT_WIDTH}×${height} × ${FRAMES}`);
  console.log(`размер: ${(size / 1024 / 1024).toFixed(2)} МБ`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
