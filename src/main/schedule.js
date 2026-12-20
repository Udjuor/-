'use strict';
// Рабочее расписание из файла Excel, который учебная часть рассылает при каждом изменении.
//
// Файл сделан для глаз, а не для программы: на листе неделя, группы стоят рядом блоками
// колонок «день · № · время · Дисциплина/ Преподаватель · Ауд». Строка — академический час,
// пара — два часа подряд. Жёлтая заливка — изменения к прошлой версии, синий шрифт — практика.
// Поэтому разбор терпит неровности: заголовок группы над временем или над дисциплиной,
// пропущенную косую черту перед фамилией, пустого преподавателя.
const { readZip } = require('./memo');

const DAY_NAMES = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const TIME_RANGE = /^(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})$/;
// Фамилия с инициалами: «Гармаева А.Д-Н.», «Попова Л.В.», «Степанов С. Н.», «Никифоров Дь.Г.».
const TEACHER = /[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?\s+[А-ЯЁ][а-яё]?\.\s?(?:[А-ЯЁ][а-яё]?(?:-[А-ЯЁ])?\.?)?/u;
const TEACHER_AT_END = new RegExp(`(${TEACHER.source})\\s*$`, 'u');
const TEACHER_ONLY = new RegExp(`^\\s*${TEACHER.source}\\s*(?:,\\s*${TEACHER.source}\\s*)*$`, 'u');
const YELLOW = new Set(['FFFFFF00', 'FFFFFF66', 'FFFFFF99', 'FFFFEB9C']);
const BLUE = new Set(['FF0070C0', 'FF0000FF', 'FF0066CC', 'FF00B0F0']);

const decodeXml = (text) => text
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_m, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_m, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&amp;/g, '&');

const textOf = (xml) => decodeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

/** Номер колонки по букве: A → 1, AB → 28. */
function columnIndex(letters) {
  let index = 0;
  for (const ch of letters) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index;
}

function cellRef(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  return m ? { col: columnIndex(m[1]), row: Number(m[2]) } : null;
}

/** Цвета заливки и шрифта для каждого стиля ячейки. */
function readStyles(xml) {
  if (!xml) return [];
  const section = (name) => xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '';
  const fills = [...section('fills').matchAll(/<fill>([\s\S]*?)<\/fill>|<fill\/>/g)].map((m) => {
    const body = m[1] ?? '';
    if (/patternType="none"/.test(body)) return '';
    return attr(body.match(/<fgColor[^>]*>/)?.[0] ?? '', 'rgb') ?? '';
  });
  const fonts = [...section('fonts').matchAll(/<font>([\s\S]*?)<\/font>|<font\/>/g)].map((m) => attr((m[1] ?? '').match(/<color[^>]*>/)?.[0] ?? '', 'rgb') ?? '');
  return [...section('cellXfs').matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => ({
    fill: fills[Number(attr(m[0], 'fillId') ?? 0)] ?? '',
    font: fonts[Number(attr(m[0], 'fontId') ?? 0)] ?? '',
  }));
}

/** Строки общего словаря и признак синего шрифта у строк с форматированием по кусочкам. */
function readStrings(xml) {
  if (!xml) return [];
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => {
    const blue = [...m[1].matchAll(/<r>([\s\S]*?)<\/r>/g)].some((run) => BLUE.has(attr(run[1].match(/<color[^>]*>/)?.[0] ?? '', 'rgb') ?? ''));
    return { text: textOf(m[1]), blue };
  });
}

/** Лист как таблица: Map «строка:колонка» → { text, fill, font, blue }. Объединённые ячейки размножены. */
function readSheet(xml, strings, styles) {
  const cells = new Map();
  for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const pos = cellRef(attr(m[1], 'r') ?? '');
    if (!pos) continue;
    const body = m[2] ?? '';
    const type = attr(m[1], 't');
    const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
    let text = '';
    let blue = false;
    if (type === 's' && raw !== undefined) ({ text, blue } = strings[Number(raw)] ?? { text: '' });
    else if (type === 'inlineStr') text = textOf(body);
    else if (raw !== undefined) text = decodeXml(raw);
    const style = styles[Number(attr(m[1], 's') ?? 0)] ?? { fill: '', font: '' };
    cells.set(`${pos.row}:${pos.col}`, { text: clean(text), fill: style.fill, font: style.font, blue });
  }
  for (const m of xml.matchAll(/<mergeCell ref="([A-Z]+\d+):([A-Z]+\d+)"/g)) {
    const from = cellRef(m[1]);
    const to = cellRef(m[2]);
    const top = cells.get(`${from.row}:${from.col}`);
    if (!top?.text) continue;
    for (let row = from.row; row <= to.row; row += 1) {
      for (let col = from.col; col <= to.col; col += 1) {
        const key = `${row}:${col}`;
        if (!cells.get(key)?.text) cells.set(key, { ...top, fill: cells.get(key)?.fill || top.fill });
      }
    }
  }
  return cells;
}

