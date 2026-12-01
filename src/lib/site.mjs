/**
 * Единый источник правды: бренд, юрлицо, лицензия, контакты, базовый путь.
 *
 * ВАЖНО перед публикацией:
 * - сверить действующий статус лицензии № МКРФ 21688 в реестре Минкультуры;
 * - заполнить СРО (вид, номер, дата, название) и ОГРН/юр. адрес;
 * - заменить демо-контакты на реальные (телефон, email, Telegram);
 * - добавить ссылку на PDF чек-листа, если она есть.
 */
export const SITE = {
  brand: 'Лаборатория Наследие',
  legalName: 'ООО «Лаборатория «Наследие»',
  inn: '9705048382',
  ogrn: '',
  licence: {
    number: 'МКРФ 21688',
    issuedAt: '25.10.2021',
    authority: 'Министерство культуры РФ',
  },
  memberships: ['Союз архитекторов России (САР)', 'Союз художников России (СХР)'],
  /** СРО: уточняется у заказчика (вид, номер, дата, название). */
  sro: null,
  contacts: {
    phone: '',
    email: 'info@psk-nasledie.ru',
    telegram: 'https://t.me/business_v_nasledii',
    telegramLabel: '@business_v_nasledii',
    city: 'Москва',
    responseTime: '≤ 24 ч в рабочие дни',
  },
  /** Разработчик сайта — кредит в правом нижнем углу футера. */
  developedBy: {
    name: 'ООО «Альфа-Функция»',
    url: 'https://alpha-function.ru',
  },
  /** PDF чек-листа; пока null — форма работает через почтовый клиент. */
  checklist: null,
};

/**
 * Префикс GitHub Pages: на CI base = '/lab_landing', локально — '/'.
 * Без этого внутренние ссылки на /lab и /privacy дают 404 на Pages.
 * @param {string} path путь от корня сайта
 * @returns {string}
 */
export function withBase(path = '/') {
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}` || '/';
}
