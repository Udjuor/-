'use strict';
// Академ, перевод и отчисление студента с даты. Прошлое не меняется: отметки, баллы и портфолио
// остаются как были. С даты студент уходит из будущих пар старой группы и попадает в будущие пары
// новой — тех, что пришли из файла расписания (у них записана группа).

const KINDS = new Set(['move', 'leave', 'return', 'expel']);
const key = (text) => String(text ?? '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ');
const baseName = (name) => key(name).replace(/-\d+$/, '');

/** Названия групп, чьи пары касаются студента группы: сама группа, общая группа и её подгруппы. */
function family(group, groups) {
  if (!group) return new Set();
  const base = baseName(group.name);
  const isSub = key(group.name) !== base && groups.some((item) => key(item.name) === base);
  // Студент подгруппы ходит на пары своей подгруппы и общей группы, студент общей группы — на все.
  if (isSub) return new Set([key(group.name), base]);
  return new Set(groups.filter((item) => baseName(item.name) === key(group.name) || key(item.name) === key(group.name)).map((item) => key(item.name)).concat(key(group.name)));
}

/**
 * Что изменить. kind: move — в другую группу, leave — академ, return — вернуть из академа или отчисления
 * в группу, expel — отчислить. date — с какого дня (не раньше сегодня для будущих пар).
 * Возвращает новую запись студента и правки событий { before, after }.
 */
function planStudentChange({ student, kind, date, groupId = '', groups, events, today, nowTime = '00:00' }) {
  if (!KINDS.has(kind) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw Object.assign(new Error('bad change'), { code: 'invalid' });
  const from = groups.find((group) => group.id === student.groupId) ?? null;
  const to = kind === 'move' || kind === 'return' ? groups.find((group) => group.id === groupId) : null;
  if ((kind === 'move' || kind === 'return') && !to) throw Object.assign(new Error('no group'), { code: 'not-found' });
  if (kind === 'move' && to.id === student.groupId) throw Object.assign(new Error('same group'), { code: 'unchanged' });
  const start = date > today ? date : today;
  const name = key(student.name);
  // Сегодняшние пары, которые уже закончились, не трогаются: их отметки остаются при студенте.
  const future = events.filter((event) => (event.date > start || (event.date === start && (start > today || (event.end ?? '24:00') > nowTime))) && !event.cancelled && !event.pending);
  const leaving = kind === 'leave' || kind === 'expel';
  const oldFamily = student.status ? new Set() : family(from, groups);
  const newFamily = to ? family(to, groups) : new Set();
  const changes = [];
  for (const event of future) {
    const has = event.participants.some((person) => key(person) === name);
    const group = key(event.schedule?.group);
    let participants = event.participants;
    // Академ и отчисление — из всех будущих событий; перевод — только из пар старой группы.
    if (has && (leaving || (kind === 'move' && group && oldFamily.has(group) && !newFamily.has(group)))) {
      participants = participants.filter((person) => key(person) !== name);
    }
    if (!has && to && event.type === 'lesson' && group && newFamily.has(group) && (key(to.name) === group || baseName(to.name) === group)) {
      participants = [...participants, student.name];
    }
    if (participants !== event.participants) changes.push({ before: event, after: { ...event, participants } });
  }
  const moves = [...(student.moves ?? []), { date, kind, from: student.groupId ?? '', to: to?.id ?? '' }].slice(-40);
  const ref = { ...student, moves };
  if (to) ref.groupId = to.id;
  if (kind === 'leave') Object.assign(ref, { status: 'leave', statusFrom: date });
  else if (kind === 'expel') Object.assign(ref, { status: 'expelled', statusFrom: date });
  else { delete ref.status; delete ref.statusFrom; }
  return { ref, changes };
}

module.exports = { planStudentChange, family };