const pad = (n) => String(n).padStart(2, '0');
const isoDate = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;
const addDays = (iso, days) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Понедельник недели из заголовка «с 21.12.-26.12.2026 г.». */
function weekFrom(text) {
  const m = /(\d{1,2})\.(\d{1,2})\.?(\d{4})?\s*[-–—]\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(text);
  if (!m) return '';
  const endYear = Number(m[6]);
  const startMonth = Number(m[2]);
  const startYear = m[3] ? Number(m[3]) : (startMonth > Number(m[5]) ? endYear - 1 : endYear);
  const start = isoDate(startYear, startMonth, Number(m[1]));
  const weekday = (new Date(`${start}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(start, -weekday);
}

/** Код группы из заголовка: «Хореографическое творчество 1 курс/ гр.ХТ-26» → ХТ-26. */
function groupFrom(text) {
  const m = /гр\.?\s*([А-ЯЁA-Z]{1,8})\s*-\s*(\d{1,3})/u.exec(text);
  if (!m) return null;
  const course = /(\d)\s*курс/.exec(text)?.[1] ?? '';
  return { code: `${m[1]}-${m[2]}`, title: clean(text.split('/')[0]), course };
}

/** Время часа: «8.30-9.15» → { start: '08:30', end: '09:15' }. */
function timeFrom(text) {
  const m = TIME_RANGE.exec(clean(text).replace(/\s/g, ''));
  return m ? { start: `${pad(m[1])}:${m[2]}`, end: `${pad(m[3])}:${m[4]}` } : null;
}

/**
 * Содержимое ячейки урока: одна или несколько частей через «//».
 * Часть — «Дисциплина [1гр.]/ Преподаватель[, второй][/ЭКЗАМЕН]».
 */
function lessonParts(text) {
  const pieces = clean(text).split('//').map(clean).filter(Boolean);
  // «Индивидуальные занятия// Степанов С.Н.» — двойная черта вместо одинарной перед фамилией.
  const merged = [];
  for (const piece of pieces) {
    if (merged.length && TEACHER_ONLY.test(piece) && !merged.at(-1).includes('/')) merged[merged.length - 1] += `/ ${piece}`;
    else merged.push(piece);
  }
  return merged.map((piece) => {
    let rest = piece;
    let exam = false;
    rest = rest.replace(/\/?\s*экзамен\s*$/iu, () => { exam = true; return ''; });
    const slash = rest.indexOf('/');
    let discipline = slash >= 0 ? rest.slice(0, slash) : rest;
    let teacher = slash >= 0 ? rest.slice(slash + 1) : '';
    // «Физическая культураАлексеев А.А.» — фамилия приклеилась без черты.
    if (!teacher) {
      const tail = TEACHER_AT_END.exec(discipline);
      if (tail && tail.index > 0) {
        teacher = tail[1];
        discipline = discipline.slice(0, tail.index);
      }
    }
    teacher = clean(teacher.replace(/\//g, ' ')).replace(/[,;]\s*$/, '');
    discipline = clean(discipline);
    let subgroup = '';
    discipline = clean(discipline.replace(/\s*(\d)\s*гр\.?\s*$/u, (_m, n) => { subgroup = n; return ''; }));
    return { discipline, teacher, subgroup, exam };
  }).filter((part) => part.discipline);
}

/** Аудитории по частям урока: «216/ф» при двух частях — 216 первой, ф второй. */
function roomsFor(text, count) {
  const room = clean(text);
  if (count < 2 || !room.includes('/')) return Array(count).fill(room);
  const list = room.split('/').map(clean);
  return Array.from({ length: count }, (_v, i) => list[i] ?? list.at(-1));
}

/** Номер пары по номеру часа: 1–2 → 1, 3–4 → 2… */
const pairOf = (hour) => Math.ceil(hour / 2);

/**
 * Разбирает файл расписания. Возвращает неделю, группы, пары и предупреждения.
 * Пара — один или два часа подряд с одинаковой дисциплиной, преподавателем, аудиторией и подгруппой.
 */
function parseSchedule(buffer) {
  const files = new Map(readZip(buffer).map(({ name, data }) => [name, data.toString('utf8')]));
  const strings = readStrings(files.get('xl/sharedStrings.xml'));
  const styles = readStyles(files.get('xl/styles.xml'));
  const sheetNames = [...files.keys()].filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  let cells = null;
  for (const name of sheetNames) {
    const sheet = readSheet(files.get(name), strings, styles);
    if ([...sheet.values()].some((cell) => /^ауд\.?$/i.test(cell.text))) {
      cells = sheet;
      break;
    }
  }
  if (!cells) throw Object.assign(new Error('В файле не найден лист расписания с колонками «Ауд»'), { code: 'schedule-format' });

  const at = (row, col) => cells.get(`${row}:${col}`) ?? { text: '', fill: '', font: '', blue: false };
  let maxRow = 0;
  let maxCol = 0;
  for (const key of cells.keys()) {
    const [row, col] = key.split(':').map(Number);
    maxRow = Math.max(maxRow, row);
    maxCol = Math.max(maxCol, col);
  }

  let week = '';
  for (let row = 1; row <= Math.min(maxRow, 8) && !week; row += 1) {
    for (let col = 1; col <= maxCol && !week; col += 1) week = weekFrom(at(row, col).text);
  }
  const warnings = [];
  if (!week) throw Object.assign(new Error('В заголовке не найдены даты недели'), { code: 'schedule-format' });

  // Блоки групп: колонка «Ауд» в строке заголовка, дисциплина левее, время ещё левее.
  const blocks = [];
  for (let row = 1; row <= Math.min(maxRow, 15); row += 1) {
    for (let col = 3; col <= maxCol; col += 1) {
      if (!/^ауд\.?$/i.test(at(row, col).text)) continue;
      let group = null;
      for (let c = col - 4; c <= col && !group; c += 1) if (c > 0) group = groupFrom(at(row, c).text);
      if (!group) {
        warnings.push(`Колонка «Ауд» в ${row}-й строке без названия группы: пропущена`);
        continue;
      }
      blocks.push({ ...group, headerRow: row, roomCol: col, lessonCol: col - 1, timeCol: col - 2, hourCol: col - 3, dayCol: col - 4 });
    }
  }
  if (!blocks.length) throw Object.assign(new Error('В файле не найдены группы'), { code: 'schedule-format' });

  const hours = [];
  for (const block of blocks) {
    let day = -1;
    for (let row = block.headerRow + 1; row <= maxRow; row += 1) {
      const dayText = clean(at(row, block.dayCol).text || at(row, 1).text).toLowerCase();
      const found = DAY_NAMES.findIndex((name) => dayText.startsWith(name));
      if (found >= 0) day = found;
      const time = timeFrom(at(row, block.timeCol).text);
      if (!time || day < 0) continue;
      const hour = Number(at(row, block.hourCol).text) || 0;
      const cell = at(row, block.lessonCol);
      if (!cell.text) continue;
      const roomCell = at(row, block.roomCol);
      const parts = lessonParts(cell.text);
      const rooms = roomsFor(roomCell.text, parts.length);
      const changed = YELLOW.has(cell.fill) || YELLOW.has(roomCell.fill);
      const practice = BLUE.has(cell.font) || cell.blue;
      parts.forEach((part, index) => {
        hours.push({
          date: addDays(week, day),
          hour,
          ...time,
          group: block.code,
          ...part,
          practice: practice || /практика/i.test(part.discipline),
          room: rooms[index],
          part: parts.length > 1 && !part.subgroup ? String(index + 1) : '',
          changed,
        });
      });
    }
  }

  // Часы одной пары с одинаковым содержимым — одно занятие.
  hours.sort((a, b) => a.group.localeCompare(b.group) || a.date.localeCompare(b.date) || a.hour - b.hour || a.start.localeCompare(b.start));
  const same = (a, b) => a.group === b.group && a.date === b.date && a.discipline === b.discipline && a.teacher === b.teacher
    && a.room === b.room && a.subgroup === b.subgroup && a.part === b.part && a.exam === b.exam;
  const lessons = [];
  for (const item of hours) {
    const open = lessons.findLast((lesson) => same(lesson, item) && lesson.lastHour === item.hour - 1 && pairOf(lesson.firstHour) === pairOf(item.hour));
    if (open) {
      open.end = item.end;
      open.lastHour = item.hour;
      open.changed ||= item.changed;
    } else {
      lessons.push({ ...item, firstHour: item.hour, lastHour: item.hour });
    }
  }
  for (const lesson of lessons) {
    const sub = lesson.subgroup || (lesson.part ? `p${lesson.part}` : '');
    lesson.key = [lesson.date, lesson.group, lesson.firstHour || lesson.start, sub].join('|');
    lesson.participant = lesson.subgroup ? `${lesson.group}-${lesson.subgroup}` : lesson.group;
    delete lesson.hour;
  }
  // Ключи должны быть разными: иначе повторная загрузка перепутает занятия.
  const seen = new Set();
  for (const lesson of lessons) {
    let key = lesson.key;
    for (let n = 2; seen.has(key); n += 1) key = `${lesson.key}#${n}`;
    lesson.key = key;
    seen.add(key);
  }
  const noTeacher = lessons.filter((lesson) => !lesson.teacher).length;
  if (noTeacher) warnings.push(`Без преподавателя: ${noTeacher}`);
  const noRoom = lessons.filter((lesson) => !lesson.room).length;
  if (noRoom) warnings.push(`Без аудитории: ${noRoom}`);

  return {
    week,
    weekEnd: addDays(week, 6),
    groups: blocks.map(({ code, title, course }) => ({ code, title, course })),
    lessons,
    warnings,
  };
}

/** Название занятия в календаре: дисциплина, у экзамена — пометка. */
const lessonTitle = (lesson) => (lesson.exam ? `${lesson.discipline} — экзамен` : lesson.discipline);

/** Поля события, которые задаёт файл расписания. Остальное (отметки, отмена вручную) не трогается. */
function lessonFields(lesson, participants = []) {
  return {
    type: 'lesson',
    title: lessonTitle(lesson),
    date: lesson.date,
    start: lesson.start,
    end: lesson.end,
    place: lesson.room,
    responsible: lesson.teacher,
    participants,
    discipline: lesson.discipline,
    schedule: { week: lesson.week, key: lesson.key, group: lesson.participant ?? lesson.group ?? '', changed: lesson.changed === true, practice: lesson.practice === true, exam: lesson.exam === true },
  };
}

const COMPARED = ['title', 'date', 'start', 'end', 'place', 'responsible', 'participants'];
// Пометки файла (группа, жёлтая заливка, практика, экзамен) тоже обновляют запись: по ним панель показывает замены, а отчёт — группу.
const marksDiffer = (event, fields) => ['group', 'changed', 'practice', 'exam'].some((field) => (event.schedule?.[field] ?? '') !== (fields.schedule[field] ?? ''));
const differs = (event, fields) => COMPARED.some((field) => JSON.stringify(event[field] ?? '') !== JSON.stringify(fields[field] ?? ''));
const nameKey = (text) => clean(text).toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\.\s+/g, '.');

