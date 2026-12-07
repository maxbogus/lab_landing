# lab_landing — лендинг «Лаборатория Наследие»

Продающая страница архитектурно-инженерного бюро: оффер, услуги, карта портфеля,
цифры, команда, лицензии, лид-магнит и контакты. Карта — не самостоятельный демо-стенд,
а третий блок воронки. Матрица «механика × палитра» вынесена на отдельную страницу
`/lab` как внутренний стенд технологичности.

## Стек

- Astro 5 (`output: 'static'`), без UI-фреймворков
- Leaflet 1.9.4 (vanilla JS + GeoJSON, динамический `import()` при приближении к вьюпорту)
- Yarn 4 через Corepack (`packageManager`), Node — по `.nvmrc` (24.22.0)
- Дизайн-система «Наследие DS» из макета Figma: токены `--ds-*`, атомы в `src/components/ui/`
- Шрифты Unbounded + Inter, вендорены в `src/assets/fonts` (OFL 1.1), без внешнего CDN

## Команды

| Команда | Что делает |
|---|---|
| `yarn install --immutable` | установка строго по `yarn.lock` |
| `yarn dev` | dev-сервер на http://localhost:4321/ |
| `yarn build` | статическая сборка в `dist/` |
| `yarn preview` | предпросмотр собранного `dist/` |
| `node tools/check-geojson.mjs` | проверка геоданных: структура, стадии, объекты внутри контура |
| `yarn test` | тесты геомодуля (`node --test tools/*.test.mjs`) |
| `yarn check` | `check-geojson` + тесты (локальный аналог CI-гейта) |
| `node tools/leaflet-subset.mjs` | пересобрать `src/styles/leaflet-subset.css` |
| `node tools/fig/extract.mjs` | вытащить токены из Figma-макета → `tools/fig/design-tokens.json` |
| `python3 tools/brand/build-assets.py` | маска логотипа, `apple-touch-icon.png`, `og-image.png` |
| `node tools/brand/trace.mjs` | трассировка маски в SVG-путь (`logo.path.txt`) |
| `python3 tools/build-russia-geojson.py` | пересобрать `src/data/russia.geojson` из Natural Earth |

## Структура

```
src/pages/index.astro                 главная: hero → услуги → география → цифры → люди → лицензии → форма → контакты
src/pages/lab.astro                   внутренний стенд: матрица «механика × палитра»
src/pages/design.astro               витрина дизайн-системы (noindex): цвета, шкала, атомы
src/pages/privacy.astro               политика обработки ПД (152-ФЗ)
src/layouts/Base.astro                каркас: SEO/OG/JSON-LD, шапка, футер, reveal-скрипт
src/components/Navigation.astro       липкая шапка + мобильное меню
src/components/Hero.astro             оффер, ГИП+ГАП, SVG-силуэт РФ
src/components/Services.astro         3 услуги + широкая CTA-карточка
src/components/HeritageMap.astro      карта, кластеры, попапы, CTA; variant="lab" — режимы
src/components/Geography.astro        заголовок, легенда 2 групп, триггеры, список 12 объектов
src/components/Proof.astro            цифры доверия
src/components/People.astro           Анастасия (МАРХИ+МГСУ) и команда
src/components/Credentials.astro      лицензия, членства, СРО, юрлицо
src/components/LeadForm.astro         чек-лист + расчёт, 152-ФЗ, mailto
src/components/Contacts.astro         финальный CTA и контакты
src/components/MatrixControls.astro   переключатели осей (только /lab)
src/components/ui/                    атомы и молекулы DS: Logo, Button, Field, Select,
                                      Badge, Icon, Heading, Text, BrandLockup, ButtonRow
src/lib/geo.mjs                       разбор/валидация, стадии, кластеры, SVG-проекция
src/lib/site.mjs                      бренд, юрлицо, лицензия, контакты, withBase()
src/data/russia.geojson               контур РФ + 12 объектов (stage)
src/data/palettes.mjs                 палитры, механики, подписи статусов и стадий
src/data/design-system.mjs            цвета/типографика/тени DS + палитра brand
src/styles/tokens.css                 CSS-переменные палитр + примитивы --ds-*
src/styles/fonts.css                  @font-face Unbounded/Inter (сабсеты, swap)
src/styles/base.css                   раскладка, типографика, кнопки, секции, reveal
src/styles/leaflet-subset.css         сгенерированный subset Leaflet CSS
tools/                                генератор геоданных, проверки, тесты
tools/fig/                            извлечение токенов из .fig + артефакты
tools/brand/                          конвейер логотипа и бренд-ассетов
public/                               favicon.svg, apple-touch-icon.png, og-image.png
```

## Дизайн-система

