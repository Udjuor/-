'use strict';
// Загрузка рабочего расписания в программу: предпросмотр (что изменится, конфликты, новые записи
// справочника) и применение. Работает с хранилищем напрямую, без окна, поэтому проверяется тестами.
const { parseSchedule, planImport, scheduleConflicts } = require('./schedule');

const key = (text) => String(text ?? '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ');

/** «Сидорова Анна Петровна» и «Сидорова А. П.» → «сидорова а.п.»: так сравниваются преподаватели. */
function shortName(name) {
  const words = String(name ?? '').replace(/\./g, '. ').split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const initials = words.slice(1).map((word) => `${word.replace(/\.$/, '').split('-').map((piece) => piece.slice(0, piece.length <= 2 ? piece.length : 1)).join('-')}.`).join('');
  return key(`${words[0]} ${initials}`);
}

/** Студенты группы или подгруппы. Подгруппы нет в справочнике — вся группа, и об этом предупреждение. */
function rosterFrom(directory) {
  const groups = directory.filter((ref) => ref.kind === 'group');
  // В академе и отчисленные в пары не ставятся.
  const students = directory.filter((ref) => ref.kind === 'student' && !ref.status);
  const byName = new Map(groups.map((group) => [key(group.name), group]));
  const parentOf = (group) => byName.get(key(group.name).replace(/-\d+$/, '')) ?? null;
  const members = (group) => {
    const ids = new Set([group.id, ...groups.filter((item) => item !== group && parentOf(item)?.id === group.id).map((item) => item.id)]);
    return [...new Map(students.filter((s) => ids.has(s.groupId)).map((s) => [key(s.name), s.name])).values()];
  };
  const missingSubgroups = new Set();
  const emptyGroups = new Set();
  const membersOf = (participant, base = participant) => {
    let group = byName.get(key(participant));
    if (!group && /-\d+$/.test(participant)) {
      group = byName.get(key(participant.replace(/-\d+$/, '')));
      if (group) missingSubgroups.add(participant);
    }
    const names = group ? members(group) : [];
    if (!names.length) emptyGroups.add(base);
    return names;
  };
  return { membersOf, missingSubgroups, emptyGroups };
}

/** Новые записи справочника из файла: группы, аудитории, дисциплины и преподаватели, которых ещё нет. */
function newRefs(parsed, directory) {
  const has = (kind, name, compare = key) => directory.some((ref) => ref.kind === kind && (compare(ref.name) === compare(name)
    || (kind === 'room' && (ref.aliases ?? []).some((alias) => key(alias) === key(name)))));
  const unique = (values) => [...new Map(values.filter(Boolean).map((value) => [key(value), value])).values()];
  const knownRooms = new Set(parsed.lessons.map((lesson) => key(lesson.room)).filter((room) => room && !room.includes('/')));
  const rooms = unique(parsed.lessons.flatMap((lesson) => {
    const pieces = lesson.room.split('/').map((piece) => piece.trim());
    return pieces.length > 1 && pieces.every((piece) => knownRooms.has(key(piece))) ? pieces : [lesson.room];
  }));
  const teachers = unique(parsed.lessons.flatMap((lesson) => lesson.teacher.split(',').map((name) => name.trim())));
  return {
    groups: unique(parsed.groups.map((group) => group.code)).filter((name) => !has('group', name)),
    rooms: rooms.filter((name) => !has('room', name)),
    disciplines: unique(parsed.lessons.map((lesson) => lesson.discipline)).filter((name) => !has('discipline', name)),
    teachers: teachers.filter((name) => !has('teacher', name, shortName)),
  };
}

/** Предпросмотр загрузки: ничего не записывает. */
/**
 * Разбор файла и план загрузки. groups — коды групп своего ПЦК: остальные группы файла не загружаются
 * (данных в разы меньше), но их пары учитываются в конфликтах аудиторий и преподавателей. Пусто — все группы.
 */
async function previewImport(store, buffer, { groups = [] } = {}) {
  const all = parseSchedule(buffer);
  const fileGroups = all.groups.map((group) => group.code);
  const chosen = new Set(groups.map(key).filter((code) => fileGroups.some((name) => key(name) === code)));
  const only = chosen.size ? chosen : null;
  const parsed = only
    ? { ...all, groups: all.groups.filter((group) => only.has(key(group.code))), lessons: all.lessons.filter((lesson) => only.has(key(lesson.group))) }
    : all;
  const [events, directory, attendance] = await Promise.all([store.list(), store.directory(), store.attendance()]);
  const marked = new Set(attendance.filter((doc) => doc.lock || Object.values(doc.marks ?? {}).some((mark) => mark?.status)).map((doc) => doc.eventId));
  const roster = rosterFrom(directory);
  const plan = planImport(parsed, events, { marked, membersOf: roster.membersOf });
  const conflicts = scheduleConflicts(all.lessons, {
    rooms: directory.filter((ref) => ref.kind === 'room'),
    disciplines: directory.filter((ref) => ref.kind === 'discipline'),
  }).filter((item) => !only || item.lessons.some((lesson) => only.has(key(lesson.group))));
  const warnings = [...parsed.warnings];
  if (roster.emptyGroups.size) warnings.push(`Нет студентов в справочнике: ${[...roster.emptyGroups].sort().join(', ')} — перекличка по этим занятиям будет пустой`);
  if (roster.missingSubgroups.size) warnings.push(`Подгрупп нет в справочнике: ${[...roster.missingSubgroups].sort().join(', ')} — в перекличку попадёт вся группа`);
  return { parsed, plan, conflicts, warnings, refs: newRefs(parsed, directory), fileGroups, selected: only ? fileGroups.filter((name) => only.has(key(name))) : fileGroups };
}

/**
 * Применяет загрузку. Занятие с зафиксированным отчётом не меняется: оно остаётся как было.
 * Справочник дополняется новыми группами, аудиториями, дисциплинами и преподавателями.
 */
async function applyImport(store, preview) {
  const { plan, refs } = preview;
  const result = { created: 0, updated: 0, cancelled: 0, removed: 0, kept: 0, refs: 0 };
  for (const name of refs.groups) { await store.saveRef({ kind: 'group', name }); result.refs += 1; }
  for (const name of refs.rooms) { await store.saveRef({ kind: 'room', name }); result.refs += 1; }
  for (const name of refs.disciplines) { await store.saveRef({ kind: 'discipline', name }); result.refs += 1; }
  for (const name of refs.teachers) { await store.saveRef({ kind: 'teacher', name }); result.refs += 1; }
  const tolerate = async (work) => {
    try {
      await work();
      return true;
    } catch (err) {
      if (err.code !== 'locked' && err.code !== 'conflict' && err.code !== 'not-found') throw err;
      result.kept += 1;
      return false;
    }
  };
  for (const fields of plan.create) {
    await store.save(fields, null, { journal: false });
    result.created += 1;
  }
  for (const { before, after } of plan.update) {
    if (await tolerate(() => store.save(after, before.updatedAt, { journal: false }))) result.updated += 1;
  }
  for (const event of plan.cancel) {
    if (await tolerate(() => store.save(event, event.updatedAt, { journal: false }))) result.cancelled += 1;
  }
  for (const event of plan.remove) {
    if (await tolerate(() => store.remove(event.id, event.updatedAt, { journal: false }))) result.removed += 1;
  }
  await store.journal('schedule-import', null, { from: plan.week, to: plan.weekEnd, count: result.created + result.updated + result.cancelled + result.removed });
  return result;
}

module.exports = { applyImport, newRefs, previewImport, rosterFrom, shortName };
