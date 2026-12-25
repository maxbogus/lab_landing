# Project Map — lab_landing («Лаборатория Наследие»)

## Что это

Продающий лендинг архитектурно-инженерного бюро: оффер → услуги → карта портфеля →
цифры → люди → лицензии → лид-магнит → контакты. Карта — блок воронки, а не отдельный
демо-стенд. Технологическая матрица «механика × палитра» живёт на `/lab`.

## Стек

- Astro 5, `output: 'static'`, без UI-фреймворков
- Leaflet 1.9.4, подключается динамическим `import()` при приближении к вьюпорту
- Yarn 4.19 (Corepack), Node по `.nvmrc`
- Тесты — встроенный `node --test`, без дополнительных зависимостей
- Дизайн-система «Наследие DS» из Figma: токены `--ds-*`, атомы/молекулы в `src/components/ui/`
- Шрифты Unbounded + Inter локально (`src/assets/fonts`, OFL), без внешнего CDN

## Структура

```
src/pages/index.astro        композиция секций главной
src/pages/lab.astro          внутренний стенд (матрица + режимы)
src/pages/privacy.astro      политика ПД (152-ФЗ)
src/layouts/Base.astro       SEO/OG/JSON-LD, шапка, футер, reveal, палитра
src/components/              Navigation, Hero, Services, HeritageMap, Geography,
                             Proof, People, Credentials, LicenceStatus, LeadForm,
                             Contacts, MatrixControls, PointCloudTimeline
src/components/ui/           атомы и молекулы DS: Logo, Button, Field, Select, Badge,
                             Icon, Heading, Text, BrandLockup, ButtonRow
src/pages/design.astro       витрина дизайн-системы (noindex)
src/lib/geo.mjs              parse/validate, stage, clusterObjects, silhouetteToSvg
src/lib/pointcloud.mjs       buildPointCloud из пикселей скана (mulberry32, chooseStep) — Фаза 1
src/lib/cloud.mjs            parsePointCloud: LAS/LAZ → облако через laz-perf (WASM) — Фаза 2
src/lib/site.mjs             SITE (юрлицо/реквизиты/лицензия/СРО/контакты),
                             companyAge(), licenceIsActive(), withBase()
src/data/russia.geojson      контур РФ + 35 объектов со stage
src/data/palettes.mjs        палитры, механики, STATUS_LABELS, STAGE_LABELS
src/data/design-system.mjs   цвета/типографика/тени DS + BRAND_PALETTE (основная палитра)
src/styles/                  fonts.css, tokens.css (палитры + --ds-*), base.css, leaflet-subset.css
src/assets/fonts/            Unbounded + Inter (woff2, кириллица/латиница) + LICENSES.md
src/assets/scan-novokirochny/ облако точек: обзор-1600/2000 + превью станций (WebP, <300 КБ)
public/                      favicon.svg, apple-touch-icon.png, og-image.png
tools/                       build-russia-geojson.py, check-geojson.mjs, geo.test.mjs,
                             design-system.test.mjs, site.test.mjs
tools/fig/                   extract.mjs — разбор .fig без зависимостей + артефакты
tools/scan/                  build-scan-assets.py (скан→WebP), fake-cloud-preview.mjs (превью облака),
                             morph-frames.mjs (морфинг «старое→новое», P1-5)
tools/brand/                 конвейер логотипа: маска → potrace → SVG-путь, иконки, OG
```

## Команды

```bash
yarn install --immutable
yarn dev
yarn build
yarn preview
node tools/check-geojson.mjs   # геоданные: stage, границы, счётчики
yarn test                      # node --test tools/*.test.mjs
yarn check                     # geojson + тесты (включая дизайн-систему)
node tools/fig/extract.mjs     # макет .fig → tools/fig/design-tokens.json (нужен import/)
python3 tools/brand/build-assets.py   # маска логотипа + apple-touch-icon + og-image
node tools/brand/trace.mjs      # маска → SVG-путь (potrace ставится вне проекта)
python3 tools/build-russia-geojson.py   # пересборка контура (осторожно: список объектов внутри)
python3 tools/scan/build-scan-assets.py # скан FARO → src/assets/scan-novokirochny/ (+ contact sheet)
node tools/scan/fake-cloud-preview.mjs  # превью облака точек (после сборки ассетов)
node tools/scan/morph-frames.mjs       # анимация морфинга «старое→новое» (P1-5)
```

## Данные

- Контракт: `id, name, location, lat, lon, year, status, stage, domRfEligible,
  description, businessValue, ctaText`.
- `status`: `okn-federal | okn-regional | concept | okn | other` (`okn` — ОКН, категория не уточнена; `other` — не-ОКН).
- `stage`: `done | in-progress` — две группы клиентской легенды.
- Валидация на сборке: неизвестные статусы/стадии, точки вне контура, пустая группа → ошибка.
- Кластеризация: `clusterObjects(objects, 0.25)` на сборке; все московские объекты — один маркер.
- Генератор `tools/build-russia-geojson.py` содержит синхронизированную копию 35 объектов.