Палитра по умолчанию — `brand` («Наследие DS»): синий Primary/Navy на тёплом фоне
Foundation/Warm grey 50. Палитры `material`, `modern`, `digital` остались альтернативами
на `/lab`. Тёплые/холодные оттенки, кегли, отступы и тени берутся только из токенов
(`--ds-*` в `tokens.css`), литеральные hex в компонентах не пишем.

Иерархия: **атомы** (`Button`, `Field`, `Select`, `Badge`, `Icon`, `Heading`, `Text`,
`Logo`) → **молекулы** (`BrandLockup`, `ButtonRow`) → **организмы** (существующие
секции: `Hero`, `LeadForm`, `Navigation`). Витрина со всеми состояниями — `/design`
(noindex). Стили дизайн-системы пришли из Figma: макет разбирает
`tools/fig/extract.mjs`, читаемый источник правды — `src/data/design-system.mjs`,
а `tools/design-system.test.mjs` следит, чтобы макет, `.mjs` и `tokens.css` совпадали.

Логотип — inline-SVG с `currentColor` (`src/components/ui/Logo.astro`), поэтому знак
сам подхватывает активную палитру. Он векторизован из растрового исходника:
конвейер описан в `tools/brand/README.md`.

```bash
node tools/fig/extract.mjs     # макет → design-tokens.json (нужен import/*.fig)
python3 tools/brand/build-assets.py && node tools/brand/trace.mjs
```

## Данные

`src/data/russia.geojson` бандлится в страницу (импорт `?raw`), разбирается и валидируется
на сборке. Клиент получает готовый payload из `<script type="application/json" id="map-data">`.

Контракт объекта:

```jsonc
{
  "id": "mosconsv",
  "name": "Московская консерватория им. П. И. Чайковского",
  "location": "Москва",
  "lat": 55.7564,
  "lon": 37.60423,
  "year": "XIX век",
  "status": "okn-regional",      // okn-federal | okn-regional | concept
  "stage": "done",              // done | in-progress
  "domRfEligible": false,
  "description": "…",
  "businessValue": "…",         // пустая строка — блок в попапе скрывается
  "ctaText": "…"
}
```

Правила, которые проверяются автоматически:

- `status` и `stage` входят в белые списки;
- каждая точка лежит внутри контура РФ;
- обе группы легенды непустые (`done=6`, `in-progress=6`);
- цифры в заголовках и легенде считаются из данных, а не хардкодятся.

Близкие точки кластеризуются на сборке (`clusterObjects`, порог 0.25°): три московских
объекта показываются одним маркером «Москва · 3 объекта» со списком в попапе.

`tools/build-russia-geojson.py` содержит синхронизированный список объектов (12 шт., со `stage`).
Правьте данные либо в geojson, либо в генераторе — и держите их согласованными.

## Контент и юридические заметки

Единый источник правды — `src/lib/site.mjs` (`SITE`): бренд, юрлицо, ИНН, лицензия,
членства, контакты. Перед публикацией обязательно:

1. Сверить действующий статус лицензии № МКРФ 21688 в реестре Минкультуры.
2. Заполнить `SITE.sro` (вид, номер, дата, название СРО) — сейчас строка показывает «по запросу».
3. Добавить ОГРН и юридический адрес.
4. Заменить демо-контакты (`info@psk-nasledie.ru`, Telegram) на реальные; добавить телефон.
5. Добавить фото Анастасии (сейчас фолбэк с инициалами) и PDF чек-листа.
6. Подтвердить, что «Лаборатория Наследие» — бренд, а ООО «Лаборатория «Наследие»» — юрлицо.

Форма работает без бэкенда: собирает письмо через `mailto`. При появлении Formspree/вебхука
достаточно заменить обработчик `submit` в `LeadForm.astro`.

## Деплой

`.github/workflows/deploy.yml` собирает сайт и публикует его на GitHub Pages.
На CI (`GITHUB_ACTIONS=true`) `astro.config.mjs` выставляет `site`/`base`, поэтому project-site
живёт по адресу `https://maxbogus.github.io/lab_landing/`. Внутренние ссылки строятся через
`withBase()` — без него `/lab` и `/privacy` на Pages дают 404.

## Заметки

- `nodeLinker: node-modules` — Astro/Vite не поддерживают Yarn PnP корректно.
- Leaflet грузится динамически, когда карта приближается к вьюпорту: на главной он не LCP.
- Силуэт страны в hero проецируется из тех же geojson-координат на сборке (`silhouetteToSvg`),
  поэтому не требует второго экземпляра карты.
- Палитра сохраняется в `localStorage` только на `/lab`; главная всегда в «Материальной памяти».
- Reveal-анимации включаются классом `.js` на `<html>`: без JavaScript контент виден сразу.
- Кредит «Сделано ООО «Альфа-Функция»» в футере берёт адрес из `SITE.developedBy` (`src/lib/site.mjs`) — ссылка внешняя, без `withBase()`.
