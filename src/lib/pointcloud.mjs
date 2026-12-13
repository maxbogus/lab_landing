/**
 * Генерация «фейкового» облака точек из скриншота лазерного скана.
 *
 * Модуль чистый (без DOM): его вызывают и браузер (WebGL-сцена), и node-инструмент
 * `tools/scan/fake-cloud-preview.mjs`, который рендерит превью для согласования.
 * Один источник истины — одни и те же точки в сцене и на картинке.
 *
 * Скан «Новокирочный» — это светлые точки облака на тёмном фоне (#333),
 * RGB в облаке нет (только интенсивность). Поэтому «здание» — пиксели с
 * яркостью выше порога; им даём псевдо-глубину, чтобы на WebGL получился объём.
 *
 * @module pointcloud
 */

/**
 * Детерминированный ГПСЧ (mulberry32): одинаковое облако при одинаковом seed —
 * это нужно и тестам, и стабильному превью между запусками.
 * @param {number} seed
 * @returns {() => number} возвращает числа в [0, 1)
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Подбирает шаг сетки, чтобы число ячеек не превышало `maxPoints`.
 *
 * Облако берётся не по каждому пикселю (1600×929 ≈ 1.5 млн), а по сетке.
 * Здание занимает ~четверть кадра, поэтому при ~60k ячеек получается ~15k точек —
 * комфортно и для WebGL, и для читаемой картинки.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} [maxPoints]
 * @returns {number} шаг в пикселях (>= 1)
 */
export function chooseStep(width, height, maxPoints = 60000) {
  if (width <= 0 || height <= 0) return 1;
  const step = Math.sqrt((width * height) / Math.max(1, maxPoints));
  return Math.max(1, Math.round(step));
}

/**
 * Собирает облако точек из пикселей изображения.
 *
 * Для каждого «здания-пикселя» (яркость > threshold) считает:
 * - позицию в нормализованном пространстве [-1, 1] (Y перевёрнут: верх кадра = +1);
 * - псевдо-глубину Z от яркости (светлее = ближе к камере) + лёгкий шум;
 * - «разлёт» (scatter) — случайную точку сферы: стартовое состояние морфинга
 *   «прошлое → собранное здание»;
 * - shade в [0, 1] — нормированную яркость для цвета точки.
 *
 * @param {{ width: number, height: number, data: ArrayLike<number> }} image
 *   RGBA-пиксели (stride 4), как у ImageData или sharp.ensureAlpha().raw()
 * @param {object} [options]
 * @param {number} [options.step] шаг сетки; по умолчанию — chooseStep(width, height)
 * @param {number} [options.threshold] минимальная яркость «точки здания»
 * @param {number} [options.depthScale] размах псевдо-глубины
 * @param {number} [options.seed]
 * @returns {{
 *   count: number,
 *   aspect: number,
 *   positions: Float32Array,
 *   scatter: Float32Array,
 *   shade: Float32Array
 * }}
 */
export function buildPointCloud(image, options = {}) {
  const { width, height, data } = image;
  const { threshold = 150, depthScale = 0.6, seed = 0x5eed } = options;
  const step = options.step ?? chooseStep(width, height);
  const rand = mulberry32(seed);

  const px = [];
  const py = [];
  const pz = [];
  const scatter = [];
  const shade = [];

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3];
      if (alpha < 32) continue;

      const luminance = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (luminance <= threshold) continue;

      const nx = (x / width) * 2 - 1;
      const ny = 1 - (y / height) * 2;
      const lit = (luminance - threshold) / (255 - threshold);
      const depth = lit * depthScale + (rand() - 0.5) * 0.08;

      px.push(nx);
      py.push(ny);
      pz.push(depth);

      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand() * 2 - 1);
      const radius = 0.85 + rand() * 0.5;
      scatter.push(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.sin(phi) * Math.sin(theta),
        (rand() * 2 - 1) * 0.6
      );

      shade.push(Math.min(1, lit));
    }
  }

  const count = px.length;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = px[i];
    positions[i * 3 + 1] = py[i];
    positions[i * 3 + 2] = pz[i];
  }

  return {
    count,
    aspect: width / height,
    positions,
    scatter: new Float32Array(scatter),
    shade: new Float32Array(shade),
  };
}

/**
 * Линейная интерполяция скаляра между «разлётом» (t=0) и собранным зданием (t=1).
 *
 * Та же формула, что `mix(aScatter, aPos, uProgress)` в вершинном шейдере, но в
 * JS: генератор превью-морфинга (P1-5) и сцена считают одинаково. Чистая функция.
 *
 * @param {number} scatter координата в состоянии «разлёт»
 * @param {number} position координата в собранном здании
 * @param {number} t прогресс морфинга 0..1
 * @returns {number}
 */
export function mixMorph(scatter, position, t) {
  return scatter + (position - scatter) * t;
}

/**
 * Покомпонентная линейная интерполяция двух RGB-цветов (единицы не важны —
 * результат в тех же единицах). Нужна для перехода «старое → новое».
 *
 * @param {[number, number, number]} a цвет при t=0
 * @param {[number, number, number]} b цвет при t=1
 * @param {number} t
 * @returns {[number, number, number]}
 */
export function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