/**
 * Что сделать при загрузке недели. membersOf(«ХТ-25-1») — студенты группы или подгруппы из справочника. Занятия этой недели из прошлой загрузки узнаются по ключу
 * «дата · группа · час · подгруппа»: изменённые обновляются на месте (отметки остаются при них),
 * пропавшие из файла удаляются, а если на них уже есть отметки — отменяются с причиной «Замена в расписании».
 * Вручную отменённое занятие, которое осталось в файле, так и остаётся отменённым.
 */
function planImport(parsed, events, { marked = new Set(), membersOf = () => [] } = {}) {
  const ours = events.filter((event) => event.schedule?.week === parsed.week && event.schedule?.key);
  const byKey = new Map(ours.map((event) => [event.schedule.key, event]));
  const create = [];
  const update = [];
  let unchanged = 0;
  for (const lesson of parsed.lessons) {
    const fields = lessonFields({ ...lesson, week: parsed.week }, membersOf(lesson.participant, lesson.group));
    const current = byKey.get(lesson.key);
    byKey.delete(lesson.key);
    if (!current) create.push(fields);
    else if (differs(current, fields) || marksDiffer(current, fields) || (current.cancelled && current.cancelReason === REPLACED)) {
      const next = { ...current, ...fields };
      if (current.cancelReason === REPLACED) { next.cancelled = false; next.cancelReason = ''; }
      update.push({ before: current, after: next });
    } else unchanged += 1;
  }
  const cancel = [];
  const remove = [];
  for (const event of byKey.values()) {
    if (marked.has(event.id)) {
      if (!event.cancelled) cancel.push({ ...event, cancelled: true, cancelReason: REPLACED });
    } else remove.push(event);
  }
  return { week: parsed.week, weekEnd: parsed.weekEnd, create, update, cancel, remove, unchanged };
}
const REPLACED = 'Замена в расписании';

