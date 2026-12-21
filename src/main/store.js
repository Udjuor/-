'use strict';
// Каждое мероприятие — отдельный JSON-файл в <папка данных>/events.
// Запись одного мероприятия не затрагивает остальные, а файл заменяется атомарно.
// Удалённое мероприятие остаётся отметкой { deleted: true }: иначе устройство,
// которое было выключено, вернуло бы его при следующем обмене.
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const STAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

class StoreError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function cleanList(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const item of value) {
    const text = String(item).trim();
    const key = text.toLocaleLowerCase('ru');
    if (text && !seen.has(key)) {
      seen.add(key);
      result.push(text);
    }
  }
  return result;
}

/** Количество техники в мероприятии: { название: целое число от 1 }. */
function cleanCounts(value) {
  const counts = {};
  for (const [name, count] of Object.entries(value && typeof value === 'object' ? value : {})) {
    if (Number.isInteger(count) && count > 0) counts[name] = count;
  }
  return counts;
}

/** Роли студентов в событии: имя участника → роль. Только для тех, кто в списке участников. */
function cleanRoles(value, participants) {
  const listed = new Set(participants);
  const roles = {};
  for (const [name, role] of Object.entries(value && typeof value === 'object' ? value : {})) {
    const text = String(role ?? '').trim().slice(0, 60);
    if (listed.has(name) && text) roles[name] = text;
  }
  return roles;
}

/** Сдача по студентам: имя → 'done' (принято), 'sent' (студент отчитался, ждёт проверки) или 'rework' (на доработке). Нет записи — не сдал. */
function cleanHandIn(value, participants) {
  const listed = new Set(participants);
  const handIn = {};
  for (const [name, status] of Object.entries(value && typeof value === 'object' ? value : {})) {
    if (listed.has(name) && HAND_IN.has(status)) handIn[name] = status;
  }
  return handIn;
}

/** Когда сдана работа: имя → момент. Только у тех, кто сдал. */
function cleanHandInAt(value, handIn) {
  const at = {};
  for (const [name, when] of Object.entries(value && typeof value === 'object' ? value : {})) {
    if ((handIn[name] === 'done' || handIn[name] === 'sent') && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) at[name] = when;
  }
  return at;
}

/** Виды работ — как WORK_KINDS в logic.mjs. Незнакомый вид из будущей версии становится «другой работой». */
const WORK_KINDS = new Set(['script', 'poster', 'announce', 'shotlist', 'photoPick', 'stories', 'reels', 'news', 'photoEdit', 'clip', 'press',
  'concertEdit', 'podcastEdit', 'filmEdit', 'videoEdit', 'other']);

/**
 * Работы задания или мероприятия: вид, название, исполнители (из участников), личная или командная,
 * срок и черновик, сдача по исполнителям с моментом сдачи, отметка «срок закрыт».
 */
function cleanWorks(value, participants) {
  const listed = new Set(participants);
  return (Array.isArray(value) ? value : []).slice(0, 40).map((item) => {
    const assignees = cleanList(item?.assignees).filter((name) => listed.has(name));
    const handIn = cleanHandIn(item?.handIn, assignees);
    const due = MOMENT_RE.test(item?.due ?? '') ? item.due : '';
    return {
      id: ID_RE.test(item?.id ?? '') ? item.id : crypto.randomUUID(),
      kind: WORK_KINDS.has(item?.kind) ? item.kind : 'other',
      title: String(item?.title ?? '').trim().slice(0, 120),
      assignees,
      team: item?.team === true,
      due,
      draft: due && MOMENT_RE.test(item?.draft ?? '') && item.draft < due ? item.draft : '',
      handIn,
      handInAt: cleanHandInAt(item?.handInAt, handIn),
      closed: MOMENT_RE.test(item?.closed ?? '') ? item.closed : '',
    };
  }).filter((work) => work.due && work.assignees.length);
}

/** Решения и поручения собрания: что сделать, кто отвечает, к какому сроку, выполнено ли. */
function cleanDecisions(value) {
  return (Array.isArray(value) ? value : []).slice(0, 50).map((item) => ({
    id: ID_RE.test(item?.id ?? '') ? item.id : crypto.randomUUID(),
    text: String(item?.text ?? '').trim().slice(0, 300),
    who: String(item?.who ?? '').trim().slice(0, 80),
    due: DATE_RE.test(item?.due ?? '') ? item.due : '',
    done: item?.done === true,
  })).filter((item) => item.text);
}


/** Приводит запись к единому виду. Возвращает null, если она непригодна. */
function normalizeEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const event = {
    ...raw, // поля из будущих версий не должны теряться при пересылке
    id: String(raw.id ?? ''),
    type: EVENT_TYPES.has(raw.type) ? raw.type : 'event',
    title: String(raw.title ?? '').trim(),
    date: String(raw.date ?? ''),
    start: String(raw.start ?? ''),
    end: String(raw.end ?? ''),
    place: String(raw.place ?? '').trim(),
    responsible: String(raw.responsible ?? '').trim(),
    participants: cleanList(raw.participants),
    equipment: cleanList(raw.equipment),
    equipmentQty: cleanCounts(raw.equipmentQty),
    ownCameras: cleanList(raw.ownCameras),
    prepMinutes: Number.isInteger(raw.prepMinutes) && raw.prepMinutes > 0 ? Math.min(raw.prepMinutes, 720) : 0,
    notes: String(raw.notes ?? '').trim(),
    devices: cleanList(raw.devices),
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
  // Роли бывают у заданий, практики и мероприятий: оператор, ведущий, фотограф.
  event.roles = ROLE_TYPES.has(event.type) ? cleanRoles(raw.roles, event.participants) : {};
  event.allDay = raw.allDay === true;
  // Пара вне колледжа (физкультура в другом учреждении): отметки вносит только преподаватель.
  event.offsite = raw.offsite === true;
  // Занятие не состоялось (преподаватель заболел, перенос): отметок нет, в отчёты не идёт.
  // Добавлено с панели студентами и ждёт согласования преподавателем: в учёт не входит.
  if (raw.pending === true) {
    event.pending = true;
    event.pendingFrom = String(raw.pendingFrom ?? '').slice(0, 80);
  } else {
    delete event.pending;
    delete event.pendingFrom;
  }
  event.cancelled = raw.cancelled === true;
  event.cancelReason = event.cancelled ? String(raw.cancelReason ?? '').trim().slice(0, 200) : '';
  // Цепочка повторяющихся событий: у каждого своя запись, общий номер цепочки.
  event.seriesId = ID_RE.test(raw.seriesId ?? '') ? raw.seriesId : '';
  event.repeat = event.seriesId && REPEAT_EVERY.has(raw.repeat?.every) && DATE_RE.test(raw.repeat?.until ?? '')
    ? { every: raw.repeat.every, until: raw.repeat.until }
    : null;
  // Срок есть только у заданий и мероприятий; без срока нечего отмечать сданным.
  const canHaveDeadline = event.type === 'task' || event.type === 'event';
  event.deadline = canHaveDeadline && MOMENT_RE.test(raw.deadline ?? '') ? raw.deadline : '';
  event.deadlineDone = event.deadline && MOMENT_RE.test(raw.deadlineDone ?? '') ? raw.deadlineDone : '';
  // Сдача по студентам — у заданий. Материалы мероприятия сдаются целиком, отметкой «Сдано».
  event.handIn = event.deadline && event.type === 'task' ? cleanHandIn(raw.handIn, event.participants) : {};
  event.handInAt = cleanHandInAt(raw.handInAt, event.handIn);
  // Задание: вид работы и командная сдача (одна сдача на всех исполнителей).
  event.workKind = event.type === 'task' && WORK_KINDS.has(raw.workKind) ? raw.workKind : '';
  event.team = event.type === 'task' && raw.team === true;
  if (!event.workKind) delete event.workKind;
  if (!event.team) delete event.team;
  if (!Object.keys(event.handInAt).length) delete event.handInAt;
  // Работы: у мероприятия — подготовка и материалы после него, у задания — дополнительные этапы.
  event.works = event.type === 'task' || event.type === 'event' ? cleanWorks(raw.works, event.participants) : [];
  if (!event.works.length) delete event.works;
  event.decisions = event.type === 'meeting' ? cleanDecisions(raw.decisions) : [];
  // Запись со страницы студента из 1.44 убрана вместе со страницей.
  delete event.signup;
  delete event.requests;
  // ПЦК события: пусто — по ответственному преподавателю, 'all' — общее для колледжа.
  event.unit = raw.unit === 'all' || ID_RE.test(raw.unit ?? '') ? raw.unit : '';
  if (!event.unit) delete event.unit;
  // Занятие из файла расписания учебной части: неделя и ключ, по которым повторная загрузка его узнаёт.
  if (event.type === 'lesson' && DATE_RE.test(raw.schedule?.week ?? '') && typeof raw.schedule?.key === 'string' && raw.schedule.key) {
    event.schedule = {
      week: raw.schedule.week,
      key: raw.schedule.key.slice(0, 120),
      group: String(raw.schedule.group ?? '').slice(0, 40),
      changed: raw.schedule.changed === true,
      practice: raw.schedule.practice === true,
      exam: raw.schedule.exam === true,
    };
  } else delete event.schedule;
  // Дисциплина занятия: по ней считаются часы в отчёте преподавателя.
  event.discipline = event.type === 'lesson' ? String(raw.discipline ?? '').trim().slice(0, 200) : '';
  if (!event.discipline) delete event.discipline;
  // Когда событие появилось.
  event.createdAt = /^\d{4}-\d{2}-\d{2}T/.test(raw.createdAt ?? '') ? String(raw.createdAt) : '';
  const valid =
    ID_RE.test(event.id) &&
    event.title &&
    DATE_RE.test(event.date) &&
    TIME_RE.test(event.start) &&
    TIME_RE.test(event.end) &&
    event.start < event.end;
  return valid ? event : null;
}

