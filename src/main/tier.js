'use strict';
// Иерархия устройств ПЦК: что какое устройство хранит у себя.
//
// Главный компьютер хранит всё и считает грейд для остальных. Компьютер преподавателя — текущий семестр.
// Панель — прошлую и следующую неделю. Справочники (группы, студенты, аудитории, баллы) есть у всех.
// Старое уходит с устройства, только когда оно точно есть на главном: после свежего обмена с ним
// и если запись не менялась две недели.

const TIERS = ['main', 'teacher', 'panel'];
const DAY_MS = 86400000;
/** Запись, менявшаяся недавно, не забывается: вдруг её ещё не получил главный компьютер. */
const QUIET_DAYS = 14;
const PANEL_DAYS = 7;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const shift = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Начало семестра: осенний — с 1 сентября по январь, весенний — с 1 февраля. */
function semesterStart(iso) {
  const year = Number(iso.slice(0, 4));
  const md = iso.slice(5);
  if (md >= '09-01') return `${year}-09-01`;
  if (md <= '01-31') return `${year - 1}-09-01`;
  return `${year}-02-01`;
}

/** Какие дни хранит устройство. null — всё. */
function keepWindow(tier, today) {
  if (tier === 'panel') return { from: shift(today, -PANEL_DAYS), to: shift(today, PANEL_DAYS) };
  if (tier === 'teacher') return { from: semesterStart(today), to: '' };
  return null;
}

/** Проверяет окно, пришедшее от другого устройства. */
function cleanWindow(raw) {
  if (!raw || !DATE_RE.test(raw.from ?? '')) return null;
  return { from: raw.from, to: DATE_RE.test(raw.to ?? '') ? raw.to : '' };
}

/** Дни события: от даты до последнего срока его работ. */
function eventSpan(event) {
  const days = [event.date, event.deadline, ...(event.works ?? []).map((work) => work.due)]
    .map((value) => String(value ?? '').slice(0, 10))
    .filter((value) => DATE_RE.test(value));
  if (!days.length) return null;
  days.sort();
  return { from: days[0], to: days.at(-1) };
}

/**
 * Дни записи. null — запись не привязана ко дням (справочники, оформление, политика): её хранят все.
 * Отметки, изменения и предложения живут столько же, сколько их событие.
 */
function recordSpan(record, events) {
  if (!record || record.deleted) return null;
  if (!record.kind) return eventSpan(record);
  if (['attendance', 'change', 'proposal'].includes(record.kind)) {
    const event = events.get(record.eventId);
    return event && !event.deleted ? eventSpan(event) : null;
  }
  if (record.kind === 'presence' && DATE_RE.test(record.date ?? '')) return { from: record.date, to: record.date };
  return null;
}

function inWindow(span, window) {
  if (!window || !span) return true;
  return span.to >= window.from && (!window.to || span.from <= window.to);
}

const eventsOf = (records) => new Map(records.filter((record) => !record.kind).map((record) => [record.id, record]));

/** Что устройству можно забыть: вне окна и давно не менялось. */
function forgettable(records, window, nowMs) {
  if (!window) return () => false;
  const events = eventsOf(records);
  const quiet = new Date(nowMs - QUIET_DAYS * DAY_MS).toISOString();
  return (record) => !record.deleted && String(record.updatedAt ?? '') < quiet && !inWindow(recordSpan(record, events), window);
}

module.exports = { TIERS, QUIET_DAYS, keepWindow, cleanWindow, semesterStart, recordSpan, inWindow, eventsOf, forgettable };
