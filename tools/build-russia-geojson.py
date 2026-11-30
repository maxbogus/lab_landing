#!/usr/bin/env python3
"""
Генератор src/data/russia.geojson (low-poly контур России + набор объектов).

Источник: Natural Earth 110m Admin 0 Countries (public domain).
Обработка: Ramer–Douglas–Peucker (eps = 0.12°) + отсечение мелких островов
(площадь < 0.05 deg²) + округление координат до 2 знаков.

Результат: один Feature (MultiPolygon) + массив `objects` (HeritageObject).
Файл лежит в src/, а не в public/: данные бандлятся в страницу, отдельных
HTTP-запросов нет.

Запуск:  python3 tools/build-russia-geojson.py
Если исходник не найден локально, скачивается Natural Earth 110m.
"""
import json
import math
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_LOCAL = "/tmp/ne_110m_admin_0_countries.geojson"
SRC_URL = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
           "master/geojson/ne_110m_admin_0_countries.geojson")
OUT = os.path.join(ROOT, "src", "data", "russia.geojson")

EPS = 0.12          # упрощение, градусы
MIN_AREA = 0.05     # отсекать острова меньше, deg²
PRECISION = 2       # знаков после запятой в координатах

# --- Контентная часть: HeritageObject (ТЗ §2) -------------------------------
OBJECTS = [{'id': 'dk-aluminshchik',
  'name': 'ДК «Алюминщик»',
  'location': 'Новокузнецк',
  'lat': 53.759,
  'lon': 87.116,
  'year': '1930-е',
  'status': 'okn-regional',
  'domRfEligible': True,
  'description': 'Комплексное обследование, концепция приспособления и ПСД по сохранению объекта '
                 'культурного наследия регионального значения.',
  'businessValue': 'Срок согласования сокращен на 40% благодаря совмещению ролей ГИП и ГАП в '
                   'едином инженерном цикле.',
  'ctaText': 'Скачать чек-лист оценки аналогичного объекта для ДОМ.РФ',
  'stage': 'in-progress',
  'locationGenitive': 'Новокузнецка'},
 {'id': 'sentinskiy-hram',
  'name': 'Сентинский храм',
  'location': 'Карачаево-Черкесская Республика',
  'lat': 43.879,
  'lon': 41.13,
  'year': 'X век',
  'status': 'okn-federal',
  'domRfEligible': False,
  'description': 'Лазерное сканирование, обмеры и реставрационные чертежи памятника архитектуры X '
                 'века.',
  'businessValue': 'Цифровой двойник по данным LiDAR сократил количество выездных обследований с 7 '
                   'до 2.',
  'ctaText': 'Получить пример отчета по лазерному сканированию ОКН',
  'stage': 'in-progress',
  'locationGenitive': 'Карачаево-Черкесской Республики'},
 {'id': 'rostov-kremlin',
  'name': 'Ростовский кремль (ЗКЗ)',
  'location': 'Ростов Великий',
  'lat': 57.186,
  'lon': 39.429,
  'year': 'XVII век',
  'status': 'concept',
  'domRfEligible': True,
  'description': 'Концепция приспособления и схема функционального насыщения для программы ДОМ.РФ.',
  'businessValue': 'Эскизная концепция прошла историко-культурную экспертизу с первого '
                   'предъявления.',
  'ctaText': 'Запросить презентацию концепции для аналогичного объекта',
  'stage': 'done',
  'locationGenitive': 'Ростова Великого'},
 {'id': 'ekaterinburg-zavod',
  'name': 'Верх-Исетский завод (проммилли)',
  'location': 'Екатеринбург',
  'lat': 56.839,
  'lon': 60.613,
  'year': '1880-е',
  'status': 'okn-regional',
  'domRfEligible': True,
  'description': 'Обследование несущих конструкций, концепция редевелопмента промышленной зоны, '
                 'ПСД.',
  'businessValue': 'Экономия бюджета заказчика 18% за счёт поэтапного проектирования под этапы '
                   'сделки ДОМ.РФ.',
  'ctaText': 'Скачать чек-лист оценки аналогичного объекта для ДОМ.РФ',
  'stage': 'in-progress',
  'locationGenitive': 'Екатеринбурга'},
 {'id': 'kirillo-belozerskiy',
  'name': 'Кирилло-Белозерский музей-заповедник',
  'location': 'Кириллов',
  'lat': 59.861,
  'lon': 38.393,
  'year': 'XV–XVII вв.',
  'status': 'okn-federal',
  'domRfEligible': False,
  'description': 'Инженерное обследование фундаментов и сводов, эскизные решения реставрации.',
  'businessValue': 'Отчёт по обследованию принят Госэкспертизой без замечаний по составу разделов.',
  'ctaText': 'Получить пример отчета по лазерному сканированию ОКН',
  'stage': 'done',
  'locationGenitive': 'Кириллова'},
 {'id': 'kaluga-gostiny-dvor',
  'name': 'Гостиный двор (участок ревитализации)',
  'location': 'Калуга',
  'lat': 54.529,
  'lon': 36.275,
  'year': 'XVIII век',
  'status': 'concept',
  'domRfEligible': True,
  'description': 'Концепция приспособления под общественное пространство, пилот КРТ.',
  'businessValue': 'Требуемая доходность по модели ДОМ.РФ подтверждена расчётами уже на этапе '
                   'концепции.',
  'ctaText': 'Запросить презентацию концепции для аналогичного объекта',
  'stage': 'in-progress',
  'locationGenitive': 'Калуги'},
 {'id': 'krasnoyarsk-most',
  'name': 'Николаевский железнодорожный мост',
  'location': 'Красноярск',
  'lat': 56.015,
  'lon': 93.068,
  'year': '1890-е',
  'status': 'okn-regional',
  'domRfEligible': False,
  'description': 'Обследование металлических конструкций, натурные измерения, рабочая '
                 'документация.',
  'businessValue': 'Ультразвуковая дефектоскопия вместо вскрытия конструкций сэкономила заказчику '
                   '3 месяца.',
  'ctaText': 'Получить пример отчета по лазерному сканированию ОКН',
  'stage': 'in-progress',
  'locationGenitive': 'Красноярска'},
 {'id': 'irkutsk-130',
  'name': 'Квартал «130» (деревянное зодчество)',
  'location': 'Иркутск',
  'lat': 52.287,
  'lon': 104.3,
  'year': 'XIX век',
  'status': 'okn-regional',
  'domRfEligible': True,
  'description': 'Обследование и проект приспособления объектов деревянного зодчества под '
                 'коммерческое использование.',
  'businessValue': 'Типовой пакет документов прошёл согласование за 6 недель против отраслевых 4 '
                   'месяцев.',
  'ctaText': 'Скачать чек-лист оценки аналогичного объекта для ДОМ.РФ',
  'stage': 'in-progress',
  'locationGenitive': 'Иркутска'},
 {'id': 'mosconsv',
  'name': 'Московская консерватория им. П. И. Чайковского',
  'location': 'Москва',
  'lat': 55.7564,
  'lon': 37.60423,
  'year': 'XIX век',
  'status': 'okn-regional',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные работы по сохранению объекта культурного наследия регионального '
                 'значения.',
  'businessValue': '',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'ryabushinsky',
  'name': 'Особняк С. П. Рябушинского',
  'location': 'Москва',
  'lat': 55.75817,
  'lon': 37.59631,
  'year': '1900–1903',
  'status': 'okn-federal',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные работы по сохранению объекта культурного наследия федерального '
                 'значения.',
  'businessValue': '',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'gitis',
  'name': 'ГИТИС (Российский институт театрального искусства)',
  'location': 'Москва',
  'lat': 55.755,
  'lon': 37.603,
  'year': 'осн. 1878',
  'status': 'okn-regional',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные работы по сохранению объекта культурного наследия регионального '
                 'значения.',
  'businessValue': '',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'rostov-circus',
  'name': 'Ростовский государственный цирк',
  'location': 'Ростов-на-Дону',
  'lat': 47.2245,
  'lon': 39.705,
  'year': '1957',
  'status': 'okn-regional',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные работы по сохранению объекта культурного наследия регионального '
                 'значения.',
  'businessValue': '',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Ростова-на-Дону'}]


def rdp(points, eps):
    """Ramer–Douglas–Peucker для полилинии [[x, y], ...]."""
    if len(points) < 3:
        return points

    def d2(p, a, b):
        ax, ay = a
        bx, by = b
        px, py = p
        dx, dy = bx - ax, by - ay
        if dx == 0 and dy == 0:
            return math.hypot(px - ax, py - ay)
        t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
        t = max(0.0, min(1.0, t))
        return math.hypot(px - (ax + t * dx), py - (ay + t * dy))

    start, end = points[0], points[-1]
    dist, idx = 0.0, 0
    for i in range(1, len(points) - 1):
        di = d2(points[i], start, end)
        if di > dist:
            dist, idx = di, i
    if dist > eps:
        left = rdp(points[:idx + 1], eps)
        right = rdp(points[idx:], eps)
        return left[:-1] + right
    return [start, end]


def ring_area(poly):
    s = 0.0
    for i in range(len(poly) - 1):
        x1, y1 = poly[i]
        x2, y2 = poly[i + 1]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0


def load_source():
    if os.path.exists(SRC_LOCAL):
        path = SRC_LOCAL
    else:
        path = "/tmp/ne_110m_admin_0_countries.geojson"
        print(f"[geojson] скачиваю {SRC_URL}")
        urllib.request.urlretrieve(SRC_URL, path)
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def main():
    src = load_source()
    ru = next(f for f in src["features"] if f["properties"].get("ISO_A2") == "RU")

    coords = []
    for poly in ru["geometry"]["coordinates"]:
        outer = poly[0]
        if ring_area(outer) < MIN_AREA:
            continue
        simplified = rdp(outer, EPS)
        if simplified[0] != simplified[-1]:
            simplified.append(simplified[0])
        ring = [[round(x, PRECISION), round(y, PRECISION)] for x, y in simplified]
        # MultiPolygon = [полигон, …], полигон = [внешнее кольцо, …],
        # кольцо = [[lon, lat], …]. Без обёртки до глубины 4 Leaflet падает
        # с «Invalid LatLng object: (undefined, undefined)».
        coords.append([ring])

    out = {
        "type": "FeatureCollection",
        "name": "russia-simplified",
        "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
        "features": [{
            "type": "Feature",
            "properties": {
                "name": "Россия",
                "source": "Natural Earth 110m (public domain)",
                "note": "low-poly",
            },
            "geometry": {"type": "MultiPolygon", "coordinates": coords},
        }],
        "objects": OBJECTS,
    }

    js = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(js)
    npts = sum(len(ring) for polygon in coords for ring in polygon)
    print(f"[geojson] polygons={len(coords)} vertices={npts} bytes={len(js.encode())} -> {OUT}")


if __name__ == "__main__":
    main()
