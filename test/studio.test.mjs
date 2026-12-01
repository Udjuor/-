import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as S from '../src/renderer/studio.mjs';

test('внешность: по умолчанию от имени, своя сохраняется, чужие значения отбрасываются', () => {
  assert.deepEqual(S.defaultLook('Иванов Пётр'), S.defaultLook('иванов  пётр'), 'одно и то же имя — один и тот же персонаж');
  assert.notDeepEqual(S.defaultLook('Иванов Пётр'), S.defaultLook('Петрова Анна'));
  for (const [field, options] of Object.entries(S.LOOK_OPTIONS)) assert.ok(options.includes(S.defaultLook('Кто-то')[field]), field);
  assert.deepEqual(S.cleanLook({ hair: 'bun', top: 'cape', skin: '#000000', acc: 'scarf' }), { hair: 'bun', acc: 'scarf' });
  const look = S.lookOf({ name: 'Иванов Пётр', look: { hair: 'tail' } });
  assert.equal(look.hair, 'tail');
  assert.equal(look.top, S.defaultLook('Иванов Пётр').top);
  assert.equal(S.LOOK_OPTIONS.eyes, undefined, 'цвета глаз нет');
  // Варианты в окне и в хранилище совпадают, у каждого есть подпись.
  const require = createRequire(import.meta.url);
  assert.deepEqual(require('../src/main/store.js').LOOK_OPTIONS, S.LOOK_OPTIONS);
  for (const [field, options] of Object.entries(S.LOOK_OPTIONS)) for (const value of options) if (field !== 'body') assert.ok(S.LOOK_LABELS.some(([f, v]) => f === field && v === value), `${field}=${value}`);
  assert.ok(S.LOOK_OPTIONS.skin.length >= 10 && S.LOOK_OPTIONS.top.length >= 14 && S.LOOK_OPTIONS.topColor.length >= 18 && S.LOOK_OPTIONS.bottom.length >= 8);
});

test('роль в студии — из ролей в практиках, мероприятиях и заданиях, не выбирается', () => {
  const ev = (id, type, date, roles, works) => ({ id, type, title: id, date, start: '10:00', end: '11:00', participants: Object.keys(roles).concat(['Аня']), roles, ...(works ? { works } : {}) });
  assert.equal(S.studioRoleOf({ name: 'Аня', studioRole: 'mua' }, []), 'intern', 'выбранная раньше роль не действует');
  assert.equal(S.roleFromText('Звукорежиссёр'), 'sound');
  assert.equal(S.roleFromText('видеооператор'), 'operator');
  assert.equal(S.roleFromText('Визажист'), 'mua');
  assert.equal(S.roleFromText('ведущий'), 'producer');
  assert.equal(S.roleFromText('гардероб'), '');
  const events = [
    ev('old', 'practice', '2026-10-01', { 'Аня': 'Фотограф' }),
    ev('new', 'event', '2026-11-20', { 'аня': 'Монтажёр' }),
    ev('far', 'event', '2027-03-01', { 'Аня': 'Режиссёр' }),
    ev('lesson', 'lesson', '2026-11-25', { 'Аня': 'Визажист' }),
  ];
  assert.equal(S.studioRoleOf({ name: 'Аня' }, events, '2026-12-01'), 'edit', 'последняя роль; далёкое будущее и пары не в счёт');
  assert.equal(S.studioRoleOf({ name: 'Аня' }, events.slice(0, 1), '2026-12-01'), 'photo');
  const works = [ev('w', 'task', '2026-11-28', {}, [{ id: 'w1', kind: 'podcastEdit', assignees: ['Аня'], due: '2026-12-05T18:00', handIn: {} }])];
  assert.equal(S.studioRoleOf({ name: 'Аня' }, works, '2026-12-01'), 'sound', 'без ролей — по виду работы');
  assert.equal(S.studioRoleName('intern'), 'Стажёр');
});

