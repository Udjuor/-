// Студия группы: вид сверху под углом, как поле в стратегии. Персонажи — студенты группы:
// внешность и роль выбирают сами, а работают над реальными задачами — работами из заданий и мероприятий.
// Без задачи персонаж ждёт на скамейке: сидит в телефоне или спит. Гонорар — сумма баллов грейда группы,
// его тратят на расширение студии и оборудование. Атмосфера — посещаемость группы (бывшее здоровье питомца).
import { groupMembers, isHeld, nameKey, rollCall, workDone, workStatus, worksOf } from './logic.mjs';

/* Внешность */

export const LOOK_OPTIONS = {
  body: ['m', 'f'],
  skin: ['#f5d3b3', '#f0c8a0', '#e8b98f', '#d9a27a', '#c8956d'],
  hair: ['short', 'spiky', 'bob', 'long', 'tail', 'bun', 'braid'],
  hairColor: ['#0f0b08', '#1b1410', '#5a3a22', '#8b4a2b', '#c9a36b', '#6e7681', '#b37bff'],
  eyes: ['#3b2414', '#0f0b08', '#4a6a8a', '#3a7a4a'],
  top: ['tee', 'hood', 'shirt', 'sweater', 'jacket', 'dress', 'national'],
  topColor: ['#a371f7', '#388bfd', '#3fb950', '#e3b341', '#f778ba', '#f0883e', '#30363d', '#e6edf3'],
  bottom: ['pants', 'jeans', 'skirt', 'shorts'],
  bottomColor: ['#30363d', '#1f3b63', '#5c4630', '#6e2b4a'],
  shoes: ['#f0f6fc', '#1b1f24', '#da3633'],
  acc: ['none', 'glasses', 'cap', 'phones', 'ushanka', 'scarf', 'badge', 'earrings', 'bow'],
};

/** Подписи вариантов: [поле, значение, название]. Цвета подписаны для экранного диктора. */
export const LOOK_LABELS = [
  ['body', 'm', 'Мужской'], ['body', 'f', 'Женский'],
  ['skin', '#f5d3b3', 'Очень светлая'], ['skin', '#f0c8a0', 'Светлая'], ['skin', '#e8b98f', 'Средняя'], ['skin', '#d9a27a', 'Смуглая'], ['skin', '#c8956d', 'Тёмная'],
  ['hair', 'short', 'Короткая'], ['hair', 'spiky', 'Ёжик'], ['hair', 'bob', 'Каре'], ['hair', 'long', 'Длинная'], ['hair', 'tail', 'Хвост'], ['hair', 'bun', 'Пучок'], ['hair', 'braid', 'Коса'],
  ['hairColor', '#0f0b08', 'Чёрные'], ['hairColor', '#1b1410', 'Тёмные'], ['hairColor', '#5a3a22', 'Каштановые'], ['hairColor', '#8b4a2b', 'Рыжие'], ['hairColor', '#c9a36b', 'Русые'], ['hairColor', '#6e7681', 'Пепельные'], ['hairColor', '#b37bff', 'Фиолетовые'],
  ['eyes', '#3b2414', 'Карие'], ['eyes', '#0f0b08', 'Чёрные'], ['eyes', '#4a6a8a', 'Серые'], ['eyes', '#3a7a4a', 'Зелёные'],
  ['top', 'tee', 'Футболка'], ['top', 'hood', 'Худи'], ['top', 'shirt', 'Рубашка'], ['top', 'sweater', 'Свитер с орнаментом'], ['top', 'jacket', 'Куртка'], ['top', 'dress', 'Платье'], ['top', 'national', 'Якутский кафтан'],
  ['topColor', '#a371f7', 'Фиолетовый'], ['topColor', '#388bfd', 'Синий'], ['topColor', '#3fb950', 'Зелёный'], ['topColor', '#e3b341', 'Жёлтый'], ['topColor', '#f778ba', 'Розовый'], ['topColor', '#f0883e', 'Оранжевый'], ['topColor', '#30363d', 'Чёрный'], ['topColor', '#e6edf3', 'Белый'],
  ['bottom', 'pants', 'Брюки'], ['bottom', 'jeans', 'Джинсы'], ['bottom', 'skirt', 'Юбка'], ['bottom', 'shorts', 'Шорты'],
  ['bottomColor', '#30363d', 'Графит'], ['bottomColor', '#1f3b63', 'Джинс'], ['bottomColor', '#5c4630', 'Коричневый'], ['bottomColor', '#6e2b4a', 'Бордо'],
  ['shoes', '#f0f6fc', 'Белые кеды'], ['shoes', '#1b1f24', 'Чёрные ботинки'], ['shoes', '#da3633', 'Красные кеды'],
  ['acc', 'none', 'Нет'], ['acc', 'glasses', 'Очки'], ['acc', 'cap', 'Кепка'], ['acc', 'phones', 'Наушники'], ['acc', 'ushanka', 'Ушанка'], ['acc', 'scarf', 'Шарф'], ['acc', 'badge', 'Бейдж студии'], ['acc', 'earrings', 'Серьги'], ['acc', 'bow', 'Бант'],
];
export const lookLabel = (field, value) => LOOK_LABELS.find(([f, v]) => f === field && v === value)?.[2] ?? value;

/** Разделы конструктора: [id, название, поля]. */
export const LOOK_TABS = [
  ['face', 'Лицо и волосы', [['body', 'Пол'], ['skin', 'Кожа'], ['hair', 'Причёска'], ['hairColor', 'Цвет волос'], ['eyes', 'Глаза']]],
  ['clothes', 'Одежда', [['top', 'Верх'], ['topColor', 'Цвет верха'], ['bottom', 'Низ'], ['bottomColor', 'Цвет низа'], ['shoes', 'Обувь']]],
  ['extra', 'Аксессуары', [['acc', 'Аксессуар']]],
];

const hash = (text) => {
  let value = 2166136261;
  for (const char of String(text)) value = Math.imul(value ^ char.codePointAt(0), 16777619) >>> 0;
  return value;
};

/** Пол по умолчанию — по окончанию фамилии или имени (Иванова, Мария, …вна). Студент меняет его сам. */
export function guessBody(name) {
  const words = String(name).trim().toLocaleLowerCase('ru').split(/\s+/);
  return words.some((word) => /(ова|ева|ина|ая|вна|чна)$/.test(word)) || /[ая]$/.test(words[1] ?? '') ? 'f' : 'm';
}

/** Внешность по умолчанию — от имени: у каждого своя, пока студент не собрал персонажа сам. */
export function defaultLook(name) {
  const body = guessBody(name);
  const pools = {
    body: [body],
    hair: body === 'f' ? ['long', 'bob', 'tail', 'bun', 'braid'] : ['short', 'spiky', 'short'],
    top: body === 'f' ? ['tee', 'hood', 'shirt', 'sweater', 'jacket', 'dress'] : ['tee', 'hood', 'shirt', 'sweater', 'jacket'],
    bottom: body === 'f' ? ['pants', 'jeans', 'skirt'] : ['pants', 'jeans'],
    acc: ['none', 'none', 'none', 'glasses', 'phones', 'scarf', ...(body === 'f' ? ['earrings', 'bow'] : ['cap'])],
  };
  return Object.fromEntries(Object.entries(LOOK_OPTIONS).map(([field, options]) => {
    const pool = pools[field] ?? options;
    return [field, pool[hash(`${nameKey(name)}:${field}`) % pool.length]];
  }));
}

/** Ник: короткое имя над персонажем в карточке. По умолчанию — имя (второе слово ФИО). */
export const NICK_MAX = 16;
export const cleanNick = (value) => String(value ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);
export function nickOf(student) {
  const own = cleanNick(student.nick);
  if (own) return own;
  const words = String(student.name).trim().split(/\s+/);
  return (words[1] ?? words[0] ?? '').slice(0, NICK_MAX);
}

/** Только известные значения. */
export function cleanLook(raw) {
  const look = {};
  for (const [field, options] of Object.entries(LOOK_OPTIONS)) if (options.includes(raw?.[field])) look[field] = raw[field];
  return look;
}