const EVENT_TYPES = new Set(['lesson', 'practice', 'task', 'event', 'meeting']);
const REPEAT_EVERY = new Set(['day', 'weekdays', 'monsat', 'week', '2weeks', 'month']);
const MARK_STATUSES = new Set(['present', 'sick', 'order', 'excused']);
const ROLE_TYPES = new Set(['practice', 'task', 'event']);
const HAND_IN = new Set(['done', 'rework', 'sent']);
const FLAG_COLORS = ['yellow', 'red', 'blue', 'green'];
/** Номер записи политики доступа, как POLICY_ID в access.js. */
const ACCESS_POLICY_ID = '5c1a7e00-0000-4000-8000-0000000000ac';
// Студия и питомцы убраны в 1.80. Их поля в записях групп и студентов по-прежнему читаются,
// чтобы устройства прежних версий в той же сети не теряли свои данные при обмене.
/** Окрасы питомца прежних версий. */
const PET_COATS_IDS = ['snow', 'cocoa', 'gold', 'sky', 'mint', 'night'];
// Студия группы прежних версий: варианты внешности персонажа, роли и оборудование.
const LOOK_OPTIONS = {
  body: ['m', 'f'],
  skin: ['#fbe3cf', '#f5d3b3', '#f0c8a0', '#e8b98f', '#e0b088', '#d9a27a', '#c8956d', '#b9805a', '#a06a48', '#8a5a3c', '#6e4630'],
  hair: ['short', 'spiky', 'bob', 'long', 'tail', 'bun', 'braid'],
  hairColor: ['#0f0b08', '#1b1410', '#5a3a22', '#8b4a2b', '#c9a36b', '#6e7681', '#b37bff'],
  top: ['tee', 'polo', 'tank', 'striped', 'hood', 'shirt', 'blouse', 'sweater', 'cardigan', 'vest', 'jacket', 'coat', 'dress', 'national'],
  topColor: ['#a371f7', '#c4b5fd', '#388bfd', '#79c0ff', '#2aa198', '#3fb950', '#a7f3d0', '#2d6a4f', '#e3b341', '#d2b48c', '#f0883e', '#da3633', '#7a1f3d', '#f778ba', '#f9c6d3', '#8b5a2b', '#6e7681', '#30363d', '#e6edf3'],
  bottom: ['pants', 'jeans', 'joggers', 'cargo', 'leggings', 'shorts', 'skirt', 'longskirt'],
  bottomColor: ['#30363d', '#1b1f24', '#8b949e', '#1f3b63', '#6c8fbf', '#5c4630', '#556b2f', '#d2b48c', '#6e2b4a', '#e6edf3'],
  shoes: ['#f0f6fc', '#1b1f24', '#da3633', '#8b5a2b', '#388bfd', '#3fb950', '#e3b341', '#f778ba', '#8b949e'],
  acc: ['none', 'glasses', 'cap', 'phones', 'ushanka', 'scarf', 'badge', 'earrings', 'bow'],
};
const STUDIO_ITEMS = ['level2', 'level3', 'level4', 'softbox', 'camera', 'pc', 'mirror', 'sound', 'spot', 'slider', 'lounge', 'neon', 'plant', 'carpet', 'pouf', 'rails', 'robot', 'arri', 'bar', 'telescope'];
const cleanNick = (value) => String(value ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const cleanLook = (raw) => Object.fromEntries(Object.entries(LOOK_OPTIONS).filter(([field, options]) => options.includes(raw?.[field])).map(([field]) => [field, raw[field]]));
const REF_KINDS = new Set(['group', 'student', 'equipment', 'teacher', 'role', 'notice', 'achievement', 'bonus', 'pastwork', 'flagname', 'unit', 'access', 'room', 'discipline']);
const PAST_WORK_TYPES = ['task', 'practice', 'event'];
const NOTICE_COLORS = new Set(['blue', 'green', 'yellow', 'red']);
const MOMENT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
// Виды питомцев прежних версий.
const PET_KINDS = ['mammoth', 'foal', 'hare', 'lynx', 'owl'];
// Вид выбран на текущего питомца: студенты его больше не меняют до смерти питомца.
// Ключ — дата заведения питомца (petSince). Новый питомец меняет ключ, и выбор снова открыт.
const petKindLockKey = (group) => group.petSince || 'pet';
const petKindLocked = (group) => Boolean(group.petKindFor) && group.petKindFor === petKindLockKey(group);

/** «В колледже с …» со страницы студента прежних версий: запись принимается при обмене, но не используется. */
function normalizePresence(raw) {
  const id = String(raw.id ?? '');
  const student = String(raw.student ?? '').trim().slice(0, 200);
  if (!ID_RE.test(id) || !student || !DATE_RE.test(raw.date ?? '') || !STAMP_RE.test(raw.at ?? '')) return null;
  return { id, kind: 'presence', student, date: raw.date, at: raw.at, updatedAt: String(raw.updatedAt ?? ''), updatedBy: String(raw.updatedBy ?? '') };
}

/** Адрес студенческой страницы прежних версий: запись принимается при обмене, но не используется. */
function normalizePortal(raw) {
  const id = String(raw.id ?? '');
  const urls = (Array.isArray(raw.urls) ? raw.urls : []).map(String).filter((url) => /^http:\/\/[\w.:-]+\/?$/.test(url)).slice(0, 8);
  if (!ID_RE.test(id)) return null;
  return {
    id,
    kind: 'portal',
    urls,
    device: String(raw.device ?? '').slice(0, 80),
    on: raw.on === true && urls.length > 0,
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
}

/** Сколько раз и с какой паузой повторять замену файла, занятого другой программой. */
const REPLACE_TRIES = 12;
const REPLACE_PAUSE_MS = 60;

/**
 * Заменяет файл готовой копией. В Windows файл может на мгновение держать антивирус,
 * индексатор или чтение с другого устройства — тогда rename отвечает EPERM/EBUSY/EACCES.
 * Повторяем с растущей паузой (до ~5 с), а если не вышло — убираем черновик и сообщаем об ошибке.
 */
async function replaceFile(temp, target) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await fsp.rename(temp, target);
      return;
    } catch (err) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(err.code) || attempt >= REPLACE_TRIES) {
        await fsp.rm(temp, { force: true }).catch(() => {});
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, REPLACE_PAUSE_MS * attempt));
    }
  }
}

