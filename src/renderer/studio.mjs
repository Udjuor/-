// Студия группы: вид сверху под углом, как поле в стратегии. Персонажи — студенты группы:
// внешность и роль выбирают сами, а работают над реальными задачами — работами из заданий и мероприятий.
// Без задачи персонаж ждёт на скамейке: сидит в телефоне или спит. Гонорар — сумма баллов грейда группы,
// его тратят на расширение студии и оборудование. Атмосфера — посещаемость группы (бывшее здоровье питомца).
import { groupMembers, isHeld, nameKey, rollCall, workDone, workStatus, worksOf } from './logic.mjs';

/* Внешность */

export const LOOK_OPTIONS = {
  skin: ['#f5d3b3', '#f0c8a0', '#e8b98f', '#d9a27a', '#c8956d'],
  hair: ['short', 'spiky', 'bob', 'long', 'tail', 'bun'],
  hairColor: ['#0f0b08', '#1b1410', '#5a3a22', '#8b4a2b', '#c9a36b', '#6e7681', '#b37bff'],
  eyes: ['#3b2414', '#0f0b08', '#4a6a8a', '#3a7a4a'],
  top: ['tee', 'hood', 'shirt', 'sweater'],
  topColor: ['#a371f7', '#388bfd', '#3fb950', '#e3b341', '#f778ba', '#f0883e', '#30363d', '#e6edf3'],
  bottom: ['pants', 'skirt'],
  bottomColor: ['#30363d', '#1f3b63', '#5c4630', '#6e2b4a'],
  shoes: ['#f0f6fc', '#1b1f24', '#da3633'],
  acc: ['none', 'glasses', 'cap', 'phones', 'ushanka', 'scarf', 'badge'],
};

/** Подписи вариантов: [поле, значение, название]. Цвета подписаны для экранного диктора. */
export const LOOK_LABELS = [
  ['skin', '#f5d3b3', 'Очень светлая'], ['skin', '#f0c8a0', 'Светлая'], ['skin', '#e8b98f', 'Средняя'], ['skin', '#d9a27a', 'Смуглая'], ['skin', '#c8956d', 'Тёмная'],
  ['hair', 'short', 'Короткая'], ['hair', 'spiky', 'Ёжик'], ['hair', 'bob', 'Каре'], ['hair', 'long', 'Длинная'], ['hair', 'tail', 'Хвост'], ['hair', 'bun', 'Пучок'],
  ['hairColor', '#0f0b08', 'Чёрные'], ['hairColor', '#1b1410', 'Тёмные'], ['hairColor', '#5a3a22', 'Каштановые'], ['hairColor', '#8b4a2b', 'Рыжие'], ['hairColor', '#c9a36b', 'Русые'], ['hairColor', '#6e7681', 'Пепельные'], ['hairColor', '#b37bff', 'Фиолетовые'],
  ['eyes', '#3b2414', 'Карие'], ['eyes', '#0f0b08', 'Чёрные'], ['eyes', '#4a6a8a', 'Серые'], ['eyes', '#3a7a4a', 'Зелёные'],
  ['top', 'tee', 'Футболка'], ['top', 'hood', 'Худи'], ['top', 'shirt', 'Рубашка'], ['top', 'sweater', 'Свитер с орнаментом'],
  ['topColor', '#a371f7', 'Фиолетовый'], ['topColor', '#388bfd', 'Синий'], ['topColor', '#3fb950', 'Зелёный'], ['topColor', '#e3b341', 'Жёлтый'], ['topColor', '#f778ba', 'Розовый'], ['topColor', '#f0883e', 'Оранжевый'], ['topColor', '#30363d', 'Чёрный'], ['topColor', '#e6edf3', 'Белый'],
  ['bottom', 'pants', 'Брюки'], ['bottom', 'skirt', 'Юбка'],
  ['bottomColor', '#30363d', 'Графит'], ['bottomColor', '#1f3b63', 'Джинс'], ['bottomColor', '#5c4630', 'Коричневый'], ['bottomColor', '#6e2b4a', 'Бордо'],
  ['shoes', '#f0f6fc', 'Белые кеды'], ['shoes', '#1b1f24', 'Чёрные ботинки'], ['shoes', '#da3633', 'Красные кеды'],
  ['acc', 'none', 'Нет'], ['acc', 'glasses', 'Очки'], ['acc', 'cap', 'Кепка'], ['acc', 'phones', 'Наушники'], ['acc', 'ushanka', 'Ушанка'], ['acc', 'scarf', 'Шарф'], ['acc', 'badge', 'Бейдж студии'],
];
export const lookLabel = (field, value) => LOOK_LABELS.find(([f, v]) => f === field && v === value)?.[2] ?? value;

