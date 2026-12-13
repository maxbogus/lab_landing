# tools/scan — веб-ассеты из лазерного скана

Конвейер «прямо пригодных» артефактов из проекта FARO ReCap
«Новокирочный со сферами» для секции облака точек на лендинге.

## Что берём напрямую

| Источник | Что это | Почему годно |
|---|---|---|
| `rs_screenshot__.bmp` внутри `.rcp` | скриншот зарегистрированного облака (2880×1672) | готовый растр |
| `*.thumbnail` | mirror-ball 360° превью станции (512×512 PNG) | уже изображение |

Остальное (`.rcs`/`.rcc`, `.llt`/`.diff`/`.bk*`, `Temporary Cache Files/`)
не публикуется напрямую — реальный фрагмент собирается через
ReCap → E57 → децимация → Potree (фаза 2 бэклога, TaskHub: `project://lab-landing/backlog`).

## Запуск

```bash
python3 tools/scan/build-scan-assets.py
```

Скрипт читает папку `Новокирочный со сферами/` (в `.gitignore`, локально
~4.9 ГБ), поэтому на CI его не запускают: ассеты уже лежат в `src/assets`.
Зависимость — только `pillow` (в проект не входит, как для `tools/brand`).

## Результат

- `src/assets/scan-novokirochny/overview-1600.webp` — обзор (веб-бюджет)
- `src/assets/scan-novokirochny/overview-2000.webp` — retina-обзор
- `src/assets/scan-novokirochny/station-NNN.webp` — 6 превью станций
- `tools/scan/preview-grid.webp` — контактный лист для согласования
- `tools/scan/fake-cloud-preview.webp` — статичное превью «фейкового» облака (P1-2)
- `tools/scan/morph-preview.webp` — анимация морфинга «старое → новое» (P1-5)

Каждый файл в `src/assets` — < 300 КБ (критерий приёмки P1-1).

Рядом с каждым `.webp` кладётся `.png`-дубликат того же изображения (lossless,
без бюджета 300 КБ). У превью облака тоже обе версии:
`tools/scan/fake-cloud-preview.webp` + `.png`.

## Станции

8 станций `FARO_Scan_423…430`. В выдачу берём 6 самых полных по исходному
размеру PNG (≈ больше видимой структуры облака): 423–428. Если нужен другой
набор — правь `STATION_COUNT` / логику `pick_stations`.

## Морфинг «старое → новое» (P1-5)

```bash
node tools/scan/morph-frames.mjs
```

Рендерит тот же `src/lib/pointcloud.mjs`, что и WebGL-сцена (`mixMorph`/`mixRgb`):
точки собираются из «разлёта» в здание (120 кадров ≈ 12 с), а цвет ведёт переход
«тёплая охра (`--ds-warning-straw`) → лазурный (`--accent-secondary`)». Результат —
`tools/scan/morph-preview.webp` (анимированный WebP для согласования) и
`morph-preview.png` (кадр «новое»). Без браузера и без новых пакетов — только `sharp`.
