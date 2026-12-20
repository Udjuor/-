'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { writeZip } = require('../src/main/memo');
const { lessonParts, parseSchedule, planImport, scheduleConflicts, weekFrom, REPLACED } = require('../src/main/schedule');
const { applyImport, previewImport, shortName } = require('../src/main/importer');
const { EventStore, attendanceId } = require('../src/main/store');

// Маленький файл в том же виде, что присылает учебная часть: две группы блоками колонок,
// строка — час, жёлтая заливка — изменение, синий шрифт — практика.
const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const letters = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const TIMES = ['8.30-9.15', '9.20-10.05', '10.15-11.00', '11.05-11.50'];

function workbook(cells) {
  const strings = [];
  const index = (text) => { if (!strings.includes(text)) strings.push(text); return strings.indexOf(text); };
  const rows = new Map();
  for (const [ref, value] of Object.entries(cells)) {
    const [, col, row] = ref.match(/^([A-Z]+)(\d+)$/);
    const { text, style = 0 } = typeof value === 'string' ? { text: value } : value;
    if (!rows.has(Number(row))) rows.set(Number(row), []);
    rows.get(Number(row)).push(`<c r="${col}${row}" s="${style}" t="s"><v>${index(text)}</v></c>`);
  }
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${
    [...rows.keys()].sort((a, b) => a - b).map((row) => `<row r="${row}">${rows.get(row).join('')}</row>`).join('')
  }</sheetData><mergeCells count="1"><mergeCell ref="A9:A12"/></mergeCells></worksheet>`;
  const shared = `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${strings.map((s) => `<si><t xml:space="preserve">${escape(s)}</t></si>`).join('')}</sst>`;
  const styles = '<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<fonts count="2"><font><sz val="14"/></font><font><sz val="14"/><color rgb="FF0070C0"/></font></fonts>'
    + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills>'
    + '<cellXfs count="3"><xf fontId="0" fillId="0"/><xf fontId="0" fillId="2" applyFill="1"/><xf fontId="1" fillId="0"/></cellXfs></styleSheet>';
  return writeZip([
    { name: 'xl/sharedStrings.xml', data: Buffer.from(shared) },
    { name: 'xl/styles.xml', data: Buffer.from(styles) },
    { name: 'xl/worksheets/sheet1.xml', data: Buffer.from(sheet) },
  ]);
}

/** Две группы: ХТ-25 (заголовок над временем) и ФВТ-24 (заголовок над дисциплиной). */
function sample(overrides = {}) {
  const cells = {
    D2: 'РАСПИСАНИЕ ЗАНЯТИЙ /РАБОЧЕЕ с 21.12.-26.12.2026 г.',
    A6: 'День недели ',
    C8: 'Хореографическое творчество 2 курс/ гр.ХТ-25', E8: 'Ауд',
    I8: 'Фотовидеотворчество 3 курс/ гр.ФВТ-24 ', J8: 'Ауд.',
    A9: 'Понедельник ',
  };
  TIMES.forEach((time, i) => {
    const row = 9 + i;
    Object.assign(cells, { [`B${row}`]: String(i + 1), [`C${row}`]: time, [`G${row}`]: String(i + 1), [`H${row}`]: time });
  });
  Object.assign(cells, {
    D9: 'Обществознание/ Орлов А.А.', E9: '220',
    D10: 'Обществознание/ Орлов А.А.', E10: '220',
    D11: 'Классический танец 1гр./ Сидорова А.П.// Народный танец 2гр./ Лебедева А.Д-Н.', E11: '216/ф',
    D12: { text: 'Учебная практика (постановка)/ Морозова С.Т.', style: 2 }, E12: '216',
    I9: { text: 'Бальный танец/ Зайцева Т.Н./ЭКЗАМЕН', style: 1 }, J9: '203',
    I10: 'Бальный танец/ Зайцева Т.Н./ЭКЗАМЕН', J10: '203',
    I11: 'Физическая культураАлексеев А.А.', J11: 'ЯМК',
    I12: 'Индивидуальные занятия// Волков С.Н.', J12: '220',
    ...overrides,
  });
  return workbook(cells);
}

test('неделя из заголовка, в том числе через Новый год', () => {
  assert.equal(weekFrom('с 21.12.-26.12.2026 г.'), '2026-12-21');
  assert.equal(weekFrom('с 29.12.-03.01.2027 г.'), '2026-12-28');
  assert.equal(weekFrom('без дат'), '');
});

test('ячейка урока: подгруппы, две части, экзамен, фамилия без черты', () => {
  assert.deepEqual(lessonParts('Культура речи в СМИ 1гр./ Кузнецова А.А.'), [{ discipline: 'Культура речи в СМИ', teacher: 'Кузнецова А.А.', subgroup: '1', exam: false }]);
  assert.deepEqual(lessonParts('Классический танец 1гр./ Сидорова А.П.// Народный танец 2гр./ Лебедева А.Д-Н.').map((p) => [p.discipline, p.teacher, p.subgroup]),
    [['Классический танец', 'Сидорова А.П.', '1'], ['Народный танец', 'Лебедева А.Д-Н.', '2']]);
  assert.deepEqual(lessonParts('Бальный танец 2гр./ Зайцева Т.Н./ЭКЗАМЕН')[0], { discipline: 'Бальный танец', teacher: 'Зайцева Т.Н.', subgroup: '2', exam: true });
  assert.equal(lessonParts('Физическая культураАлексеев А.А.')[0].teacher, 'Алексеев А.А.');
  assert.deepEqual(lessonParts('Индивидуальные занятия// Волков С.Н.').map((p) => [p.discipline, p.teacher]), [['Индивидуальные занятия', 'Волков С.Н.']]);
  assert.deepEqual(lessonParts('Индивидуальные занятия').map((p) => p.teacher), ['']);
  assert.equal(lessonParts('Индивидуальные занятия/ Егоров Дь.Г.')[0].teacher, 'Егоров Дь.Г.');
});

test('разбор файла: группы, пары из двух часов, подгруппы, изменения и практика', () => {
  const parsed = parseSchedule(sample());
  assert.equal(parsed.week, '2026-12-21');
  assert.deepEqual(parsed.groups.map((g) => g.code), ['ХТ-25', 'ФВТ-24']);
  const ht = parsed.lessons.filter((l) => l.group === 'ХТ-25');
  assert.deepEqual(ht.map((l) => [l.start, l.end, l.participant, l.discipline, l.room]), [
    ['08:30', '10:05', 'ХТ-25', 'Обществознание', '220'],
    ['10:15', '11:00', 'ХТ-25-1', 'Классический танец', '216'],
    ['10:15', '11:00', 'ХТ-25-2', 'Народный танец', 'ф'],
    ['11:05', '11:50', 'ХТ-25', 'Учебная практика (постановка)', '216'],
  ]);
  assert.ok(ht.every((l) => l.date === '2026-12-21'));
  assert.equal(ht[3].practice, true);
  const exam = parsed.lessons.find((l) => l.group === 'ФВТ-24' && l.exam);
  assert.deepEqual([exam.start, exam.end, exam.changed], ['08:30', '10:05', true]);
  assert.equal(new Set(parsed.lessons.map((l) => l.key)).size, parsed.lessons.length);
});

test('не расписание — понятная ошибка', () => {
  const zip = writeZip([{ name: 'xl/worksheets/sheet1.xml', data: Buffer.from('<worksheet><sheetData/></worksheet>') }]);
  assert.throws(() => parseSchedule(zip), { code: 'schedule-format' });
});

test('конфликты: аудитория, преподаватель, поток и места вне колледжа', () => {
  const l = (participant, discipline, teacher, room, start = '08:30', end = '10:05') => ({ date: '2026-12-21', start, end, participant, discipline, teacher, room });
  const found = scheduleConflicts([
    l('ХТ-25', 'История', 'Рожин М.В.', '220'),
    l('ФВТ-24', 'Литература', 'Галактионова М.Н.', '220'),
    l('ЭХТ-25', 'Русский язык', 'Рожин М.В.', '210'),
    l('СКД-25', 'Физическая культура', 'Алексеев А.А.', 'ЯМК'),
    l('ЭХТ-23', 'Физическая культура', 'Алексеев А.А.', 'ЯМК'),
    l('ТТ-24', 'Индивидуальные занятия', 'Боппоенова М.Г.', '214'),
    l('ХТ-24', 'Индивидуальные занятия', 'Зайцева Т.Н.', '214'),
    l('ХД-23', 'Хоровой класс', 'Егорова Л.В.', '110'),
  ], { rooms: [{ name: 'ЯМК', outside: true }], disciplines: [{ name: 'Хоровой класс', rooms: ['121'] }] });
  assert.deepEqual(found.map((c) => c.kind).sort(), ['discipline-room', 'room', 'teacher']);
  assert.equal(found.find((c) => c.kind === 'room').what, '220');
  assert.equal(found.find((c) => c.kind === 'teacher').what, 'рожин м.в.');
});

test('«216/ф» — две аудитории, «ф/с» — одна', () => {
  const l = (participant, room) => ({ date: '2026-12-21', start: '08:30', end: '10:05', participant, discipline: participant, teacher: '', room });
  const elsewhere = { ...l('В', '216'), start: '12:00', end: '13:35' };
  assert.equal(scheduleConflicts([l('А', '216/ф'), l('Б', 'ф'), elsewhere]).length, 1);
  assert.equal(scheduleConflicts([l('А', 'ф/с'), l('Б', 'ф'), elsewhere]).length, 0);
});

test('план загрузки: изменённое обновляется, пропавшее удаляется или отменяется, если есть отметки', () => {
  const parsed = parseSchedule(sample());
  const members = () => ['Иванова Анна'];
  const first = planImport(parsed, [], { membersOf: members });
  assert.equal(first.create.length, parsed.lessons.length);
  let id = 0;
  const events = first.create.map((fields) => ({ ...fields, id: `e${(id += 1)}`, updatedAt: 'x' }));
  const changed = parseSchedule(sample({ E9: '221', E10: '221', D12: '', E12: '', I11: '', J11: '' }));
  const practice = events.find((e) => e.title.startsWith('Учебная практика'));
  const pe = events.find((e) => e.title === 'Физическая культура');
  const plan = planImport(changed, events, { marked: new Set([pe.id]), membersOf: members });
  assert.equal(plan.update.length, 1);
  assert.equal(plan.update[0].after.place, '221');
  assert.equal(plan.update[0].after.id, plan.update[0].before.id);
  assert.deepEqual(plan.remove.map((e) => e.id), [practice.id]);
  assert.deepEqual(plan.cancel.map((e) => [e.id, e.cancelReason]), [[pe.id, REPLACED]]);
  // Вернулось в расписание — отмена снимается.
  const back = planImport(parsed, events.map((e) => (e.id === pe.id ? { ...e, cancelled: true, cancelReason: REPLACED } : e)), { membersOf: members });
  assert.deepEqual(back.update.map((u) => [u.after.id, u.after.cancelled]), [[pe.id, false]]);
});

test('краткое имя преподавателя для сравнения', () => {
  assert.equal(shortName('Сидорова Анна Петровна'), 'сидорова а.п.');
  assert.equal(shortName('Сидорова А. П.'), 'сидорова а.п.');
  assert.equal(shortName('Егоров Дь.Г.'), 'егоров дь.г.');
});

test('загрузка в хранилище: справочники, студенты в перекличке, повторная загрузка не меняет отметки', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'schedule-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new EventStore(dir, '11111111-1111-4111-8111-111111111111');
  const group = await store.saveRef({ kind: 'group', name: 'ХТ-25' });
  const sub = await store.saveRef({ kind: 'group', name: 'ХТ-25-1' });
  await store.saveRef({ kind: 'student', name: 'Иванова Анна', groupId: sub.id });
  await store.saveRef({ kind: 'student', name: 'Петров Пётр', groupId: group.id });
  await store.saveRef({ kind: 'teacher', name: 'Орлов Алексей Андреевич' });

  const preview = await previewImport(store, sample());
  assert.deepEqual(preview.refs.groups, ['ФВТ-24']);
  assert.ok(!preview.refs.teachers.includes('Орлов А.А.'));
  assert.ok(preview.refs.rooms.includes('216') && preview.refs.rooms.includes('ф'));
  assert.ok(preview.warnings.some((w) => w.includes('ХТ-25-2')));
  const result = await applyImport(store, preview);
  assert.equal(result.created, preview.parsed.lessons.length);

  const lessons = await store.list();
  const social = lessons.find((e) => e.title === 'Обществознание');
  assert.deepEqual(social.participants.sort(), ['Иванова Анна', 'Петров Пётр']);
  assert.deepEqual(lessons.find((e) => e.title === 'Классический танец').participants, ['Иванова Анна']);
  const directory = await store.directory();
  assert.ok(directory.some((r) => r.kind === 'room' && r.name === '220'));
  assert.ok(directory.some((r) => r.kind === 'discipline' && r.name === 'Бальный танец'));

  await store.saveMark(social.id, 'Иванова Анна', 'present', { teacher: 'Кабинет' });
  const again = await previewImport(store, sample({ E9: '221', E10: '221' }));
  assert.deepEqual([again.plan.create.length, again.plan.update.length], [0, 1]);
  await applyImport(store, again);
  const moved = (await store.list()).find((e) => e.id === social.id);
  assert.equal(moved.place, '221');
  const doc = (await store.attendance()).find((d) => d.id === attendanceId(social.id));
  assert.equal(doc.marks['Иванова Анна'].status, 'present');
  assert.ok((await store.changes()).some((c) => c.action === 'schedule-import'));
});

test('загрузка только групп своего ПЦК: чужие не загружаются, но проверяются на конфликты', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'schedule-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new EventStore(dir, '11111111-1111-4111-8111-111111111111');
  const all = await previewImport(store, sample());
  assert.deepEqual(all.selected, ['ХТ-25', 'ФВТ-24']);
  const mine = await previewImport(store, sample(), { groups: ['хт-25', 'НЕТ-1'] });
  assert.deepEqual([mine.fileGroups, mine.selected], [['ХТ-25', 'ФВТ-24'], ['ХТ-25']]);
  assert.ok(mine.parsed.lessons.length > 0 && mine.parsed.lessons.every((lesson) => lesson.group === 'ХТ-25'));
  assert.deepEqual(mine.refs.groups, ['ХТ-25'], 'чужие группы в справочник не добавляются');
  assert.ok(mine.conflicts.every((item) => item.lessons.some((lesson) => lesson.group === 'ХТ-25')));
  // Ни одной группы из файла не выбрано — грузятся все.
  assert.deepEqual((await previewImport(store, sample(), { groups: ['НЕТ-1'] })).selected, ['ХТ-25', 'ФВТ-24']);
});
