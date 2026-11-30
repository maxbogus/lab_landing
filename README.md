# lab_landing — карта присутствия ПСК «Наследие»

Интерактивный прототип: контур РФ (Natural Earth 110m, public domain) на Leaflet и
матрица «механика визуализации × палитра». Палитры переключаются подменой
CSS-переменных (`data-palette` на `<html>`), без перерисовки карты в JS.

## Стек

- Astro 5 (`output: 'static'`), без UI-фреймворков
- Leaflet 1.9.4 (vanilla JS + GeoJSON)
- Yarn 4 через Corepack (`packageManager`), Node — по `.nvmrc` (24.22.0)

## Команды

| Команда | Что делает |
|---|---|
| `yarn install --immutable` | установка строго по `yarn.lock` |
| `yarn dev` | dev-сервер на http://localhost:4321/ |
| `yarn build` | статическая сборка в `dist/` |
| `yarn preview` | предпросмотр собранного `dist/` |
| `node tools/leaflet-subset.mjs` | пересобрать `src/styles/leaflet-subset.css` |
| `python3 tools/build-russia-geojson.py` | пересобрать `public/data/russia-simplified.geojson` |

## Структура

```
src/pages/index.astro               страница: карта + матрица + легенда
src/layouts/Base.astro              каркас страницы (шапка, футер, токены)
src/components/MatrixControls.astro переключатели осей (палитра / механика)
src/data/palettes.mjs               палитры, механики, подписи статусов
src/styles/tokens.css               CSS-переменные палитр
src/styles/leaflet-subset.css       сгенерированный subset Leaflet CSS
public/data/russia-simplified.geojson контур РФ (Natural Earth 110m, low-poly)
tools/                              генераторы геоданных и CSS
```

## Деплой

`.github/workflows/deploy.yml` собирает сайт и публикует его на GitHub Pages
(`actions/upload-pages-artifact` + `actions/deploy-pages`).

На CI (`GITHUB_ACTIONS=true`) `astro.config.mjs` выставляет `site`/`base`, поэтому
project-site живёт по адресу `https://maxbogus.github.io/lab_landing/`, а локально
сборка и dev-сервер работают в корне (`/`). Base берётся из `import.meta.env.BASE_URL`
и нормализуется (завершающий слэш) в `src/pages/index.astro`.

## Заметки

- `nodeLinker: node-modules` — Astro/Vite не поддерживают Yarn PnP корректно, плюс на
  Node 25.7+ PnP-загрузчик падает с `EBADF: bad file descriptor, fstat`.
  Yarn должен быть >= 4.14 (в проекте — 4.19.0).
- Точек объектов в наборе пока нет: карта показывает только базовую географию,
  легенда статусов описывает будущие слои.

