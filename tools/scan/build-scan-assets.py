#!/usr/bin/env python3
"""Собирает веб-ассеты из проекта лазерного сканирования FARO ReCap.

Источник — папка ``Новокирочный со сферами/`` (в ``.gitignore``, ~4.9 ГБ):
8 станций ``FARO_Scan_423…430`` и контейнер ``.rcp`` (ZIP). Регистрация станций
выполнена «по сферам» (mirror-ball маркеры), RGB в облаке нет — только
интенсивность, поэтому облако серое.

Прямо на сайт годятся только два вида данных:

* ``rs_screenshot__.bmp`` внутри ``.rcp`` — скриншот зарегистрированного облака;
* ``*.thumbnail`` — mirror-ball 360° превью каждой станции (512×512 PNG).

Всё остальное (``.rcs``/``.rcc``, ``.llt``/``.diff``/``.bk*``, ``Temporary Cache
Files/``) — не для прямой публикации: реальный фрагмент идёт через конвейер
ReCap → E57 → децимация → Potree (фаза 2 бэклога, TaskHub ``project://lab-landing/backlog``).

Результат:

* ``src/assets/scan-novokirochny/overview-1600.webp`` — обзор в веб-бюджете;
* ``src/assets/scan-novokirochny/overview-2000.webp`` — retina-обзор;
* ``src/assets/scan-novokirochny/station-NNN.webp`` × 6 — превью станций;
* ``tools/scan/preview-grid.webp`` — контактный лист для согласования.

Каждый файл в ``src/assets`` держим < 300 КБ (критерий приёмки P1-1).

Зависимости только для запуска (в проект не входят): pillow.
Шрифты/интернет не нужны — контактный лист без подписей, чтобы не тянуть TTF.

Запуск:
    python3 tools/scan/build-scan-assets.py
"""
from __future__ import annotations

import io
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'Новокирочный со сферами'
RCP = SOURCE / 'Новокирочный со сферами.rcp'
OUT = ROOT / 'src' / 'assets' / 'scan-novokirochny'
PREVIEW = ROOT / 'tools' / 'scan' / 'preview-grid.webp'

# Критерий P1-1: файл ассета не толще 300 КБ.
MAX_KB = 300
# Сколько превью станций берём в выдачу (бэклог: 4–6).
STATION_COUNT = 6
# Палитра контактного листа — фон из «Наследие DS» (Warm grey 50).
SHEET_BG = (250, 249, 248)


def save_under_budget(image: Image.Image, path: Path, max_kb: int = MAX_KB) -> tuple[int, int]:
    """Сохраняет изображение в WebP, ужимая качество под бюджет размера.

    Сначала снижаем quality, и только если даже q40 не влезает — уменьшаем
    разрешение на 10 % за проход. Возвращает (итоговый_quality, размер_в_байтах),
    чтобы вызывающий код напечатал честный отчёт.
    """
    work = image.copy()
    for _ in range(8):
        for quality in range(88, 39, -6):
            buffer = io.BytesIO()
            work.save(buffer, 'WEBP', quality=quality, method=6)
            if buffer.tell() <= max_kb * 1024:
                path.write_bytes(buffer.getvalue())
                return quality, buffer.tell()
        # Не влезло даже на q40 — уменьшаем сторону и пробуем снова.
        work = work.resize(
            (max(1, int(work.width * 0.9)), max(1, int(work.height * 0.9))), Image.LANCZOS
        )
    raise RuntimeError(f'{path.name}: не удалось уложиться в {max_kb} КБ')


def also_png(image: Image.Image, webp_path: Path) -> Path:
    """Кладёт PNG-дубликат рядом с WebP (по запросу: держим обе версии).

    PNG — для инструментов/просмотра без WebP-поддержки; бюджет 300 КБ к нему
    не применяется (lossless всегда тяжелее). Изображение то же, что у WebP.
    """
    png_path = webp_path.with_suffix('.png')
    image.save(png_path, 'PNG', optimize=True)
    return png_path


def load_overview() -> Image.Image:
    """Достаёт скриншот облака из ZIP-контейнера .rcp (BMP → RGB)."""
    with zipfile.ZipFile(RCP) as archive:
        data = archive.read('rs_screenshot__.bmp')
    return Image.open(io.BytesIO(data)).convert('RGB')


