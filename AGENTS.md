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

## Структура

```
src/pages/index.astro        композиция секций главной
src/pages/lab.astro          внутренний стенд (матрица + режимы)
src/pages/privacy.astro      политика ПД (152-ФЗ)
src/layouts/Base.astro       SEO/OG/JSON-LD, шапка, футер, reveal, палитра
src/components/              Navigation, HeroBackdrop, Hero, Services, HeritageMap, Geography,
                             Proof, People, Credentials, LeadForm, Contacts, MatrixControls
src/lib/geo.mjs              parse/validate, stage, clusterObjects, silhouetteToSvg
src/lib/scroll.mjs           veilMotion/clamp — скролл-математика подложки героя
src/lib/site.mjs             SITE (бренд/юрлицо/лицензия/контакты) + withBase()
src/data/russia.geojson      контур РФ + 12 объектов со stage
src/data/palettes.mjs        палитры, механики, STATUS_LABELS, STAGE_LABELS
src/styles/                  tokens.css (палитры), base.css (раскладка), leaflet-subset.css
tools/                       build-russia-geojson.py, check-geojson.mjs, geo.test.mjs,
                             scroll.test.mjs, leaflet-subset.mjs
```

## Команды

```bash
yarn install --immutable
yarn dev
yarn build
yarn preview
node tools/check-geojson.mjs   # геоданные: stage, границы, счётчики
yarn test                      # node --test tools/*.test.mjs
yarn check                     # geojson + тесты (локальный CI-гейт)
python3 tools/build-russia-geojson.py   # пересборка контура (осторожно: список объектов внутри)
```

## Данные

- Контракт: `id, name, location, lat, lon, year, status, stage, domRfEligible,
  description, businessValue, ctaText`.
- `status`: `okn-federal | okn-regional | concept`.
- `stage`: `done | in-progress` — две группы клиентской легенды.
- Валидация на сборке: неизвестные статусы/стадии, точки вне контура, пустая группа → ошибка.
- Кластеризация: `clusterObjects(objects, 0.25)` на сборке; три объекта Москвы — один маркер.
- Генератор `tools/build-russia-geojson.py` содержит синхронизированную копию 12 объектов.

## Конвенции

- Внутренние ссылки — только через `withBase()` (GitHub Pages project-site).
- Палитра и `localStorage` — только на `/lab`; главная всегда `material`.
- Попапы карты собираются через `textContent`, без `innerHTML` с данными.
- Reveal-анимации включаются классом `.js`; без JS контент виден.
- Подложка-силуэт (`HeroBackdrop`) в «живом» режиме — `position: fixed` за контентом,
  гаснет у `#geography`; математика — `src/lib/scroll.mjs` (покрыта тестами).
- Новые зависимости не добавляем без необходимости.

## Подводные камни

- `base` на CI = `/lab_landing`; локально — `/`. Проверять сборку `GITHUB_ACTIONS=true yarn build`.
- Leaflet не должен быть LCP: инициализация по `IntersectionObserver`.
- Astro-скоупинг вешает атрибут на **последний** селектор: `.js .foo` в `<style>`
  компилируется в `.js[data-astro-cid] .foo[data-astro-cid]` и не сработает.
  Включать режимы классом на самом элементе (как `is-live`) или через `:global()`.
- `src/data/russia.geojson` — однострочный; править скриптом, не вручную.
- Повторный запуск генератора затирает ручные правки geojson (но не `stage`, он в генераторе).
- Лицензия/СРО/КОНТАКТЫ — демо-значения. Перед публикацией сверить с реестрами и заказчиком.

## Что ждёт данных от заказчика

1. Актуальный статус лицензии № МКРФ 21688.
2. СРО: вид, номер, дата, название.
3. ОГРН и юридический адрес.
4. Телефон, email, Telegram; фото Анастасии; PDF чек-листа.
5. Подтверждение соотношения «бренд «Лаборатория Наследие» / юрлицо ООО «Лаборатория «Наследие»».
6. Факты по 4 новым объектам (что именно делали, эффект) — сейчас нейтральный текст.
