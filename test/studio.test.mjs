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

test('роль в студии — из справочника в событии текущей задачи; без дела роли нет', () => {
  const event = { id: 'e1', type: 'event', title: 'Концерт', date: '2026-11-20', start: '10:00', end: '11:00', participants: ['Аня', 'Боря'], roles: { 'аня': 'Видеооператор' } };
  const lesson = { id: 'l1', type: 'lesson', title: 'Пара', date: '2026-11-20', start: '10:00', end: '11:00', participants: ['Аня'], roles: { 'Аня': 'Фотограф' } };
  assert.deepEqual(S.taskRole({ name: 'Аня', task: { eventId: 'e1' } }, [event]), { text: 'Видеооператор', kind: 'operator' }, 'роль как в справочнике');
  assert.deepEqual(S.taskRole({ name: 'Аня', task: null }, [event]), { text: '', kind: '' }, 'ждёт — роли нет');
  assert.deepEqual(S.taskRole({ name: 'Боря', task: { eventId: 'e1' } }, [event]), { text: '', kind: '' }, 'в событии без роли — роли нет');
  assert.deepEqual(S.taskRole({ name: 'Аня', task: { eventId: 'l1' } }, [lesson]), { text: '', kind: '' }, 'у пар ролей не бывает');
  assert.equal(S.taskRole({ name: 'Аня', task: { eventId: 'e1' } }, [{ ...event, roles: { 'Аня': 'Гардероб' } }]).kind, '', 'своя роль без позы в студии');
  assert.equal(S.roleFromText('Звукорежиссёр'), 'sound');
  assert.equal(S.roleFromText('ведущий'), 'producer');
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

test('управление на поле: точка под нажатием, обход мебели, приказ по месту', () => {
  const group = { studioBought: ['level2', 'pc'] };
  // Экранная точка сцены — обратно в клетку пола.
  const p = S.floorPoint(232 + (10 - 6) * 8, 44 + (10 + 6) * 4);
  assert.deepEqual([Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10], [10, 6]);
  // В парту не встать: ближайшее свободное место рядом с ней.
  const free = S.freePoint(4, 12.5, group);
  assert.ok(!S.obstacles(group).some(([x0, x1, y0, y1]) => free.x > x0 && free.x < x1 && free.y > y0 && free.y < y1), 'не внутри мебели');
  assert.ok(Math.hypot(free.x - 4, free.y - 12.5) < 2.5, 'рядом с нажатием');
  assert.deepEqual(S.freePoint(-5, 40, group), { x: 0.8, y: 17.2 }, 'не за стеной');
  const person = { name: 'Аня', tasks: [{ id: 'cut', station: 'pc' }, { id: 'reel', station: 'desk' }] };
  assert.deepEqual(S.commandAt(person, 22.1, 10.5, group), { kind: 'task', taskId: 'cut' }, 'к компьютеру — монтаж');
  assert.deepEqual(S.commandAt(person, 15, 9.6, group), { kind: 'rest' }, 'к скамейке — отдых');
  assert.equal(S.commandAt(person, 10, 6, group).kind, 'walk', 'в свободное место — идёт туда');
  assert.equal(S.commandAt({ name: 'Боря', tasks: [{ id: 'plan', station: 'board' }] }, 4.2, 14, {}).kind, 'walk', 'чужое место без своей задачи — просто подходит');
  assert.deepEqual(S.commandAt({ name: 'Вера', tasks: [{ id: 'cut', station: 'pc' }] }, 4.2, 14, {}), { kind: 'task', taskId: 'cut' }, 'нет компьютеров — монтаж за партой');
  // Отправленный вручную стоит на своём месте без задачи; отдых важнее.
  const cast = S.placeCast({ people: [person, { name: 'Гоша', tasks: [] }], group, spots: { 'Аня': [10, 6], 'Гоша': [11, 6] }, rest: { 'Гоша': true } });
  assert.deepEqual([cast[0].at, cast[0].slot, cast[0].task], ['walk', [10, 6, 0, 0], null]);
  assert.equal(cast[1].at, 'bench');
});
