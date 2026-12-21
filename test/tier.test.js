'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventStore } = require('../src/main/store');
const { SyncNode } = require('../src/main/sync');
const { keepWindow, semesterStart, recordSpan, inWindow, forgettable } = require('../src/main/tier');

const KEY = 'TEST1-TEST2-TEST3-TEST4';
const pad = (n) => String(n).padStart(2, '0');
const localDay = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

async function device(t, name, tier) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cal-tier-'));
  const store = new EventStore(dir, name);
  const node = new SyncNode({
    store, device: { id: name, name }, networkKey: KEY, port: 0, discoveryPort: 0, discoveryTargets: [], timers: false, tier: () => tier,
  });
  await node.start();
  node.at = `127.0.0.1:${node.port}`;
  t.after(async () => {
    await node.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { node, store };
}

const lesson = (title, date) => ({ title, date, start: '10:00', end: '11:30', participants: ['Петров П.'] });
const titles = async (d) => (await d.store.list()).map((e) => e.title).sort();

test('окна хранения: панель — неделя назад и вперёд, преподаватель — семестр, главный — всё', () => {
  assert.deepEqual(keepWindow('panel', '2026-12-20'), { from: '2026-12-13', to: '2026-12-27' });
  assert.deepEqual(keepWindow('teacher', '2026-12-20'), { from: '2026-09-01', to: '' });
  assert.equal(keepWindow('main', '2026-12-20'), null);
  assert.equal(semesterStart('2027-01-20'), '2026-09-01');
  assert.equal(semesterStart('2027-03-02'), '2027-02-01');
});

test('событие живёт до последнего срока своих работ, отметки — вместе с событием', () => {
  const event = { id: 'e1', date: '2026-11-01', deadline: '2026-12-25T18:00', works: [{ due: '2026-12-15T10:00' }] };
  assert.deepEqual(recordSpan(event, new Map()), { from: '2026-11-01', to: '2026-12-25' });
  const events = new Map([['e1', event]]);
  assert.deepEqual(recordSpan({ kind: 'attendance', eventId: 'e1' }, events), { from: '2026-11-01', to: '2026-12-25' });
  assert.equal(recordSpan({ kind: 'student', name: 'Петров П.' }, events), null);
  assert.equal(inWindow({ from: '2026-11-01', to: '2026-12-25' }, { from: '2026-12-13', to: '2026-12-27' }), true);
  assert.equal(inWindow({ from: '2026-11-01', to: '2026-11-02' }, { from: '2026-12-13', to: '2026-12-27' }), false);
});

test('забывается только старое и давно не менявшееся', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  const window = keepWindow('panel', '2026-12-20');
  const old = { id: 'a', date: '2026-10-01', updatedAt: '2026-10-01T10:00:00.000Z' };
  const fresh = { id: 'b', date: '2026-10-01', updatedAt: '2026-12-19T10:00:00.000Z' };
  const near = { id: 'c', date: '2026-12-19', updatedAt: '2026-10-01T10:00:00.000Z' };
  const ref = { id: 'd', kind: 'student', name: 'Петров П.', updatedAt: '2026-01-01T10:00:00.000Z' };
  const forget = forgettable([old, fresh, near, ref], window, now);
  assert.deepEqual([old, fresh, near, ref].filter(forget).map((r) => r.id), ['a']);
  assert.equal(forgettable([old], null, now)(old), false);
});

test('панель получает с главного только ближние недели и справочники', async (t) => {
  const main = await device(t, 'main', 'main');
  const panel = await device(t, 'panel', 'panel');
  await main.store.save(lesson('Старая пара', localDay(-60)));
  await main.store.save(lesson('Завтрашняя пара', localDay(1)));
  await main.store.saveRef({ kind: 'group', name: 'ТЕСТ-1' });
  // Панель спрашивает сама, и главный спрашивает панель: старое не приходит ни так, ни так.
  await panel.node.syncWith(main.node.at);
  assert.deepEqual(await titles(panel), ['Завтрашняя пара']);
  await main.node.syncWith(panel.node.at);
  assert.deepEqual(await titles(panel), ['Завтрашняя пара']);
  assert.deepEqual(await titles(main), ['Завтрашняя пара', 'Старая пара']);
  assert.deepEqual((await panel.store.directory()).map((ref) => ref.name), ['ТЕСТ-1']);
});

test('грейд с главного компьютера сохраняется, только если баллы изменились', async (t) => {
  const main = await device(t, 'main', 'main');
  const panel = await device(t, 'panel', 'panel');
  const rows = [{ name: 'Петров П.', group: 'ТЕСТ-1', points: 12, level: 'Junior', breakdown: { day: 12 }, history: [{ date: '2026-12-19', sum: 1, before: 11, after: 12, lost: 0, items: [{ kind: 'day', points: 1 }] }] }];
  assert.equal(await main.store.setGrades(rows, 'Главный'), true);
  assert.equal(await main.store.setGrades(rows, 'Главный'), false);
  await panel.node.syncWith(main.node.at);
  const grades = await panel.store.grades();
  assert.equal(grades.rows[0].points, 12);
  assert.equal(grades.by, 'Главный');
});

test('новое с панели доходит до главного, старое уходит с панели только после обмена с главным', async (t) => {
  const main = await device(t, 'main', 'main');
  const teacher = await device(t, 'teacher', 'teacher');
  const panel = await device(t, 'panel', 'panel');
  const saved = await panel.store.save(lesson('Давняя пара', localDay(-40)));
  // Запись давно не менялась.
  await panel.store.write({ ...saved, updatedAt: new Date(Date.now() - 30 * 86400000).toISOString() });
  await panel.store.save(lesson('Сегодняшняя пара', localDay(0)));
  // Обмен с компьютером преподавателя: давнее остаётся, главного ещё не было.
  await panel.node.syncWith(teacher.node.at);
  assert.deepEqual(await titles(panel), ['Давняя пара', 'Сегодняшняя пара']);
  await panel.node.syncWith(main.node.at);
  assert.deepEqual(await titles(main), ['Давняя пара', 'Сегодняшняя пара']);
  assert.deepEqual(await titles(panel), ['Сегодняшняя пара']);
});
