#!/usr/bin/env python3
"""Собирает бренд-ассеты из растрового исходника логотипа.

Шаги:
  1) цветовая маска знака (синие пиксели) → сглаживание → tools/brand/logo-mask.png
  2) трассировка в SVG-путь — отдельный шаг, см. tools/brand/trace.cjs
  3) public/apple-touch-icon.png и public/og-image.png на реальных Unbounded/Inter

Зависимости только для запуска (в проект не входят): pillow, numpy, scipy.
Шрифты для OG берутся из переменных окружения, по умолчанию — /tmp/Inter.ttf и
/tmp/Unbounded.ttf (см. README рядом).

Запуск:
    python3 tools/brand/build-assets.py
"""
from __future__ import annotations

import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'import/5235861246509261703.jpg'
OUT = ROOT / 'tools/brand'

BLUE = '#0663c7'
DARK = '#212121'
MUTED = '#5b5953'
AZURE = '#4196f0'
BG = '#faf9f8'

INTER = os.environ.get('INTER_TTF', '/tmp/Inter.ttf')
UNBOUNDED = os.environ.get('UNBOUNDED_TTF', '/tmp/Unbounded.ttf')


def build_mask() -> Image.Image:
    """Синие пиксели логотипа → чёрный знак на белом, поля 4 %.

    Сглаживание 2 px и приведение к высоте 300 px убирают шум JPEG: без этого
    трассировка даёт вдвое больше контуров и «дрожащие» кривые.
    """
    pixels = np.asarray(Image.open(SOURCE).convert('RGB')).astype(int)
    red, green, blue = pixels[:, :, 0], pixels[:, :, 1], pixels[:, :, 2]
    mask = (blue > red + 25) & (blue > 70)

    labels, count = ndimage.label(mask)
    sizes = ndimage.sum(mask, labels, range(1, count + 1))
    keep = np.isin(labels, [index for index, size in enumerate(sizes, 1) if size >= 1000])

    ys, xs = np.nonzero(keep)
    crop = keep[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    height, width = crop.shape
    pad = round(max(height, width) * 0.04)
    canvas = np.zeros((height + 2 * pad, width + 2 * pad), dtype=bool)
    canvas[pad : pad + height, pad : pad + width] = crop

    image = Image.fromarray(np.where(canvas, 0, 255).astype(np.uint8), 'L')
    return normalize(image)


def normalize(image: Image.Image, height: int = 300) -> Image.Image:
    """Сглаживание + приведение к фиксированной высоте + чистая бинаризация."""
    blurred = image.filter(ImageFilter.GaussianBlur(2.0))
    width = round(image.width * height / image.height)
    resized = blurred.resize((width, height), Image.LANCZOS)
    clean = Image.fromarray(np.where(np.asarray(resized) < 128, 0, 255).astype(np.uint8), 'L')
    clean.save(OUT / 'logo-mask.png')
    return clean


def font(path: str, axes: list[int], size: int) -> ImageFont.FreeTypeFont:
    """Вариативный шрифт с фиксированными осями (Pillow ≥ 8)."""
    face = ImageFont.truetype(path, size)
    face.set_variation_by_axes(axes)
    return face


def icon(mask: Image.Image) -> None:
    """apple-touch-icon: синий квадрат 180×180 с белым знаком."""
    canvas = Image.new('RGB', (180, 180), BLUE)
    height = 118
    width = round(mask.width * height / mask.height)
    resized = mask.resize((width, height), Image.LANCZOS)
    stencil = resized.point(lambda value: 255 if value < 128 else 0)
    canvas.paste(Image.new('RGB', (width, height), '#ffffff'), ((180 - width) // 2, (180 - height) // 2), stencil)
    canvas.save(ROOT / 'public/apple-touch-icon.png')


def og(mask: Image.Image) -> None:
    """og-image 1200×630: текст слева, синяя панель со знаком справа."""
    width, height = 1200, 630
    image = Image.new('RGB', (width, height), BG)
    draw = ImageDraw.Draw(image)

    draw.rectangle([820, 0, width, height], fill=BLUE)
    mark_height = 300
    mark_width = round(mask.width * mark_height / mask.height)
    resized = mask.resize((mark_width, mark_height), Image.LANCZOS)
    stencil = resized.point(lambda value: 255 if value < 128 else 0)
    image.paste(
        Image.new('RGB', (mark_width, mark_height), '#ffffff'),
        (820 + (width - 820 - mark_width) // 2, (height - mark_height) // 2),
        stencil,
    )

    x = 80
    draw.text((x, 118), 'АРХИТЕКТУРНО-ИНЖЕНЕРНОЕ БЮРО', font=font(INTER, [14, 600], 20), fill=BLUE)

    size = 58
    while size > 40:
        title = font(UNBOUNDED, [400], size)
        if draw.textlength('Лаборатория Наследие', font=title) < 700:
            break
        size -= 2
    draw.text((x, 164), 'Лаборатория Наследие', font=title, fill=DARK)

    draw.rounded_rectangle([x, 300, x + 72, 306], radius=3, fill=AZURE)

    lines = [
        'Приспособление объектов культурного',
        'наследия под ключ: обследование, концепция,',
        'ПСД и авторский надзор',
    ]
    body = font(INTER, [14, 400], 27)
    for index, line in enumerate(lines):
        draw.text((x, 346 + index * 40), line, font=body, fill=MUTED)

    draw.text(
        (x, 512),
        'Лицензия МКРФ 21688  ·  ГИП + ГАП в одном лице',
        font=font(INTER, [14, 600], 21),
        fill=BLUE,
    )
    image.save(ROOT / 'public/og-image.png')


def main() -> None:
    mask = build_mask()
    icon(mask)
    og(mask)
    print('✔ tools/brand/logo-mask.png · public/apple-touch-icon.png · public/og-image.png')


if __name__ == '__main__':
    main()