/** Разделы конструктора: [id, название, поля]. */
export const LOOK_TABS = [
  ['face', 'Лицо и волосы', [['skin', 'Кожа'], ['hair', 'Причёска'], ['hairColor', 'Цвет волос'], ['eyes', 'Глаза']]],
  ['clothes', 'Одежда', [['top', 'Верх'], ['topColor', 'Цвет верха'], ['bottom', 'Низ'], ['bottomColor', 'Цвет низа'], ['shoes', 'Обувь']]],
  ['extra', 'Аксессуары', [['acc', 'Аксессуар']]],
];

const hash = (text) => {
  let value = 2166136261;
  for (const char of String(text)) value = Math.imul(value ^ char.codePointAt(0), 16777619) >>> 0;
  return value;
};

/** Внешность по умолчанию — от имени: у каждого своя, пока студент не собрал персонажа сам. */
export function defaultLook(name) {
  return Object.fromEntries(Object.entries(LOOK_OPTIONS).map(([field, options]) => {
    const pool = field === 'acc' ? ['none', 'none', 'none', ...options] : options;
    return [field, pool[hash(`${nameKey(name)}:${field}`) % pool.length]];
  }));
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
for (let row = 0; row < 4; row += 1) for (let col = 0; col < 6; col += 1) STATIONS.bench.slots.push([12.4 + col * 1.25, 10.6 + row * 1.1, 0, 0]);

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

/** Тело персонажа в своих координатах: 16×30 точек, ноги в (8, 30). */
function figure(look, { back = false, pose = 'down', tool = '', typing = false, sleep = false } = {}) {
  const g = el('g', { transform: 'translate(-8 -30)', class: 'stpix' });
  const hair = 'var(--hair)';
  const top = 'var(--top)';
  const skin = 'var(--skin)';
  const add = (...nodes) => g.append(...nodes);
  add(rect(2, 0, 12, 13, '#05070a', { opacity: 0.75 }), rect(1, 12, 14, 11, '#05070a', { opacity: 0.75 }), rect(3, 22, 10, 8, '#05070a', { opacity: 0.75 }));
  const hs = look.hair;
  if (!back) {
    if (hs === 'long') add(rect(3, 5, 2, 11, hair), rect(11, 5, 2, 11, hair));
    if (hs === 'bob') add(rect(3, 5, 2, 7, hair), rect(11, 5, 2, 7, hair));
    if (hs === 'tail') add(rect(12, 4, 2, 9, hair));
    add(rect(4, 4, 8, 8, skin), rect(11, 5, 1, 7, '#000000', { opacity: 0.14 }), rect(3, 7, 1, 2, skin), rect(12, 7, 1, 2, skin));
    if (hs === 'spiky') add(rect(4, 0, 1, 1, hair), rect(6, 0, 1, 1, hair), rect(8, 0, 1, 1, hair), rect(10, 0, 1, 1, hair), rect(3, 1, 10, 3, hair));
    else add(rect(4, 1, 8, 1, hair), rect(3, 2, 10, 3, hair), rect(4, 4, 8, 1, hair), rect(4, 5, 2, 1, hair), rect(10, 5, 2, 1, hair));
    if (hs === 'bun') add(rect(6, -1, 4, 2, hair));
    add(rect(5, 2, 3, 1, '#ffffff', { opacity: 0.22 }), rect(5, 6, 2, 1, hair, { opacity: 0.85 }), rect(9, 6, 2, 1, hair, { opacity: 0.85 }));
    add(rect(5, 7, 2, 2, '#ffffff'), rect(6, 7, 1, 2, 'var(--eyes)'), rect(9, 7, 2, 2, '#ffffff'), rect(9, 7, 1, 2, 'var(--eyes)'));
    add(el('g', { class: sleep ? 'stlid stasleep' : 'stlid stblink' }, [rect(5, 7, 2, 2, skin), rect(9, 7, 2, 2, skin)]));
    add(rect(5, 9, 1, 1, '#f08a8a', { opacity: 0.5 }), rect(10, 9, 1, 1, '#f08a8a', { opacity: 0.5 }), rect(7, 10, 2, 1, '#9a4b3c'), rect(7, 12, 2, 1, skin));
    if (look.top === 'hood') add(rect(3, 11, 10, 2, top), rect(3, 11, 10, 2, '#000000', { opacity: 0.25 }));
    add(rect(4, 13, 8, 9, top), rect(5, 13, 2, 8, '#ffffff', { opacity: 0.13 }), rect(10, 13, 2, 9, '#000000', { opacity: 0.22 }));
    if (look.top === 'hood') add(rect(5, 18, 6, 2, '#000000', { opacity: 0.2 }), rect(6, 13, 1, 3, '#f0f6fc'), rect(9, 13, 1, 3, '#f0f6fc'));
    if (look.top === 'shirt') add(rect(5, 13, 2, 1, '#f0f6fc'), rect(9, 13, 2, 1, '#f0f6fc'), rect(8, 14, 1, 8, '#f0f6fc', { opacity: 0.5 }));
    if (look.top === 'sweater') add(rect(4, 16, 8, 2, '#f0f6fc'), rect(4, 16, 1, 1, '#da3633'), rect(6, 17, 1, 1, '#da3633'), rect(8, 16, 1, 1, '#da3633'), rect(10, 17, 1, 1, '#da3633'));
    if (look.acc === 'glasses') add(rect(4, 7, 3, 2, '#79c0ff', { opacity: 0.75 }), rect(9, 7, 3, 2, '#79c0ff', { opacity: 0.75 }), rect(7, 7, 2, 1, '#30363d'));
    if (look.acc === 'badge') add(rect(9, 15, 2, 3, '#f0f6fc'), rect(9, 15, 2, 1, '#1f6feb'));
  } else {
    add(rect(3, 1, 10, 11, hair));
    if (hs === 'spiky') add(rect(4, 0, 1, 1, hair), rect(6, 0, 1, 1, hair), rect(8, 0, 1, 1, hair), rect(10, 0, 1, 1, hair));
    if (hs === 'bun') add(rect(6, -1, 4, 2, hair));
    add(rect(5, 2, 4, 1, '#ffffff', { opacity: 0.2 }), rect(10, 3, 2, 8, '#000000', { opacity: 0.14 }), rect(2, 7, 1, 2, skin), rect(13, 7, 1, 2, skin), rect(7, 12, 2, 1, skin));
    add(rect(4, 13, 8, 9, top), rect(4, 13, 2, 9, '#000000', { opacity: 0.2 }), rect(9, 13, 2, 8, '#ffffff', { opacity: 0.12 }));
    if (look.top === 'hood') add(rect(4, 12, 8, 4, top), rect(4, 12, 8, 4, '#000000', { opacity: 0.25 }));
    if (look.top === 'sweater') add(rect(4, 16, 8, 2, '#f0f6fc'), rect(5, 16, 1, 1, '#da3633'), rect(7, 17, 1, 1, '#da3633'), rect(9, 16, 1, 1, '#da3633'));
    if (hs === 'long') add(rect(4, 12, 8, 4, hair));
    if (hs === 'bob') add(rect(3, 11, 10, 2, hair));
    if (hs === 'tail') add(rect(7, 11, 2, 5, hair));
  }
  if (pose === 'up') add(rect(2, 7, 2, 7, top), rect(12, 7, 2, 7, top), rect(12, 7, 2, 7, '#000000', { opacity: 0.2 }), rect(2, 6, 2, 1, skin), rect(12, 6, 2, 1, skin));
  else if (pose === 'right') {
    add(rect(2, 13, 2, 7, top), rect(2, 20, 2, 1, skin));
    const arm = el('g', { class: 'stwave' }, [rect(12, 8, 2, 6, top), rect(12, 8, 2, 6, '#000000', { opacity: 0.2 }), rect(12, 7, 2, 1, skin)]);
    if (tool === 'brush') arm.append(rect(13, 3, 1, 4, '#a0703c'), rect(12.5, 2, 2, 1, '#f778ba'));
    add(arm);
  } else {
    add(rect(2, 13, 2, 7, top), rect(12, 13, 2, 7, top), rect(12, 13, 2, 7, '#000000', { opacity: 0.2 }), rect(2, 20, 2, 1, skin));
    add(el('g', { class: typing ? 'sttype' : '' }, [rect(12, 20, 2, 1, skin)]));
  }
  if (look.bottom === 'skirt') add(rect(3, 22, 10, 3, 'var(--bottom)'), rect(3, 24, 10, 1, '#000000', { opacity: 0.2 }), rect(5, 25, 2, 3, skin), rect(9, 25, 2, 3, skin));
  else add(rect(4, 22, 8, 6, 'var(--bottom)'), rect(7, 25, 2, 3, '#05070a', { opacity: 0.6 }), rect(10, 22, 2, 6, '#000000', { opacity: 0.2 }));
  add(rect(4, 22, 8, 1, '#1b1f24', { opacity: 0.7 }), rect(3, 28, 5, 2, 'var(--shoes)'), rect(8, 28, 5, 2, 'var(--shoes)'), rect(3, 29, 10, 1, '#000000', { opacity: 0.3 }));
  if (look.acc === 'cap') add(rect(3, 0, 10, 3, '#da3633'), rect(back ? 1 : 10, 2, 5, 1, '#b62324'));
  if (look.acc === 'ushanka') add(rect(2, -1, 12, 4, '#8b6b4a'), rect(2, 3, 2, 6, '#a3825e'), rect(12, 3, 2, 6, '#a3825e'));
  if (look.acc === 'phones' || tool === 'mic') add(rect(3, 0, 10, 1, '#6e7681'), rect(2, 6, 2, 3, '#484f58'), rect(12, 6, 2, 3, '#484f58'));
  if (look.acc === 'scarf') add(rect(4, 12, 8, 2, '#da3633'), rect(9, 14, 2, 5, '#da3633'));
  if (tool === 'camHold') add(rect(11, 17, 5, 3, '#161b22'), rect(15, 17.5, 1.5, 2, '#58a6ff'));
  if (tool === 'camBack') add(rect(2, 5, 12, 2, '#161b22'));
  if (tool === 'phone' && !back) add(rect(12.5, 18, 1.6, 2.6, '#c9d1d9'), rect(12.8, 18.3, 1, 2, '#79c0ff', { class: 'stphone' }));
  if (tool === 'clapper') add(rect(12, 16, 4, 3, '#f0f6fc'), rect(12, 15, 4, 1, '#1b1f24', { class: 'stclap' }));
  if (tool === 'board') add(rect(12, 16, 3, 4, '#a0703c'), rect(12.4, 16.5, 2.2, 3, '#f0f6fc'));
  if (tool === 'mic') add(rect(12.5, 16, 1.5, 2, '#30363d'), rect(13, 18, 0.6, 2, '#8b949e'));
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
  const svg = el('svg', { viewBox: '-14 -35 28 37', class: 'stavatar', 'aria-hidden': 'true' });
  const body = el('g', { class: 'stbob' }, [figure(look, { pose: role === 'mua' ? 'right' : 'down', tool: role === 'mua' ? 'brush' : tool })]);
  paint(body, look);
  svg.append(el('ellipse', { cx: 0, cy: 0, rx: 9, ry: 1.8, fill: '#000000', opacity: 0.45 }), body);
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
  const shadow = (x0, x1, y0, y1, h) => items.push({ key: -5, node: el('polygon', { points: pts([[x0 + 0.15, y0 + 0.15, 0], [x1 + 0.2 + h * 0.18, y0 + 0.15, 0], [x1 + 0.2 + h * 0.18, y1 + 0.2 + h * 0.18, 0], [x0 + 0.15, y1 + 0.2 + h * 0.18, 0]]), fill: '#000000', opacity: 0.28 }) });
  const boxNode = (x0, x1, y0, y1, z0, z1, cTop, cLeft, cRight) => el('g', {}, [
    el('polygon', { points: pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]), fill: cLeft }),
    el('polygon', { points: pts([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]), fill: cRight }),
    el('polygon', { points: pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]), fill: cTop, class: sttopEdge }),
  ]);
  const box = (x0, x1, y0, y1, z0, z1, cTop, cLeft, cRight) => {
    if (z0 === 0 && z1 > 0.3) shadow(x0, x1, y0, y1, z1);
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
    box(3.2, 3.5, 6.2, 6.5, 0, 2.6, '#8b949e', '#6e7681', '#6e7681');
    box(2.8, 3.9, 5.8, 6.9, 2.6, 3.1, '#ffe48a', '#d29922', '#b07d12');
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
      front(21.6, 22.6, y + 1.9, y + 2.9, 0, 0.7, '#3d444d', '#21262d', '#161b22');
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
    front(x + 0.7, x + 1.7, y + 1.5, y + 2.4, 0, 0.7, '#3d444d', '#21262d', '#161b22');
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
  const tags = el('g', { class: 'sttags' });
  const s = 0.55;
  cast.forEach((person, n) => {
    const [sx, sy, back, sit] = person.slot;
    const wp = workPose(person.role, person.at, person.idle);
    const [x, y0] = P(sx, sy, 0);
    const y = y0 + (sit ? 5 : 0);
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
    people.append(holder);
    // Подпись: имя, а у ждущих — чем заняты.
    const text = person.at === 'bench' ? (labels.idle?.(person) ?? person.name) : person.name;
    const late = person.task?.late;
    const width = text.length * 2.6 + 8;
    const tag = el('g', { class: `sttag${person.at === 'bench' ? ' idle' : ''}${late ? ' late' : ''}${selected === person.name ? ' selected' : ''}` });
    tag.style.transform = `translate(${f(x)}px, ${f(y - 30 * s - 2.5)}px)`;
    const pill = el('rect', { x: f(-width / 2), y: -6.4, width: f(width), height: 6.4, rx: 3.2, class: 'stpill' });
    pill.style.setProperty('--tag', person.look.topColor);
    tag.append(pill, el('circle', { cx: f(-width / 2 + 3.4), cy: -3.2, r: 1.1, class: 'stdot' }), el('text', { x: f(-width / 2 + 5.6), y: -1.7, text }));
    tags.append(tag);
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
  svg.append(zoneLayer, rect(-200, -200, 880, 670, 'url(#st-vig)', { class: 'stnohit' }), tags);
  svg.dataset.level = String(level);
  return svg;
}
const sttopEdge = 'sttop';

/** Где на сцене стоит персонаж (для приближения к нему). */
export function personPoint(slot) {
  const [x, y] = P(slot[0], slot[1], 0);
  return { x, y: y - 14 };
}