def pick_stations(files: list[Path], count: int) -> list[Path]:
    """Выбирает превью станций: больше байт PNG ≈ больше видимой структуры.

    Сортировка детерминирована — по убыванию размера файла, при равенстве по
    имени. Возвращаем выбранные в естественном порядке номеров станций.
    """
    ranked = sorted(files, key=lambda p: (-p.stat().st_size, p.name))
    chosen = ranked[:count]
    return sorted(chosen, key=lambda p: p.name)


def build_preview_grid(overview: Image.Image, stations: list[tuple[str, Image.Image]]) -> Image.Image:
    """Контактный лист: обзор сверху, под ним сетка превью станций (4 колонки)."""
    columns = 4
    cell = 512
    sheet_width = columns * cell

    head = overview.copy()
    head.thumbnail((sheet_width, 100000), Image.LANCZOS)

    rows = (len(stations) + columns - 1) // columns
    sheet = Image.new('RGB', (sheet_width, head.height + rows * cell), SHEET_BG)
    sheet.paste(head, (0, 0))
    for index, (_name, thumb) in enumerate(stations):
        row, col = divmod(index, columns)
        sheet.paste(thumb.convert('RGB'), (col * cell, head.height + row * cell), thumb)
    return sheet


def main() -> int:
    if not RCP.is_file():
        raise SystemExit(
            f'Нет контейнера {RCP}. Папка скана в .gitignore и на CI отсутствует — '
            'скрипт запускают локально, где лежит исходник.'
        )

    OUT.mkdir(parents=True, exist_ok=True)
    PREVIEW.parent.mkdir(parents=True, exist_ok=True)

    overview = load_overview()
    print(f'overview: {overview.width}×{overview.height} из {RCP.name}')

    report: list[tuple[str, int, int]] = []

    # 1600 px — основной веб-размер; 2000 px — retina (2x для ~1000 CSS-px).
    # 2400 px держал бы лишь q54 при бюджете 300 КБ — мягче, чем 2000 px на q78.
    for width in (1600, 2000):
        resized = overview.copy()
        resized.thumbnail((width, 100000), Image.LANCZOS)
        quality, size = save_under_budget(resized, OUT / f'overview-{width}.webp')
        also_png(resized, OUT / f'overview-{width}.webp')
        report.append((f'overview-{width}.webp', quality, size))

    thumbnails = sorted(SOURCE.glob('*.thumbnail'))
    if not thumbnails:
        raise SystemExit(f'В {SOURCE} нет *.thumbnail — превью станций отсутствуют.')

    stations: list[tuple[str, Image.Image]] = []
    for path in pick_stations(thumbnails, STATION_COUNT):
        number = path.stem.split('_')[-1]
        image = Image.open(path).convert('RGBA')
        quality, size = save_under_budget(image, OUT / f'station-{number}.webp')
        also_png(image, OUT / f'station-{number}.webp')
        report.append((f'station-{number}.webp', quality, size))
        stations.append((number, image))

    # Контактный лист — артефакт для согласования, в src/assets не кладём.
    grid = build_preview_grid(overview, stations)
    grid.save(PREVIEW, 'WEBP', quality=82, method=6)
    grid.save(PREVIEW.with_suffix('.png'), 'PNG', optimize=True)

    print('\n--- ассеты (src/assets/scan-novokirochny) ---')
    for name, quality, size in report:
        flag = 'OK' if size <= MAX_KB * 1024 else 'BIG'
        print(f'{size / 1024:8.1f} KB  q{quality:<3} {flag:3}  {name}')
    print(
        f'\nконтактный лист: {PREVIEW.relative_to(ROOT)} '
        f'({grid.width}×{grid.height}, {PREVIEW.stat().st_size / 1024:.0f} КБ)'
    )

    over = [name for name, _q, size in report if size > MAX_KB * 1024]
    if over:
        raise SystemExit(f'Превышен бюджет {MAX_KB} КБ: {", ".join(over)}')
    print('\nВсе ассеты в бюджете', MAX_KB, 'КБ.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