/**
 * Аудитории занятия. «216/ф» — две аудитории, если обе части встречаются как отдельные аудитории;
 * «ф/с» — одна, потому что «с» отдельно не бывает.
 */
function roomKeys(room, known) {
  const whole = nameKey(room);
  if (!whole) return [];
  const pieces = whole.split('/').map((piece) => piece.trim()).filter(Boolean);
  return pieces.length > 1 && pieces.every((piece) => known.has(piece)) ? pieces : [whole];
}

/** Индивидуальные занятия идут по нескольку в одном зале: занятость аудитории по ним не проверяется. */
const SHARED_ROOM = /индивидуальн/i;

/**
 * Конфликты недели: одна аудитория у разных занятий в одно время, преподаватель в двух местах,
 * дисциплина не в своей аудитории. Поток — одна дисциплина у одного преподавателя в одной
 * аудитории для нескольких групп — конфликтом не считается. Места вне колледжа (outside в справочнике)
 * на занятость не проверяются.
 * lessons: [{ date, start, end, room, teacher, discipline, participant }]; rooms: справочник аудиторий;
 * disciplines: справочник дисциплин с rooms — где дисциплина может проходить.
 */
function scheduleConflicts(lessons, { rooms = [], disciplines = [] } = {}) {
  const alias = new Map();
  for (const room of rooms) for (const name of [room.name, ...(room.aliases ?? [])]) alias.set(nameKey(name), room);
  const known = new Set([...alias.keys(), ...lessons.map((lesson) => nameKey(lesson.room)).filter((name) => !name.includes('/'))]);
  const canonical = (key) => nameKey(alias.get(key)?.name ?? key);
  const keysOf = (lesson) => roomKeys(lesson.room, known).map(canonical);
  const outside = (key) => alias.get(key)?.outside === true;
  const overlap = (a, b) => a.date === b.date && a.start < b.end && b.start < a.end;
  const stream = (a, b) => nameKey(a.discipline) === nameKey(b.discipline) && nameKey(a.teacher) === nameKey(b.teacher) && nameKey(a.room) === nameKey(b.room);
  const found = [];
  const seen = new Set();
  const push = (kind, a, b, what) => {
    const id = [kind, what, ...[a.participant, b?.participant].sort(), a.date, a.start].join('|');
    if (seen.has(id)) return;
    seen.add(id);
    found.push({ kind, what, date: a.date, start: a.start < (b?.start ?? a.start) ? a.start : (b?.start ?? a.start), lessons: b ? [a, b] : [a] });
  };
  const sorted = [...lessons].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length; i += 1) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length && sorted[j].date === a.date && sorted[j].start < a.end; j += 1) {
      const b = sorted[j];
      if (!overlap(a, b) || a.participant === b.participant) continue;
      const loose = SHARED_ROOM.test(a.discipline) || SHARED_ROOM.test(b.discipline);
      const shared = keysOf(a).filter((key) => keysOf(b).includes(key) && !outside(key));
      if (shared.length && !stream(a, b) && !loose) push('room', a, b, shared[0]);
      const teachersA = a.teacher.split(',').map(nameKey).filter(Boolean);
      const teachersB = b.teacher.split(',').map(nameKey).filter(Boolean);
      const teacher = teachersA.find((name) => teachersB.includes(name));
      if (teacher && !stream(a, b)) push('teacher', a, b, teacher);
    }
    const rule = disciplines.find((item) => nameKey(item.name) === nameKey(a.discipline) && item.rooms?.length);
    if (rule && a.room) {
      const allowed = rule.rooms.map((room) => canonical(nameKey(room)));
      if (!keysOf(a).some((key) => allowed.includes(key))) push('discipline-room', a, null, a.room);
    }
  }
  return found;
}

module.exports = { REPLACED, lessonFields, lessonParts, groupFrom, parseSchedule, planImport, scheduleConflicts, timeFrom, weekFrom };
