'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { planStudentChange } = require('../src/main/roster');

const groups = [{ id: 'a', name: 'ХТ-26' }, { id: 'a1', name: 'ХТ-26-1' }, { id: 'a2', name: 'ХТ-26-2' }, { id: 'b', name: 'ХТ-25' }];
const lesson = (id, date, group, participants, extra = {}) => ({ id, type: 'lesson', date, participants, schedule: { group }, ...extra });
const events = [
  lesson('past', '2026-12-18', 'ХТ-26', ['Иванов Иван', 'Петрова Анна']),
  lesson('whole', '2026-12-22', 'ХТ-26', ['Иванов Иван', 'Петрова Анна']),
  lesson('sub1', '2026-12-22', 'ХТ-26-1', ['Иванов Иван']),
  lesson('sub2', '2026-12-23', 'ХТ-26-2', ['Петрова Анна']),
  lesson('other', '2026-12-22', 'ХТ-25', ['Сидоров Олег']),
  lesson('cancelled', '2026-12-22', 'ХТ-25', ['Сидоров Олег'], { cancelled: true }),
  { id: 'concert', type: 'event', date: '2026-12-24', participants: ['Иванов Иван'] },
];
const ivanov = { id: 's', kind: 'student', name: 'Иванов Иван', groupId: 'a1' };
const plan = (change, student = ivanov) => planStudentChange({ student, groups, events, today: '2026-12-20', ...change });
const touched = (result) => Object.fromEntries(result.changes.map(({ after }) => [after.id, after.participants]));

test('академ: из всех будущих событий, прошлое не трогается, история записана', () => {
  const result = plan({ kind: 'leave', date: '2026-12-21' });
  assert.deepEqual(touched(result), { whole: ['Петрова Анна'], sub1: [], concert: [] });
  assert.deepEqual([result.ref.status, result.ref.statusFrom, result.ref.groupId], ['leave', '2026-12-21', 'a1']);
  assert.deepEqual(result.ref.moves, [{ date: '2026-12-21', kind: 'leave', from: 'a1', to: '' }]);
});

test('дата в прошлом: меняются только пары с сегодняшнего дня', () => {
  assert.equal(plan({ kind: 'expel', date: '2026-12-01' }).changes.some(({ after }) => after.id === 'past'), false);
  assert.equal(plan({ kind: 'expel', date: '2026-12-01' }).ref.status, 'expelled');
});

test('перевод в другую подгруппу: общие пары остаются, свои меняются, мероприятия не трогаются', () => {
  const result = plan({ kind: 'move', date: '2026-12-21', groupId: 'a2' });
  assert.deepEqual(touched(result), { sub1: [], sub2: ['Петрова Анна', 'Иванов Иван'] });
  assert.equal(result.ref.groupId, 'a2');
});

test('перевод в другую группу и возврат из академа', () => {
  assert.deepEqual(touched(plan({ kind: 'move', date: '2026-12-21', groupId: 'b' })), { whole: ['Петрова Анна'], sub1: [], other: ['Сидоров Олег', 'Иванов Иван'] });
  const away = { ...ivanov, status: 'leave', statusFrom: '2026-09-01', groupId: 'a1' };
  const back = plan({ kind: 'return', date: '2026-12-21', groupId: 'b' }, away);
  assert.deepEqual(touched(back), { other: ['Сидоров Олег', 'Иванов Иван'] }, 'из академа: только добавляется');
  assert.equal(back.ref.status, undefined);
  assert.throws(() => plan({ kind: 'move', date: '2026-12-21', groupId: 'a1' }), { code: 'unchanged' });
  assert.throws(() => plan({ kind: 'move', date: '2026-12-21', groupId: 'zz' }), { code: 'not-found' });
  assert.throws(() => plan({ kind: 'fly', date: '2026-12-21' }), { code: 'invalid' });
});

test('сегодня: закончившиеся пары остаются, идущие и будущие меняются', () => {
  const today = [lesson('early', '2026-12-20', 'ХТ-26', ['Иванов Иван'], { start: '08:30', end: '10:00' }), lesson('late', '2026-12-20', 'ХТ-26', ['Иванов Иван'], { start: '14:00', end: '15:30' })];
  const result = planStudentChange({ student: ivanov, groups, events: today, today: '2026-12-20', nowTime: '12:00', kind: 'leave', date: '2026-12-20' });
  assert.deepEqual(result.changes.map(({ after }) => after.id), ['late']);
});
