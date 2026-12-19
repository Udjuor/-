/**
 * Отчёт для разработчика: что стоит на устройстве, какие данные в нём есть, как заполняются пары,
 * мероприятия и работы, где логика баллов даёт сомнительный результат и какие ошибки были у программы.
 * Чистая функция над данными: окно только показывает текст и сохраняет файл.
 * По умолчанию фамилии студентов и преподавателей заменяются номерами — отчёт можно пересылать.
 */
import { CHANGELOG } from './changelog.mjs';
import { GRADE_LEVELS, RATING_FROM, addDays, eventState, excusedBy, gradeReport, isHeld, nameKey, pendingCertificates, rollCall, workStatus, worksOf } from './logic.mjs';

const TYPES = ['lesson', 'practice', 'task', 'event', 'meeting'];
const TYPE_NAMES = { lesson: 'Занятия', practice: 'Практика', task: 'Задания', event: 'Мероприятия', meeting: 'Собрания' };
const NO_TEACHER = '(ответственный не указан)';
const RECENT_DAYS = 14;
const EXAMPLES = 10;

const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');
const cell = (value) => String(value ?? '').replace(/\|/g, '/').replace(/\r?\n/g, ' ');
const table = (head, rows) => (rows.length
  ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n')
  : '_нет_');

/** Замена имён номерами: «Студент 3», «Преподаватель 2». Один и тот же человек — один и тот же номер. */
function makeNamer(students, teachers, anonymize) {
  const map = new Map();
  if (anonymize) {
    [...students].sort((a, b) => a.name.localeCompare(b.name, 'ru')).forEach((person, i) => map.set(nameKey(person.name), `Студент ${i + 1}`));
    [...teachers].sort((a, b) => a.name.localeCompare(b.name, 'ru')).forEach((person, i) => map.set(nameKey(person.name), `Преподаватель ${i + 1}`));
  }
  let unknown = 0;
  return (name) => {
    if (!name) return NO_TEACHER;
    if (!anonymize) return name;
    const key = nameKey(name);
    if (!map.has(key)) map.set(key, `Человек вне справочника ${(unknown += 1)}`);
    return map.get(key);
  };
}

/**
 * Собирает отчёт. info — сведения от основного процесса (версия, система, сеть, ошибки).
 * Возвращает { problems, sections, text }: problems — найденные несостыковки с числами, text — Markdown.
 */
