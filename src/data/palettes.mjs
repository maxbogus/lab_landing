// Ось Y матрицы: цветовые палитры (только CSS-переменные, без перерисовки JS).
export const PALETTES = [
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
      '--accent-action': '#A63C3C',  // терракота: кнопки, активные маркеры
      '--accent-secondary': '#D4AF37', // приглушенное золото: «Реализовано»
      '--geo-fill': '#E7E1D3',       // заливка регионов
      '--geo-stroke': '#B9AF9A',     // контур регионов
      '--map-grid': 'rgba(44,44,44,.08)',
      '--marker-status-concept': '#A63C3C',
      '--marker-status-okn-regional': '#D4AF37',
      '--marker-status-okn-federal': '#2C2C2C',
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
      '--accent-action': '#4A6C6F',  // окисленная медь
      '--accent-secondary': '#C8B273', // латунь
      '--geo-fill': '#262B30',
      '--geo-stroke': '#3D464C',
      '--map-grid': 'rgba(232,230,225,.06)',
      '--marker-status-concept': '#C8B273',
      '--marker-status-okn-regional': '#4A6C6F',
      '--marker-status-okn-federal': '#E8E6E1',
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
      '--accent-action': '#0D9488',  // лазерный бирюзовый
      '--accent-secondary': '#F59E0B', // янтарь
      '--geo-fill': '#EDF1F2',
      '--geo-stroke': '#CBD5E1',
      '--map-grid': 'rgba(15,23,42,.06)',
      '--marker-status-concept': '#F59E0B',
      '--marker-status-okn-regional': '#0D9488',
      '--marker-status-okn-federal': '#0F172A',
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
  concept: 'Концепция / ЗКЗ',
};

/** Две группы клиентской легенды: реализовано / в работе. */
export const STAGE_LABELS = {
  done: 'Реализовано',
  'in-progress': 'В работе',
};
