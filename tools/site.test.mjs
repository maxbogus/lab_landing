#!/usr/bin/env node
/**
 * Контракт данных о компании: реквизиты, лицензия, СРО, контакты.
 *
 * Тест ловит то, что не видно на глаз: битые контрольные суммы ОГРН/ИНН,
 * «действующую» лицензию без даты приостановки, демо-контакты в публикации
 * и второй юридический адрес, который сам по себе является флагом для СБ.
 *
 * Запуск: yarn test (node --test tools/*.test.mjs)
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { SITE, companyAge, licenceIsActive } from '../src/lib/site.mjs';

/** Контрольная сумма ИНН из 10 цифр. */
function innIsValid(inn) {
  const digits = String(inn).split('').map(Number);
  if (digits.length !== 10 || digits.some(Number.isNaN)) return false;
  const weights = [2, 4, 10, 3, 5, 9, 4, 6, 8];
  const sum = weights.reduce((acc, weight, index) => acc + weight * digits[index], 0);
  return (sum % 11) % 10 === digits[9];
}

/** Контрольная сумма ОГРН из 13 цифр. */
function ogrnIsValid(ogrn) {
  const value = String(ogrn);
  if (!/^\d{13}$/.test(value)) return false;
  return (Number(value.slice(0, 12)) % 11) % 10 === Number(value[12]);
}

test('юрлицо: ОГРН и ИНН проходят контрольные суммы', () => {
  assert.match(SITE.inn, /^\d{10}$/);
  assert.ok(innIsValid(SITE.inn), `ИНН ${SITE.inn} не проходит контрольную сумму`);
  assert.match(SITE.ogrn, /^\d{13}$/);
  assert.ok(ogrnIsValid(SITE.ogrn), `ОГРН ${SITE.ogrn} не проходит контрольную сумму`);
  assert.match(SITE.kpp, /^\d{9}$/);
  assert.match(SITE.legalNameFull, /Лаборатория «Наследие»/);
});

test('лицензия: статус из реестра и обязательные сведения', () => {
  assert.ok(['active', 'suspended'].includes(SITE.licence.status));
  assert.match(SITE.licence.number, /^МКРФ \d+$/);
  assert.match(SITE.licence.registryNumber, /^ЕРУЛЛ /);

  if (SITE.licence.status === 'suspended') {
    assert.match(SITE.licence.suspendedFrom, /^\d{2}\.\d{2}\.\d{4}$/);
    assert.ok(SITE.licence.suspensionOrder, 'у приостановки должен быть номер приказа');
    assert.equal(licenceIsActive(), false);
  }

  assert.ok(SITE.licence.registryUrl.startsWith('https://'));
  assert.ok(
    SITE.licence.registryUrl.includes(SITE.licence.registryId),
    'ссылка на реестр должна вести на конкретную запись'
  );
  assert.ok(SITE.licence.scope.length > 0, 'перечень видов работ не должен быть пустым');
});

test('СРО: номер соответствует ИНН и формату реестра', () => {
  assert.match(SITE.sro.number, /^П-\d{3}-\d{12}-\d{4}$/);
  // В номере СРО ИНН идёт с ведущим нулём (…-009705048382-…), сравниваем числом.
  assert.equal(Number(SITE.sro.number.split('-')[2]), Number(SITE.inn), 'номер СРО должен содержать ИНН юрлица');
  assert.equal(SITE.sro.status, 'member');
  assert.match(SITE.sro.since, /^\d{2}\.\d{2}\.\d{4}$/);
  assert.equal(SITE.sroHistory[0].status, 'excluded');
});

test('публикуется один юридический адрес', () => {
  const published = [SITE.addresses.legal, SITE.addresses.postal].filter(Boolean);
  assert.equal(published.length, 1, 'второй адрес в публикации — триггер для службы безопасности');
  assert.equal(published[0].zip, '127030');
  assert.match(published[0].street, /Сущёвская/);
});

test('контакты: реальные, без демо-заглушек', () => {
  assert.doesNotMatch(SITE.contacts.email, /example\.|info@|demo@|localhost/);
  assert.ok(SITE.contacts.email.includes('@'));
  assert.equal(SITE.contacts.phone.replace(/\D/g, '').length, 11);
  assert.ok(SITE.contacts.telegram.startsWith('https://t.me/'));
});

test('телеграм: подпись совпадает со ссылкой', () => {
  // Иначе в карточке контактов видно один аккаунт, а открывается другой.
  const handle = SITE.contacts.telegram.replace(/^https:\/\/t\.me\//, '');
  assert.equal(`@${handle}`, SITE.contacts.telegramLabel);
});

test('банковские реквизиты внутренне согласованы', () => {
  assert.match(SITE.bank.account, /^\d{20}$/);
  assert.match(SITE.bank.corrAccount, /^\d{20}$/);
  assert.match(SITE.bank.bik, /^\d{9}$/);
  assert.ok(innIsValid(SITE.bank.inn), 'ИНН банка не проходит контрольную сумму');
  assert.ok(ogrnIsValid(SITE.bank.ogrn), 'ОГРН банка не проходит контрольную сумму');
});

test('возраст компании считается от даты регистрации', () => {
  assert.equal(companyAge('2026-12-07'), 11);
  assert.equal(companyAge('2026-09-14'), 10);
  assert.equal(companyAge('2026-09-15'), 11);
  assert.throws(() => companyAge('не дата'), /некорректная дата/);
});
