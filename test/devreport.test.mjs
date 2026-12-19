import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devReport } from '../src/renderer/devreport.mjs';
import { CHANGELOG } from '../src/renderer/changelog.mjs';

const refs = [
  { kind: 'group', id: 'g1', name: 'ИС-21' },
  { kind: 'group', id: 'g2', name: 'ДИ-22' },
  ...['Иванов Иван', 'Петров Пётр', 'Сидорова Анна', 'Козлов Олег'].map((name, i) => ({ kind: 'student', id: `s${i}`, name, groupId: 'g1' })),
  { kind: 'student', id: 's9', name: 'Без Группы', groupId: 'нет' },
  { kind: 'teacher', id: 't1', name: 'Лебедева Ольга Ивановна' },
  { kind: 'teacher', id: 't2', name: 'Семенов Игорь' },
];
const group = ['Иванов Иван', 'Петров Пётр', 'Сидорова Анна', 'Козлов Олег'];
const lesson = (id, date, responsible, extra = {}) => ({ id, type: 'lesson', title: `Пара ${id}`, date, start: '09:00', end: '10:30', participants: group, responsible, ...extra });
const events = [
  lesson('l1', '2026-12-01', 'Лебедева Ольга Ивановна'), // самоотметка двоих, преподаватель не начинал
  lesson('l2', '2026-12-02', 'Лебедева Ольга Ивановна'), // зафиксирована
  lesson('l3', '2026-12-03', 'Семенов Игорь'), // без отметок
  lesson('l4', '2026-12-10', 'Семенов Игорь'), // начата преподавателем: прогул законный
  { id: 'p1', type: 'practice', title: 'Практика на ТВ', date: '2026-12-04', start: '09:00', end: '15:00', participants: ['Иванов Иван', 'Петров Пётр'], responsible: 'Семенов Игорь' },
  { id: 'e1', type: 'event', title: 'Концерт', date: '2026-12-05', start: '18:00', end: '20:00', participants: ['Иванов Иван', 'Незнакомец Икс'], responsible: 'Лебедева Ольга Ивановна',
    works: [
      { id: 'w1', kind: 'reels', assignees: ['Иванов Иван', 'Петров Пётр'], due: '2026-12-06T18:00', handIn: {} },
      { id: 'w2', kind: 'photoPick', assignees: ['Иванов Иван'], due: '2026-12-06T18:00', handIn: { 'Иванов Иван': 'done' }, handInAt: { 'Иванов Иван': '2026-12-06T10:00' } },
      { id: 'w3', kind: 'news', assignees: ['Петров Пётр'], due: '2026-12-06T18:00', handIn: {}, closed: '2026-12-07' },
      { id: 'w4', kind: 'stories', assignees: ['Петров Пётр'], due: '2026-12-30T18:00', handIn: {} },
    ] },
  lesson('future', '2026-12-25', 'Лебедева Ольга Ивановна'),
];
const at = (date) => `${date}T09:05:00.000Z`;
const attendance = [
  { eventId: 'l1', marks: { 'Иванов Иван': { status: 'present', at: at('2026-12-01') }, 'Петров Пётр': { status: 'present', at: at('2026-12-01') } } },
  { eventId: 'l2', lock: { at: at('2026-12-02'), participants: group, excused: {} }, marks: { 'Иванов Иван': { status: 'present', at: at('2026-12-02') } } },
  { eventId: 'l4', start: { at: at('2026-12-10') }, marks: { 'Иванов Иван': { status: 'present', at: at('2026-12-10') } } },
  { eventId: 'p1', marks: { 'Иванов Иван': { status: 'present', at: at('2026-12-04') } } },
];
const info = { version: '1.79.0', edition: 'admin', platform: 'win32', syncKey: 'SECRET-KEY-12345', hasKey: true, errors: ['2026-12-18T10:00:00Z [ipc] v1.79.0 Error: EBUSY'] };
const base = { events, attendance, refs, nowISO: '2026-12-19', nowTime: '13:00', info };
const find = (report, title) => report.problems.find((item) => item.title === title);

test('отчёт разработчика: несостыковки баллов, найденные в данных', () => {
  const report = devReport(base);
  assert.equal(find(report, 'Прогулы от самоотметки').count, 2, 'двое отметились сами — двум другим прогул');
  assert.equal(find(report, 'Минус за работы, которые никто не проверял').count, 2, 'рилс без единой отметки: −2 обоим; закрытая и будущая не в счёт');
  assert.equal(find(report, 'Пары без переклички').count, 1);
  assert.equal(find(report, 'Практика засчитана без присутствия').count, 1, 'Петров не отмечен на практике, а +2 получил');
  assert.equal(find(report, 'Мероприятия без переклички').count, 1);
  assert.equal(find(report, 'Студенты без группы').count, 1);
  assert.equal(find(report, 'Участники вне справочника').count, 1);
  assert.equal(find(report, 'Пустые группы').count, 1);
  assert.ok(report.problems.every((item, i, all) => i === 0 || ['Критично', 'Важно', 'Данные'].indexOf(all[i - 1].level) <= ['Критично', 'Важно', 'Данные'].indexOf(item.level)), 'сначала критичное');
});

test('отчёт разработчика: заполнение по преподавателям, имена скрыты, ключа нет', () => {
  const report = devReport(base);
  assert.ok(!report.text.includes('Иванов') && !report.text.includes('Лебедева') && !report.text.includes('Незнакомец'), 'фамилии заменены номерами');
  assert.match(report.text, /Студент \d/);
  assert.match(report.text, /Преподаватель \d/);
  assert.ok(!report.text.includes('SECRET-KEY'), 'ключ сети не попадает в отчёт');
  const lebedeva = report.teacherRows.find((row) => row[0] === 'Преподаватель 1');
  assert.deepEqual(lebedeva.slice(1, 7), [2, 1, 0, 1, 0, '50%'], 'одна зафиксирована, на другой только самоотметки — она не заполнена; будущая не в счёт');
  assert.equal(lebedeva[9], '1 из 3', 'одна работа из трёх с прошедшим сроком не проверена');
  const semenov = report.teacherRows.find((row) => row[0] === 'Преподаватель 2');
  assert.deepEqual(semenov.slice(1, 7), [2, 0, 1, 0, 1, '50%'], 'начатая преподавателем — заполнена, пустая — нет');
  assert.equal(report.teacherRows[0][0], 'Преподаватель 1', 'сверху — у кого больше незаполненного');
  assert.match(report.text, /EBUSY/, 'ошибки программы в отчёте');
  assert.match(report.text, new RegExp(`\\*\\*${CHANGELOG[0][0].replace(/\./g, '\\.')}\\*\\*`), 'история версий в отчёте');
  const named = devReport({ ...base, anonymize: false });
  assert.ok(named.text.includes('Лебедева Ольга Ивановна') && named.text.includes('Незнакомец Икс'));
});

test('история версий: новые сверху, у каждой дата и описание', () => {
  assert.ok(CHANGELOG.length > 50);
  for (const [version, date, text] of CHANGELOG) {
    assert.ok(version && date && text.length > 10, version);
    assert.doesNotMatch(text, /^[a-z]/i, `${version}: описание по-русски`);
  }
  const numbered = CHANGELOG.filter(([version]) => /^\d+\.\d+\.\d+$/.test(version)).map(([version]) => version.split('.').map(Number));
  for (let i = 1; i < numbered.length; i += 1) {
    const [a, b] = [numbered[i - 1], numbered[i]];
    assert.ok(a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))), `${a.join('.')} выше ${b.join('.')}`);
  }
});