/** Запись справочника: группа, студент, техника или преподаватель. */
function normalizeRef(raw) {
  if (!raw || !REF_KINDS.has(raw.kind)) return null;
  const ref = {
    ...raw,
    id: String(raw.id ?? ''),
    kind: raw.kind,
    name: String(raw.name ?? '').trim(),
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
  // День рождения студента или преподавателя: поздравление в бегущей строке. Возраст нигде не показывается.
  if (raw.kind === 'student' || raw.kind === 'teacher') ref.birthday = DATE_RE.test(raw.birthday ?? '') ? raw.birthday : '';
  else delete ref.birthday;
  // Нет согласия на показ: на панелях студента не видно в грейде и поздравлениях.
  if ((raw.kind === 'student' || raw.kind === 'teacher') && raw.hidePublic === true) ref.hidePublic = true;
  else delete ref.hidePublic;
  if (raw.kind === 'student') {
    ref.groupId = String(raw.groupId ?? '');
    ref.ownCamera = raw.ownCamera === true;
    // Ник и привязка телефона из прежних версий (страница студента убрана) не хранятся.
    for (const field of ['nickOk', 'phoneKey', 'phoneCode', 'phoneCodeAt', 'phoneBound', 'codeActive']) delete ref[field];
    // Когда куратор нажал «Разобрались»: ранний сигнал считает только то, что было позже.
    ref.signalSince = STAMP_RE.test(raw.signalSince ?? '') ? raw.signalSince : '';
    // Флажки преподавателя: жёлтый, красный, синий, зелёный, без повторов и в постоянном порядке.
    ref.flags = FLAG_COLORS.filter((color) => Array.isArray(raw.flags) && raw.flags.includes(color));
    // Академ или отчисление с даты: студент остаётся в справочнике с историей, но не учится.
    if (['leave', 'expelled'].includes(raw.status) && DATE_RE.test(raw.statusFrom ?? '')) {
      ref.status = raw.status;
      ref.statusFrom = raw.statusFrom;
    } else {
      delete ref.status;
      delete ref.statusFrom;
    }
    // История переводов: дата, что сделали, из какой группы и в какую.
    ref.moves = (Array.isArray(raw.moves) ? raw.moves : [])
      .filter((move) => DATE_RE.test(move?.date ?? '') && ['move', 'leave', 'return', 'expel'].includes(move?.kind))
      .map((move) => ({ date: move.date, kind: move.kind, from: String(move.from ?? '').slice(0, 40), to: String(move.to ?? '').slice(0, 40) }))
      .slice(-40);
    if (!ref.moves.length) delete ref.moves;
    // Персонаж в студии группы: внешность выбирает сам студент на панели. Роль не хранится —
    // её дают роли в практиках, мероприятиях и заданиях (старая выбранная роль стирается).
    const look = cleanLook(raw.look);
    if (Object.keys(look).length) ref.look = look;
    else delete ref.look;
    delete ref.studioRole;
    // Ник персонажа: короткое имя в карточке студии, задаёт сам студент.
    ref.nick = cleanNick(raw.nick);
    if (!ref.nick) delete ref.nick;
  }
  if (raw.kind !== 'student') { delete ref.look; delete ref.studioRole; delete ref.nick; }
  if (raw.kind === 'flagname') {
    // Подпись цвета флажка: «Красный — группа риска». Одна запись на цвет.
    if (!FLAG_COLORS.includes(raw.color)) return null;
    ref.color = raw.color;
    ref.name = ref.name.slice(0, 60);
  }
  if (raw.kind === 'achievement') {
    // Достижение в портфолио: название — в name, студент, дата и результат (диплом, место).
    ref.student = String(raw.student ?? '').trim().slice(0, 200);
    ref.date = DATE_RE.test(raw.date ?? '') ? raw.date : '';
    ref.result = String(raw.result ?? '').trim().slice(0, 200);
    if (!ref.student || !ref.date) return null;
  }
  if (raw.kind === 'bonus') {
    // Баллы грейда вручную: за что — в name, студент, дата и сколько (от −100 до +100, не ноль).
    ref.student = String(raw.student ?? '').trim().slice(0, 200);
    ref.date = DATE_RE.test(raw.date ?? '') ? raw.date : '';
    ref.points = Number.isInteger(raw.points) && raw.points !== 0 && Math.abs(raw.points) <= 100 ? raw.points : 0;
    ref.by = String(raw.by ?? '').trim().slice(0, 80);
    if (!ref.student || !ref.date || !ref.points) return null;
  }
  if (raw.kind === 'pastwork') {
    // Прошлая работа, внесённая задним числом: задание, практика или мероприятие до начала работы в программе.
    // name — название, students — сдавшие или участвовавшие, roles — с ролью (мероприятие), missed — не сдавшие (задание).
    const names = (list) => {
      const seen = new Set();
      const out = [];
      for (const item of Array.isArray(list) ? list : []) {
        const name = String(item ?? '').trim().slice(0, 200);
        const key = name.toLowerCase().replaceAll('ё', 'е');
        if (name && !seen.has(key)) {
          seen.add(key);
          out.push(name);
        }
        if (out.length >= 500) break;
      }
      return out;
    };
    ref.name = ref.name.slice(0, 200);
    ref.work = PAST_WORK_TYPES.includes(raw.work) ? raw.work : '';
    ref.date = DATE_RE.test(raw.date ?? '') ? raw.date : '';
    ref.students = names(raw.students);
    const inStudents = new Set(ref.students.map((name) => name.toLowerCase().replaceAll('ё', 'е')));
    ref.roles = ref.work === 'event' ? names(raw.roles).filter((name) => inStudents.has(name.toLowerCase().replaceAll('ё', 'е'))) : [];
    ref.missed = ref.work === 'task' ? names(raw.missed).filter((name) => !inStudents.has(name.toLowerCase().replaceAll('ё', 'е'))) : [];
    ref.by = String(raw.by ?? '').trim().slice(0, 80);
    if (!ref.name || !ref.work || !ref.date || !(ref.students.length || ref.missed.length)) return null;
  }
  if (raw.kind === 'group') {
    // Студия: что куплено на гонорар (расширения и оборудование), без повторов.
    ref.studioBought = STUDIO_ITEMS.filter((id) => Array.isArray(raw.studioBought) && raw.studioBought.includes(id));
    if (!ref.studioBought.length) delete ref.studioBought;
    ref.petName = String(raw.petName ?? '').trim().slice(0, 24);
    ref.petSince = MOMENT_RE.test(raw.petSince ?? '') ? raw.petSince : '';
    // Вид питомца: мамонт, кулунчук, куобах, бэдэр, хаар эбэ. Зайчонок из 1.56 стал куобахом.
    const petKind = raw.petKind === 'bunny' ? 'hare' : raw.petKind;
    if (PET_KINDS.includes(petKind)) ref.petKind = petKind;
    else delete ref.petKind;
    // Ключ выбора вида: на какого питомца (его дата заведения) вид уже выбран. См. petKindLocked.
    ref.petKindFor = /^[\w:.-]{0,40}$/.test(raw.petKindFor ?? '') ? String(raw.petKindFor ?? '') : '';
    if (!ref.petKindFor) delete ref.petKindFor;
    // Что надето на питомце и что стоит рядом: только названия призов.
    const look = raw.petLook && typeof raw.petLook === 'object' ? raw.petLook : null;
    // Окрас питомца: выбирают студенты на панели. Пусто — родной окрас вида.
    ref.petCoat = PET_COATS_IDS.includes(raw.petCoat) ? raw.petCoat : '';
    if (!ref.petCoat) delete ref.petCoat;
    if (look) ref.petLook = Object.fromEntries(['head', 'left', 'right'].map((slot) => [slot, /^[a-z]{0,20}$/.test(look[slot] ?? '') ? look[slot] ?? '' : '']));
    else delete ref.petLook;
    // Дежурство: начало графика, кто не дежурит, ручные замены по датам (последние 400).
    // Староста распределяет дежурство с панели по коду. Хранится только отпечаток кода (SHA-256).
    ref.headman = String(raw.headman ?? '').trim().slice(0, 200);
    if (!ref.headman) delete ref.headman;
    ref.headCode = /^[0-9a-f]{64}$/.test(raw.headCode ?? '') ? raw.headCode : '';
    if (!ref.headCode || !ref.headman) delete ref.headCode;
    ref.dutyFrom = DATE_RE.test(raw.dutyFrom ?? '') ? raw.dutyFrom : '';
    if (!ref.dutyFrom) delete ref.dutyFrom;
    const exempt = (Array.isArray(raw.dutyExempt) ? raw.dutyExempt : []).map((name) => String(name ?? '').trim().slice(0, 200)).filter(Boolean).slice(0, 200);
    if (exempt.length) ref.dutyExempt = [...new Set(exempt)];
    else delete ref.dutyExempt;
    const duty = Object.entries(raw.duty && typeof raw.duty === 'object' ? raw.duty : {})
      .filter(([date, name]) => DATE_RE.test(date) && typeof name === 'string' && name.trim()).sort(([a], [b]) => a.localeCompare(b)).slice(-400)
      .map(([date, name]) => [date, name.trim().slice(0, 200)]);
    if (duty.length) ref.duty = Object.fromEntries(duty);
    else delete ref.duty;
    ref.petDeaths = (Array.isArray(raw.petDeaths) ? raw.petDeaths : []).slice(-200).map((death) => ({
      name: String(death?.name ?? '').slice(0, 24),
      bornOn: String(death?.bornOn ?? ''),
      diedOn: String(death?.diedOn ?? ''),
      pairs: Number.isInteger(death?.pairs) ? death.pairs : 0,
    }));
  }
  if (raw.kind !== 'group') {
    for (const field of ['studioBought', 'petKind', 'petCoat', 'dutyFrom', 'dutyExempt', 'duty', 'headman', 'headCode']) delete ref[field];
  }
  if (raw.kind === 'notice') {
    ref.name = ref.name.slice(0, 200);
    ref.color = NOTICE_COLORS.has(raw.color) ? raw.color : 'blue';
    ref.until = MOMENT_RE.test(raw.until ?? '') ? raw.until : '';
    if (!ref.until) return null;
  }
  if (raw.kind === 'teacher') {
    // PIN были в версиях 1.18 и 1.19.
    delete ref.pin;
    delete ref.hasPin;
    // ПЦК преподавателя: его пары и планы видят только этот ПЦК, кураторы и учебная часть.
    ref.unit = ID_RE.test(raw.unit ?? '') ? raw.unit : '';
    if (!ref.unit) delete ref.unit;
  } else delete ref.unit;
  if (raw.kind === 'access') {
    // Политика доступа сети: одна запись, отпечаток секрета полного доступа.
    if (raw.id !== ACCESS_POLICY_ID || !/^[0-9a-f]{16}$/.test(raw.print ?? '')) return null;
    ref.enabled = raw.enabled === true;
    ref.print = raw.print;
    ref.name = 'access';
  }
  if (raw.kind === 'equipment') {
    // Пустое количество означает «без лимита».
    ref.quantity = Number.isInteger(raw.quantity) && raw.quantity >= 0 ? raw.quantity : null;
    // Группа в справочнике: своя или пусто (тогда угадывается по названию).
    ref.category = String(raw.category ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!ref.category) delete ref.category;
  }
  if (raw.kind === 'room') {
    // Аудитория: другие написания в расписании («Зал 216», «216 ауд.») и место вне колледжа (ЯМК, стадион).
    ref.name = ref.name.slice(0, 40);
    ref.aliases = cleanList(raw.aliases).map((name) => name.slice(0, 40)).slice(0, 10);
    if (!ref.aliases.length) delete ref.aliases;
    if (raw.outside === true) ref.outside = true;
    else delete ref.outside;
    // Панели, которые стоят в этой аудитории: номера устройств. Одна панель — в одной аудитории.
    ref.panels = (Array.isArray(raw.panels) ? raw.panels : []).filter((id) => ID_RE.test(String(id))).slice(0, 10);
    if (!ref.panels.length) delete ref.panels;
  } else {
    delete ref.aliases;
    delete ref.outside;
    delete ref.panels;
  }
  if (raw.kind === 'discipline') {
    // Дисциплина: в каких аудиториях она может проходить. Пусто — в любой.
    ref.name = ref.name.slice(0, 200);
    ref.rooms = cleanList(raw.rooms).map((name) => name.slice(0, 40)).slice(0, 20);
    if (!ref.rooms.length) delete ref.rooms;
  } else delete ref.rooms;
  const valid = ID_RE.test(ref.id) && ref.name && (raw.kind !== 'student' || ID_RE.test(ref.groupId));
  return valid ? ref : null;
}

/**
 * Отметки одной пары: { eventId, marks: { имя: { status, at, t, by } } }.
 * Одна запись на пару, а не на студента: иначе за год набрались бы сотни тысяч
 * файлов и обмен между устройствами перестал бы справляться.
 * Снятая отметка хранится со status: null, чтобы не вернуться при обмене.
 */
function normalizeAttendance(raw) {
  const doc = {
    ...raw,
    id: String(raw.id ?? ''),
    kind: 'attendance',
    eventId: String(raw.eventId ?? ''),
    marks: {},
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
  if (!ID_RE.test(doc.id) || !ID_RE.test(doc.eventId) || typeof raw.marks !== 'object' || !raw.marks) return null;
  for (const [name, mark] of Object.entries(raw.marks)) {
    const status = mark?.status ?? null;
    if ((status === null || MARK_STATUSES.has(status)) && STAMP_RE.test(mark?.t ?? '')) {
      doc.marks[name] = { status, at: mark.at ?? null, t: mark.t, by: String(mark.by ?? '') };
      // У старых отметок поля нет: их опоздание считается по времени, как раньше.
      if (typeof mark.late === 'boolean') doc.marks[name].late = mark.late;
      if (typeof mark.confirmed === 'boolean') doc.marks[name].confirmed = mark.confirmed;
      if (mark.teacher) doc.marks[name].teacher = String(mark.teacher);
      // Отметка со страницы студента: предварительная, пока её не подтвердит преподаватель.
      if (mark.auto === true && status === 'present') doc.marks[name].auto = true;
    }
  }
  const lock = raw.lock;
  doc.lock = typeof lock?.at === 'string' && lock.at && typeof lock.teacher === 'string'
    ? {
      at: lock.at,
      teacher: lock.teacher,
      device: String(lock.device ?? ''),
      participants: cleanList(lock.participants),
      excused: Object.fromEntries(Object.entries(lock.excused ?? {}).map(([name, title]) => [String(name), String(title)])),
    }
    : null;
  doc.history = doc.lock && Array.isArray(raw.history) ? raw.history.slice(-500) : [];
  const start = raw.start;
  doc.start = typeof start?.at === 'string' && !Number.isNaN(Date.parse(start.at)) && STAMP_RE.test(start.t ?? '')
    ? { at: start.at, t: start.t, by: String(start.by ?? '') }
    : null;
  return doc;
}

/** Номер записи отметок выводится из пары: на всех устройствах он одинаковый. */
function attendanceId(eventId) {
  const hex = crypto.createHash('sha256').update(`attendance:${eventId}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Объединяет отметки: по каждому студенту остаётся более поздняя. */
function mergeMarks(a, b) {
  const merged = { ...a };
  for (const [name, mark] of Object.entries(b)) {
    const mine = merged[name];
    if (!mine || `${mark.t}|${mark.by}` > `${mine.t}|${mine.by}`) merged[name] = mark;
  }
  return merged;
}

/**
 * Зафиксированный отчёт главнее незафиксированной копии: отметки, сделанные
 * на другой панели без связи, не должны менять его задним числом.
 */
function mergeAttendance(a, b) {
  const start = [a.start, b.start].filter(Boolean).sort((x, y) => x.t.localeCompare(y.t)).at(-1) ?? null;
  if (!a.lock && !b.lock) return { marks: mergeMarks(a.marks, b.marks), lock: null, history: [], start };
  if (!a.lock || !b.lock) {
    const { marks, lock, history, start: lockedStart } = a.lock ? a : b;
    return { marks, lock, history, start: lockedStart ?? null };
  }
  const entries = new Map([...a.history, ...b.history].map((entry) => [JSON.stringify(entry), entry]));
  return {
    marks: mergeMarks(a.marks, b.marks),
    lock: a.lock.at <= b.lock.at ? a.lock : b.lock,
    start: (a.lock.at <= b.lock.at ? a : b).start ?? null,
    history: [...entries.values()].sort((x, y) => String(x.at).localeCompare(String(y.at))),
  };
}

const sameAttendance = (a, b) => {
  const sorted = (doc) => JSON.stringify([
    Object.keys(doc.marks).sort().map((name) => [name, doc.marks[name]]), doc.lock ?? null, doc.history ?? [], doc.start ?? null,
  ]);
  return sorted(a) === sorted(b);
};

const LOCKED_FIELDS = ['title', 'type', 'date', 'start', 'end', 'participants'];

/** Записи журнала хранятся полгода. */
const CHANGE_DAYS = 180;

/** Поля события, изменения которых попадают в журнал. Служебные метки не нужны. */
const JOURNAL_FIELDS = ['title', 'type', 'date', 'start', 'end', 'allDay', 'offsite', 'cancelled', 'cancelReason', 'place', 'responsible', 'participants', 'equipment', 'equipmentQty', 'ownCameras', 'prepMinutes', 'notes', 'deadline', 'deadlineDone', 'devices', 'roles', 'handIn', 'decisions', 'workKind', 'team', 'works'];
const CHANGE_ACTIONS = new Set(['create', 'edit', 'delete', 'create-series', 'delete-range', 'restore', 'approve', 'decline', 'schedule-import']);

const plain = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));

/** Что изменилось в событии: поле, было, стало. */
function eventDiff(before, after) {
  return JOURNAL_FIELDS
    .filter((field) => JSON.stringify(before?.[field] ?? null) !== JSON.stringify(after?.[field] ?? null))
    .map((field) => ({ field, before: plain(before?.[field] ?? null), after: plain(after?.[field] ?? null) }));
}

/** Запись журнала изменений. Она не меняется после записи, поэтому слияние не нужно. */
function normalizeChange(raw) {
  const id = String(raw.id ?? '');
  if (!ID_RE.test(id) || !CHANGE_ACTIONS.has(raw.action) || !STAMP_RE.test(String(raw.at ?? ''))) return null;
  const text = (value, max = 300) => String(value ?? '').slice(0, max);
  return {
    id,
    kind: 'change',
    action: raw.action,
    at: raw.at,
    by: text(raw.by, 80),
    device: text(raw.device, 80),
    eventId: text(raw.eventId, 80),
    title: text(raw.title),
    type: text(raw.type, 20),
    date: text(raw.date, 10),
    start: text(raw.start, 5),
    end: text(raw.end, 5),
    from: text(raw.from, 10),
    to: text(raw.to, 10),
    count: Number.isInteger(raw.count) && raw.count > 0 ? raw.count : 0,
    fields: (Array.isArray(raw.fields) ? raw.fields : [])
      .filter((item) => JOURNAL_FIELDS.includes(item?.field))
      .map((item) => ({ field: item.field, before: plain(item.before ?? null), after: plain(item.after ?? null) })),
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
}

/** Запись для хранения и обмена: мероприятие, справочник, отметки или отметка об удалении. */
/** Что можно предложить изменить с панели. Тип, отметки и сдачу меняет только преподаватель. */
const PROPOSABLE = ['title', 'date', 'start', 'end', 'allDay', 'place', 'responsible', 'notes', 'participants', 'equipment', 'deadline', 'roles'];
/** С панели изменения предлагают для мероприятий, заданий и практики. */
const PROPOSAL_TYPES = new Set(['event', 'task', 'practice']);
/** У практики из нескольких дней правку можно предложить на «этот и все следующие дни»: всё, кроме даты. */
const SERIES_PROPOSABLE = PROPOSABLE.filter((field) => field !== 'date');

/** Предложенные с панели изменения события: ждут утверждения преподавателем. */
function normalizeProposal(raw) {
  const id = String(raw.id ?? '');
  const eventId = String(raw.eventId ?? '');
  if (!ID_RE.test(id) || !ID_RE.test(eventId) || !STAMP_RE.test(String(raw.at ?? ''))) return null;
  const source = raw.changes && typeof raw.changes === 'object' ? raw.changes : {};
  const changes = Object.fromEntries(PROPOSABLE.filter((field) => field in source).map((field) => [field, plain(source[field])]));
  if (!Object.keys(changes).length) return null;
  return {
    id,
    kind: 'proposal',
    eventId,
    base: String(raw.base ?? ''),
    title: String(raw.title ?? '').slice(0, 200),
    by: String(raw.by ?? '').slice(0, 80),
    device: String(raw.device ?? '').slice(0, 80),
    note: String(raw.note ?? '').trim().slice(0, 300),
    at: raw.at,
    scope: raw.scope === 'following' ? 'following' : 'one',
    changes,
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
}

/** Оформление общее для всех устройств сети: одна запись с постоянным номером. */
const SKIN_ID = '5c1a7e00-0000-4000-8000-000000000001';
const SKIN_RE = /^[a-z]{2,20}$/;

function normalizeSkin(raw) {
  if (String(raw.id) !== SKIN_ID || !SKIN_RE.test(String(raw.mode ?? ''))) return null;
  return { id: SKIN_ID, kind: 'skin', mode: raw.mode, updatedAt: String(raw.updatedAt ?? ''), updatedBy: String(raw.updatedBy ?? '') };
}

/**
 * Грейд, посчитанный главным компьютером по всей истории. Панели и компьютеры преподавателей
 * хранят не всю историю и показывают баллы из этой записи.
 */
const GRADES_ID = '5c1a7e00-0000-4000-8000-000000000002';
const GRADE_KEYS = ['day', 'late', 'absent', 'task', 'taskLate', 'taskMissed', 'event', 'role', 'practice', 'manual', 'reward', 'conduct'];
const MAX_GRADE_ROWS = 3000;

function cleanGradeRow(raw) {
  const name = String(raw?.name ?? '').trim().slice(0, 120);
  const points = Number(raw?.points);
  if (!name || !Number.isFinite(points)) return null;
  const int = (value) => (Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0);
  const breakdown = Object.fromEntries(GRADE_KEYS.map((key) => [key, int(raw.breakdown?.[key])]));
  const day = (value) => (DATE_RE.test(String(value ?? '')) ? String(value) : '');
  return {
    name,
    group: String(raw.group ?? '').slice(0, 40),
    points: Math.max(0, Math.round(points)),
    level: String(raw.level ?? '').slice(0, 40),
    breakdown,
    levelUps: (Array.isArray(raw.levelUps) ? raw.levelUps : []).slice(-10)
      .map((item) => ({ level: String(item?.level ?? '').slice(0, 40), date: day(item?.date) })).filter((item) => item.level && item.date),
    // Последние дни расчёта: для сигналов о падении баллов.
    history: (Array.isArray(raw.history) ? raw.history : []).slice(-14)
      .filter((item) => day(item?.date))
      .map((item) => ({
        date: item.date,
        sum: int(item.sum),
        before: int(item.before),
        after: int(item.after),
        lost: int(item.lost),
        items: (Array.isArray(item.items) ? item.items : []).slice(0, 20)
          .map((change) => ({ kind: String(change?.kind ?? '').slice(0, 20), points: int(change?.points), title: String(change?.title ?? '').slice(0, 120) })),
      })),
    earned: int(raw.earned),
    lost: int(raw.lost),
  };
}

function normalizeGrades(raw) {
  if (String(raw.id) !== GRADES_ID || !STAMP_RE.test(String(raw.at ?? '')) || !Array.isArray(raw.rows)) return null;
  return {
    id: GRADES_ID,
    kind: 'grades',
    at: raw.at,
    by: String(raw.by ?? '').slice(0, 80),
    rows: raw.rows.slice(0, MAX_GRADE_ROWS).map(cleanGradeRow).filter(Boolean),
    updatedAt: String(raw.updatedAt ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
}

function normalizeRecord(raw) {
  if (raw && raw.deleted === true) {
    const id = String(raw.id ?? '');
    return ID_RE.test(id)
      ? { id, deleted: true, updatedAt: String(raw.updatedAt ?? ''), updatedBy: String(raw.updatedBy ?? '') }
      : null;
  }
  if (raw?.kind === 'attendance') return normalizeAttendance(raw);
  if (raw?.kind === 'change') return normalizeChange(raw);
  if (raw?.kind === 'proposal') return normalizeProposal(raw);
  if (raw?.kind === 'skin') return normalizeSkin(raw);
  if (raw?.kind === 'grades') return normalizeGrades(raw);
  if (raw?.kind === 'presence') return normalizePresence(raw);
  if (raw?.kind === 'portal') return normalizePortal(raw);
  return raw?.kind ? normalizeRef(raw) : normalizeEvent(raw);
}

/** Какая запись новее. Равные метки времени разводит номер устройства. */
const revision = (record) => `${record.updatedAt}|${record.updatedBy ?? ''}`;

/** Метка новой версии всегда позже предыдущей, даже если часы устройства отстают. */
function nextStamp(previous) {
  const now = Date.now();
  const before = previous ? Date.parse(previous) : 0;
  return new Date(Math.max(now, (before || 0) + 1)).toISOString();
}

class EventStore {
  /** clock: часы для времени отметок; в проверках их ставят на день сценария. */
  constructor(dataDir, deviceId = '', { clock = () => Date.now(), deviceName = () => '' } = {}) {
    this.deviceName = deviceName;
    this.clock = clock;
    this.dir = path.join(dataDir, 'events');
    this.deviceId = deviceId;
    this.cache = new Map(); // имя файла → { stamp, record }
    this.queue = Promise.resolve();
  }

  /** Отметки меняются чтением и записью: операции идут строго по очереди. */
  exclusive(work) {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => {});
    return run;
  }

  fileFor(id) {
    return path.join(this.dir, `${id}.json`);
  }

  /** Читает папку. Неизменившиеся файлы берёт из памяти: по сети это важно. */
  async records() {
    await fsp.mkdir(this.dir, { recursive: true });
    const names = (await fsp.readdir(this.dir)).filter((name) => name.endsWith('.json'));
    const fresh = new Map();
    await Promise.all(
      names.map(async (name) => {
        try {
          const full = path.join(this.dir, name);
          const stat = await fsp.stat(full);
          const stamp = `${stat.mtimeMs}:${stat.size}`;
          const known = this.cache.get(name);
          if (known && known.stamp === stamp) {
            fresh.set(name, known);
            return;
          }
          const record = normalizeRecord(JSON.parse(await fsp.readFile(full, 'utf8')));
          if (record) fresh.set(name, { stamp, record });
          else console.error('Пропущен неверный файл мероприятия:', name);
        } catch (err) {
          // Файл могли удалить на другой панели, пока мы читали папку.
          if (err.code !== 'ENOENT') console.error('Файл мероприятия не прочитан:', name, err.message);
        }
      }),
    );
    this.cache = fresh;
    return [...fresh.values()].map((entry) => entry.record).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Действующие мероприятия, без отметок об удалении. */
  async list() {
    return (await this.records()).filter((record) => !record.deleted && !record.kind);
  }

  /** Записи справочников. */
  async directory() {
    return (await this.records())
      .filter((record) => !record.deleted && REF_KINDS.has(record.kind));
  }

  /* Оформление */

  /** Скин для всех устройств: 'off', 'auto' (по праздникам) или конкретный. По умолчанию — по праздникам. */
  async skin() {
    return (await this.records()).find((record) => record.id === SKIN_ID && !record.deleted)?.mode ?? 'auto';
  }

  async setSkin(mode) {
    const current = (await this.records()).find((record) => record.id === SKIN_ID);
    const record = normalizeSkin({ id: SKIN_ID, kind: 'skin', mode, updatedAt: nextStamp(current?.updatedAt), updatedBy: this.deviceId });
    if (!record) throw new StoreError('invalid', 'Неверный скин');
    await this.write(record);
    return record.mode;
  }

  /* Грейд с главного компьютера */

  async grades() {
    return (await this.records()).find((record) => record.id === GRADES_ID && !record.deleted) ?? null;
  }

  /** Сохраняет грейд, только если баллы изменились: запись большая и расходится по всей сети. */
  async setGrades(rows, by) {
    const current = await this.grades();
    const at = new Date(this.clock()).toISOString();
    const record = normalizeGrades({ id: GRADES_ID, kind: 'grades', at, by, rows, updatedAt: nextStamp(current?.updatedAt), updatedBy: this.deviceId });
    if (!record) throw new StoreError('invalid', 'Неверный грейд');
    const same = current && JSON.stringify(current.rows) === JSON.stringify(record.rows);
    if (same) return false;
    await this.write(record);
    return true;
  }

  /* Изменения с панели на утверждение */

  /** Ждущие утверждения предложения, старые сверху. Предложения к удалённым событиям не показываются. */
  async proposals() {
    const records = await this.records();
    const events = new Set(records.filter((record) => !record.deleted && !record.kind).map((record) => record.id));
    return records
      .filter((record) => record.kind === 'proposal' && events.has(record.eventId))
      .sort((a, b) => a.at.localeCompare(b.at));
  }

  /**
   * Панель предлагает изменить мероприятие или задание. Повторное предложение с того же устройства
   * к тому же событию заменяет прежнее.
   */
  async propose(eventId, changes, note = '', scope = 'one') {
    return this.exclusive(async () => {
      const event = (await this.list()).find((item) => item.id === eventId);
      if (!event) throw new StoreError('not-found', 'Событие не найдено');
      if (!PROPOSAL_TYPES.has(event.type)) throw new StoreError('invalid', 'Изменения предлагают только для мероприятий, заданий и практики');
      const following = scope === 'following' && event.type === 'practice' && Boolean(event.seriesId);
      const fields = following ? SERIES_PROPOSABLE : PROPOSABLE;
      // Оставляем только то, что действительно отличается от записанного.
      const differs = Object.fromEntries(Object.entries(changes ?? {})
        .filter(([field, value]) => fields.includes(field) && JSON.stringify(value ?? (field === 'roles' ? {} : '')) !== JSON.stringify(event[field] ?? (field === 'roles' ? {} : ''))));
      if (!Object.keys(differs).length) throw new StoreError('unchanged', 'Ничего не изменено');
      const previous = (await this.records()).find((record) => record.kind === 'proposal' && record.eventId === eventId && record.by === this.deviceId);
      const proposal = normalizeProposal({
        id: previous?.id ?? crypto.randomUUID(),
        eventId,
        base: event.updatedAt,
        title: event.title,
        by: this.deviceId,
        device: this.deviceName(),
        note,
        at: new Date(this.clock()).toISOString(),
        scope: following ? 'following' : 'one',
        changes: differs,
        updatedAt: nextStamp(previous?.updatedAt),
        updatedBy: this.deviceId,
      });
      if (!proposal) throw new StoreError('invalid', 'Неверное предложение');
      // Проверяем, что событие с изменениями останется правильным, до того как отправлять его преподавателю.
      if (!normalizeEvent({ ...event, ...proposal.changes })) throw new StoreError('invalid', 'Неверные данные');
      await this.write(proposal);
      return proposal;
    });
  }

  /**
   * Преподаватель утверждает предложение (изменения ложатся на текущую версию события) или отклоняет его.
   * Правка практики «на этот и все следующие дни» ложится на каждый день цепочки начиная с этого.
   */
  async resolveProposal(id, approve) {
    const proposal = (await this.records()).find((record) => record.id === id && record.kind === 'proposal');
    if (!proposal) throw new StoreError('not-found', 'Предложение уже рассмотрено');
    let saved = null;
    if (approve) {
      const event = (await this.list()).find((item) => item.id === proposal.eventId);
      if (!event) throw new StoreError('not-found', 'Событие удалено');
      saved = await this.save({ ...event, ...proposal.changes }, event.updatedAt);
      if (proposal.scope === 'following' && event.seriesId) {
        const rest = (await this.list()).filter((item) => item.seriesId === event.seriesId && item.id !== event.id && item.date > event.date && !item.cancelled);
        const changes = Object.fromEntries(Object.entries(proposal.changes).filter(([field]) => field !== 'date'));
        for (const item of rest) {
          try {
            await this.save({ ...item, ...changes }, item.updatedAt, { journal: false });
          } catch (error) {
            // День, по которому отчёт уже зафиксирован или который правят на другом устройстве, не трогаем.
            if (!(error instanceof StoreError)) throw error;
          }
        }
      }
    }
    await this.write({ id, deleted: true, updatedAt: nextStamp(proposal.updatedAt), updatedBy: this.deviceId });
    return saved;
  }

  /** Журнал изменений событий, новые сверху, за последние полгода. */
  async changes() {
    const since = new Date(this.clock() - CHANGE_DAYS * 86400000).toISOString();
    return (await this.records())
      .filter((record) => record.kind === 'change' && record.at >= since)
      .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
  }

  /** Записывает действие в журнал. Ошибка журнала не должна мешать самому изменению. */
  async journal(action, event, extra = {}) {
    try {
      const at = new Date(this.clock()).toISOString();
      const entry = normalizeChange({
        id: crypto.randomUUID(),
        action,
        at,
        by: this.deviceId,
        device: this.deviceName(),
        eventId: event?.id,
        title: event?.title,
        type: event?.type,
        date: event?.date,
        start: event?.start,
        end: event?.end,
        ...extra,
        updatedAt: nextStamp(),
        updatedBy: this.deviceId,
      });
      if (entry) await this.write(entry);
      return entry;
    } catch (err) {
      console.error('Журнал не записан:', err.message);
      return null;
    }
  }

  /** Удаляет записи журнала старше полугода. */
  async pruneChanges() {
    const since = new Date(this.clock() - CHANGE_DAYS * 86400000).toISOString();
    let removed = 0;
    for (const record of await this.records()) {
      if (record.kind !== 'change' || record.at >= since) continue;
      await fsp.rm(this.fileFor(record.id), { force: true });
      removed += 1;
    }
    return removed;
  }

  /** Записи отметок всех пар. */
  async attendance() {
    return (await this.records()).filter((record) => record.kind === 'attendance');
  }

  /**
   * Ставит или снимает отметку студента.
   * student: отметка с клиента на панели: присутствие, опоздание и предварительная болезнь.
   * teacher: устройство с версией для преподавателей, только оно может исправить зафиксированный отчёт.
   */
  saveMark(eventId, name, status, { teacher = null, student = false, late = false, at = null, confirmed = false, auto = false, onlyIfEmpty = false } = {}) {
    return this.exclusive(async () => {
      const validTime = at === null || !Number.isNaN(Date.parse(at));
      if (!ID_RE.test(String(eventId)) || !String(name).trim() || !(status === null || MARK_STATUSES.has(status)) || !validTime) {
        throw new StoreError('invalid', 'Неверная отметка');
      }
      const id = attendanceId(eventId);
      const current = await this.readCurrent(id);
      const before = current?.marks?.[name];
      // Автоматическая отметка не трогает поставленную вручную и зафиксированный отчёт.
      if (onlyIfEmpty && (before?.status || current?.lock)) return current ? normalizeAttendance(current) : null;
      if (current?.lock && !teacher) throw new StoreError('locked', 'Отчёт по паре зафиксирован');
      const event = await this.readCurrent(eventId);
      if (event?.cancelled === true && status) throw new StoreError('cancelled', 'Занятие не состоялось');
      if (event?.pending === true && status) throw new StoreError('pending', 'Событие ещё не согласовано');
      // Отметка ведётся только на занятиях и мероприятиях.
      if (status && event && !event.kind && !['lesson', 'event'].includes(event.type)) throw new StoreError('no-attendance', 'Отметки нет у практики и заданий');
      if (student) {
        if (event?.offsite === true) throw new StoreError('offsite', 'Пара проходит вне колледжа');
        // На панели отмечают приход, опоздание и предварительную болезнь. Остальное делает преподаватель.
        const preliminary = before?.status === 'sick' && before.confirmed === false && !before.teacher;
        const fixed = before?.status && before.status !== 'present' && !preliminary;
        if (fixed || (status && status !== 'present' && status !== 'sick') || confirmed) {
          throw new StoreError('teacher-only', 'Только в версии для преподавателей');
        }
      }
      const mark = {
        status,
        at: status ? at ?? new Date(this.clock()).toISOString() : null,
        t: nextStamp(before?.t),
        by: this.deviceId,
        late: status === 'present' && late,
      };
      if (status === 'sick') mark.confirmed = Boolean(confirmed);
      if (status === 'present' && auto) mark.auto = true;
      if (teacher) mark.teacher = teacher;
      const history = [...(current?.history ?? [])];
      if (current?.lock) {
        const brief = (m) => ({ status: m?.status ?? null, at: m?.at ?? null, late: m?.late ?? null, confirmed: m?.confirmed ?? null });
        history.push({ at: new Date(this.clock()).toISOString(), teacher, name, before: brief(before), after: brief(mark) });
      }
      const doc = normalizeAttendance({
        id,
        eventId,
        marks: { ...(current?.marks ?? {}), [name]: mark },
        lock: current?.lock,
        start: current?.start,
        history,
        updatedAt: nextStamp(current?.updatedAt),
        updatedBy: this.deviceId,
      });
      await this.write(doc);
      return doc;
    });
  }

  /**
   * «Начать занятие». С панели нажимается один раз, время берётся с часов, не позже 40-й минуты
   * по расписанию: иначе опоздавший мог бы начать занятие за себя. В версии для преподавателей
   * время можно поправить, пока отчёт не зафиксирован.
   */
  startLesson(eventId, { admin = false, at = null, now = this.clock() } = {}) {
    return this.exclusive(async () => {
      const event = await this.readCurrent(String(eventId));
      if (!event || event.deleted || event.kind || event.type !== 'lesson') throw new StoreError('invalid', 'Занятие не найдено');
      if ((at !== null && !admin) || (at !== null && Number.isNaN(Date.parse(at)))) throw new StoreError('teacher-only', 'Время меняет преподаватель');
      const id = attendanceId(eventId);
      const current = await this.readCurrent(id);
      if (current?.lock) throw new StoreError('locked', 'Отчёт по паре зафиксирован');
      if (!admin) {
        if (current?.start) throw new StoreError('started', 'Занятие уже начато');
        const [y, m, d] = event.date.split('-').map(Number);
        const scheduled = new Date(y, m - 1, d, ...event.start.split(':').map(Number)).getTime();
        if (now < scheduled - 30 * 60_000 || now > scheduled + 40 * 60_000) throw new StoreError('not-now', 'Сейчас занятие начать нельзя');
      }
      const doc = normalizeAttendance({
        id,
        eventId,
        marks: current?.marks ?? {},
        history: current?.history ?? [],
        start: { at: at ?? new Date(now).toISOString(), t: nextStamp(current?.start?.t), by: this.deviceId },
        updatedAt: nextStamp(current?.updatedAt),
        updatedBy: this.deviceId,
      });
      await this.write(doc);
      return doc;
    });
  }

  /** Фиксирует отчёт: состав пары запоминается, дальше правки только в версии для преподавателей. */
  lockReport(eventId, teacher, excused = {}) {
    return this.exclusive(async () => {
      if (!ID_RE.test(String(eventId)) || !teacher) throw new StoreError('invalid', 'Неверная фиксация');
      const event = await this.readCurrent(eventId);
      if (!event || event.deleted) throw new StoreError('conflict', 'Мероприятие удалено');
      const id = attendanceId(eventId);
      const current = await this.readCurrent(id);
      if (current?.lock) throw new StoreError('locked', 'Отчёт уже зафиксирован');
      // Фиксация отчёта подтверждает и отметки со страницы студента.
      const marks = Object.fromEntries(Object.entries(current?.marks ?? {}).map(([name, { auto, ...mark }]) => [name, mark]));
      const doc = normalizeAttendance({
        id,
        eventId,
        marks,
        start: current?.start,
        lock: { at: new Date(this.clock()).toISOString(), teacher, device: this.deviceId, participants: event.participants, excused },
        updatedAt: nextStamp(current?.updatedAt),
        updatedBy: this.deviceId,
      });
      await this.write(doc);
      return doc;
    });
  }

  /** Одна запись в проверенном виде или null. */
  async read(id) {
    const raw = await this.readCurrent(id);
    return raw ? normalizeRecord(raw) : null;
  }

  async readCurrent(id) {
    try {
      return JSON.parse(await fsp.readFile(this.fileFor(id), 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  /** Отказывает, если запись успели изменить или удалить на другом устройстве. */
  async assertUnchanged(id, baseUpdatedAt) {
    const current = await this.readCurrent(id);
    if (!current || current.deleted || current.updatedAt !== baseUpdatedAt) {
      throw new StoreError('conflict', 'Мероприятие изменили на другом устройстве');
    }
    return current;
  }

  /**
   * Убирает записи с этого устройства без отметки об удалении: так при разделении по ПЦК
   * уходят чужие данные, а у остальных устройств они остаются.
   */
  async forget(predicate) {
    const records = await this.records();
    let removed = 0;
    for (const record of records) {
      if (!predicate(record)) continue;
      await fsp.rm(this.fileFor(record.id), { force: true });
      this.cache.delete(path.basename(this.fileFor(record.id)));
      removed += 1;
    }
    return removed;
  }

  async write(record) {
    await fsp.mkdir(this.dir, { recursive: true });
    const target = this.fileFor(record.id);
    const temp = `${target}.${process.pid}.${crypto.randomUUID()}.tmp`;
    await fsp.writeFile(temp, JSON.stringify(record, null, 2), 'utf8');
    await replaceFile(temp, target);
    // Две записи подряд могут получить то же время изменения и размер: свою запись читаем заново.
    this.cache.delete(path.basename(target));
  }

  /**
   * pending: событие добавлено с панели и ждёт согласования. Признак ставит только сама программа
   * по версии: присланный с панели флаг не учитывается, а снять его можно только утверждением.
   */
  async save(input, baseUpdatedAt = null, { journal = true, pending = false } = {}) {
    const isNew = !input.id;
    const draft = normalizeEvent({
      ...input,
      id: input.id || crypto.randomUUID(),
      updatedAt: '',
      updatedBy: this.deviceId,
    });
    if (!draft) throw new StoreError('invalid', 'Проверьте название, дату и время');
    const current = isNew ? null : await this.assertUnchanged(draft.id, baseUpdatedAt);
    delete draft.pending;
    delete draft.pendingFrom;
    if (isNew ? pending : current.pending) {
      draft.pending = true;
      draft.pendingFrom = isNew ? this.deviceName() : current.pendingFrom ?? '';
    }
    if (current && LOCKED_FIELDS.some((field) => JSON.stringify(current[field]) !== JSON.stringify(draft[field]))) {
      await this.assertNotLocked(draft.id);
    }
    const event = { ...draft, updatedAt: nextStamp(current?.updatedAt) };
    if (isNew && !event.createdAt) event.createdAt = new Date(this.clock()).toISOString();
    await this.write(event);
    if (journal) {
      const fields = eventDiff(current, event);
      if (isNew) await this.journal('create', event);
      else if (fields.length) await this.journal('edit', event, { fields });
    }
    return event;
  }

  /** Политика доступа сети: одна запись с постоянным номером, пишется поверх. */
  async savePolicy({ enabled, print }) {
    const current = await this.readCurrent(ACCESS_POLICY_ID);
    const ref = normalizeRef({ kind: 'access', id: ACCESS_POLICY_ID, name: 'access', enabled, print, updatedAt: '', updatedBy: this.deviceId });
    if (!ref) throw new StoreError('invalid', 'Неверная политика доступа');
    const saved = { ...ref, updatedAt: nextStamp(current?.updatedAt) };
    await this.write(saved);
    return saved;
  }

  async saveRef(input, baseUpdatedAt = null) {
    const isNew = !input.id;
    const draft = normalizeRef({ ...input, id: input.id || crypto.randomUUID(), updatedAt: '', updatedBy: this.deviceId });
    if (!draft) throw new StoreError('invalid', 'Проверьте название');
    const current = isNew ? null : await this.assertUnchanged(draft.id, baseUpdatedAt);
    const ref = { ...draft, updatedAt: nextStamp(current?.updatedAt) };
    await this.write(ref);
    return ref;
  }

  /**
   * Возвращает из резервной копии записи, которых сейчас нет или которые удалены.
   * Существующие записи не трогает: в копии они старее. Восстановленное получает
   * новое время, иначе удаление с другого устройства снова бы его стёрло.
   */
  restoreFrom(folder) {
    return this.exclusive(async () => {
      let restored = 0;
      for (const name of (await fsp.readdir(folder)).filter((file) => file.endsWith('.json'))) {
        let record;
        try {
          record = JSON.parse(await fsp.readFile(path.join(folder, name), 'utf8'));
        } catch {
          continue;
        }
        if (!record?.id || record.deleted || !ID_RE.test(String(record.id))) continue;
        const current = await this.readCurrent(record.id);
        if (current && !current.deleted) continue;
        await this.write({ ...record, updatedAt: nextStamp(current?.updatedAt), updatedBy: this.deviceId });
        restored += 1;
      }
      if (restored) await this.journal('restore', null, { count: restored });
      return restored;
    });
  }

  async assertNotLocked(eventId) {
    if ((await this.readCurrent(attendanceId(eventId)))?.lock) throw new StoreError('locked', 'Отчёт по паре зафиксирован');
  }

  /** Удаляет события за период. Зафиксированные пары остаются: их отчёты нельзя потерять. */
  async removeRange(from, to, types) {
    if (!DATE_RE.test(from) || !DATE_RE.test(to) || from > to || !Array.isArray(types)) throw new StoreError('invalid', 'Неверный период');
    let removed = 0;
    let kept = 0;
    for (const event of await this.list()) {
      if (event.date < from || event.date > to || !types.includes(event.type)) continue;
      try {
        await this.remove(event.id, event.updatedAt, { journal: false });
        removed += 1;
      } catch (err) {
        if (err.code !== 'locked' && err.code !== 'conflict') throw err;
        kept += 1;
      }
    }
    if (removed) await this.journal('delete-range', null, { from, to, count: removed });
    return { removed, kept };
  }

  async remove(id, baseUpdatedAt, { journal = true } = {}) {
    if (!ID_RE.test(String(id))) throw new StoreError('invalid', 'Неверный номер мероприятия');
    const current = await this.assertUnchanged(id, baseUpdatedAt);
    if (!current.kind) await this.assertNotLocked(id);
    await this.write({ id, deleted: true, updatedAt: nextStamp(current.updatedAt), updatedBy: this.deviceId });
    if (journal && !current.kind) await this.journal('delete', current);
  }

  /** Преподаватель согласует событие, добавленное с панели: оно становится обычным. */
  async approve(id, baseUpdatedAt = null) {
    const current = await this.assertUnchanged(String(id), baseUpdatedAt);
    if (current.kind || !current.pending) throw new StoreError('not-found', 'Событие уже согласовано');
    const event = { ...current, updatedAt: nextStamp(current.updatedAt), updatedBy: this.deviceId };
    delete event.pending;
    delete event.pendingFrom;
    await this.write(event);
    await this.journal('approve', event);
    return event;
  }

  /** Преподаватель отклоняет событие, добавленное с панели: оно удаляется. */
  async decline(id, baseUpdatedAt = null) {
    const current = await this.assertUnchanged(String(id), baseUpdatedAt);
    if (current.kind || !current.pending) throw new StoreError('not-found', 'Событие уже согласовано');
    await this.write({ id: current.id, deleted: true, updatedAt: nextStamp(current.updatedAt), updatedBy: this.deviceId });
    await this.journal('decline', current);
  }

  /** Принимает записи с другого устройства, оставляя более новую версию. */
  merge(incoming) {
    return this.exclusive(() => this.mergeNow(incoming));
  }

  async mergeNow(incoming) {
    const known = new Map((await this.records()).map((record) => [record.id, record]));
    let changed = 0;
    for (const raw of incoming) {
      const record = normalizeRecord(raw);
      if (!record || !STAMP_RE.test(record.updatedAt)) continue;
      if (record.kind === 'change' && record.at < new Date(this.clock() - CHANGE_DAYS * 86400000).toISOString()) continue;
      const mine = known.get(record.id);
      let result = record;
      if (mine?.kind === 'attendance' && record.kind === 'attendance') {
        // Разные панели могли отметить разных студентов: сохраняем всех.
        const merged = mergeAttendance(mine, record);
        const newest = revision(mine) >= revision(record);
        if (sameAttendance(merged, mine) && newest) continue;
        if (!sameAttendance(merged, record)) {
          const stamp = nextStamp(newest ? mine.updatedAt : record.updatedAt);
          result = { ...record, ...merged, updatedAt: stamp, updatedBy: this.deviceId };
        }
      } else if (mine && revision(mine) >= revision(record)) {
        continue;
      }
      await this.write(result);
      known.set(result.id, result);
      changed += 1;
    }
    return changed;
  }
}

module.exports = { cleanNick, LOOK_OPTIONS, STUDIO_ITEMS, cleanLook, PET_COATS_IDS, EventStore, StoreError, normalizeEvent, normalizeRecord, revision, attendanceId, eventDiff, CHANGE_DAYS, PET_KINDS, petKindLockKey, petKindLocked };
