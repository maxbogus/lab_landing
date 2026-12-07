/**
 * «Наследие DS» — дизайн-система заказчика из макета Figma
 * (`import/наследие сайт (1).fig`, страница «✔️ Design System»).
 *
 * Источник правды для токенов — этот файл; полный машинный срез лежит в
 * `tools/fig/design-tokens.json` и пересобирается командой:
 *     node tools/fig/extract.mjs
 * Совпадение проверяет `tools/design-system.test.mjs`.
 *
 * В макете нет готовых компонентов (0 COMPONENT_SET) — только спецификация,
 * поэтому атомы собраны по этим значениям в `src/components/ui/`.
 */

/** Гарнитуры. Unbounded — только H1 (display), Inter — интерфейс и текст. */
export const DS_FONTS = {
  display: { family: 'Unbounded', weights: [400], role: 'заголовок H1' },
  text: { family: 'Inter', weights: [400, 600], role: 'заголовки H2–H4, текст, кнопки' },
};

/** Смысловые палитры из макета: 5 групп по 6 ступеней. */
export const DS_COLORS = {
  neutral: {
    black: '#212121',
    darkGrey: '#656564',
    grey: '#868685',
    lightGrey: '#a8a8a7',
    greyBlue: '#b3b3b2',
    silver: '#cacac8',
    white: '#e0e0de',
  },
  primary: {
    darkBlue: '#0053ad',
    navy: '#0663c7',
    mediumBlue: '#0671e0',
    azure: '#4196f0',
    sky: '#dbedff',
    lightBlue: '#eef5fc',
  },
  success: {
    darkGreen: '#115b43',
    forest: '#1b6e53',
    mediumGreen: '#009262',
    herbal: '#32c997',
    mint: '#84dfc1',
    lightGreen: '#f1fbf8',
  },
  warning: {
    darkYellow: '#e48900',
    lemon: '#ffa826',
    mediumYellow: '#ffb240',
    straw: '#ffc670',
    sand: '#ffd596',
    lightYellow: '#fff8ec',
  },
  danger: {
    darkRed: '#c33025',
    scarlet: '#e01507',
    mediumRed: '#e02b1d',
    raspberry: '#ff5a4f',
    rubicund: '#f0857d',
    lightRed: '#fff1f0',
  },
};

/** Foundation-шкалы 50…900: фоны, бордеры, hover-состояния. */
export const DS_SCALES = {
  warmGrey: {
    50: '#faf9f8',
    100: '#f7f6f5',
    200: '#efede9',
    300: '#d6d3cb',
    400: '#c0bcb3',
    500: '#a39f97',
    600: '#93918c',
    700: '#79766f',
    800: '#5b5953',
    900: '#474541',
  },
  blue: {
    50: '#f4f6fa',
    100: '#dde2ee',
    200: '#cdd4e6',
    300: '#b6c1db',
    400: '#a8b5d4',
    500: '#92a2c9',
    600: '#8593b7',
    700: '#68738f',
    800: '#50596f',
    900: '#3d4454',
  },
  green: {
    50: '#f5f6f3',
    100: '#e1e2da',
    200: '#d2d4c8',
    300: '#bec1af',
    400: '#b1b5a0',
    500: '#9ea288',
    600: '#90937c',
    700: '#707361',
    800: '#57594b',
    900: '#424439',
  },
};

/**
 * Типографическая шкала: desktop и mobile из макета.
 * `family` — ключ DS_FONTS, `tracking` — в em (в Figma хранится в процентах).
 */
export const DS_TYPE_SCALE = [
  {
    id: 'h1',
    note: 'единственный стиль на Unbounded',
    desktop: { family: 'display', weight: 400, size: 64, lineHeight: 76, tracking: '0.05em' },
    mobile: { family: 'text', weight: 600, size: 28, lineHeight: 36 },
  },
  {
    id: 'h2',
    desktop: { family: 'text', weight: 600, size: 36, lineHeight: 44 },
    mobile: { family: 'text', weight: 600, size: 20, lineHeight: 28 },
  },
  {
    id: 'h3',
    desktop: { family: 'text', weight: 600, size: 28, lineHeight: 36 },
    mobile: { family: 'text', weight: 600, size: 18, lineHeight: 24 },
  },
  {
    id: 'h4',
    desktop: { family: 'text', weight: 600, size: 20, lineHeight: 28 },
    mobile: { family: 'text', weight: 600, size: 16, lineHeight: 20 },
  },
  {
    id: 'body-1',
    desktop: { family: 'text', weight: 400, size: 18, lineHeight: 28 },
    mobile: { family: 'text', weight: 400, size: 16, lineHeight: 24 },
  },
  {
    id: 'body-2',
    desktop: { family: 'text', weight: 400, size: 16, lineHeight: 24 },
    mobile: { family: 'text', weight: 400, size: 14, lineHeight: 20 },
  },
  {
    id: 'body-3',
    desktop: { family: 'text', weight: 400, size: 14, lineHeight: 20 },
    mobile: { family: 'text', weight: 400, size: 12, lineHeight: 16 },
  },
];

