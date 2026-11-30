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
| `node tools/check-geojson.mjs` | проверка геоданных: структура, объекты внутри контура |
| `node tools/leaflet-subset.mjs` | пересобрать `src/styles/leaflet-subset.css` |
| `python3 tools/build-russia-geojson.py` | пересобрать `src/data/russia.geojson` |

## Структура

```
src/pages/index.astro               страница: карта + матрица + легенда
src/layouts/Base.astro              каркас страницы (шапка, футер, токены)
src/components/MatrixControls.astro переключатели осей (палитра / механика)
src/lib/geo.mjs                     разбор/валидация геоданных, point-in-polygon
src/data/palettes.mjs               палитры, механики, подписи статусов
src/data/russia.geojson             контур РФ (Natural Earth 110m) + objects
src/styles/tokens.css               CSS-переменные палитр
src/styles/leaflet-subset.css       сгенерированный subset Leaflet CSS
tools/                              генераторы и проверки геоданных
```

## Геоданные

`src/data/russia.geojson` **бандлится в страницу**: он импортируется через `?raw`
в frontmatter, разбирается и валидируется на сборке (`src/lib/geo.mjs`), а клиент
получает готовый payload из `<script type="application/json" id="map-data">`.
Отдельных HTTP-запросов и зависимости от `base` нет.

Валидация (глубина координат, диапазоны, замкнутость колец, статусы объектов,
попадание объектов внутрь контура) выполняется дважды: при `yarn build`
и отдельно в CI шагом `node tools/check-geojson.mjs`.

## Деплой

`.github/workflows/deploy.yml` собирает сайт и публикует его на GitHub Pages
(`actions/upload-pages-artifact` + `actions/deploy-pages`).

На CI (`GITHUB_ACTIONS=true`) `astro.config.mjs` выставляет `site`/`base`, поэтому
project-site живёт по адресу `https://maxbogus.github.io/lab_landing/`, а локально
сборка и dev-сервер работают в корне (`/`). Геоданные при этом не зависят от `base`:
они бандлятся в страницу, а не запрашиваются по URL.

## Заметки

- `nodeLinker: node-modules` — Astro/Vite не поддерживают Yarn PnP корректно, плюс на
  Node 25.7+ PnP-загрузчик падает с `EBADF: bad file descriptor, fstat`.
  Yarn должен быть >= 4.14 (в проекте — 4.19.0).
- `tools/build-russia-geojson.py` пишет `MultiPolygon` глубины 4
  (`[[[ [lon, lat], … ]]]`). Плоские координаты (глубина 3) Leaflet не переваривает:
  `Invalid LatLng object: (undefined, undefined)`. На всякий случай `src/lib/geo.mjs`
  нормализует такой формат, но источник данных должен быть корректным.
- Маркеры объектов окрашиваются CSS-переменными статуса
  (`--marker-concept`, `--marker-okn-regional`, `--marker-okn-federal`), поэтому
  переключение палитры перекрашивает и их без JS.


