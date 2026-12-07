/**
 * Проверки дизайн-системы «Наследие DS».
 *
 * Задача теста — не дать артефактам разъехаться: макет Figma → design-tokens.json
 * → src/data/design-system.mjs → tokens.css. Плюс базовые требования к логотипу
 * и контрасту текста (WCAG AA).
 *
 * Запуск: yarn test (node --test tools/*.test.mjs)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BRAND_PALETTE,
  DS_BUTTON_TEXT,
  DS_COLORS,
  DS_FONTS,
  DS_META,
  DS_SCALES,
  DS_TYPE_SCALE,
} from '../src/data/design-system.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');

const TOKENS = read('src/styles/tokens.css');
const EXTRACTED = JSON.parse(read('tools/fig/design-tokens.json'));
const LOGO = read('src/components/ui/Logo.astro');

/** Имена слоёв в макете → ключи design-system.mjs. */
const MOCK_NAMES = {
  neutral: {
    black: 'Black',
    darkGrey: 'D_Grey',
    grey: 'Grey',
    lightGrey: 'L_Grey',
    greyBlue: 'Grey-blue',
    silver: 'Silver',
    white: 'White',
  },
  primary: {
    darkBlue: 'D_Blue',
    navy: 'Navy',
    mediumBlue: 'M_Blue',
    azure: 'Azure',
    sky: 'Sky',
    lightBlue: 'L_Blue',
  },
  success: {
    darkGreen: 'D_Green',
    forest: 'Forest',
    mediumGreen: 'M_Green',
    herbal: 'Herbal',
    mint: 'Mint',
    lightGreen: 'L_Green',
  },
  warning: {
    darkYellow: 'D_Yellow',
    lemon: 'Lemon',
    mediumYellow: 'M_Yellow',
    straw: 'Straw',
    sand: 'Sand',
    lightYellow: 'L_Yellow',
  },
  danger: {
    darkRed: 'D_Red',
    scarlet: 'Scarlet',
    mediumRed: 'M_Red',
    raspberry: 'Raspberry',
    rubicund: 'Rubicund',
    lightRed: 'L_Red',
  },
};

/** Относительная яркость по WCAG 2.1. */
function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const [r, g, b] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Коэффициент контраста двух hex-цветов. */
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test('палитра: значения из макета совпадают с design-system.mjs', () => {
  for (const [group, names] of Object.entries(MOCK_NAMES)) {
    const extracted = EXTRACTED.colors[group[0].toUpperCase() + group.slice(1)];
    assert.ok(extracted, `в design-tokens.json нет группы ${group}`);
    for (const [key, mockName] of Object.entries(names)) {
      assert.equal(
        DS_COLORS[group][key].toLowerCase(),
        extracted[mockName].toLowerCase(),
        `${group}.${key} разошёлся с макетом (${mockName})`
      );
    }
  }
});

test('foundation-шкалы совпадают с макетом', () => {
  const expected = { warmGrey: 'Foundation/Warm grey', blue: 'Foundation/Blue', green: 'Foundation/Green' };
  for (const [scale, mockGroup] of Object.entries(expected)) {
    const extracted = EXTRACTED.colors[mockGroup];
    assert.ok(extracted, `в артефакте нет ${mockGroup}`);
    const prefix = scale === 'warmGrey' ? 'grey' : scale;
    for (const [step, hex] of Object.entries(DS_SCALES[scale])) {
      assert.equal(hex.toLowerCase(), extracted[`${prefix}-${step}`].toLowerCase());
    }
  }
});

test('tokens.css содержит все цвета дизайн-системы', () => {
  const css = TOKENS.toLowerCase();
  for (const tones of Object.values(DS_COLORS)) {
    for (const hex of Object.values(tones)) {
      assert.ok(css.includes(hex.toLowerCase()), `в tokens.css нет ${hex}`);
    }
  }
});

test('палитра brand в tokens.css совпадает с BRAND_PALETTE', () => {
  const start = TOKENS.indexOf(":root[data-palette='brand']");
  assert.ok(start >= 0, 'в tokens.css нет блока brand');
  const from = TOKENS.lastIndexOf(':root', start);
  const block = TOKENS.slice(from, TOKENS.indexOf('}', start));
  for (const [name, value] of Object.entries(BRAND_PALETTE.vars)) {
    assert.ok(block.includes(`${name}: ${value}`), `в блоке brand нет ${name}: ${value}`);
  }
});

test('типографика: 7 ролей × desktop/mobile, интерлиньяж больше кегля', () => {
  assert.equal(DS_TYPE_SCALE.length, 7);
  for (const row of DS_TYPE_SCALE) {
    for (const mode of ['desktop', 'mobile']) {
      const step = row[mode];
      assert.ok(step.size > 0 && step.lineHeight > step.size, `${row.id}/${mode}: странные размеры`);
      assert.ok(['display', 'text'].includes(step.family), `${row.id}/${mode}: неизвестная гарнитура`);
    }
  }
  const h1 = DS_TYPE_SCALE.find((row) => row.id === 'h1');
  assert.equal(h1.desktop.family, 'display', 'H1 должен быть на Unbounded');
  assert.equal(DS_FONTS.display.family, 'Unbounded');
  assert.equal(DS_BUTTON_TEXT.medium.size, 16);
});

test('контраст текста и кнопок не ниже AA (4.5:1)', () => {
  const vars = BRAND_PALETTE.vars;
  const background = vars['--bg-base'];
  for (const token of ['--text-primary', '--text-muted', '--accent-action']) {
    const ratio = contrast(vars[token], background);
    assert.ok(ratio >= 4.5, `${token} на --bg-base даёт ${ratio.toFixed(2)}:1`);
  }
  const buttonRatio = contrast(vars['--accent-contrast'], vars['--accent-action']);
  assert.ok(buttonRatio >= 4.5, `текст кнопки даёт ${buttonRatio.toFixed(2)}:1`);
});

test('логотип: валидный inline-SVG без скриптов', () => {
  assert.match(LOGO, /viewBox="0 0 241 300"/, 'нет ожидаемого viewBox');
  assert.match(LOGO, /currentColor/, 'знак должен наследовать цвет через currentColor');
  assert.doesNotMatch(LOGO, /<script/i, 'в логотипе не должно быть скриптов');
  assert.doesNotMatch(LOGO, /\son[a-z]+=/i, 'в логотипе не должно быть inline-обработчиков');
  const path = LOGO.match(/\sd="([^"]+)"/)?.[1] ?? '';
  assert.ok(path.length > 500 && path.length < 12000, `подозрительная длина пути: ${path.length}`);
});

test('метаданные извлечения не устарели', () => {
  assert.equal(DS_META.nodes, EXTRACTED.source.nodes);
  assert.equal(DS_META.kiwiVersion, EXTRACTED.source.kiwiVersion);
  assert.equal(EXTRACTED.source.components ?? 0, 0);
  assert.equal(DS_META.components, 0);
});