test('уровни и покупки: расширения по порядку, оборудование с нужного уровня, гонорар', () => {
  const group = { studioBought: ['softbox'] };
  assert.equal(S.studioLevel({}), 1);
  assert.equal(S.studioLevel({ studioBought: ['level3'] }), 1, 'без студии павильон не считается');
  assert.equal(S.studioLevel({ studioBought: ['level2', 'level3'] }), 3);
  const item = (id) => S.studioItem(id);
  assert.equal(S.buyState(item('level2'), {}, 600), 'ok');
  assert.equal(S.buyState(item('level2'), {}, 599), 'poor');
  assert.equal(S.buyState(item('camera'), {}, 5000), 'locked', 'камера — со второго уровня');
  assert.equal(S.buyState(item('camera'), { studioBought: ['level2'] }, 5000), 'ok');
  assert.equal(S.buyState(item('softbox'), group, 5000), 'owned');
  assert.equal(S.spentOf({ studioBought: ['level2', 'camera', 'unknown'] }), 1000);
});

const lesson = (id, date, participants) => ({ id, type: 'lesson', title: 'Пара', date, start: '09:00', end: '10:30', participants });

test('задачи студента: несданные работы по сроку, сданные и закрытые — нет; место по виду работы', () => {
  const events = [
    { id: 'e1', type: 'event', title: 'Концерт', date: '2026-12-01', start: '17:00', end: '19:00', participants: ['Аня', 'Боря'], works: [
      { id: 'w1', kind: 'concertEdit', title: 'Монтаж концерта', assignees: ['Аня', 'Боря'], team: true, due: '2026-12-15T18:00', handIn: { 'Боря': 'done' } },
      { id: 'w2', kind: 'reels', title: 'Рилс', assignees: ['Аня'], due: '2026-12-02T19:00', handIn: {} },
      { id: 'w3', kind: 'photoPick', title: 'Фотоотбор', assignees: ['Аня'], due: '2026-12-02T19:00', handIn: {}, closed: '2026-12-03T10:00' },
    ] },
    { id: 't1', type: 'task', title: 'Подкаст', date: '2026-12-01', start: '10:00', end: '11:00', participants: ['Аня'], deadline: '2026-12-10T18:00', workKind: 'podcastEdit', handIn: { 'Аня': 'rework' } },
  ];
  const tasks = S.studentTasks('аня', events, '2026-12-03T12:00');
  assert.deepEqual(tasks.map((task) => [task.title, task.station, task.late, task.rework]), [
    ['Рилс', 'desk', true, false],
    ['Подкаст', 'mic', false, true],
    ['Монтаж концерта', 'pc', false, false],
  ]);
  assert.deepEqual(S.studentTasks('Боря', events, '2026-12-03T12:00'), [], 'сданное не в задачах');
});

test('кто в студии: пришедшие по отметкам сегодняшних пар, без отметок — вся группа', () => {
  const members = [{ name: 'Аня' }, { name: 'Боря' }, { name: 'Вера' }];
  const events = [lesson('l1', '2026-12-03', ['Аня', 'Боря', 'Вера'])];
  const attendance = [{ eventId: 'l1', marks: { 'Аня': { status: 'present' }, 'Боря': { status: 'absent' }, 'Вера': { status: 'late' } } }];
  assert.deepEqual([...S.presentToday({ members, events, attendance, nowISO: '2026-12-03', nowTime: '12:00' })].sort(), ['аня', 'вера']);
  assert.equal(S.presentToday({ members, events, attendance: [], nowISO: '2026-12-03', nowTime: '12:00' }).size, 3);
});

