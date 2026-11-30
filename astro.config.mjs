import { defineConfig } from 'astro/config';

// GitHub Pages: project-site живёт по префиксу /lab_landing/, локально — в корне.
// В Actions GITHUB_ACTIONS=true, поэтому `yarn dev` / `yarn build` локально
// не требуют префикса, а CI-сборка получает корректные абсолютные пути.
const onGitHubPages = process.env.GITHUB_ACTIONS === 'true';

// «Лаборатория Наследие» — интерактивный прототип карты присутствия.
// Статическая генерация: zero JS-фреймворков, только Vanilla JS + Leaflet (GeoJSON).
export default defineConfig({
  site: onGitHubPages ? 'https://maxbogus.github.io' : undefined,
  base: onGitHubPages ? '/lab_landing' : undefined,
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