/** Текстовые стили кнопок-ссылок (Button_Link) из макета. */
export const DS_BUTTON_TEXT = {
  normal: { size: 18, lineHeight: 24 },
  medium: { size: 16, lineHeight: 20 },
  small: { size: 14, lineHeight: 16 },
};

/** Текст полей ввода (Fields/Text). */
export const DS_FIELD_TEXT = {
  primary: { size: 16, lineHeight: 24 },
  secondary: { size: 14, lineHeight: 16 },
};

/**
 * Тени. Первые четыре — рабочие уровни из макета (цвет #abbed1),
 * `brand*` — декоративные синие подсветки карточек.
 */
export const DS_SHADOWS = {
  sm: { css: '0 2px 4px rgba(171, 190, 209, 0.6)', offsetY: 2, blur: 4, alpha: 0.6 },
  md: { css: '0 4px 8px rgba(171, 190, 209, 0.4)', offsetY: 4, blur: 8, alpha: 0.4 },
  lg: { css: '0 6px 12px rgba(171, 190, 209, 0.3)', offsetY: 6, blur: 12, alpha: 0.3 },
  xl: { css: '0 8px 16px rgba(171, 190, 209, 0.4)', offsetY: 8, blur: 16, alpha: 0.4 },
  brandSoft: { css: '0 1px 20px rgba(6, 99, 199, 0.08)' },
  brandMedium: { css: '0 8px 16px rgba(6, 99, 199, 0.06)' },
  brandStrong: { css: '2px 6px 27px rgba(6, 99, 199, 0.11)' },
};

/** Скругления: частоты из макета 4 px (328 раз), 5, 7, 10, 12 и «pill» 100. */
export const DS_RADIUS = {
  xs: 4,
  sm: 5,
  md: 7,
  lg: 10,
  xl: 12,
  pill: 100,
};

/**
 * Шаг сетки. В макете «Spacing system» — демонстрационный модуль 4×4 без
 * числовых шагов, поэтому шкала выведена из модуля 4 px (кратно 4).
 */
export const DS_SPACE = {
  base: 4,
  steps: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 },
};

/** Набор иконок макета (16 и 24 px): используем только нужные на сайте. */
export const DS_ICONS = {
  '16': ['-', '+', 'X', 'Check', 'Danger', 'Loading', 'Search'],
  '24': [
    'Add user', 'Bell', 'Burger', 'Calendar', 'Camera', 'Category', 'Check', 'Check square',
    'Close', 'Copy', 'Danger', 'Document', 'Document add', 'Download 2', 'Edit 1', 'Edit 2',
    'Eye', 'Filter', 'Hide', 'Home', 'Image', 'Info square', 'Layers', 'Link', 'Loading',
    'Location', 'Lock', 'Login', 'Logout', 'Mail', 'More circle', 'More square', 'Paperclip',
    'Save', 'Scanner', 'Search', 'Send', 'Settings', 'Share', 'Trash', 'User', 'Users', 'X',
  ],
};

/** Метаданные извлечения — для витрины /design и диагностики. */
export const DS_META = {
  source: 'Figma · наследие сайт (1).fig',
  page: '✔️ Design System',
  kiwiVersion: 106,
  nodes: 3285,
  colors: 66,
  components: 0,
  note: 'в макете только спецификация: компоненты собраны в проекте',
};

/**
 * Основная палитра сайта `brand`: соответствие DS-цветов семантическим
 * переменным из `src/styles/tokens.css`.
 *
 * Контраст проверяется в `tools/design-system.test.mjs`:
 * text-primary, text-muted и accent-action ≥ 4.5:1 на bg-base.
 */
export const BRAND_PALETTE = {
  id: 'brand',
  name: 'Наследие DS',
  note: 'основная палитра из макета',
  vars: {
    '--bg-base': DS_SCALES.warmGrey[50],
    '--bg-surface': '#ffffff',
    '--bg-elevated': '#ffffff',
    '--text-primary': DS_COLORS.neutral.black,
    '--text-muted': DS_SCALES.warmGrey[800],
    '--text-subtle': DS_SCALES.warmGrey[700],
    '--accent-action': DS_COLORS.primary.navy,
    '--accent-action-hover': DS_COLORS.primary.darkBlue,
    '--accent-secondary': DS_COLORS.primary.azure,
    '--accent-contrast': '#ffffff',
    '--geo-fill': DS_SCALES.blue[50],
    '--geo-stroke': DS_SCALES.blue[200],
    '--map-grid': 'rgba(33, 33, 33, 0.08)',
    '--marker-concept': DS_COLORS.warning.darkYellow,
    '--marker-okn-regional': DS_COLORS.primary.navy,
    '--marker-okn-federal': DS_COLORS.neutral.black,
    '--marker-done': DS_COLORS.success.mediumGreen,
    '--marker-active': DS_COLORS.warning.lemon,
    '--shadow-sheet': '0 -12px 48px rgba(33, 33, 33, 0.22)',
  },
};