test('расстановка: задача — на её место, нет оборудования — за парту, без задачи или отдых — скамейка', () => {
  const task = (id, station) => ({ id, station, title: id });
  const people = [
    { name: 'Аня', tasks: [task('a1', 'pc'), task('a2', 'mic')] },
    { name: 'Боря', tasks: [task('b1', 'pc')] },
    { name: 'Вера', tasks: [] },
    { name: 'Гоша', tasks: [task('g1', 'board')] },
  ];
  const bare = S.placeCast({ people, group: {} });
  assert.deepEqual(bare.map((p) => [p.name, p.at, p.note]), [['Аня', 'desk', 'noGear'], ['Боря', 'desk', 'noGear'], ['Вера', 'bench', ''], ['Гоша', 'board', '']]);
  const equipped = S.placeCast({ people, group: { studioBought: ['level2', 'pc', 'level3', 'sound'] }, choice: { 'Аня': 'a2' }, rest: { 'Гоша': true } });
  assert.deepEqual(equipped.map((p) => [p.name, p.at, p.task?.id ?? '']), [['Аня', 'mic', 'a2'], ['Боря', 'pc', 'b1'], ['Вера', 'bench', ''], ['Гоша', 'bench', '']]);
  assert.ok(['sleep', 'phone'].includes(equipped[2].idle), 'ждущий спит или сидит в телефоне');
  const crowd = Array.from({ length: 12 }, (_, i) => ({ name: `С${i}`, tasks: [task(`t${i}`, 'board')] }));
  const placed = S.placeCast({ people: crowd, group: {} });
  assert.equal(placed.filter((p) => p.at === 'board').length, 1, 'у доски одно место');
  assert.equal(placed.filter((p) => p.note === 'busy').length, 11, 'остальные ждут: место занято');
  assert.equal(new Set(placed.map((p) => p.slot.join())).size, 12, 'никто не стоит друг на друге');
  const waiting = placed.filter((p) => p.at === 'bench');
  assert.ok(waiting.every((p) => p.idle !== 'sleep' || p.slot[3] === 1), 'спят только сидя');
  const sleepers = waiting.filter((p) => p.idle === 'sleep').length;
  assert.equal(waiting.filter((p) => p.slot[3] === 1 && p.idle === 'sleep').length, Math.min(sleepers, 6), 'спящие садятся первыми');
  assert.equal(waiting.filter((p) => p.slot[3] === 1).length, 6, 'две скамейки по три места');
});

test('репутация: доля работ в срок за 60 дней', () => {
  const members = [{ name: 'Аня' }, { name: 'Боря' }];
  const events = [{ id: 'e', type: 'event', title: 'К', date: '2026-11-20', participants: ['Аня', 'Боря'], works: [
    { id: 'w', kind: 'reels', assignees: ['Аня', 'Боря'], due: '2026-11-21T19:00', handIn: { 'Аня': 'done', 'Боря': 'done' }, handInAt: { 'Аня': '2026-11-21T10:00', 'Боря': '2026-11-22T10:00' } },
    { id: 'x', kind: 'news', assignees: ['Аня'], due: '2026-11-22T19:00', handIn: {} },
  ] }];
  assert.equal(S.reputation({ members, events, nowISO: '2026-12-01', moment: '2026-12-01T12:00' }), 2.5, '1 в срок, 1 после срока, 1 не сдана: 1,5 из 3');
  assert.equal(S.reputation({ members, events: [], nowISO: '2026-12-01', moment: '2026-12-01T12:00' }), null);
});

test('пол по умолчанию и ник', () => {
  assert.equal(S.guessBody('Алексеева Мария'), 'f');
  assert.equal(S.guessBody('Прокопьев Гаврил'), 'm');
  assert.equal(S.defaultLook('Николаева Алина').body, 'f');
  assert.ok(!['skirt'].includes(S.defaultLook('Прокопьев Гаврил').bottom), 'юбка по умолчанию только у женской фигуры');
  assert.equal(S.nickOf({ name: 'Неустроев Авдей' }), 'Авдей', 'ник по умолчанию — имя');
  assert.equal(S.nickOf({ name: 'Неустроев Авдей', nick: '  Ав<де>й 07!!  ' }), 'Авдей 07');
  assert.equal(S.cleanNick('очень-очень-длинный ник'), 'очень-очень-длин');
});
