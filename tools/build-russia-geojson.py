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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'stage': 'in-progress',
  'locationGenitive': 'Карачаево-Черкесской Республики'},
 {'id': 'rostov-kremlin',
  'name': 'Ростовский кремль',
  'location': 'Ростов Великий',
  'lat': 57.186,
  'lon': 39.429,
  'year': 'XVII век',
  'status': 'concept',
  'domRfEligible': True,
  'description': 'Концепция приспособления и схема функционального насыщения для программы ДОМ.РФ.',
  'businessValue': 'Эскизная концепция прошла историко-культурную экспертизу с первого '
                   'предъявления.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'ctaText': 'Получить расчёт по аналогичному объекту',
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
  'businessValue': 'Планировки, развёртки и рабочая документация по сохранению ОКН.',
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
  'businessValue': 'ГИКЭ и рабочая документация по сохранению ОКН; фотофиксация.',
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
  'businessValue': 'Комплексный проект: обследование, 3D-модель, рабочая документация по фасадам '
                   'и куполу, ГИКЭ.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Ростова-на-Дону'},
 {'id': 'lesnaya-55',
  'name': 'Подпольная типография (Лесная, 55)',
  'location': 'Москва',
  'lat': 55.7821,
  'lon': 37.5923,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Научно-проектная документация: обмеры, историческая справка, картограмма дефектов.',
  'businessValue': 'Обмеры, историческая справка, картограмма дефектов и рабочая документация по ремонту.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'pokrovka-6',
  'name': 'Покровка, 6 (отель)',
  'location': 'Москва',
  'lat': 55.7586,
  'lon': 37.6387,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Противоаварийные работы и проект приспособления: обмерные чертежи, разрешение ДКН.',
  'businessValue': 'Рабочая документация 2026 г., разрешение ДКН.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'kozhevnicheskaya-13s1',
  'name': 'Кожевническая, 13с1',
  'location': 'Москва',
  'lat': 55.7294,
  'lon': 37.6475,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Научно-проектная документация 2019 г.: историко-архивные исследования, обмеры.',
  'businessValue': 'НПД 2019 г., фотофиксация 2025–2026, проект ремонта.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'arbat-6-2',
  'name': 'Арбат, 6-2',
  'location': 'Москва',
  'lat': 55.7519,
  'lon': 37.5973,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Предварительные исследования 2024 г., обмерные чертежи, фотофиксация.',
  'businessValue': 'Выпуск 2024 г.: обмерные чертежи и рабочая документация.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'letnyaya-4s4',
  'name': 'Летняя, 4 стр. 4',
  'location': 'Москва',
  'lat': 55.6873,
  'lon': 37.7446,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Обмерные чертежи, ортофото, шурфы и техническое заключение (ТЗК).',
  'businessValue': 'Обмеры, ортофото, шурфы и ТЗК 2025–2026.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'tverskaya-21',
  'name': 'Тверская, 21 (музейно-выставочный комплекс)',
  'location': 'Москва',
  'lat': 55.7662,
  'lon': 37.6016,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'ГИКЭ, обмерные чертежи, ортофото, проект 2023–2026.',
  'businessValue': 'ГИКЭ 2025, ОСОКН 2026, рабочие чертежи.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'tverskaya-13',
  'name': 'Тверская, 13 (Васильевская богадельня)',
  'location': 'Москва',
  'lat': 55.7612,
  'lon': 37.6081,
  'year': 'XVIII век',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Научно-проектная документация: исторические материалы, обмеры, периодизация.',
  'businessValue': 'Выпуск 2025 г.: АР-П, фасады и интерьеры.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'teatr-ermolovoy',
  'name': 'Театр Ермоловой',
  'location': 'Москва',
  'lat': 55.7595,
  'lon': 37.6098,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Научно-проектная документация для ГИКЭ и ДКН: ИРД, КНИ, фотофиксация.',
  'businessValue': 'НПД для ГИКЭ и ДКН, готовность 2026 г.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'hram-petra-i-pavla',
  'name': 'Храм Петра и Павла (Басманная)',
  'location': 'Москва',
  'lat': 55.7689,
  'lon': 37.6545,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Научно-проектная документация: обмеры, облако точек, иконостас, смета.',
  'businessValue': 'Выпуск 2026 г.: ГИКЭ, рабочая документация по иконостасу.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'gmii',
  'name': 'ГМИИ им. А. С. Пушкина',
  'location': 'Москва',
  'lat': 55.7468,
  'lon': 37.6018,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Противоаварийные работы: обследование, обмеры, фотофиксация.',
  'businessValue': 'Противоаварийные работы, итог.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'gogolevsky-21',
  'name': 'Гоголевский бульвар, 21 стр. 1',
  'location': 'Москва',
  'lat': 55.7477,
  'lon': 37.5987,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные работы: обмеры, фотофиксация, исторические материалы.',
  'businessValue': 'Итог 2022 г.: все разделы проекта.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'neglinnaya-14',
  'name': 'Неглинная, 14',
  'location': 'Москва',
  'lat': 55.7639,
  'lon': 37.6219,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Научно-проектная документация: ГИКЭ, фасады, обмеры, фотофиксация.',
  'businessValue': 'Выпуск Р, ГИКЭ 2024.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'nikolovorobinsky-7',
  'name': 'Николоворобинский пер., 7 стр. 1',
  'location': 'Москва',
  'lat': 55.7519,
  'lon': 37.6492,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Обследование, архивные и натурные фото, ИСД.',
  'businessValue': 'Обследование и фотофиксация.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'novaya-basmannaya',
  'name': 'Новая Басманная (проект ремонта фасада)',
  'location': 'Москва',
  'lat': 55.7697,
  'lon': 37.66,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проект ремонта главного фасада: обмеры, сканы, фотофиксация.',
  'businessValue': 'Проект ремонта фасада, 2022 г.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'petrovka-20',
  'name': 'Петровка, 20',
  'location': 'Москва',
  'lat': 55.7642,
  'lon': 37.6185,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Реставрация и приспособление интерьеров: планы, разрезы, развёртки.',
  'businessValue': 'Комплект 2020–2021: реставрация интерьеров, акт ГИКЭ.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'sretenka-17',
  'name': 'Сретенка, 17',
  'location': 'Москва',
  'lat': 55.7698,
  'lon': 37.632,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проектные разделы, фотофиксация, выпуск 2022 г.',
  'businessValue': 'Выпуск 2022 г.: готовые разделы проекта.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'yauzskaya-10-2s5',
  'name': 'Яузская ул., 10-2 стр. 5',
  'location': 'Москва',
  'lat': 55.7464,
  'lon': 37.6474,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проект реставрации и приспособления: научные исследования, шурфы, зондажи, ГИКЭ.',
  'businessValue': 'ГИКЭ 2023–2024, проект реставрации и приспособления.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'dom-dolgova',
  'name': 'Дом Долгова (проспект Мира, 16)',
  'location': 'Москва',
  'lat': 55.7756,
  'lon': 37.6327,
  'year': '1770-е',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Выпуск проекта: обмеры, смета на текущий ремонт, фотофиксация.',
  'businessValue': 'Выпуск 2021 г.: проект, смета, ГИКЭ.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'nikoloyamskaya',
  'name': 'Николоямская, 51',
  'location': 'Москва',
  'lat': 55.747,
  'lon': 37.6656,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Проект приспособления и ремонта, авторский надзор, отчёт.',
  'businessValue': 'Отчёт 2019 г.: проект приспособления и ремонт.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'object-msk-masterskaya',
  'name': 'Частная мастерская (Москва)',
  'location': 'Москва',
  'lat': 55.7262,
  'lon': 37.606,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Проектные работы по сохранению ОКН: обмеры, планировки, рабочая документация.',
  'businessValue': 'Охранное обязательство, акт техсостояния ОКН, рабочая документация.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'object-msk-kozhevnicheskaya',
  'name': 'Коммерческое здание (Москва)',
  'location': 'Москва',
  'lat': 55.7408,
  'lon': 37.6362,
  'year': '',
  'status': 'okn',
  'stage': 'in-progress',
  'domRfEligible': False,
  'description': 'Ремонт фасадов: рабочая документация, историческая справка.',
  'businessValue': 'Рабочая документация по ремонту фасадов, 2026 г.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'object-msk-pomeshchenie',
  'name': 'Коммерческое помещение (Москва)',
  'location': 'Москва',
  'lat': 55.7735,
  'lon': 37.607,
  'year': '',
  'status': 'okn',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Научно-реставрационные работы: сопроводительная документация, согласование ДКН.',
  'businessValue': 'НРО, согласование ДКН.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'},
 {'id': 'object-msk-tsentr',
  'name': 'Объект в центре Москвы',
  'location': 'Москва',
  'lat': 55.7712,
  'lon': 37.6115,
  'year': '',
  'status': 'other',
  'stage': 'done',
  'domRfEligible': False,
  'description': 'Перепланировка: исходные данные, проект 2017–2019.',
  'businessValue': 'Проект перепланировки 2017–2019.',
  'ctaText': 'Получить расчёт по аналогичному объекту',
  'locationGenitive': 'Москвы'}]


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
