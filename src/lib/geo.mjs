/**
 * Разбор и проверка геоданных карты.
 *
 * Модуль вызывается в frontmatter Astro-страницы, поэтому выполняется на этапе
 * сборки: битые координаты роняют `yarn build`, а не карту в браузере.
 * В бандл клиента не попадает — клиент получает уже нормализованный payload.
 */

const KNOWN_STATUSES = new Set(['okn-federal', 'okn-regional', 'concept']);

/** Точка GeoJSON — пара чисел [lon, lat]. */
function isPosition(value) {
  return (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

/** Проверка одной координаты: тип и допустимый диапазон. */
function assertPosition(position, where) {
  if (!isPosition(position)) {
    throw new Error(`${where}: координата должна быть парой конечных чисел [lon, lat]`);
  }
  const [lon, lat] = position;
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new Error(`${where}: координата вне диапазона: [${lon}, ${lat}]`);
  }
}

/**
 * Приводит Polygon / MultiPolygon к координатам MultiPolygon (глубина 4).
 *
 * Leaflet для `type: "MultiPolygon"` ожидает `[[[ [lon, lat], … ]]]`. Если данные
 * лежат с глубиной 3 (список колец), Leaflet падает с
 * «Invalid LatLng object: (undefined, undefined)». Каждое кольцо оборачиваем
 * в отдельный полигон, иначе острова превратятся в «дыры» первого полигона.
 *
 * @param {{ type?: string, coordinates?: unknown }} geometry
 * @returns {number[][][][] | null} координаты валидного MultiPolygon или null
 */
export function toMultiPolygon(geometry) {
  const coords = geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length === 0) return null;

  if (isPosition(coords[0]?.[0]?.[0])) return coords; // уже глубина 4
  if (isPosition(coords[0]?.[0])) {
    // глубина 3: Polygon — это один полигон, MultiPolygon — список колец
    return geometry.type === 'Polygon' ? [coords] : coords.map((ring) => [ring]);
  }
  if (isPosition(coords[0])) return [[coords]]; // одна замкнутая ring
  return null;
}

/**
 * Проверяет кольца: непустые, замкнутые, координаты в диапазоне.
 * @param {number[][][][]} coordinates координаты MultiPolygon
 * @param {string} label префикс для сообщения об ошибке
 */
export function assertRings(coordinates, label) {
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    throw new Error(`${label}: пустой MultiPolygon`);
  }
  coordinates.forEach((polygon, p) => {
    if (!Array.isArray(polygon) || polygon.length === 0) {
      throw new Error(`${label}: полигон #${p} пустой`);
    }
    polygon.forEach((ring, r) => {
      if (!Array.isArray(ring) || ring.length < 4) {
        throw new Error(`${label}: кольцо ${p}.${r} короче 4 точек`);
      }
      ring.forEach((position, i) => assertPosition(position, `${label}[${p}][${r}][${i}]`));
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        throw new Error(`${label}: кольцо ${p}.${r} не замкнуто`);
      }
    });
  });
}

/**
 * Нормализует и проверяет точки объектов (HeritageObject).
 * @param {unknown} raw массив из поля `objects`
 * @returns {object[]} объекты с гарантированно числовыми lat/lon и известным статусом
 */
export function parseObjects(raw) {
  if (!Array.isArray(raw)) return [];

  return raw.map((item, index) => {
    const where = `objects[${index}]${item?.id ? ` (${item.id})` : ''}`;
    if (!item?.id || !item?.name) throw new Error(`${where}: обязательны поля id и name`);
    assertPosition([item.lon, item.lat], where);
    if (!KNOWN_STATUSES.has(item.status)) {
      throw new Error(`${where}: неизвестный статус "${item.status}"`);
    }

    return {
      id: String(item.id),
      name: String(item.name),
      location: item.location ? String(item.location) : '',
      year: item.year ? String(item.year) : '',
      status: item.status,
      lat: item.lat,
      lon: item.lon,
      description: item.description ? String(item.description) : '',
      businessValue: item.businessValue ? String(item.businessValue) : '',
      ctaText: item.ctaText ? String(item.ctaText) : '',
      domRfEligible: Boolean(item.domRfEligible),
    };
  });
}

/**
 * Точка внутри кольца — ray casting, координаты [lon, lat].
 * @param {number} px долгота
 * @param {number} py широта
 * @param {number[][]} ring замкнутое кольцо
 */
export function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const crosses = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * Точка внутри MultiPolygon с учётом «дыр» (колец со 2-го и далее).
 * @param {number} px долгота
 * @param {number} py широта
 * @param {number[][][][]} multi координаты MultiPolygon
 */
export function pointInMultiPolygon(px, py, multi) {
  return multi.some(
    (poly) => pointInRing(px, py, poly[0]) && !poly.slice(1).some((hole) => pointInRing(px, py, hole))
  );
}

/**
 * Разбирает сырой текст `src/data/russia.geojson` в payload для страницы.
 * @param {string} rawText содержимое файла (импорт `?raw`)
 * @returns {{ country: object, objects: object[] }}
 */
export function parseRussiaGeo(rawText) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch (error) {
    throw new Error(`russia.geojson: невалидный JSON — ${error.message}`);
  }

  const feature = Array.isArray(data?.features) ? data.features[0] : null;
  if (!feature) throw new Error('russia.geojson: не найден features[0]');

  const coordinates = toMultiPolygon(feature.geometry);
  if (!coordinates) {
    throw new Error('russia.geojson: не удалось прочитать Polygon/MultiPolygon');
  }
  assertRings(coordinates, 'russia.geojson');

  return {
    country: {
      type: 'Feature',
      properties: feature.properties ?? {},
      geometry: { type: 'MultiPolygon', coordinates },
    },
    objects: parseObjects(data.objects),
  };
}
