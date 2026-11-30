import { defineConfig } from 'astro/config';

// ПСК «Наследие» — интерактивный прототип карты присутствия.
// Статическая генерация: zero JS-фреймворков, только Vanilla JS + Leaflet (GeoJSON).
export default defineConfig({
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    build: {
      // Leaflet подключаем отдельным чанком, инициализация — по client:visible.
      assetsInlineLimit: 4096,
    },
  },
});
