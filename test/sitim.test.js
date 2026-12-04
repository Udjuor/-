'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SitimLink, snapshot, sitimUrl } = require('../src/main/sitim');

const NOW = Date.parse('2026-12-04T05:00:00Z');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const records = [
  { id: id(1), type: 'lesson', title: 'Фотография', date: '2026-12-04', start: '10:10', end: '11:40', participants: ['Иванов Иван'], notes: 'секрет', equipment: ['Свет'], updatedAt: 'a', updatedBy: 'd' },
  { id: id(2), type: 'lesson', title: 'Старая пара', date: '2024-01-10', start: '10:10', end: '11:40', participants: [], updatedAt: 'a', updatedBy: 'd' },
  { id: id(3), kind: 'attendance', eventId: id(1), marks: { 'Иванов Иван': { status: 'present', at: '2026-12-04T01:15:00.000Z', t: 'x', by: 'p' } }, lock: null, history: [], start: null, updatedAt: 'a', updatedBy: 'd' },
  { id: id(4), kind: 'attendance', eventId: id(2), marks: {}, lock: null, updatedAt: 'a', updatedBy: 'd' },
  { id: id(5), kind: 'student', name: 'Иванов Иван', groupId: id(6), birthday: '2008-01-01', updatedAt: 'a', updatedBy: 'd' },
  { id: id(6), kind: 'group', name: 'ФВТ-21', updatedAt: 'a', updatedBy: 'd' },
  { id: id(7), kind: 'equipment', name: 'Свет', updatedAt: 'a', updatedBy: 'd' },
  { id: id(8), deleted: true, updatedAt: '2026-11-30T00:00:00.000Z', updatedBy: 'd' },
];

test('адрес Ситим: порт по умолчанию и проверка', () => {
  assert.equal(sitimUrl('192.168.1.20'), 'http://192.168.1.20:17850/api/kerdiis');
  assert.equal(sitimUrl('http://10.0.0.5:9000/'), 'http://10.0.0.5:9000/api/kerdiis');
  assert.equal(sitimUrl(''), null);
  assert.equal(sitimUrl('не адрес'), null);
});

test('в Ситим уходят пары окна, их отметки, группы, студенты и удаления — без лишних полей', () => {
  const out = snapshot(records, NOW);
  const ids = out.map((r) => r.id).sort();
  assert.deepEqual(ids, [id(1), id(3), id(5), id(6), id(8)]);
  const lesson = out.find((r) => r.id === id(1));
  assert.equal(lesson.notes, undefined);
  assert.equal(lesson.equipment, undefined);
  assert.equal(out.find((r) => r.id === id(5)).birthday, undefined);
});

test('отправка: код, повтор только при изменениях, понятная ошибка', async () => {
  const sent = [];
  let reply = { ok: true, status: 200, text: async () => 'ok' };
  const link = new SitimLink({
    store: { records: async () => records },
    settings: () => ({ address: '192.168.1.20', code: 'ABCD-EFGH', deviceId: 'dev', deviceName: 'Каб. 210', version: '1.78.0' }),
    fetchImpl: async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return reply; },
    clock: () => NOW,
  });
  const first = await link.tick();
  assert.equal(first.ok, true);
  assert.equal(sent[0].url, 'http://192.168.1.20:17850/api/kerdiis');
  assert.equal(sent[0].body.code, 'ABCD-EFGH');
  await link.tick();
  assert.equal(sent.length, 1, 'без изменений повторно не отправляет');
  reply = { ok: false, status: 403, text: async () => 'bad code' };
  const failed = await link.tick(true);
  assert.equal(failed.ok, false);
  assert.equal(failed.error, 'code');
});

test('без адреса или кода связь выключена', async () => {
  const link = new SitimLink({ store: { records: async () => [] }, settings: () => ({ address: '', code: '' }), fetchImpl: async () => assert.fail('не должен отправлять') });
  assert.equal((await link.tick()).on, false);
});