export const lookOf = (student) => ({ ...defaultLook(student.name), ...cleanLook(student.look) });

/* Роли */

export const STUDIO_ROLES = [
  ['photo', 'Фотограф', 'камера'], ['operator', 'Оператор', 'камера на штативе'], ['light', 'Светотехник', 'свет'],
  ['sound', 'Звукорежиссёр', 'наушники и микрофон'], ['edit', 'Монтажёр', 'компьютер'], ['smm', 'SMM', 'телефон'],
  ['director', 'Режиссёр', 'хлопушка'], ['producer', 'Продюсер', 'планшет с планом'], ['mua', 'Визажист', 'кисть'],
];
export const STUDIO_ROLE_IDS = STUDIO_ROLES.map(([id]) => id);
export const studioRoleOf = (student) => (STUDIO_ROLE_IDS.includes(student.studioRole) ? student.studioRole : STUDIO_ROLE_IDS[hash(nameKey(student.name)) % STUDIO_ROLE_IDS.length]);
export const studioRoleName = (role) => (STUDIO_ROLES.find(([id]) => id === role) ?? STUDIO_ROLES[0])[1];

/* Уровни и оборудование */

/** level — с какого уровня студии можно купить. Расширения поднимают уровень по порядку. */
export const STUDIO_ITEMS = [
  { id: 'level2', name: 'Расширение: студия', price: 600, level: 1, kind: 'level', note: 'монтажная, гримёрка, места для техники' },
  { id: 'level3', name: 'Расширение: павильон', price: 2000, level: 2, kind: 'level', note: 'звуковая комната, подвесной свет' },
  { id: 'level4', name: 'Расширение: продакшн', price: 6000, level: 3, kind: 'level', note: 'зона отдыха, вывеска' },
  { id: 'softbox', name: 'Софтбоксы', price: 300, level: 2, note: 'место «у света»' },
  { id: 'camera', name: 'Камера на штативе', price: 400, level: 2, note: 'место «у камеры»' },
  { id: 'pc', name: 'Монтажные компьютеры', price: 500, level: 2, note: 'место «за компьютером»' },
  { id: 'mirror', name: 'Гримёрное зеркало', price: 300, level: 2, note: 'место «у зеркала»' },
  { id: 'sound', name: 'Звуковая комната', price: 800, level: 3, note: 'место «у микрофона»' },
  { id: 'spot', name: 'Подвесной свет', price: 400, level: 3, note: 'свет над циклорамой' },
  { id: 'slider', name: 'Слайдер для камеры', price: 300, level: 3, note: 'плавные проезды' },
  { id: 'lounge', name: 'Зона отдыха', price: 900, level: 4, note: 'диван, кулер, торшер' },
  { id: 'neon', name: 'Неоновая вывеска', price: 500, level: 4, note: 'имя группы на стене' },
  { id: 'plant', name: 'Растение', price: 150, level: 4, note: 'зелёный уголок' },
];
export const STUDIO_ITEM_IDS = STUDIO_ITEMS.map((item) => item.id);
export const studioItem = (id) => STUDIO_ITEMS.find((item) => item.id === id);

export const owned = (group) => new Set((group.studioBought ?? []).filter((id) => STUDIO_ITEM_IDS.includes(id)));

export function studioLevel(group) {
  const have = owned(group);
  let level = 1;
  for (const id of ['level2', 'level3', 'level4']) if (have.has(id)) level += 1; else break;
  return level;
}

export const spentOf = (group) => [...owned(group)].reduce((sum, id) => sum + studioItem(id).price, 0);

/** Можно ли купить: не куплено, уровень подходит, хватает гонорара; расширения — по порядку. */
export function buyState(item, group, balance) {
  if (owned(group).has(item.id)) return 'owned';
  if (item.level > studioLevel(group)) return 'locked';
  if (balance < item.price) return 'poor';
  return 'ok';
}

/* Места в студии */

/** need — оборудование, без которого места нет. Места: [x, y, спиной к нам, сидит]. */
export const STATIONS = {
  camera: { name: 'у камеры', need: 'camera', slots: [[8.6, 8.8, 1, 0], [5.4, 4.8, 1, 0]] },
  light: { name: 'у света', need: '', slots: [[4.6, 7.6, 0, 0], [11.6, 7.6, 0, 0]] },
  pc: { name: 'за компьютером', need: 'pc', slots: [[22.1, 10.3, 1, 1], [22.1, 13.3, 1, 1]] },
  desk: { name: 'за партой', need: '', slots: [[4.2, 14.0, 1, 1], [7.7, 14.0, 1, 1], [4.2, 17.0, 1, 1], [7.7, 17.0, 1, 1]] },
  mirror: { name: 'у зеркала', need: 'mirror', slots: [[2.3, 4.2, 1, 0]] },
  panel: { name: 'у панели', need: '', slots: [[1.7, 13.6, 1, 0]] },
  board: { name: 'у доски заказов', need: '', slots: [[1.9, 9.4, 1, 0]] },
  mic: { name: 'у микрофона', need: 'sound', slots: [[21.6, 3.4, 0, 0]] },
  cyc: { name: 'у циклорамы', need: '', slots: [[7.0, 3.4, 0, 0], [8.8, 3.0, 0, 0]] },
  bench: { name: 'на скамейке ожидания', need: '', slots: [[13.5, 9.35, 0, 1], [15.0, 9.35, 0, 1], [16.5, 9.35, 0, 1]] },
};
// Кому не хватило скамейки — стоят рядом в зоне ожидания.
for (let row = 0; row < 4; row += 1) for (let col = 0; col < 5; col += 1) STATIONS.bench.slots.push([12.6 + col * 1.7 + (row % 2) * 0.85, 10.9 + row * 1.6, 0, 0]);

/** Где делают работу каждого вида. */
export const STATION_OF_KIND = {
  script: 'desk', poster: 'pc', announce: 'desk', shotlist: 'board', photoPick: 'pc', stories: 'desk', reels: 'desk', news: 'desk',
  photoEdit: 'pc', clip: 'camera', press: 'desk', concertEdit: 'pc', podcastEdit: 'mic', filmEdit: 'pc', videoEdit: 'pc', other: 'desk',
};

/* Задачи */

/**
 * Текущие задачи студента: его несданные работы по заданиям и мероприятиям, у которых срок не закрыт.
 * Сначала ближайшие по сроку. late — срок прошёл.
 */
export function studentTasks(name, events, moment) {
  const key = nameKey(name);
  const list = [];
  for (const event of events) {
    if (!isHeld(event)) continue;
    for (const work of worksOf(event)) {
      if (work.closed || !work.assignees.some((who) => nameKey(who) === key)) continue;
      const status = workStatus(work, name);
      if (workDone(status)) continue;
      list.push({
        id: `${event.id}:${work.id}`, eventId: event.id, workId: work.id, event: event.title, title: work.main ? event.title : work.title,
        kind: work.kind, due: work.due, late: work.due <= moment, rework: status === 'rework', team: work.team, station: STATION_OF_KIND[work.kind] ?? 'desk',
      });
    }
  }
  return list.sort((a, b) => a.due.localeCompare(b.due));
}

/**
 * Кто сегодня в студии: если у группы сегодня уже отмечены пары — пришедшие (и опоздавшие);
 * если отметок сегодня нет (выходной, до первой пары) — вся группа.
 */
export function presentToday({ members, events, attendance, nowISO, nowTime }) {
  const keys = new Set(members.map((student) => nameKey(student.name)));
  const docOf = new Map(attendance.map((doc) => [doc.eventId, doc]));
  const here = new Set();
  let marked = false;
  for (const event of events) {
    if (event.type !== 'lesson' || event.date !== nowISO || !isHeld(event) || !docOf.has(event.id)) continue;
    if (!event.participants.some((name) => keys.has(nameKey(name)))) continue;
    for (const row of rollCall(event, docOf.get(event.id), nowISO, nowTime, events)) {
      if (!keys.has(nameKey(row.name)) || ['pending', 'unmarked'].includes(row.status)) continue;
      marked = true;
      if (row.status === 'present' || row.status === 'late') here.add(nameKey(row.name));
    }
  }
  return marked ? here : keys;
}