export function devReport({ events = [], attendance = [], refs = [], nowISO, nowTime, info = {}, anonymize = true }) {
  const of = (kind) => refs.filter((ref) => ref.kind === kind);
  const students = of('student');
  const groups = of('group');
  const teachers = of('teacher');
  const bonuses = of('bonus');
  const pastWorks = of('pastwork');
  const who = makeNamer(students, teachers, anonymize);
  const docs = new Map(attendance.map((doc) => [doc.eventId, doc]));
  const moment = `${nowISO}T${nowTime}`;
  const since = RATING_FROM;
  const recentFrom = addDays(nowISO, -RECENT_DAYS);
  const past = (event) => isHeld(event) && event.date >= since && eventState(event, nowISO, nowTime) === 'past';
  const held = events.filter(past);
  const hasMarks = (doc) => Object.values(doc?.marks ?? {}).some((mark) => mark?.status);
  // Преподаватель занимался парой: начал её, зафиксировал или ставил отметки в версии для преподавателей.
  const byTeacherHand = (doc) => Boolean(doc?.lock || doc?.start || Object.values(doc?.marks ?? {}).some((mark) => mark?.status && mark.teacher));
  const problems = [];
  const problem = (level, title, count, detail, examples = []) => { if (count > 0) problems.push({ level, title, count, detail, examples: examples.slice(0, EXAMPLES) }); };

  // 1. Заполнение пар по преподавателям.
  const byTeacher = new Map();
  const teacherRow = (name) => {
    const key = name ? nameKey(name) : '';
    if (!byTeacher.has(key)) byTeacher.set(key, { name: who(name), held: 0, fixed: 0, marked: 0, self: 0, empty: 0, recentHeld: 0, recentEmpty: 0, events: 0, eventsEmpty: 0, works: 0, worksUnchecked: 0 });
    return byTeacher.get(key);
  };
  const selfOnly = [];
  let selfAbsences = 0;
  for (const event of held.filter((item) => item.type === 'lesson')) {
    const doc = docs.get(event.id);
    const row = teacherRow(event.responsible);
    const recent = event.date >= recentFrom;
    row.held += 1;
    if (recent) row.recentHeld += 1;
    if (doc?.lock) row.fixed += 1;
    else if (byTeacherHand(doc)) row.marked += 1;
    else if (hasMarks(doc)) {
      row.self += 1;
      if (recent) row.recentEmpty += 1;
    } else {
      row.empty += 1;
      if (recent) row.recentEmpty += 1;
    }
    // Прогул без участия преподавателя: занятие не начато и не зафиксировано, кто-то отметился сам — остальным прогул.
    if (!byTeacherHand(doc) && hasMarks(doc)) {
      const absent = rollCall(event, doc, nowISO, nowTime, events).filter((r) => r.status === 'absent');
      if (absent.length) {
        selfOnly.push(`${event.date} ${event.start} «${event.title}», ${who(event.responsible)}: без отметки ${absent.length}`);
        selfAbsences += absent.length;
      }
    }
  }
  const lessonsEmpty = [...byTeacher.values()].reduce((sum, row) => sum + row.empty, 0);
  const lessonsSelf = [...byTeacher.values()].reduce((sum, row) => sum + row.self, 0);

  // 2. Мероприятия и практика.
  const eventsEmpty = [];
  for (const event of held.filter((item) => item.type === 'event' && item.participants.length)) {
    const row = teacherRow(event.responsible);
    row.events += 1;
    if (!hasMarks(docs.get(event.id)) && !docs.get(event.id)?.lock) {
      row.eventsEmpty += 1;
      eventsEmpty.push(`${event.date} «${event.title}», ${who(event.responsible)}: участников ${event.participants.length}`);
    }
  }
  const practiceFree = [];
  let practicePoints = 0;
  for (const event of held.filter((item) => item.type === 'practice')) {
    const doc = docs.get(event.id);
    const present = new Set(Object.entries(doc?.marks ?? {}).filter(([, mark]) => mark?.status === 'present').map(([name]) => nameKey(name)));
    const free = event.participants.filter((name) => !present.has(nameKey(name)));
    if (free.length) {
      practicePoints += free.length;
      practiceFree.push(`${event.date} «${event.title}»: +2 без отметки присутствия — ${free.length} из ${event.participants.length}`);
    }
  }

  // 3. Работы: срок прошёл, а сдачу никто не отмечал — минус всем исполнителям.
  const worksUnchecked = [];
  let worksMinus = 0;
  let worksDue = 0;
  for (const event of events.filter(isHeld)) {
    for (const work of worksOf(event)) {
      if (!work.due || work.due > moment || work.due.slice(0, 10) < since) continue;
      worksDue += 1;
      const row = teacherRow(event.responsible);
      row.works += 1;
      // «Закрыть срок» — преподаватель работу смотрел, даже если никто не сдал.
      const touched = Boolean(work.closed) || work.assignees.some((name) => workStatus(work, name) !== 'missing');
      if (!touched && work.assignees.length) {
        row.worksUnchecked += 1;
        worksMinus += work.assignees.length;
        worksUnchecked.push(`${work.due.replace('T', ' ')} «${work.main ? event.title : `${work.title || work.kind} — ${event.title}`}», ${who(event.responsible)}: −2 × ${work.assignees.length}`);
      }
    }
  }

  // 4. Освобождён от пары мероприятием, а на мероприятии не отмечен: ни прогула, ни участия.
  const excusedMissing = [];
  for (const lesson of held.filter((item) => item.type === 'lesson')) {
    const excused = excusedBy(lesson, events);
    for (const [name, title] of excused) {
      const other = events.find((item) => item.title === title && item.date === lesson.date && item.type === 'event');
      const doc = other && docs.get(other.id);
      if (doc && hasMarks(doc) && doc.marks?.[name]?.status !== 'present') excusedMissing.push(`${lesson.date} ${who(name)}: освобождён от «${lesson.title}» ради «${title}», там не отмечен`);
    }
  }

  // 5. Справочник.
  const studentKeys = new Map();
  for (const student of students) studentKeys.set(nameKey(student.name), (studentKeys.get(nameKey(student.name)) ?? 0) + 1);
  const duplicates = [...studentKeys].filter(([, count]) => count > 1);
  const groupIds = new Set(groups.map((group) => group.id));
  const noGroup = students.filter((student) => !groupIds.has(student.groupId));
  const emptyGroups = groups.filter((group) => !students.some((student) => student.groupId === group.id));
  const known = new Set([...students, ...teachers].map((person) => nameKey(person.name)));
  const strangers = new Set();
  for (const event of held) for (const name of event.participants) if (!known.has(nameKey(name))) strangers.add(name);

  // 6. Баллы.
  const grades = gradeReport({ events, attendance, students, groups, bonuses, pastWorks, from: since, to: nowISO, nowISO, nowTime });
  const levels = GRADE_LEVELS.map((level) => [level.name, grades.filter((row) => row.level === level.name).length]);
  const atZero = grades.filter((row) => row.points === 0 && row.lost < 0);
  const average = grades.length ? Math.round(grades.reduce((sum, row) => sum + row.points, 0) / grades.length) : 0;

  // 7. Справки.
  const certificates = pendingCertificates(attendance, events);
  const oldCertificates = certificates.filter((item) => item.periods.some((period) => period.from < addDays(nowISO, -RECENT_DAYS)));

  problem('Критично', 'Прогулы от самоотметки', selfAbsences,
    `Преподаватель пару не начинал, не отмечал и не фиксировал, но кто-то отметился сам — остальным засчитан прогул (−4 за день). Пар: ${selfOnly.length}.`, selfOnly);
  problem('Критично', 'Минус за работы, которые никто не проверял', worksMinus,
    `Срок прошёл, а сдачу по работе не отметили ни у кого — каждому исполнителю −2. Работ: ${worksUnchecked.length} из ${worksDue}.`, worksUnchecked);
  problem('Критично', 'Пары без переклички', lessonsEmpty,
    `Прошедшие пары без единой отметки: студенты не получают ни +1, ни −4. Всего прошедших пар: ${held.filter((item) => item.type === 'lesson').length}.`);
  problem('Критично', 'Практика засчитана без присутствия', practicePoints,
    `+2 за день практики начислено участникам, которые в этот день не отмечены присутствующими. Дней: ${practiceFree.length}.`, practiceFree);
  problem('Важно', 'Мероприятия без переклички', eventsEmpty.length,
    'Прошедшие мероприятия с участниками без единой отметки: участие не идёт в баллы и портфолио.', eventsEmpty);
  problem('Важно', 'Освобождён, но не пришёл', excusedMissing.length,
    'Студент освобождён от пары по приказу, а на самом мероприятии не отмечен: ни прогула, ни участия.', excusedMissing);
  problem('Важно', 'Баллы упёрлись в ноль', atZero.length,
    'У студента 0 баллов, и часть минусов не засчитана из-за нижней границы.', atZero.map((row) => `${who(row.name)}: не засчитано ${row.lost}`));
  problem('Важно', 'Справки ждут дольше 14 дней', oldCertificates.length, 'Болезнь без справки старше двух недель: она не становится ни прогулом, ни болезнью со справкой.');
  problem('Данные', 'Дубли ФИО в справочнике', duplicates.length, 'Одинаковые ФИО: отметки и баллы таких студентов сливаются.', duplicates.map(([key, count]) => `${who(key)} × ${count}`));
  problem('Данные', 'Студенты без группы', noGroup.length, 'Не входят ни в одну группу: их нет в отчётах по группам.', noGroup.map((student) => who(student.name)));
  problem('Данные', 'Участники вне справочника', strangers.size, 'Имена в событиях, которых нет среди студентов и преподавателей: опечатка или удалённая запись.', [...strangers].map((name) => who(name)));
  problem('Данные', 'Пустые группы', emptyGroups.length, 'Группы без студентов.', emptyGroups.map((group) => group.name));
  if (info.clockSkew && Math.abs(info.clockSkew) > 5) problem('Данные', 'Часы компьютера', 1, `Часы расходятся с другими устройствами на ${info.clockSkew} мин: опоздания и правки считаются неверно.`);

  const counts = TYPES.map((type) => {
    const all = events.filter((event) => event.type === type);
    return [TYPE_NAMES[type], all.length, all.filter(past).length, all.filter((event) => event.cancelled).length, all.filter((event) => event.pending).length];
  });
  const teacherRows = [...byTeacher.values()].sort((a, b) => (b.empty + b.self + b.eventsEmpty + b.worksUnchecked) - (a.empty + a.self + a.eventsEmpty + a.worksUnchecked) || a.name.localeCompare(b.name, 'ru'))
    .map((row) => [row.name, row.held, row.fixed, row.marked, row.self, row.empty, pct(row.fixed + row.marked, row.held), `${row.recentEmpty} из ${row.recentHeld}`, `${row.eventsEmpty} из ${row.events}`, `${row.worksUnchecked} из ${row.works}`]);
  const errors = info.errors ?? [];
  const sync = info.sync ?? {};

  const lines = [
    `# Kerdiis: отчёт для разработчика`,
    '',
    `Сформирован ${nowISO} ${nowTime}. Версия ${info.version ?? '?'}, ${info.edition === 'client' ? 'клиент для панелей' : 'версия для преподавателей'}. Учёт с ${since}.`,
    anonymize ? 'Фамилии студентов и преподавателей заменены номерами.' : 'Внимание: в отчёте настоящие фамилии.',
    '',
    '## Найденные несостыковки',
    '',
    problems.length
      ? table(['Важность', 'Что', 'Сколько', 'Пояснение'], problems.map((item) => [item.level, item.title, item.count, item.detail]))
      : 'Несостыковок не найдено.',
    ...problems.filter((item) => item.examples.length).flatMap((item) => ['', `### ${item.title}: примеры`, '', ...item.examples.map((line) => `- ${line}`), ...(item.examples.length >= EXAMPLES ? ['- …'] : [])]),
    '',
    '## Заполнение по преподавателям',
    '',
    `Пары с ${since}; «за ${RECENT_DAYS} дней» — пустые из прошедших за последние две недели.`,
    '',
    `Заполнена — пара, которую преподаватель начал, отметил или зафиксировал; пара только с самоотметками студентов не заполнена. Пар с одними самоотметками: ${lessonsSelf}.`,
    '',
    table(['Преподаватель', 'Пар прошло', 'Зафиксировано', 'Отмечено без фиксации', 'Только самоотметки', 'Без отметок', 'Заполнено', `Пустые за ${RECENT_DAYS} дней`, 'Мероприятия без переклички', 'Работы без проверки'], teacherRows),
    '',
    '## Данные',
    '',
    table(['Тип', 'Всего', 'Прошло с начала учёта', 'Не состоялось', 'На согласовании'], counts),
    '',
    `Студентов: ${students.length}, групп: ${groups.length}, преподавателей: ${teachers.length}, ролей: ${of('role').length}, техники: ${of('equipment').length}.`,
    `Отметок (документов посещаемости): ${attendance.length}, ручных баллов: ${bonuses.length}, прошлых работ: ${pastWorks.length}, работ со сроком в прошлом: ${worksDue}, справок ждём: ${certificates.length}.`,
    '',
    '## Баллы',
    '',
    `Средний балл: ${average}. Студентов в рейтинге: ${grades.length}.`,
    '',
    table(['Звание', 'Студентов'], levels),
    '',
    '## Устройство',
    '',
    table(['Параметр', 'Значение'], [
      ['Версия', info.version],
      ['Редакция', info.edition],
      ['Система', [info.platform, info.osRelease, info.arch].filter(Boolean).join(' ')],
      ['Electron', info.electron],
      ['Название устройства', info.deviceName],
      ['Язык', info.lang],
      ['Размер интерфейса', info.uiSize],
      ['Разделение по ПЦК', info.access ? (info.access.enabled ? (info.access.full ? 'включено, полный доступ' : `включено, пропуска: ${info.access.grants?.length ?? 0}`) : 'выключено') : '—'],
      ['Ключ сети', info.hasKey ? 'введён' : 'не введён'],
      ['Устройств на связи', sync.peers ? `${sync.peers.length}, не отвечают: ${sync.unreachable?.length ?? 0}` : '—'],
      ['Последний обмен', sync.lastOkAt ? new Date(sync.lastOkAt).toISOString().slice(0, 16).replace('T', ' ') : '—'],
      ['Расхождение часов', info.clockSkew != null ? `${info.clockSkew} мин` : '—'],
      ['Резервная копия', info.backup ? (info.backup.last ? `${info.backup.last}${info.backup.sameDisk ? ', на том же диске' : ''}` : 'не делалась') : '—'],
      ['Сводка по понедельникам', info.summary ? (info.summary.auto ? 'включена' : 'выключена') : '—'],
      ['Связь с Ситим', info.sitim ? (info.sitim.on ? (info.sitim.ok ? 'работает' : 'включена, ошибка') : 'выключена') : '—'],
      ['Работает с', info.startedAt ?? '—'],
    ]),
    '',
    '## Ошибки программы',
    '',
    errors.length ? `Последние ${errors.length}:` : 'Ошибок не записано.',
    ...errors.map((line) => `- ${line}`),
    '',
    '## Что было в версиях',
    '',
    ...CHANGELOG.map(([version, date, text]) => `- **${version}** (${date}) — ${text}`),
    '',
  ];
  return { problems, teacherRows, text: lines.join('\n') };
}
