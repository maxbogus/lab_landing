# «Лаборатория Наследие» — лендинг архитектурно-инженерного бюро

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
| `python3 tools/scan/build-scan-assets.py` | ассеты облака точек из скана FARO → `src/assets/scan-novokirochny/` (нужна локальная папка скана) |
| `node tools/scan/fake-cloud-preview.mjs` | превью «фейкового» облака точек → `tools/scan/fake-cloud-preview.webp` |

## Структура

```
src/pages/index.astro                 главная: hero → юр. прозрачность → статус лицензии → услуги → география → 3D-скан → цифры → люди → форма → контакты
src/pages/lab.astro                   внутренний стенд: матрица «механика × палитра»
src/pages/design.astro               витрина дизайн-системы (noindex): цвета, шкала, атомы
src/pages/privacy.astro               политика обработки ПД (152-ФЗ)
src/layouts/Base.astro                каркас: SEO/OG/JSON-LD, шапка, футер, reveal-скрипт
src/components/Navigation.astro       липкая шапка + мобильное меню
src/components/Hero.astro             оффер, ГИП+ГАП, SVG-силуэт РФ
src/components/Services.astro         3 услуги + широкая CTA-карточка
src/components/HeritageMap.astro      карта, кластеры, попапы, CTA; variant="lab" — режимы
src/components/Geography.astro        заголовок, легенда 2 групп, триггеры, список всех объектов
src/components/PointCloudTimeline.astro  облако точек: WebGL-сцена + статичный обмер (Фаза 1)
src/components/Proof.astro            цифры доверия
src/components/People.astro           Анастасия (МАРХИ+МГСУ) и команда
src/components/Credentials.astro      юрлицо, СРО, лицензия, специализация, адрес, реквизиты
src/components/LicenceStatus.astro    статус лицензии и что он значит для объекта
src/components/LeadForm.astro         чек-лист + расчёт, 152-ФЗ, mailto
src/components/Contacts.astro         финальный CTA и контакты
src/components/MatrixControls.astro   переключатели осей (только /lab)
src/components/ui/                    атомы и молекулы DS: Logo, Button, Field, Select,
                                      Badge, Icon, Heading, Text, BrandLockup, ButtonRow
src/lib/geo.mjs                       разбор/валидация, стадии, кластеры, SVG-проекция
src/lib/pointcloud.mjs                 генерация «фейкового» облака точек из пикселей скана
src/lib/site.mjs                      бренд, юрлицо, реквизиты, лицензия, СРО, companyAge(), withBase()
src/data/russia.geojson               контур РФ + 35 объектов (stage)
src/data/palettes.mjs                 палитры, механики, подписи статусов и стадий
src/data/design-system.mjs            цвета/типографика/тени DS + палитра brand
src/assets/scan-novokirochny/          обзор скана + превью станций (WebP, <300 КБ)
src/styles/tokens.css                 CSS-переменные палитр + примитивы --ds-*
src/styles/fonts.css                  @font-face Unbounded/Inter (сабсеты, swap)
src/styles/base.css                   раскладка, типографика, кнопки, секции, reveal
src/styles/leaflet-subset.css         сгенерированный subset Leaflet CSS
tools/                                генератор геоданных, проверки, тесты (geo, DS, site)
tools/fig/                            извлечение токенов из .fig + артефакты
tools/scan/                           конвейер ассетов лазерного скана + превью облака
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
  "status": "okn",               // okn-federal | okn-regional | concept | okn | other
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
- обе группы легенды непустые (`done=19`, `in-progress=16`);
- цифры в заголовках и легенде считаются из данных, а не хардкодятся.

Близкие точки кластеризуются на сборке (`clusterObjects`, порог 0.25°): все московские
объекты показываются одним маркером «Москва · 26 объектов» со списком в попапе.

`tools/build-russia-geojson.py` содержит синхронизированный список объектов (35 шт., со `stage`).
Правьте данные либо в geojson, либо в генераторе — и держите их согласованными.

## Контент и юридические заметки

Единый источник правды — `src/lib/site.mjs` (`SITE`): бренд, юрлицо, реквизиты, лицензия,
СРО, контакты. Возраст компании считается от `registeredAt` через `companyAge()`, а не
хардкодится в тексте.

Сверено с реестрами на 07.12.2026:

1. Лицензия МКРФ 21688 (ЕРУЛЛ 040-00103-00/00408147) **приостановлена с 26.10.2026**
   приказом № 1975; срок периодического подтверждения — 25.10.2026. Статус показан явно
   в hero, блоке «Статус лицензии» и футере; в JSON-LD `hasCredential` при этом не выводится.
   После возобновления достаточно поставить `licence.status: 'active'` — бейджи, футер
   и разметка переключатся сами.
2. СРО — АП «Проектирование дорог и инфраструктуры», № П-168-009705048382-2777, с 07.04.2025.
   Прекращённое членство в АСРО «Межрегионпроект» (тот же ОГРН/ИНН) лежит в
   `SITE.sroHistory` и на сайте не публикуется.
3. Публикуется **один** юридический адрес — 127030, Москва, ул. Сущёвская, д. 21 (по свежим
   выпискам СРО и лицензии). Почтовый адрес из карточки предприятия не публикуется до
   подтверждения: три разных адреса на одном сайте — триггер для службы безопасности.
4. ОГРН банка в карточке указан 12-значным (102770067328) и не проходит контрольную сумму;
   в `SITE.bank.ogrn` стоит валидный 1027700067328. Подтвердить у бухгалтерии.
5. СХР в членствах не публикуется: документов нет. САР — на сайте.
6. Осталось от заказчика: фото Анастасии, PDF чек-листа, подтверждение почтового адреса.

`tools/site.test.mjs` проверяет контрольные суммы ОГРН/ИНН, формат номера СРО, инварианты
статуса лицензии, отсутствие демо-контактов и единственность публикуемого адреса — правка
данных без прогона `yarn test` не пройдёт.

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