/** Репутация студии: доля работ группы, сданных в срок, за 60 дней. От 0 до 5, null — работ не было. */
export function reputation({ members, events, nowISO, moment }) {
  const keys = new Set(members.map((student) => nameKey(student.name)));
  const from = `${shiftDays(nowISO, -60)}T00:00`;
  let score = 0;
  let total = 0;
  for (const event of events) {
    if (!isHeld(event)) continue;
    for (const work of worksOf(event)) {
      if (work.due < from || work.due > moment) continue;
      for (const name of work.assignees) {
        if (!keys.has(nameKey(name))) continue;
        const status = workStatus(work, name);
        total += 1;
        score += status === 'done' ? 1 : status === 'late' ? 0.5 : 0;
      }
    }
  }
  return total ? Math.round((score / total) * 50) / 10 : null;
}

const shiftDays = (iso, days) => {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Студенты группы вместе с подгруппами. */
export const studioMembers = (group, groups, students) => groupMembers(group, groups, students);

/**
 * Расстановка: у кого есть задача — на её место (своя выбранная или первая по сроку), без задачи или
 * если студент сам отправил персонажа отдохнуть — на скамейку. Нет оборудования — работает за партой.
 */
export function placeCast({ people, group, choice = {}, rest = {} }) {
  const have = owned(group);
  const level = studioLevel(group);
  const used = {};
  const take = (id) => {
    const index = used[id] ?? 0;
    if (index >= STATIONS[id].slots.length) return null;
    used[id] = index + 1;
    return STATIONS[id].slots[index];
  };
  const usable = (id) => !STATIONS[id].need || have.has(STATIONS[id].need);
  return people.map((person, n) => {
    const tasks = person.tasks;
    const picked = tasks.find((task) => task.id === choice[person.name]) ?? tasks[0] ?? null;
    const task = rest[person.name] ? null : picked;
    let at = task ? task.station : 'bench';
    let note = '';
    if (task && !usable(at)) { note = 'noGear'; at = 'desk'; }
    let slot = take(at);
    if (!slot && at !== 'bench') { note = 'busy'; at = 'bench'; slot = take('bench'); }
    if (!slot) slot = [16 + (n % 5), 12 + Math.floor(n / 5) * 0.8, 0, 0];
    const idle = at === 'bench' ? (hash(person.name) % 2 ? 'sleep' : 'phone') : '';
    return { ...person, task: at === 'bench' ? null : task, at, slot, note, idle, level };
  });
}

/* Рисование */

const NS = 'http://www.w3.org/2000/svg';
const W = 26;
const D = 18;
const H = 5;
const P = (x, y, z = 0) => [232 + (x - y) * 8, 44 + (x + y) * 4 - z * 6];
const f = (v) => Math.round(v * 10) / 10;
const pts = (list) => list.map(([x, y, z]) => P(x, y, z).map(f).join(',')).join(' ');

function el(tag, attrs = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.setAttribute('class', value);
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}
const rect = (x, y, w, h, fill, extra = {}) => el('rect', { x, y, width: w, height: h, fill, ...extra });

/**
 * Тело персонажа в своих координатах: 24×44 точки, ноги в (12, 44). Мужская и женская фигура,
 * лицо с бровями, глазами, носом и губами, одежда со складками, обувь с подошвой.
 */
function figure(look, { back = false, pose = 'down', tool = '', typing = false, sleep = false } = {}) {
  const g = el('g', { transform: 'translate(-12 -44)', class: 'stpix' });
  const add = (...nodes) => g.append(...nodes);
  const px = (x, y, w, h, fill, opacity) => add(rect(x, y, w, h, fill, opacity == null ? {} : { opacity }));
  const rows = (y0, y1, x0, x1, fill, opacity) => px(x0, y0, x1 - x0 + 1, y1 - y0 + 1, fill, opacity);
  const HAIR = 'var(--hair)';
  const TOP = 'var(--top)';
  const SKIN = 'var(--skin)';
  const BOTTOM = 'var(--bottom)';
  const DARK = '#05070a';
  const female = look.body === 'f';
  const dress = look.top === 'dress';
  const tunic = look.top === 'national';
  const longSleeves = ['hood', 'shirt', 'sweater', 'jacket', 'national'].includes(look.top);
  const hs = look.hair;

  // Контур.
  rows(-1, 17, 5, 18, DARK, 0.75);
  rows(17, 31, female ? 3 : 2, female ? 20 : 21, DARK, 0.75);
  rows(30, 44, 5, 18, DARK, 0.75);

  // Волосы за головой (видны спереди по бокам).
  if (!back) {
    if (hs === 'long') { rows(6, 25, 5, 7, HAIR); rows(6, 25, 16, 18, HAIR); }
    if (hs === 'bob') { rows(6, 15, 5, 7, HAIR); rows(6, 15, 16, 18, HAIR); }
    if (hs === 'tail') { rows(4, 17, 17, 19, HAIR); rows(18, 19, 18, 19, HAIR); }
    if (hs === 'braid') { rows(7, 27, 16, 18, HAIR); for (let y = 8; y < 27; y += 3) rows(y, y, 16, 18, '#000000', 0.25); rows(28, 29, 17, 17, '#da3633'); }
  }

  // Голова.
  if (!back) {
    rows(4, 15, 7, 16, SKIN);
    rows(16, 16, 9, 14, SKIN);
    rows(5, 15, 15, 16, '#000000', 0.12);
    rows(9, 11, 6, 6, SKIN); rows(9, 11, 17, 17, SKIN);
    rows(10, 10, 6, 6, '#000000', 0.2); rows(10, 10, 17, 17, '#000000', 0.2);
    // Причёска сверху.
    if (hs === 'spiky') {
      for (const x of [7, 9, 11, 13, 15]) px(x, 0, 1, 1, HAIR);
      rows(1, 4, 7, 16, HAIR); rows(5, 5, 7, 7, HAIR); rows(5, 5, 16, 16, HAIR);
    } else {
      rows(1, 1, 8, 15, HAIR); rows(2, 4, 7, 16, HAIR); rows(5, 6, 7, 7, HAIR); rows(5, 6, 16, 16, HAIR);
      rows(5, 5, 9, 12, HAIR);
      if (female) rows(5, 6, 13, 15, HAIR);
    }
    if (hs === 'bun') rows(-2, 0, 9, 14, HAIR);
    rows(2, 2, 9, 11, '#ffffff', 0.25); rows(3, 3, 13, 13, '#ffffff', 0.15);
    // Брови, глаза, ресницы.
    rows(7, 7, 8, 10, HAIR, 0.9); rows(7, 7, 13, 15, HAIR, 0.9);
    rows(8, 9, 9, 9, '#ffffff'); rows(8, 9, 10, 10, 'var(--eyes)'); px(10, 8, 1, 1, '#ffffff', 0.55);
    rows(8, 9, 14, 14, '#ffffff'); rows(8, 9, 13, 13, 'var(--eyes)'); px(13, 8, 1, 1, '#ffffff', 0.55);
    if (female) { px(8, 8, 1, 1, '#1b1f24'); px(15, 8, 1, 1, '#1b1f24'); rows(7, 7, 9, 10, '#1b1f24', 0.6); rows(7, 7, 13, 14, '#1b1f24', 0.6); }
    add(el('g', { class: sleep ? 'stlid stasleep' : 'stlid stblink' }, [rect(9, 8, 2, 2, SKIN), rect(13, 8, 2, 2, SKIN), rect(9, 9, 2, 1, '#1b1f24', { opacity: 0.6 }), rect(13, 9, 2, 1, '#1b1f24', { opacity: 0.6 })]));
    rows(10, 11, 12, 12, '#000000', 0.12); px(11, 11, 1, 1, '#000000', 0.1);
    px(8, 12, 1, 1, '#f08a8a', 0.55); px(15, 12, 1, 1, '#f08a8a', 0.55);
    if (female) { rows(13, 13, 10, 13, '#c25b6a'); rows(14, 14, 11, 12, '#c25b6a', 0.6); } else rows(13, 13, 10, 13, '#9a4b3c');
    if (look.acc === 'earrings') { px(6, 12, 1, 2, '#e3b341'); px(17, 12, 1, 2, '#e3b341'); }
  } else {
    rows(1, 1, 8, 15, HAIR); rows(2, 15, 6, 17, HAIR);
    if (hs === 'spiky') for (const x of [7, 9, 11, 13, 15]) px(x, 0, 1, 1, HAIR);
    if (hs === 'bun') rows(-2, 0, 9, 14, HAIR);
    rows(9, 11, 5, 5, SKIN); rows(9, 11, 18, 18, SKIN);
    rows(2, 2, 8, 11, '#ffffff', 0.2); rows(4, 14, 15, 17, '#000000', 0.14);
    for (let y = 4; y < 15; y += 3) px(9 + (y % 2), y, 1, 2, '#000000', 0.12);
  }
  // Шея.
  rows(16, 17, 10, 13, SKIN); rows(16, 16, 10, 13, '#000000', 0.2);

  // Туловище: у мужской фигуры плечи шире, у женской — талия.
  const torso = female
    ? [[18, 18, 6, 17], [19, 24, 7, 16], [25, 27, 8, 15], [28, 29, 7, 16]]
    : [[18, 18, 5, 18], [19, 29, 6, 17]];
  for (const [y0, y1, x0, x1] of torso) rows(y0, y1, x0, x1, TOP);
  for (const [y0, y1, , x1] of torso) rows(y0, y1, x1 - 1, x1, '#000000', 0.2);
  rows(19, 27, female ? 8 : 7, female ? 8 : 7, '#ffffff', 0.12);
  // Длинная одежда: платье и якутский кафтан — до колен, с расширением книзу.
  if (dress || tunic) {
    rows(30, 31, 6, 17, TOP); rows(32, tunic ? 35 : 36, 5, 18, TOP);
    rows(30, tunic ? 35 : 36, 16, 18, '#000000', 0.18);
    for (const x of [8, 12, 15]) rows(32, tunic ? 35 : 36, x, x, '#000000', 0.12);
  }
  // Детали одежды.
  const top = look.top;
  if (!back) {
    if (top === 'tee' || top === 'dress') { rows(18, 18, 10, 13, SKIN); rows(19, 19, 11, 12, SKIN); }
    if (top === 'hood') {
      rows(16, 17, 7, 9, TOP); rows(16, 17, 14, 16, TOP); rows(16, 17, 7, 16, '#000000', 0.2);
      rows(19, 23, 10, 10, '#f0f6fc'); rows(19, 23, 13, 13, '#f0f6fc');
      rows(25, 28, 8, 15, '#000000', 0.18); rows(25, 25, 8, 15, '#ffffff', 0.08);
    }
    if (top === 'shirt') {
      rows(18, 18, 8, 10, '#f0f6fc'); rows(19, 19, 9, 10, '#f0f6fc'); rows(18, 18, 13, 15, '#f0f6fc'); rows(19, 19, 13, 14, '#f0f6fc');
      rows(19, 29, 11, 12, '#000000', 0.12); for (const y of [21, 24, 27]) px(11, y, 1, 1, '#f0f6fc');
      rows(21, 22, 8, 9, '#000000', 0.18);
    }
    if (top === 'sweater') {
      rows(18, 18, 9, 14, '#ffffff', 0.25);
      rows(22, 22, female ? 7 : 6, female ? 16 : 17, '#f0f6fc'); rows(24, 24, female ? 8 : 6, female ? 15 : 17, '#f0f6fc');
      for (let x = female ? 7 : 6; x <= (female ? 16 : 17); x += 2) px(x, 23, 1, 1, '#da3633');
      for (let x = female ? 8 : 7; x <= (female ? 15 : 16); x += 2) px(x, 23, 1, 1, '#f0f6fc');
    }
    if (top === 'jacket') {
      rows(18, 29, 10, 13, '#f0f6fc'); rows(18, 22, 9, 9, '#000000', 0.3); rows(18, 22, 14, 14, '#000000', 0.3);
      rows(25, 25, 7, 8, '#000000', 0.3); rows(25, 25, 15, 16, '#000000', 0.3);
    }
    if (dress) { rows(25, 25, 8, 15, '#ffffff', 0.35); }
    if (tunic) {
      rows(18, 35, 11, 12, '#f0f6fc'); for (let y = 19; y <= 35; y += 2) px(11, y, 2, 1, '#e3b341');
      rows(34, 35, 5, 18, '#f0f6fc'); for (let x = 5; x <= 18; x += 2) px(x, 34, 1, 1, '#da3633');
      rows(26, 26, 6, 17, '#c9d1d9'); px(11, 26, 2, 1, '#e3b341');
    }
    if (look.acc === 'badge') { rows(18, 21, 13, 13, '#1f6feb'); rows(21, 24, 14, 15, '#f0f6fc'); rows(21, 21, 14, 15, '#1f6feb'); }
  } else {
    if (top === 'hood') { rows(16, 21, 8, 15, TOP); rows(16, 21, 8, 15, '#000000', 0.22); }
    if (top === 'sweater') { rows(22, 24, female ? 7 : 6, female ? 16 : 17, '#f0f6fc'); for (let x = female ? 7 : 6; x <= (female ? 16 : 17); x += 2) px(x, 23, 1, 1, '#da3633'); }
    if (tunic) { rows(34, 35, 5, 18, '#f0f6fc'); for (let x = 5; x <= 18; x += 2) px(x, 34, 1, 1, '#da3633'); rows(26, 26, 6, 17, '#c9d1d9'); }
    if (hs === 'long') rows(16, 25, 7, 16, HAIR);
    if (hs === 'bob') rows(16, 17, 6, 17, HAIR);
    if (hs === 'tail') { rows(14, 23, 10, 13, HAIR); rows(24, 25, 11, 12, HAIR); }
    if (hs === 'braid') { rows(14, 29, 10, 13, HAIR); for (let y = 15; y < 29; y += 3) rows(y, y, 10, 13, '#000000', 0.25); rows(30, 31, 11, 12, '#da3633'); }
  }

  // Руки.
  const [lx, rx] = female ? [4, 17] : [3, 18];
  const sleeveEnd = longSleeves ? 27 : 22;
  const arm = (x, y0, y1, handY0, handY1) => {
    rows(y0, Math.min(sleeveEnd, y1), x, x + 2, TOP);
    if (y1 > sleeveEnd) rows(sleeveEnd + 1, y1, x, x + 2, SKIN);
    if (longSleeves && y1 >= sleeveEnd) rows(sleeveEnd, sleeveEnd, x, x + 2, '#000000', 0.25);
    rows(handY0, handY1, x, x + 2, SKIN);
    rows(handY1, handY1, x, x + 2, '#000000', 0.15);
  };
  if (pose === 'up') {
    rows(6, 17, lx, lx + 2, TOP); rows(6, 17, rx, rx + 2, TOP); rows(6, 17, rx + 1, rx + 2, '#000000', 0.2);
    rows(3, 5, lx, lx + 2, SKIN); rows(3, 5, rx, rx + 2, SKIN);
  } else if (pose === 'right') {
    arm(lx, 18, 27, 28, 30);
    const raised = el('g', { class: 'stwave' }, [rect(rx, 8, 3, 10, TOP), rect(rx + 1, 8, 2, 10, '#000000', { opacity: 0.2 }), rect(rx, 5, 3, 3, SKIN)]);
    if (tool === 'brush') raised.append(rect(rx + 1, -1, 1, 6, '#a0703c'), rect(rx, -2, 3, 1, '#f778ba'));
    add(raised);
  } else {
    arm(lx, 18, 27, 28, 30);
    rows(18, sleeveEnd, rx, rx + 2, TOP); rows(18, sleeveEnd, rx + 1, rx + 2, '#000000', 0.2);
    if (27 > sleeveEnd) rows(sleeveEnd + 1, 27, rx, rx + 2, SKIN);
    if (longSleeves) rows(sleeveEnd, sleeveEnd, rx, rx + 2, '#000000', 0.25);
    add(el('g', { class: typing ? 'sttype' : '' }, [rect(rx, 28, 3, 3, SKIN), rect(rx, 30, 3, 1, '#000000', { opacity: 0.15 })]));
  }

  // Низ: брюки, джинсы, юбка, шорты. Под платьем и кафтаном — ноги или брюки.
  const legsFrom = dress ? 37 : tunic ? 36 : 30;
  if (!dress && !tunic) {
    if (look.bottom === 'skirt') {
      rows(30, 31, 6, 17, BOTTOM); rows(32, 34, 5, 18, BOTTOM); rows(30, 34, 16, 18, '#000000', 0.18);
      for (const x of [8, 11, 14]) rows(31, 34, x, x, '#000000', 0.15);
      rows(35, 40, 8, 10, SKIN); rows(35, 40, 13, 15, SKIN);
    } else if (look.bottom === 'shorts') {
      rows(30, 33, 7, 11, BOTTOM); rows(30, 33, 12, 16, BOTTOM); rows(30, 33, 15, 16, '#000000', 0.2);
      rows(34, 39, 8, 10, SKIN); rows(34, 39, 13, 15, SKIN); rows(40, 40, 8, 10, '#f0f6fc'); rows(40, 40, 13, 15, '#f0f6fc');
    } else {
      rows(30, 40, 7, 11, BOTTOM); rows(30, 40, 12, 16, BOTTOM);
      rows(31, 40, 11, 12, '#000000', 0.3); rows(30, 40, 15, 16, '#000000', 0.2);
      if (look.bottom === 'jeans') { rows(30, 40, 8, 8, '#ffffff', 0.12); rows(30, 40, 13, 13, '#ffffff', 0.12); rows(35, 35, 7, 16, '#ffffff', 0.08); rows(40, 40, 7, 16, '#ffffff', 0.2); }
    }
    rows(29, 29, female ? 7 : 6, female ? 16 : 17, '#1b1f24'); if (!back) px(11, 29, 2, 1, '#e3b341');
  } else if (tunic) {
    rows(legsFrom, 40, 7, 11, BOTTOM); rows(legsFrom, 40, 12, 16, BOTTOM); rows(legsFrom, 40, 11, 12, '#000000', 0.3);
  } else {
    rows(legsFrom, 40, 8, 10, SKIN); rows(legsFrom, 40, 13, 15, SKIN);
  }
  // Обувь: подошва, носок, шнурки.
  rows(41, 43, 6, 11, 'var(--shoes)'); rows(41, 43, 12, 17, 'var(--shoes)');
  rows(43, 43, 6, 17, '#000000', 0.35);
  if (!back) { rows(41, 41, 7, 8, '#ffffff', 0.25); rows(41, 41, 13, 14, '#ffffff', 0.25); px(9, 41, 1, 1, '#ffffff', 0.5); px(15, 41, 1, 1, '#ffffff', 0.5); }

  // Головные уборы и аксессуары.
  if (look.acc === 'cap') { rows(-1, 3, 6, 17, '#da3633'); rows(3, 3, 6, 17, '#8e1519'); if (back) rows(3, 4, 4, 9, '#b62324'); else rows(4, 5, 14, 20, '#b62324'); if (!back) px(11, 0, 2, 2, '#f0f6fc'); }
  if (look.acc === 'ushanka') { rows(-2, 3, 5, 18, '#8b6b4a'); rows(3, 5, 5, 18, '#a3825e'); rows(5, 13, 4, 6, '#a3825e'); rows(5, 13, 17, 19, '#a3825e'); rows(-1, -1, 7, 11, '#ffffff', 0.15); }
  if (look.acc === 'phones' || tool === 'mic') { rows(0, 0, 6, 17, '#6e7681'); rows(1, 7, 5, 5, '#6e7681'); rows(1, 7, 18, 18, '#6e7681'); rows(8, 12, 3, 6, '#484f58'); rows(8, 12, 17, 20, '#484f58'); rows(9, 9, 4, 5, '#8b949e'); rows(9, 9, 18, 19, '#8b949e'); }
  if (look.acc === 'scarf') { rows(16, 18, 7, 16, '#da3633'); rows(17, 17, 7, 16, '#f0f6fc', 0.6); if (!back) { rows(19, 25, 13, 15, '#da3633'); rows(26, 26, 13, 15, '#f0f6fc'); } }
  if (look.acc === 'bow') { rows(0, 2, 13, 14, '#f778ba'); rows(0, 2, 16, 17, '#f778ba'); rows(1, 1, 15, 15, '#db61a2'); }
  if (look.acc === 'glasses' && !back) { rows(8, 9, 8, 8, '#30363d'); rows(8, 9, 11, 11, '#30363d'); rows(8, 8, 11, 12, '#30363d'); rows(8, 9, 15, 15, '#30363d'); rows(8, 9, 9, 10, '#79c0ff', 0.45); rows(8, 9, 13, 14, '#79c0ff', 0.45); }

  // Инструменты.
  if (tool === 'camHold') { rows(24, 28, rx, rx + 5, '#161b22'); rows(23, 23, rx + 1, rx + 2, '#30363d'); rows(25, 27, rx + 6, rx + 6, '#58a6ff'); px(rx + 1, 25, 1, 1, '#f85149'); }
  if (tool === 'camBack') { rows(3, 6, 6, 17, '#161b22'); rows(2, 2, 8, 10, '#30363d'); }
  if (tool === 'phone' && !back) { rows(26, 29, rx + 1, rx + 2, '#c9d1d9'); add(rect(rx + 1.3, 26.4, 1.4, 2.6, '#79c0ff', { class: 'stphone' })); }
  if (tool === 'clapper') { rows(23, 27, rx + 1, rx + 6, '#f0f6fc'); rows(22, 22, rx + 1, rx + 6, '#1b1f24'); for (let x = rx + 1; x <= rx + 6; x += 2) add(rect(x, 22, 1, 1, '#f0f6fc', { class: 'stclap' })); }
  if (tool === 'board') { rows(22, 29, rx + 1, rx + 5, '#a0703c'); rows(23, 28, rx + 2, rx + 4, '#f0f6fc'); for (const y of [24, 26]) rows(y, y, rx + 2, rx + 4, '#8b949e'); }
  if (tool === 'mic') { rows(22, 25, rx + 1, rx + 2, '#30363d'); rows(26, 30, rx + 1, rx + 1, '#8b949e'); }
  return g;
}

/** CSS-переменные цвета персонажа. */
function paint(node, look) {
  node.style.setProperty('--skin', look.skin);
  node.style.setProperty('--hair', look.hairColor);
  node.style.setProperty('--eyes', look.eyes);
  node.style.setProperty('--top', look.topColor);
  node.style.setProperty('--bottom', look.bottomColor);
  node.style.setProperty('--shoes', look.shoes);
}

/** Персонаж крупно — для конструктора. */
export function avatarSvg(look, role = '') {
  const tool = { photo: 'camHold', smm: 'phone', director: 'clapper', producer: 'board', sound: 'mic' }[role] ?? '';
  const svg = el('svg', { viewBox: '-20 -50 40 54', class: 'stavatar', 'aria-hidden': 'true' });
  const body = el('g', { class: 'stbob' }, [figure(look, { pose: role === 'mua' ? 'right' : 'down', tool: role === 'mua' ? 'brush' : tool })]);
  paint(body, look);
  svg.append(el('ellipse', { cx: 0, cy: 0, rx: 12, ry: 2.4, fill: '#000000', opacity: 0.45 }), body);
  return svg;
}

/** Поза и инструмент — по роли и месту. */
function workPose(role, at, idle) {
  if (at === 'bench') return idle === 'sleep' ? { pose: 'down', sleep: true } : { pose: 'down', tool: 'phone', glow: true };
  if (at === 'pc') return { pose: 'down', typing: true };
  switch (role) {
    case 'photo': return at === 'camera' || at === 'cyc' ? { pose: 'up', tool: 'camBack', flash: true } : { pose: 'down', tool: 'camHold' };
    case 'light': return at === 'light' ? { pose: 'right' } : { pose: 'down' };
    case 'sound': return { pose: 'down', tool: 'mic' };
    case 'smm': return { pose: 'down', tool: 'phone' };
    case 'director': return at === 'panel' ? { pose: 'right' } : { pose: 'down', tool: 'clapper' };
    case 'mua': return at === 'mirror' ? { pose: 'right', tool: 'brush' } : { pose: 'down' };
    case 'producer': return { pose: 'down', tool: 'board' };
    default: return { pose: 'down' };
  }
}

/**
 * Сцена студии. cast — результат placeCast с look и role; selected — имя выбранного.
 * onPick(имя) — нажатие на персонажа. Возвращает svg; viewBox меняет вызывающий (приближение).
 */
export function studioScene({ group, cast, selected = '', onPick = () => {}, labels = {} }) {
  const have = owned(group);
  const level = studioLevel(group);
  const svg = el('svg', { viewBox: '0 0 480 270', class: 'stscene', role: 'group' });
  const defs = el('defs');
  const gradient = (id, type, stops, attrs = {}) => {
    const node = el(type, { id, ...attrs });
    for (const [offset, color, opacity = 1] of stops) node.append(el('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }));
    defs.append(node);
  };
  gradient('st-sky', 'radialGradient', [[0, '#121a26'], [1, '#05070a']], { cx: 0.5, cy: 0.3, r: 0.8 });
  gradient('st-cyc', 'linearGradient', [[0, '#ffffff'], [1, '#cdd5dd']], { x1: 0, y1: 0, x2: 1, y2: 1 });
  gradient('st-cycwall', 'linearGradient', [[0, '#dfe5ea'], [1, '#fbfcfd']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient('st-shade', 'linearGradient', [[0, '#000000', 0.45], [0.7, '#000000', 0]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient('st-win', 'linearGradient', [[0, '#050b18'], [1, '#16325a']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient('st-warm', 'radialGradient', [[0, '#ffe6a8', 0.55], [0.5, '#ffd27a', 0.18], [1, '#ffd27a', 0]]);
  gradient('st-cool', 'radialGradient', [[0, '#7cc4ff', 0.5], [0.55, '#3b8eea', 0.15], [1, '#3b8eea', 0]]);
  gradient('st-pink', 'radialGradient', [[0, '#ff7bd0', 0.45], [1, '#ff7bd0', 0]]);
  gradient('st-vig', 'radialGradient', [[0.6, '#000000', 0], [1, '#000000', 0.6]], { cx: 0.5, cy: 0.48, r: 0.72 });
  svg.append(defs, rect(-200, -200, 880, 670, 'url(#st-sky)'));

  // Стены, пол.
  svg.append(el('polygon', { points: pts([[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]]), fill: '#222934' }), el('polygon', { points: pts([[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]]), fill: '#1a2029' }));
  for (let x = 2; x < W; x += 2) { const [x1, y1] = P(x, 0, 0.25); const [x2, y2] = P(x, 0, H); svg.append(el('line', { x1, y1, x2, y2, class: 'stpanel' })); }
  for (let y = 2; y < D; y += 2) { const [x1, y1] = P(0, y, 0.25); const [x2, y2] = P(0, y, H); svg.append(el('line', { x1, y1, x2, y2, class: 'stpanel' })); }
  svg.append(el('polygon', { points: pts([[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]]), fill: 'url(#st-shade)' }), el('polygon', { points: pts([[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]]), fill: 'url(#st-shade)' }));
  svg.append(el('polygon', { points: pts([[-0.35, -0.35, H], [W, -0.35, H], [W, 0, H], [0, 0, H]]), fill: '#3a424d' }), el('polygon', { points: pts([[-0.35, -0.35, H], [0, 0, H], [0, D, H], [-0.35, D, H]]), fill: '#323943' }));
  const floorQ = (x0, x1, y0, y1) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
  const inZone = (x, y, x0, x1, y0, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;
  const floor = el('g');
  for (let x = 0; x < W; x += 1) for (let y = 0; y < D; y += 1) {
    const odd = (x + y) % 2;
    let fill = odd ? '#2c323b' : '#272c34';
    if (inZone(x, y, 0, 10, 11, D)) fill = (y % 2 ? (x % 3 === 0 ? '#5e4733' : '#58432f') : (x % 3 === 1 ? '#644c36' : '#5b4531'));
    else if (have.has('sound') && inZone(x, y, 18, W, 0, 5)) fill = odd ? '#2f2545' : '#2b2240';
    else if (have.has('pc') && inZone(x, y, 20, W, 7, 15)) fill = odd ? '#253041' : '#222b3a';
    floor.append(el('polygon', { points: pts(floorQ(x, x + 1, y, y + 1)), fill }));
  }
  svg.append(floor);

  // Предметы: сортируются по глубине. Стулья рисуются поверх людей (fronts).
  const items = [];
  const fronts = [];
  // Тень прямо под основанием, чуть шире него: предмет стоит на полу, а не парит.
  const shadow = (x0, x1, y0, y1) => items.push({ key: -5, node: el('polygon', { points: pts([[x0 - 0.12, y0 - 0.12, 0], [x1 + 0.25, y0 - 0.12, 0], [x1 + 0.25, y1 + 0.25, 0], [x0 - 0.12, y1 + 0.25, 0]]), fill: '#000000', opacity: 0.32 }) });
  const boxNode = (x0, x1, y0, y1, z0, z1, cTop, cLeft, cRight) => el('g', {}, [
    el('polygon', { points: pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]), fill: cLeft }),
    el('polygon', { points: pts([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]), fill: cRight }),
    el('polygon', { points: pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]), fill: cTop, class: sttopEdge }),
  ]);
  const box = (x0, x1, y0, y1, z0, z1, cTop, cLeft, cRight) => {
    if (z0 === 0 && z1 > 0.3) shadow(x0, x1, y0, y1);
    items.push({ key: x1 + y1 - 0.01, node: boxNode(x0, x1, y0, y1, z0, z1, cTop, cLeft, cRight) });
  };
  const front = (...args) => fronts.push(boxNode(...args));
  const quad = (list, fill, key, extra = {}) => items.push({ key, node: el('polygon', { points: pts(list), fill, ...extra }) });
  const dot = (x, y, z, r, fill, key, extra = {}) => { const [cx, cy] = P(x, y, z); items.push({ key, node: el('circle', { cx: f(cx), cy: f(cy), r, fill, ...extra }) }); };
  const glow = (x, y, z, rx, fill, key = -4, cls = '') => { const [cx, cy] = P(x, y, z); items.push({ key, node: el('ellipse', { cx: f(cx), cy: f(cy), rx, ry: rx / 2, fill, class: `stglow ${cls}` }) }); };
  const line = (list, color, w, key) => items.push({ key, node: el('polyline', { points: pts(list), fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' }) });
  const onBack = (x0, x1, z0, z1) => [[x0, 0.05, z0], [x1, 0.05, z0], [x1, 0.05, z1], [x0, 0.05, z1]];
  const onLeft = (y0, y1, z0, z1) => [[0.05, y0, z0], [0.05, y1, z0], [0.05, y1, z1], [0.05, y0, z1]];

  quad(floorQ(0, W, 0, 0.6), '#000000', -6, { opacity: 0.35 });
  quad(floorQ(0, W, 0.6, 1.3), '#000000', -6, { opacity: 0.15 });
  quad(floorQ(0, 0.6, 0, D), '#000000', -6, { opacity: 0.35 });
  quad(floorQ(0.6, 1.3, 0, D), '#000000', -6, { opacity: 0.15 });
  quad([[0, 0.02, 0], [W, 0.02, 0], [W, 0.02, 0.25], [0, 0.02, 0.25]], '#12161c', -9);
  quad([[0.02, 0, 0], [0.02, D, 0], [0.02, D, 0.25], [0.02, 0, 0.25]], '#0f1318', -9);

  // Циклорама, фоны, предмет съёмки.
  quad(onBack(3, 12, 0.25, 4.6), 'url(#st-cycwall)', -10);
  quad(floorQ(3, 12, 0, 4.5), 'url(#st-cyc)', -7);
  box(1.0, 1.4, 0.2, 0.6, 0, 4.4, '#e3b341', '#d29922', '#9e6a03');
  box(1.6, 2.0, 0.2, 0.6, 0, 4.4, '#56d364', '#2ea043', '#1a7f37');
  box(2.2, 2.6, 0.2, 0.6, 0, 4.4, '#79c0ff', '#388bfd', '#1f6feb');
  box(6.6, 7.6, 1.6, 2.6, 0, 0.9, '#8a5d30', '#7a5230', '#5c3d22');
  box(6.85, 7.35, 1.85, 2.35, 0.9, 1.5, '#d49a5c', '#a0703c', '#7d5530');
  box(6.8, 7.4, 1.8, 2.4, 1.5, 1.6, '#e0a96a', '#b8844a', '#8a5d30');
  glow(6, 4, 0, 30, 'url(#st-warm)', -4.5);
  // Свет: лампа или софтбоксы, подвесной.
  if (have.has('softbox')) {
    for (const x of [2.0, 11.0]) {
      line([[x + 0.6, 6.6, 0], [x + 0.95, 6.55, 2.4]], '#8b949e', 0.5, x + 7);
      line([[x + 1.3, 6.9, 0], [x + 0.95, 6.55, 2.4]], '#8b949e', 0.5, x + 7.5);
      box(x, x + 1.9, 5.6, 6.6, 2.4, 3.6, '#484f58', '#ffffff', '#30363d');
    }
    quad([[3.9, 6.1, 3.0], [6, 2, 0], [9.5, 3.5, 0]], '#fff4d0', -3, { opacity: 0.08 });
  } else {
    // Лампа на штативе: три ножки до пола, тонкая стойка, отражатель.
    line([[2.7, 6.9, 0], [3.35, 6.35, 0.9]], '#8b949e', 0.5, 9.2);
    line([[3.9, 6.7, 0], [3.35, 6.35, 0.9]], '#8b949e', 0.5, 10.5);
    line([[3.3, 5.8, 0], [3.35, 6.35, 0.9]], '#8b949e', 0.5, 9);
    box(3.28, 3.42, 6.28, 6.42, 0.9, 2.6, '#8b949e', '#6e7681', '#6e7681');
    box(2.95, 3.75, 5.95, 6.75, 2.6, 3.0, '#ffe48a', '#d29922', '#b07d12');
  }
  if (have.has('spot')) {
    box(7.0, 8.6, 3.6, 4.4, 3.8, 4.2, '#484f58', '#ffffff', '#30363d');
    line([[7.8, 4.0, 4.2], [7.8, 4.0, 5]], '#6e7681', 0.4, 8.3);
    glow(7.6, 3.6, 0, 18, 'url(#st-warm)', -4.4);
  }
  // Камера на штативе.
  if (have.has('camera')) {
    line([[7.7, 7.7, 1.6], [7.1, 8.3, 0]], '#8b949e', 0.5, 15.9);
    line([[7.7, 7.7, 1.6], [8.4, 8.2, 0]], '#8b949e', 0.5, 16.2);
    line([[7.7, 7.7, 1.6], [7.9, 7.1, 0]], '#8b949e', 0.5, 15);
    box(7.2, 8.2, 7.2, 8.0, 1.6, 2.2, '#3d444d', '#161b22', '#21262d');
    box(6.9, 7.2, 7.4, 7.8, 1.75, 2.05, '#58a6ff', '#1f6feb', '#1f6feb');
    dot(8.1, 7.3, 2.25, 0.55, '#ff4d4d', 16, { class: 'sttally' });
    if (have.has('slider')) box(5.5, 10, 8.4, 8.7, 0, 0.2, '#8b949e', '#484f58', '#30363d');
  }
  // Звуковая комната.
  if (have.has('sound')) {
    box(17.6, 17.9, 0, 5.4, 0, 2.4, '#4a515b', '#2d333b', '#22272e');
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) quad(onBack(18.4 + i * 1.6, 19.8 + i * 1.6, 0.6 + j * 1.2, 1.6 + j * 1.2), (i + j) % 2 ? '#43356a' : '#30264a', -8);
    quad(onBack(20.4, 22.6, 4.1, 4.6), '#da3633', -7.9, { class: 'stflick' });
    glow(21.5, 0.4, 4.3, 10, 'url(#st-pink)', -7.8, 'stflick');
    box(21.2, 21.4, 2.6, 2.8, 0, 2.2, '#8b949e', '#6e7681', '#6e7681');
    box(21.0, 21.6, 2.4, 3.0, 2.2, 2.7, '#6e7681', '#30363d', '#21262d');
    box(19.0, 23.5, 3.8, 4.8, 0, 1.2, '#5c4630', '#4a3826', '#3a2c1e');
  }
  // Окно: зимняя ночь и северное сияние.
  quad(onBack(13.5, 16.5, 1.4, 4.0), '#3a424d', -8);
  quad(onBack(13.7, 16.3, 1.6, 3.8), 'url(#st-win)', -7.9);
  quad([[13.7, 0.06, 3.0], [14.5, 0.06, 3.5], [15.4, 0.06, 2.9], [16.3, 0.06, 3.4], [16.3, 0.06, 2.8], [15.4, 0.06, 2.4], [14.5, 0.06, 2.9], [13.7, 0.06, 2.5]], '#3fdc8a', -7.8, { class: 'staurora' });
  for (const [sx, sz] of [[13.9, 3.7], [14.9, 3.65], [15.9, 3.75], [14.3, 3.3]]) dot(sx, 0.07, sz, 0.3, '#ffffff', -7.7);
  quad([[13.7, 0.07, 1.6], [16.3, 0.07, 1.6], [16.3, 0.07, 2.0], [15.6, 0.07, 2.0], [15.4, 0.07, 2.2], [14.6, 0.07, 2.2], [14.4, 0.07, 1.9], [13.7, 0.07, 1.9]], '#c9d6e3', -7.7);
  glow(15, 1.4, 0, 16, 'url(#st-cool)', -4.6);
  // Монтажная.
  if (have.has('pc')) {
    for (const y of [8, 11]) {
      box(21, 25, y, y + 1.6, 0, 1.25, '#8a6a43', '#6e5236', '#5c4630');
      box(22, 24, y + 0.2, y + 0.4, 1.25, 2.3, '#30363d', '#21262d', '#21262d');
      quad([[22.1, y + 0.41, 1.4], [23.9, y + 0.41, 1.4], [23.9, y + 0.41, 2.2], [22.1, y + 0.41, 2.2]], '#3b8eea', y + 0.45, { class: 'stflick' });
      glow(23, y + 1.4, 0, 14, 'url(#st-cool)', -4, 'stflick');
      box(21.6, 22.6, y + 1.9, y + 2.9, 0, 0.7, '#3d444d', '#21262d', '#161b22');
      front(21.6, 22.6, y + 2.75, y + 2.95, 0.7, 1.5, '#4a515b', '#2d333b', '#21262d');
    }
  }
  // Гримёрка.
  if (have.has('mirror')) {
    quad(onLeft(1.5, 6.5, 1.4, 4.2), '#3a424d', -8);
    quad(onLeft(1.8, 6.2, 1.6, 4.0), '#b8cde0', -7.9, { opacity: 0.9 });
    for (let y = 1.9; y <= 6.2; y += 0.85) { dot(0.1, y, 4.1, 0.75, '#ffe48a', -7.8); dot(0.1, y, 1.5, 0.75, '#ffe48a', -7.8); }
    glow(1.6, 4, 0, 16, 'url(#st-warm)');
    box(0, 1.3, 1.5, 6.5, 0, 1.3, '#8a6a43', '#6e5236', '#5c4630');
  }
  // Доска заказов и интерактивная панель.
  quad(onLeft(7.5, 10.5, 1.6, 3.8), '#5c4630', -8);
  quad(onLeft(7.7, 10.3, 1.8, 3.6), '#9a7650', -7.9);
  quad(onLeft(7.9, 8.8, 2.6, 3.4), '#f2cc60', -7.8);
  quad(onLeft(9.1, 10.0, 2.7, 3.4), '#79c0ff', -7.8);
  quad(onLeft(8.1, 9.0, 1.9, 2.5), '#56d364', -7.8);
  quad(onLeft(12, 16, 1.2, 4.0), '#3a424d', -8);
  quad(onLeft(12.2, 15.8, 1.4, 3.8), '#0d1117', -7.9);
  quad(onLeft(12.5, 14.0, 2.9, 3.5), '#1f6feb', -7.8);
  quad(onLeft(14.2, 15.5, 2.9, 3.5), '#2ea043', -7.8);
  quad(onLeft(12.5, 13.6, 1.7, 2.6), '#bb8009', -7.8);
  quad(onLeft(13.8, 15.5, 1.7, 2.6), '#8957e5', -7.8);
  glow(1.4, 14, 0, 18, 'url(#st-cool)');
  // Парты со стульями.
  for (const [x, y] of [[3, 12], [3, 15], [6.5, 12], [6.5, 15]]) {
    box(x, x + 2.4, y, y + 1.2, 0, 1.2, '#b07d4a', '#7a5230', '#5c3d22');
    box(x + 0.3, x + 1.1, y + 0.2, y + 0.8, 1.2, 1.28, '#f0f6fc', '#c9d1d9', '#8b949e');
    box(x + 0.7, x + 1.7, y + 1.5, y + 2.4, 0, 0.7, '#3d444d', '#21262d', '#161b22');
    front(x + 0.7, x + 1.7, y + 2.25, y + 2.45, 0.7, 1.5, '#4a515b', '#2d333b', '#21262d');
  }
  // Скамейка ожидания.
  box(12.6, 17.4, 8.2, 8.45, 0.9, 1.9, '#6e5236', '#5c4630', '#4a3826');
  box(12.6, 17.4, 8.2, 9.0, 0.75, 0.95, '#8a6a43', '#6e5236', '#5c4630');
  box(12.8, 13.1, 8.6, 8.9, 0, 0.75, '#30363d', '#21262d', '#161b22');
  box(16.9, 17.2, 8.6, 8.9, 0, 0.75, '#30363d', '#21262d', '#161b22');
  // Зона отдыха, вывеска, растение.
  if (have.has('lounge')) {
    quad(floorQ(12.5, 18, 12.8, 17.4), '#6e2b4a', -4);
    box(13, 17, 15.5, 16.8, 0, 0.8, '#a371f7', '#7c4dcf', '#5a34a0');
    front(13, 17, 16.4, 16.8, 0.8, 1.8, '#b98cff', '#8957e5', '#6e40c9');
    box(13.5, 16.5, 13.6, 14.6, 0, 0.6, '#3d444d', '#21262d', '#161b22');
    box(18.2, 18.8, 15.8, 16.4, 0, 1.8, '#e6edf3', '#a8b3bd', '#8b949e');
    box(18.25, 18.75, 15.85, 16.35, 1.8, 2.3, '#9fd2ff', '#58a6ff', '#388bfd');
    glow(19.6, 13.4, 0, 16, 'url(#st-warm)');
  }
  if (have.has('plant')) {
    box(11.5, 12.3, 16.2, 17.0, 0, 0.7, '#8a5d30', '#6e4a26', '#4a3018');
    box(11.3, 12.5, 16.0, 17.2, 0.7, 2.0, '#56d364', '#2ea043', '#1a7f37');
    box(11.6, 12.2, 16.3, 16.9, 2.0, 2.7, '#7ee787', '#3fb950', '#238636');
  }

  // Персонажи.
  const people = el('g');
  const s = 0.375;
  cast.forEach((person, n) => {
    const [sx, sy, back, sit] = person.slot;
    const wp = workPose(person.role, person.at, person.idle);
    const [x, y0] = P(sx, sy, 0);
    const y = y0 + (sit ? 3.5 : 0);
    const holder = el('g', { class: 'stperson', 'data-person': person.name, tabindex: 0, role: 'button', 'aria-label': labels.person?.(person) ?? person.name });
    holder.style.transform = `translate(${f(x)}px, ${f(y)}px)`;
    holder.addEventListener('click', () => onPick(person.name));
    holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(person.name); } });
    holder.append(el('ellipse', { cx: 0, cy: 0, rx: 5.2, ry: 2.3, fill: '#000000', opacity: 0.42 }));
    if (selected === person.name) holder.append(el('ellipse', { cx: 0, cy: 0, rx: 7, ry: 3.2, fill: 'none', class: 'string' }));
    const scale = el('g', { transform: `scale(${s})` });
    const bob = el('g', { class: 'stbob' }, [figure(person.look, { back: Boolean(back), pose: wp.pose, tool: wp.tool, typing: wp.typing, sleep: wp.sleep })]);
    bob.style.animationDelay = `-${(n * 0.43).toFixed(2)}s`;
    paint(scale, person.look);
    scale.append(bob);
    holder.append(scale);
    if (wp.glow) holder.append(el('ellipse', { cx: 2, cy: -12, rx: 5, ry: 4, fill: 'url(#st-cool)', class: 'stglow stphone' }));
    if (wp.flash) {
      const [fx, fy] = P(7.2, 2.2, 1.6);
      holder.append(el('circle', { cx: f(fx - x), cy: f(fy - y), r: 3.5, fill: '#ffffff', class: 'stglow stflash' }));
      glow(7.2, 2.2, 0, 22, 'url(#st-cool)', 6, 'stflash');
    }
    if (wp.sleep) {
      for (const [i, [zx, zy, char]] of [[4, -18, 'z'], [6, -21, 'z'], [8, -24, 'Z']].entries()) {
        const z = el('text', { x: zx, y: zy, class: 'stzzz', text: char });
        z.style.animationDelay = `-${i}s`;
        holder.append(z);
      }
    }
    holder.append(el('rect', { x: -6, y: -19, width: 12, height: 21, fill: '#000000', opacity: 0 }));
    if (selected === person.name) holder.append(el('polygon', { points: '-2.2,-20.5 2.2,-20.5 0,-18', class: 'stmark' }));
    people.append(holder);
  });

  items.sort((a, b) => a.key - b.key);
  for (const item of items) svg.append(item.node);
  svg.append(people);
  for (const node of fronts) svg.append(node);
  if (have.has('neon')) {
    const [nx, ny] = P(4.2, 0.05, 4.95);
    svg.append(el('text', { x: f(nx), y: f(ny), transform: `rotate(26.57 ${f(nx)} ${f(ny)})`, class: 'stneon', text: `${group.name} STUDIO` }));
  }
  const zones = [
    [labels.zone?.('cyc') ?? 'cyc', 3, 12, 0, 6, ''], [labels.zone?.('sound') ?? 'sound', 17.9, W, 0, 5.4, 'sound'], [labels.zone?.('pc') ?? 'pc', 20.4, W, 7, 14.4, 'pc'],
    [labels.zone?.('mirror') ?? 'mirror', 0, 3.2, 1, 7, 'mirror'], [labels.zone?.('desk') ?? 'desk', 0, 10, 11, D, ''], [labels.zone?.('bench') ?? 'bench', 12.2, 19, 7.8, 10.6, ''],
  ];
  const zoneLayer = el('g', { class: 'stzones' });
  for (const [name, x0, x1, , y1, need] of zones) {
    if (need && !have.has(need)) continue;
    const [x, y] = P((x0 + x1) / 2, y1 - 0.4, 0);
    zoneLayer.append(el('text', { x: f(x), y: f(y), transform: `rotate(26.57 ${f(x)} ${f(y)})`, text: name }));
  }
  svg.append(zoneLayer, rect(-200, -200, 880, 670, 'url(#st-vig)', { class: 'stnohit' }));
  svg.dataset.level = String(level);
  return svg;
}
const sttopEdge = 'sttop';

/** Где на сцене стоит персонаж (для приближения к нему). */
export function personPoint(slot) {
  const [x, y] = P(slot[0], slot[1], 0);
  return { x, y: y - 14 };
}
