# tools/brand — логотип и бренд-ассеты

Исходник — растровое изображение `import/5235861246509261703.jpg` (в git не хранится).
Здесь лежит воспроизводимый конвейер: маска → трассировка → SVG-путь → иконки и OG.

## Конвейер

```bash
# 0. Шрифты для OG (вариативные TTF из Google Fonts, Pillow умеет оси)
curl -sL -o /tmp/Inter.ttf \
  'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf'
curl -sL -o /tmp/Unbounded.ttf \
  'https://raw.githubusercontent.com/google/fonts/main/ofl/unbounded/Unbounded%5Bwght%5D.ttf'

# 1. Маска + apple-touch-icon + og-image (pillow, numpy, scipy — только локально)
python3 tools/brand/build-assets.py

# 2. Трассировка в SVG-путь (potrace ставится вне проекта)
mkdir -p /tmp/trace && npm install --prefix /tmp/trace potrace
node tools/brand/trace.mjs        # → tools/brand/logo.path.txt

# 3. Путь переносится в src/components/ui/Logo.astro (атрибут d у <path>)
```

## Что где

| Файл | Роль |
|---|---|
| `tools/brand/logo-mask.png` | чёрный знак на белом, поля 4 %, высота 300 px |
| `tools/brand/logo.path.txt` | нормализованный `d` (округление до 0.1) |
| `tools/brand/build-assets.py` | маска, `public/apple-touch-icon.png`, `public/og-image.png` |
| `tools/brand/trace.cjs` | вызов potrace с параметрами сглаживания |

`public/favicon.svg` собирается из того же пути: синий `rect` 32×32 + белый знак
во вложенном `<svg>` с `preserveAspectRatio="xMidYMid meet"`.

## Ограничения

- Логотип получен трассировкой растра: контур «технически верный», но не
  ручная перерисовка. Если появится векторный исходник — заменить `d` в
  `Logo.astro`, остальное подхватится автоматически (`currentColor`).
- Параметры трассировки (`alphaMax`, `optTolerance`, высота маски) — компромисс
  между гладкостью и размером пути; после изменений проверять
  `yarn test` (тест логотипа ловит скрипты/обработчики и «распухание» пути).
- OG-картинка и иконка — растровые артефакты: пересобирать скриптом, руками не
  редактировать.