## Конвенции

- Внутренние ссылки — только через `withBase()` (GitHub Pages project-site).
- Палитра и `localStorage` — только на `/lab`; главная всегда `brand` («Наследие DS»),
  `material` / `modern` / `digital` — альтернативы на стенде.
- Цвета, кегли, отступы, радиусы и тени — только токены (`--ds-*`, семантика из
  `tokens.css`). Литеральные hex в компонентах не пишем.
- Новые UI-элементы начинаются с атомов `src/components/ui/`; атом рендерит готовые
  классы (`.btn*`, `.field*`), поэтому `base.css` остаётся совместимым слоем.
- Класс, переданный атому через props, живёт в области видимости родителя — стили
  такого класса пишем через `:global(.class)`, иначе Astro-scope его не достанет.
- Логотип — inline-SVG с `currentColor`; PNG/SVG-файл вместо атома не подставляем.
- Шрифты — только через `@font-face` из `src/assets/fonts` (Vite сам переписывает путь
  под `base`); ссылки на CDN не добавляем.
- Попапы карты собираются через `textContent`, без `innerHTML` с данными.
- Reveal-анимации включаются классом `.js`; без JS контент виден.
- Новые зависимости не добавляем без необходимости.

## Подводные камни

- `base` на CI = `/lab_landing`; локально — `/`. Проверять сборку `GITHUB_ACTIONS=true yarn build`.
- Leaflet не должен быть LCP: инициализация по `IntersectionObserver`.
- Контур РФ разорван антимеридианом: `countryLayer.getBounds()` даёт −180…180 (весь мир),
  поэтому кадр карты считается по объектам (`markers.getBounds()`), фолбэк — `mainlandBox()`.
- `src/data/russia.geojson` — однострочный; править скриптом, не вручную.
- Облако точек: реальные данные — LAS/LAZ (ReCap → E57 → децимация), декод в браузере через `laz-perf` (WASM, Apache-2.0), `src/lib/cloud.mjs` (`parsePointCloud`). GitHub Pages не даёт COOP/COEP → WASM только single-thread (laz-perf этого и не требует). Экспорт E57 — на Windows (ReCap) и это блокер Фазы 2; до него секция рисует скан из скриншота одним тоном, без «разлёта».
- Папка скана «Новокирочный со сферами» (~4.9 ГБ) в `.gitignore`: в git — только
  ассеты `src/assets/scan-novokirochny/` и артефакты `tools/scan/`. Исходник есть
  только локально, поэтому `tools/scan/build-scan-assets.py` на CI не запускается.
- Повторный запуск генератора затирает ручные правки geojson (но не `stage`, он в генераторе).
- Лицензия/СРО/контакты — реальные с 07.12.2026. Статус лицензии меняется: единственный
  источник — `SITE.licence.status`, текст в компонентах статус не дублирует.
- Лицензия МКРФ 21688 приостановлена с 26.10.2026 (приказ № 1975): hero, блок «Статус
  лицензии» и футер показывают это явно, а JSON-LD не выводит `hasCredential`.
- `SITE.sroHistory` (исключение из АСРО «Межрегионпроект» в 2025 году) на сайте
  не публикуется — это справка для ответа службе безопасности.
- Публикуется только юридический адрес (Сущёвская, 21); почтовый и адрес прекращённого
  членства в HTML не попадают.
- ОГРН банка в карточке был 12-значным (невалидным); в данных — 1027700067328.
- `import/` (исходный `.fig` ~10 МБ и JPG) в `.gitignore`: в репозитории только артефакты
  `tools/fig/` и результат конвейера `tools/brand/`.
- `.fig` — это ZIP (`canvas.fig` + kiwi-схема raw-deflate + данные zstd). В декодере
  `varuint64` дочитывает байт при переполнении сдвига — иначе поток разъезжается.
- `apple-touch-icon.png` и `og-image.png` — растровые артефакты: пересобирать скриптом,
  руками не править (иначе разойдутся с логотипом).
- `og:image` собирается как абсолютный URL только при заданном `site` (CI).

## Что ждёт данных от заказчика

1. Приказ/дата возобновления действия лицензии МКРФ 21688 — после этого `licence.status`
   переводится в `'active'`.
2. Подтверждение почтового адреса и ОГРН банка (в карточке была пропущена цифра).
3. Фото Анастасии, PDF чек-листа.
4. Подтверждение членства в СХР, если оно есть: без документов не публикуется.
5. Категории ОКН (федеральный/региональный) новых объектов не проставлены — общий статус `okn`; уточнить. Факты по 4 нейтральным объектам: 3 заполнены из папок (Рябушинские, ГИТИС, ЦИРК), у `mosconsv` папки нет — остаётся нейтральным.
