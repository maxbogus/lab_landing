/**
 * Декодирование настоящего облака точек лазерного скана (LAS/LAZ) через
 * laz-perf (WebAssembly) и нормализация для WebGL-сцены.
 *
 * Модуль отделяет «дорогую» распаковку (laz-perf) от чистой математики
 * нормализации: `parsePointCloud` принимает уже поднятый модуль laz-perf, поэтому
 * его можно тестировать в Node (`node --test`) на небольших буферах, а в браузере
 * тот же код работает через web-сборку пакета (Vite берёт `browser`-поле).
 *
 * Формат LAS/LAZ (публичный заголовок 1.2–1.4): масштабы — double по смещениям
 * 131/139/147, смещения — 155/163/171. Записи точек: X/Y/Z — int32 little-endian
 * (0/4/8), интенсивность — uint16 (12) для всех форматов 0–10. Это позволяет
 * читать координаты и интенсивность, не разбирая каждый point-format отдельно.
 *
 * Единицы: наружу отдаём координаты, нормированные в куб [-1, 1] с сохранением
 * пропорций (общая полу-протяжённость по осям), ось Z скана (высота) → Y сцены.
 *
 * @module cloud
 */

/** Кэш модуля laz-perf: WASM поднимаем один раз на страницу/процесс. */
let lazPerfPromise = null;

/**
 * Лениво поднимает laz-perf (WASM). В Node — node-сборка пакета, в браузере —
 * web-сборка (выбор по `browser`-полю делает бандлер).
 *
 * @param {{ locateFile?: (path: string) => string }} [options]
 *   `locateFile` нужен в браузере, чтобы указать на `.wasm`, эмитнутый Vite
 *   (с контент-хэшем); в Node по умолчанию файл лежит рядом со сборкой.
 * @returns {Promise<object>} Emscripten-модуль с `LASZip`, `_malloc`, `_free`, `HEAPU8`.
 */
export async function loadLazPerf(options = {}) {
  if (lazPerfPromise === null) {
    lazPerfPromise = import('laz-perf').then((mod) => {
      // CJS-пакет: имя фабрики приходит либо именованным экспортом, либо в
      // `default` (зависит от интеропа Node/Vite) — берём первый рабочий.
      const create =
        (typeof mod.createLazPerf === 'function' && mod.createLazPerf) ||
        (typeof mod.default?.createLazPerf === 'function' && mod.default.createLazPerf) ||
        (typeof mod.default === 'function' && mod.default) ||
        (typeof mod.LazPerf?.create === 'function' && mod.LazPerf.create);
      if (!create) throw new Error('laz-perf: фабрика createLazPerf не найдена');
      return create(options);
    });
  }
  return lazPerfPromise;
}

/** Читает double little-endian из DataView с проверкой границ. */
function readDouble(dv, offset) {
  return offset + 8 <= dv.byteLength ? dv.getFloat64(offset, true) : 0;
}

/**
 * Декодирует облако из байтов LAS/LAZ и нормализует его для сцены.
 *
 * @param {Uint8Array|ArrayBuffer} input байты LAS или LAZ
 * @param {object} lazPerf поднятый модуль из {@link loadLazPerf}
 * @returns {{
 *   count: number,
 *   positions: Float32Array,
 *   shade: Float32Array,
 *   aspect: number,
 *   bounds: { min: [number, number, number], max: [number, number, number] }
 * }}
 */
export function parsePointCloud(input, lazPerf) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Масштабы и смещения заголовка LAS (не зависят от point-format).
  const scaleX = readDouble(header, 131) || 1;
  const scaleY = readDouble(header, 139) || 1;
  const scaleZ = readDouble(header, 147) || 1;
  const offX = readDouble(header, 155);
  const offY = readDouble(header, 163);
  const offZ = readDouble(header, 171);

  const filePtr = lazPerf._malloc(bytes.byteLength);
  lazPerf.HEAPU8.set(bytes, filePtr);
  const laszip = new lazPerf.LASZip();

  const xs = [];
  const ys = [];
  const zs = [];
  const shades = [];
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let minI = Infinity;
  let maxI = -Infinity;

  try {
    laszip.open(filePtr, bytes.byteLength);
    const count = laszip.getCount();
    const pointLength = laszip.getPointLength();
    const pointPtr = lazPerf._malloc(pointLength);
    // DataView поверх памяти WASM создаётся один раз: `getPoint` перезаписывает
    // байты по тому же адресу и не растит память, поэтому вид остаётся валидным.
    const point = new DataView(lazPerf.HEAPU8.buffer, pointPtr, pointLength);
    try {
      for (let i = 0; i < count; i += 1) {
        laszip.getPoint(pointPtr);
        const x = point.getInt32(0, true) * scaleX + offX;
        const y = point.getInt32(4, true) * scaleY + offY;
        const z = point.getInt32(8, true) * scaleZ + offZ;
        const intensity = pointLength >= 14 ? point.getUint16(12, true) : 0;

        xs.push(x);
        ys.push(y);
        zs.push(z);
        shades.push(intensity);

        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
        if (intensity < minI) minI = intensity;
        if (intensity > maxI) maxI = intensity;
      }
    } finally {
      lazPerf._free(pointPtr);
    }
  } finally {
    laszip.delete();
    lazPerf._free(filePtr);
  }

  const n = xs.length;
  const positions = new Float32Array(n * 3);
  const shade = new Float32Array(n);
  const intensityRange = maxI - minI;

  // Единая полу-протяжённость по трём осям сохраняет пропорции модели.
  const halfX = (maxX - minX) / 2;
  const halfY = (maxY - minY) / 2;
  const halfZ = (maxZ - minZ) / 2;
  const half = Math.max(halfX, halfY, halfZ) || 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;

  for (let i = 0; i < n; i += 1) {
    // Скан: X — восток, Y — север, Z — высота. На экране X→x, Z→y (вверх),
    // Y→глубина z, чтобы здание стояло вертикально.
    positions[i * 3] = (xs[i] - cx) / half;
    positions[i * 3 + 1] = (zs[i] - cz) / half;
    positions[i * 3 + 2] = (ys[i] - cy) / half;
    shade[i] = intensityRange > 0 ? (shades[i] - minI) / intensityRange : 1;
  }

  return {
    count: n,
    positions,
    shade,
    aspect: halfZ > 0 ? halfX / halfZ : 1,
    bounds: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
  };
}
