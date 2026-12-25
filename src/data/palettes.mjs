// Ось Y матрицы: цветовые палитры (только CSS-переменные, без перерисовки JS).
// Значения должны совпадать с блоками `data-palette` в src/styles/tokens.css:
// они нужны только для превью-свотчей в переключателе.
import { BRAND_PALETTE } from './design-system.mjs';

export const PALETTES = [
  {
    id: BRAND_PALETTE.id,
    name: BRAND_PALETTE.name,
    note: BRAND_PALETTE.note,
    vars: BRAND_PALETTE.vars,
  },
  {
    id: 'material',
    name: 'Материальная память',
    note: 'Академичность, фундаментальность',
    vars: {
      '--bg-base': '#F4F1EA',        // теплый камень
      '--bg-surface': '#FBFAF6',
      '--bg-elevated': '#FFFFFF',
      '--text-primary': '#2C2C2C',   // графит
      '--text-muted': '#7A736A',
      '--text-subtle': '#948C81',
      '--accent-action': '#A63C3C',  // терракота: кнопки, активные маркеры
      '--accent-action-hover': '#8E3232',
      '--accent-secondary': '#D4AF37', // приглушенное золото: «Реализовано»
      '--geo-fill': '#E7E1D3',       // заливка регионов
      '--geo-stroke': '#B9AF9A',     // контур регионов
      '--map-grid': 'rgba(44,44,44,.08)',
      '--marker-concept': '#A63C3C',
      '--marker-okn-regional': '#D4AF37',
      '--marker-okn-federal': '#2C2C2C',
      '--shadow-sheet': '0 -12px 48px rgba(44,44,44,.25)',
    },
  },
  {
    id: 'modern',
    name: 'Архитектурный модерн',
    note: 'Премиальность, эксклюзивность',
    vars: {
      '--bg-base': '#1A1D1F',        // глубокий антрацит
      '--bg-surface': '#22262A',
      '--bg-elevated': '#2A2F34',
      '--text-primary': '#E8E6E1',   // мраморная крошка
      '--text-muted': '#9AA0A3',
      '--text-subtle': '#B6BCBF',
      '--accent-action': '#4A6C6F',  // окисленная медь
      '--accent-action-hover': '#3D5A5C',
      '--accent-secondary': '#C8B273', // латунь
      '--geo-fill': '#262B30',
      '--geo-stroke': '#3D464C',
      '--map-grid': 'rgba(232,230,225,.06)',
      '--marker-concept': '#C8B273',
      '--marker-okn-regional': '#4A6C6F',
      '--marker-okn-federal': '#E8E6E1',
      '--shadow-sheet': '0 -12px 48px rgba(0,0,0,.6)',
    },
  },
  {
    id: 'digital',
    name: 'Цифровая реставрация',
    note: 'Технологичность, смарт-инженерия',
    vars: {
      '--bg-base': '#FAFAFA',        // холодный белый
      '--bg-surface': '#FFFFFF',
      '--bg-elevated': '#FFFFFF',
      '--text-primary': '#0F172A',   // чернильно-синий
      '--text-muted': '#64748B',
      '--text-subtle': '#94A3B8',
      '--accent-action': '#0D9488',  // лазерный бирюзовый
      '--accent-action-hover': '#0B7C72',
      '--accent-secondary': '#F59E0B', // янтарь
      '--geo-fill': '#EDF1F2',
      '--geo-stroke': '#CBD5E1',
      '--map-grid': 'rgba(15,23,42,.06)',
      '--marker-concept': '#F59E0B',
      '--marker-okn-regional': '#0D9488',
      '--marker-okn-federal': '#0F172A',
      '--shadow-sheet': '0 -12px 48px rgba(15,23,42,.18)',
    },
  },
];

// Ось X матрицы: механика визуализации.
export const VISUALIZATIONS = [
  { id: 'geojson', name: 'Строгий GeoJSON', note: 'База: вектор + circleMarker' },
  { id: 'cloud', name: 'Parallax Point Cloud', note: 'Canvas-облако точек LiDAR' },
  { id: 'tunnel', name: 'Time Tunnel', note: 'Стадии внутри карточки объекта' },
];

export const STATUS_LABELS = {
  'okn-federal': 'ОКН федерального значения',
  'okn-regional': 'ОКН регионального значения',
  concept: 'Концепция',
  okn: 'Объект культурного наследия',
  other: 'Прочий объект',
};

/** Две группы клиентской легенды: реализовано / в работе. */
export const STAGE_LABELS = {
  done: 'Реализовано',
  'in-progress': 'В работе',
};
