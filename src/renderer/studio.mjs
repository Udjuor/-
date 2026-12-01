// Студия группы: вид сверху под углом, как поле в стратегии. Персонажи — студенты группы:
// внешность и роль выбирают сами, а работают над реальными задачами — работами из заданий и мероприятий.
// Без задачи персонаж ждёт на скамейке: сидит в телефоне или спит. Гонорар — сумма баллов грейда группы,
// его тратят на расширение студии и оборудование. Атмосфера — посещаемость группы (бывшее здоровье питомца).
import { groupMembers, hasRoles, isHeld, nameKey, roleOf, rollCall, workDone, workStatus, worksOf } from './logic.mjs';

/* Внешность */

export const LOOK_OPTIONS = {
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

/** Подписи вариантов: [поле, значение, название]. Цвета подписаны для экранного диктора. */
export const LOOK_LABELS = [
  ['body', 'm', 'Мужской'], ['body', 'f', 'Женский'],
  ['skin', '#fbe3cf', 'Фарфоровая'], ['skin', '#f5d3b3', 'Очень светлая'], ['skin', '#f0c8a0', 'Светлая'], ['skin', '#e8b98f', 'Средняя'], ['skin', '#e0b088', 'Тёплая'], ['skin', '#d9a27a', 'Смуглая'],
  ['skin', '#c8956d', 'Тёмная'], ['skin', '#b9805a', 'Бронзовая'], ['skin', '#a06a48', 'Карамельная'], ['skin', '#8a5a3c', 'Коричневая'], ['skin', '#6e4630', 'Очень тёмная'],
  ['hair', 'short', 'Короткая'], ['hair', 'spiky', 'Ёжик'], ['hair', 'bob', 'Каре'], ['hair', 'long', 'Длинная'], ['hair', 'tail', 'Хвост'], ['hair', 'bun', 'Пучок'], ['hair', 'braid', 'Коса'],
  ['hairColor', '#0f0b08', 'Чёрные'], ['hairColor', '#1b1410', 'Тёмные'], ['hairColor', '#5a3a22', 'Каштановые'], ['hairColor', '#8b4a2b', 'Рыжие'], ['hairColor', '#c9a36b', 'Русые'], ['hairColor', '#6e7681', 'Пепельные'], ['hairColor', '#b37bff', 'Фиолетовые'],
  ['top', 'tee', 'Футболка'], ['top', 'polo', 'Поло'], ['top', 'tank', 'Майка'], ['top', 'striped', 'Лонгслив в полоску'], ['top', 'hood', 'Худи'], ['top', 'shirt', 'Рубашка'], ['top', 'blouse', 'Блузка'],
  ['top', 'sweater', 'Свитер с орнаментом'], ['top', 'cardigan', 'Кардиган'], ['top', 'vest', 'Жилет с рубашкой'], ['top', 'jacket', 'Куртка'], ['top', 'coat', 'Пальто'], ['top', 'dress', 'Платье'], ['top', 'national', 'Якутский кафтан'],
  ['topColor', '#a371f7', 'Фиолетовый'], ['topColor', '#c4b5fd', 'Лавандовый'], ['topColor', '#388bfd', 'Синий'], ['topColor', '#79c0ff', 'Голубой'], ['topColor', '#2aa198', 'Бирюзовый'], ['topColor', '#3fb950', 'Зелёный'],
  ['topColor', '#a7f3d0', 'Мятный'], ['topColor', '#2d6a4f', 'Тёмно-зелёный'], ['topColor', '#e3b341', 'Жёлтый'], ['topColor', '#d2b48c', 'Бежевый'], ['topColor', '#f0883e', 'Оранжевый'], ['topColor', '#da3633', 'Красный'],
  ['topColor', '#7a1f3d', 'Бордовый'], ['topColor', '#f778ba', 'Розовый'], ['topColor', '#f9c6d3', 'Пудровый'], ['topColor', '#8b5a2b', 'Коричневый'], ['topColor', '#6e7681', 'Серый'], ['topColor', '#30363d', 'Чёрный'], ['topColor', '#e6edf3', 'Белый'],
  ['bottom', 'pants', 'Брюки'], ['bottom', 'jeans', 'Джинсы'], ['bottom', 'joggers', 'Джоггеры'], ['bottom', 'cargo', 'Карго'], ['bottom', 'leggings', 'Лосины'], ['bottom', 'shorts', 'Шорты'], ['bottom', 'skirt', 'Юбка'], ['bottom', 'longskirt', 'Длинная юбка'],
  ['bottomColor', '#30363d', 'Графит'], ['bottomColor', '#1b1f24', 'Чёрный'], ['bottomColor', '#8b949e', 'Серый'], ['bottomColor', '#1f3b63', 'Джинс'], ['bottomColor', '#6c8fbf', 'Светлый джинс'],
  ['bottomColor', '#5c4630', 'Коричневый'], ['bottomColor', '#556b2f', 'Хаки'], ['bottomColor', '#d2b48c', 'Бежевый'], ['bottomColor', '#6e2b4a', 'Бордо'], ['bottomColor', '#e6edf3', 'Белый'],
  ['shoes', '#f0f6fc', 'Белые кеды'], ['shoes', '#1b1f24', 'Чёрные ботинки'], ['shoes', '#da3633', 'Красные кеды'], ['shoes', '#8b5a2b', 'Коричневые ботинки'], ['shoes', '#388bfd', 'Синие кроссовки'],
  ['shoes', '#3fb950', 'Зелёные кеды'], ['shoes', '#e3b341', 'Жёлтые кроссовки'], ['shoes', '#f778ba', 'Розовые кеды'], ['shoes', '#8b949e', 'Серые кроссовки'],
  ['acc', 'none', 'Нет'], ['acc', 'glasses', 'Очки'], ['acc', 'cap', 'Кепка'], ['acc', 'phones', 'Наушники'], ['acc', 'ushanka', 'Ушанка'], ['acc', 'scarf', 'Шарф'], ['acc', 'badge', 'Бейдж студии'], ['acc', 'earrings', 'Серьги'], ['acc', 'bow', 'Бант'],
];
export const lookLabel = (field, value) => LOOK_LABELS.find(([f, v]) => f === field && v === value)?.[2] ?? value;

/** Разделы конструктора: [id, название, поля]. */
export const LOOK_TABS = [
  ['face', 'Лицо и волосы', [['body', 'Пол'], ['skin', 'Кожа'], ['hair', 'Причёска'], ['hairColor', 'Цвет волос']]],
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
    top: body === 'f' ? ['tee', 'hood', 'shirt', 'blouse', 'sweater', 'cardigan', 'striped', 'jacket', 'coat', 'dress'] : ['tee', 'polo', 'hood', 'shirt', 'striped', 'sweater', 'vest', 'jacket', 'coat'],
    bottom: body === 'f' ? ['pants', 'jeans', 'skirt', 'longskirt', 'leggings', 'joggers'] : ['pants', 'jeans', 'joggers', 'cargo'],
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

/** Роль из текста роли в событии. Порядок важен: «звукорежиссёр» — звук, а не режиссёр. */
const ROLE_WORDS = [
  ['mua', /грим|визаж|макияж/], ['sound', /звук|микрофон|подкаст|аудио/], ['light', /свет/], ['photo', /фото/],
  ['operator', /опер|видео|камер|съ[её]мк/], ['edit', /монтаж|редакт|цветокор/], ['smm', /smm|смм|соц|стори|рилс|контент|блог/],
  ['director', /режисс|сценар/], ['producer', /продюс|менедж|организ|координ|администр|ведущ/],
];
export const roleFromText = (text) => ROLE_WORDS.find(([, re]) => re.test(String(text).toLocaleLowerCase('ru')))?.[0] ?? '';

/**
 * Роль в студии — та, что стоит у студента в справочнике ролей в событии его текущей задачи
 * (практика, мероприятие, задание). Пока персонаж ничем не занят — ждёт или просто стоит, — роли нет.
 * text — роль как в справочнике, kind — к какой работе в студии она ближе (поза и инструмент).
 */
export function taskRole(person, events = []) {
  const task = person.task;
  if (!task) return { text: '', kind: '' };
  const event = events.find((item) => item.id === task.eventId);
  const text = event && hasRoles(event) ? String(roleOf(event, person.name)).trim() : '';
  return { text, kind: roleFromText(text) };
}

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
  { id: 'carpet', name: 'Ковёр', price: 200, level: 2, note: 'с орнаментом, в зоне ожидания' },
  { id: 'pouf', name: 'Пуфики для отдыха', price: 250, level: 2, note: 'ещё три места в зоне ожидания' },
  { id: 'rails', name: 'Рельсы', price: 700, level: 2, note: 'операторская тележка вдоль циклорамы' },
  { id: 'robot', name: 'Роборука для камеры', price: 1500, level: 3, note: 'камера на манипуляторе у циклорамы' },
  { id: 'arri', name: 'Камера Arriflex', price: 2500, level: 3, note: 'кинокамера на тележке' },
  { id: 'bar', name: 'Бар', price: 1200, level: 4, note: 'стойка с табуретами: ещё три места' },
  { id: 'telescope', name: 'Телескопический кран', price: 3000, level: 4, note: 'камера на длинной стреле над циклорамой' },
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
  // Две скамейки по три места; спящие садятся первыми.
  bench: { name: 'на скамейке ожидания', need: '', slots: [[13.5, 8.95, 0, 1], [15.0, 8.95, 0, 1], [16.5, 8.95, 0, 1], [13.5, 11.75, 0, 1], [15.0, 11.75, 0, 1], [16.5, 11.75, 0, 1]] },
};
/** Места ожидания из покупок: пуфики (лицом к нам) и табуреты у бара (спиной к нам). */
const POUF_SEATS = [[18.4, 9.3, 0, 1], [19.9, 10.5, 0, 1], [18.5, 11.8, 0, 1]];
const BAR_SEATS = [[20.4, 16.75, 1, 1], [21.8, 16.75, 1, 1], [23.2, 16.75, 1, 1]];
// Кому не хватило скамеек — стоят рядом в зоне ожидания.
for (let row = 0; row < 4; row += 1) for (const x of [18.3, 19.6]) STATIONS.bench.slots.push([x + (row % 2) * 0.3, 9.2 + row * 1.4, 0, 0]);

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
export function placeCast({ people, group, choice = {}, rest = {}, spots = {} }) {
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
  // Сначала места работы, затем скамейки: спящие садятся первыми, в телефоне — могут и постоять.
  const plan = people.map((person) => {
    const tasks = person.tasks;
    const picked = tasks.find((task) => task.id === choice[person.name]) ?? tasks[0] ?? null;
    // Отведённый вручную персонаж стоит там, куда его отправили, и ничем не занят.
    const spot = spots[person.name];
    if (spot && !rest[person.name]) return { person, task: null, at: 'walk', slot: [spot[0], spot[1], 0, 0], note: '', idle: '' };
    const task = rest[person.name] ? null : picked;
    let at = task ? task.station : 'bench';
    let note = '';
    if (task && !usable(at)) { note = 'noGear'; at = 'desk'; }
    let slot = at === 'bench' ? null : take(at);
    if (!slot && at !== 'bench') { note = 'busy'; at = 'bench'; }
    return { person, task, at, slot, note, idle: hash(person.name) % 2 ? 'sleep' : 'phone' };
  });
  const waiting = plan.filter((item) => item.at === 'bench').sort((a, b) => Number(b.idle === 'sleep') - Number(a.idle === 'sleep'));
  // Сначала скамейки, затем пуфики и бар, если они куплены, потом — стоя рядом.
  const seats = [...STATIONS.bench.slots.slice(0, 6), ...(have.has('pouf') ? POUF_SEATS : []), ...(have.has('bar') ? BAR_SEATS : [])];
  const standing = STATIONS.bench.slots.slice(6).filter(([x, y]) => !seats.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 1));
  const waitSlots = [...seats, ...standing];
  for (const [index, item] of waiting.entries()) {
    item.slot = waitSlots[index] ?? null;
    // Стоя не спят: кому не хватило скамейки, сидит в телефоне.
    if (!item.slot?.[3]) item.idle = 'phone';
  }
  return plan.map(({ person, task, at, slot, note, idle }, n) => ({
    ...person,
    task: at === 'bench' || at === 'walk' ? null : task,
    at,
    slot: slot ?? [16 + (n % 5), 12 + Math.floor(n / 5) * 0.8, 0, 0],
    note,
    idle: at === 'bench' ? idle : '',
    level,
  }));
}

/* Управление на поле */

/** Мебель и техника, сквозь которые не ходят: [x0, x1, y0, y1] на полу. */
export function obstacles(group) {
  const have = owned(group);
  const list = [[6.35, 7.85, 1.35, 2.85], [12.6, 17.4, 8.2, 9.0], [12.6, 17.4, 11.0, 11.8]];
  for (const [x, y] of [[3, 12], [3, 15], [6.5, 12], [6.5, 15]]) list.push([x, x + 2.4, y, y + 1.2], [x + 0.7, x + 1.7, y + 1.5, y + 2.45]);
  if (have.has('camera')) list.push([7.1, 8.4, 7.1, 8.3]);
  if (have.has('camera') && have.has('slider')) list.push([5.5, 10, 8.4, 8.7]);
  if (have.has('pc')) for (const y of [8, 11]) list.push([21, 25, y, y + 1.6], [21.6, 22.6, y + 1.9, y + 2.95]);
  if (have.has('sound')) list.push([17.6, 17.9, 0, 5.4], [19, 23.5, 3.8, 4.8]);
  if (have.has('mirror')) list.push([0, 1.3, 1.5, 6.5]);
  if (have.has('lounge')) list.push([13.5, 16.5, 13.6, 14.6], [13, 17, 15.5, 16.8], [18.2, 18.8, 15.8, 16.4]);
  if (have.has('plant')) list.push([11.3, 12.5, 16, 17.2]);
  if (have.has('pouf')) for (const [x, y] of POUF_SEATS) list.push([x - 0.35, x + 0.35, y - 0.75, y - 0.15]);
  if (have.has('bar')) list.push([19.5, 24.1, 15.4, 16.1]);
  if (have.has('robot')) list.push([10.2, 11.0, 1.2, 2.0]);
  if (have.has('arri')) list.push([9.7, 10.9, 9.1, 10.2]);
  if (have.has('telescope')) list.push([12.5, 13.3, 3.4, 4.2]);
  return list;
}

const MARGIN = 0.3;
const onFloor = (x, y) => x >= 0.8 && x <= W - 0.8 && y >= 0.8 && y <= D - 0.8;
const blocked = (x, y, list) => list.some(([x0, x1, y0, y1]) => x > x0 - MARGIN && x < x1 + MARGIN && y > y0 - MARGIN && y < y1 + MARGIN);

/** Точка поля под экранной точкой сцены (координаты viewBox). */
export function floorPoint(sx, sy) {
  const u = (sx - 232) / 8;
  const v = (sy - 44) / 4;
  return { x: (u + v) / 2, y: (v - u) / 2 };
}

/** Ближайшее к точке свободное место на полу: не в мебели и не за стеной. */
export function freePoint(x, y, group) {
  const list = obstacles(group);
  const fit = (px, py) => onFloor(px, py) && !blocked(px, py, list);
  const cx = Math.min(Math.max(x, 0.8), W - 0.8);
  const cy = Math.min(Math.max(y, 0.8), D - 0.8);
  if (fit(cx, cy)) return { x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10 };
  for (let r = 0.3; r <= 6; r += 0.3) {
    for (let k = 0; k < 16; k += 1) {
      const px = cx + r * Math.cos((k * Math.PI) / 8);
      const py = cy + r * Math.sin((k * Math.PI) / 8);
      if (fit(px, py)) return { x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10 };
    }
  }
  return { x: 14, y: 10 };
}

/** Место работы рядом с точкой (до 1,5 клетки), если оно есть в студии. */
export function stationAt(x, y, group) {
  const have = owned(group);
  let best = '';
  let bestDistance = 1.5;
  for (const [id, station] of Object.entries(STATIONS)) {
    if (station.need && !have.has(station.need)) continue;
    for (const [sx, sy] of station.slots) {
      const distance = Math.hypot(sx - x, sy - y);
      if (distance < bestDistance) { best = id; bestDistance = distance; }
    }
  }
  return best;
}

/**
 * Приказ выбранному персонажу — нажатие на поле: на место его задачи — берётся за неё,
 * к скамейке — отдыхает, в любое другое место — идёт туда и стоит.
 * Возвращает { kind: 'task' | 'rest' | 'walk', taskId?, point? }.
 */
export function commandAt(person, x, y, group) {
  const station = stationAt(x, y, group);
  if (station === 'bench') return { kind: 'rest' };
  const have = owned(group);
  // Задача без нужного оборудования делается за партой.
  const placeOf = (item) => (STATIONS[item.station]?.need && !have.has(STATIONS[item.station].need) ? 'desk' : item.station);
  const task = station && person.tasks.find((item) => placeOf(item) === station);
  if (task) return { kind: 'task', taskId: task.id };
  const point = freePoint(x, y, group);
  return { kind: 'walk', point: [point.x, point.y] };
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
 * Тело персонажа: 24×44 точки, ноги в (12, 44). Сначала точки кладутся на сетку, затем по силуэту
 * обводится контур в одну точку — без прямоугольных подложек. Голова скруглённая, глаза-бусинки с бликом,
 * причёска обрамляет лицо, руки отделены от туловища, между ногами просвет.
 */
function figure(look, { back = false, pose = 'down', tool = '', typing = false, sleep = false, sit = false } = {}) {
  const solid = new Map();
  const over = [];
  const put = (x, y, w, h, fill) => { for (let i = x; i < x + w; i += 1) for (let j = y; j < y + h; j += 1) solid.set(`${i},${j}`, fill); };
  const rows = (y0, y1, x0, x1, fill) => put(x0, y0, x1 - x0 + 1, y1 - y0 + 1, fill);
  const cut = (x, y) => solid.delete(`${x},${y}`);
  const shade = (y0, y1, x0, x1, fill, opacity, cls = '') => over.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1, fill, opacity, cls]);
  const HAIR = 'var(--hair)';
  const TOP = 'var(--top)';
  const SKIN = 'var(--skin)';
  const BOTTOM = 'var(--bottom)';
  const SHOES = 'var(--shoes)';
  const EYE = '#1b1410';
  const female = look.body === 'f';
  const dress = look.top === 'dress';
  const tunic = look.top === 'national';
  const coat = look.top === 'coat';
  const longSleeves = ['hood', 'shirt', 'sweater', 'jacket', 'national', 'striped', 'blouse', 'cardigan', 'vest', 'coat'].includes(look.top);
  const tank = look.top === 'tank';
  // У жилета рукава — от рубашки под ним.
  const SLEEVE = look.top === 'vest' ? '#e6edf3' : TOP;
  const skirtLike = ['skirt', 'longskirt'].includes(look.bottom);
  const longSkirt = look.bottom === 'longskirt' && !dress && !tunic;
  const hs = look.hair;
  const longHair = ['long', 'braid'].includes(hs);
  // Ширина плеч и рук: у мужской фигуры шире.
  const [armL, armR, bodyL, bodyR] = female ? [5, 17, 7, 16] : [4, 18, 6, 17];

  // Волосы за спиной и по плечам (рисуются раньше лица и одежды).
  if (!back) {
    if (longHair) { rows(5, 22, 6, 7, HAIR); rows(5, 22, 16, 17, HAIR); }
    if (hs === 'bob') { rows(5, 14, 6, 7, HAIR); rows(5, 14, 16, 17, HAIR); }
    if (hs === 'tail') rows(5, 15, 17, 18, HAIR);
  }

  // Туловище.
  rows(17, 17, bodyL + 1, bodyR - 1, TOP);
  rows(18, 29, bodyL, bodyR, TOP);
  if (female) { rows(24, 26, bodyL, bodyL, 'none'); rows(24, 26, bodyR, bodyR, 'none'); cut(bodyL, 24); cut(bodyL, 25); cut(bodyL, 26); cut(bodyR, 24); cut(bodyR, 25); cut(bodyR, 26); }
  if (dress || tunic) { rows(30, 31, bodyL, bodyR, TOP); rows(32, tunic ? 35 : 36, bodyL - 1, bodyR + 1, TOP); }

  // Руки.
  const sleeveEnd = longSleeves ? 27 : tank ? 17 : 22;
  const armDown = (x) => {
    if (sleeveEnd >= 18) rows(18, sleeveEnd, x, x + 1, SLEEVE);
    if (sleeveEnd < 27) rows(sleeveEnd + 1, 27, x, x + 1, SKIN);
    rows(28, 29, x, x + 1, SKIN);
  };
  if (pose === 'up') {
    rows(8, 17, armL, armL + 1, tank ? SKIN : SLEEVE); rows(8, 17, armR, armR + 1, tank ? SKIN : SLEEVE);
    rows(6, 7, armL, armL + 1, SKIN); rows(6, 7, armR, armR + 1, SKIN);
  } else if (pose === 'right') {
    armDown(armL);
    rows(9, 17, armR, armR + 1, tank ? SKIN : SLEEVE); rows(7, 8, armR, armR + 1, SKIN);
  } else {
    armDown(armL); armDown(armR);
  }

  // Ноги и обувь.
  const legsFrom = dress ? 37 : tunic ? 36 : 30;
  if (!dress && !tunic) {
    if (look.bottom === 'skirt') {
      rows(30, 31, bodyL, bodyR, BOTTOM); rows(32, 34, bodyL - 1, bodyR + 1, BOTTOM);
      rows(35, 40, 8, 10, SKIN); rows(35, 40, 13, 15, SKIN);
    } else if (longSkirt) {
      rows(30, 32, bodyL, bodyR, BOTTOM); rows(33, 36, bodyL - 1, bodyR + 1, BOTTOM); rows(37, 39, bodyL - 2, bodyR + 2, BOTTOM);
      rows(40, 40, 8, 10, SKIN); rows(40, 40, 13, 15, SKIN);
    } else if (look.bottom === 'leggings') {
      rows(30, 32, 7, 16, BOTTOM); rows(33, 40, 8, 10, BOTTOM); rows(33, 40, 13, 15, BOTTOM);
    } else if (look.bottom === 'shorts') {
      rows(30, 33, 7, 16, BOTTOM); cut(11, 33); cut(12, 33);
      rows(34, 39, 8, 10, SKIN); rows(34, 39, 13, 15, SKIN); rows(40, 40, 8, 10, '#f0f6fc'); rows(40, 40, 13, 15, '#f0f6fc');
    } else {
      rows(30, 32, 7, 16, BOTTOM); rows(33, 40, 7, 10, BOTTOM); rows(33, 40, 13, 16, BOTTOM);
    }
  } else if (tunic) {
    rows(legsFrom, 40, 7, 10, BOTTOM); rows(legsFrom, 40, 13, 16, BOTTOM);
  } else {
    rows(legsFrom, 40, 8, 10, SKIN); rows(legsFrom, 40, 13, 15, SKIN);
  }
  // Пальто ниже бёдер, поверх брюк.
  if (coat) { rows(30, 35, bodyL, bodyR, TOP); cut(11, 35); cut(12, 35); }
  rows(41, 42, 6, 10, SHOES); rows(41, 42, 13, 17, SHOES); rows(43, 43, 6, 10, '#1b1f24'); rows(43, 43, 13, 17, '#1b1f24');

  // Голова: скруглённая, с подбородком.
  rows(16, 16, 10, 13, SKIN);
  rows(4, 13, 7, 16, SKIN); rows(3, 3, 8, 15, SKIN); rows(14, 14, 8, 15, SKIN); rows(15, 15, 9, 14, SKIN);
  if (!longHair && hs !== 'bob') { rows(8, 10, 6, 6, SKIN); rows(8, 10, 17, 17, SKIN); }

  if (!back) {
    // Причёска спереди: макушка, линия роста волос, чёлка.
    if (hs === 'spiky') {
      for (const x of [8, 10, 12, 14]) rows(0, 0, x, x, HAIR);
      rows(1, 4, 7, 16, HAIR); rows(5, 5, 7, 8, HAIR); rows(5, 5, 15, 16, HAIR); rows(6, 6, 7, 7, HAIR); rows(6, 6, 16, 16, HAIR);
    } else {
      rows(1, 1, 9, 14, HAIR); rows(2, 2, 8, 15, HAIR); rows(3, 5, 7, 16, HAIR);
      if (female) {
        rows(6, 6, 7, 10, HAIR); rows(6, 6, 13, 16, HAIR); rows(7, 7, 7, 8, HAIR); rows(7, 7, 15, 16, HAIR);
        if (hs === 'bob') rows(6, 6, 7, 16, HAIR);
      } else {
        rows(6, 6, 7, 11, HAIR); rows(7, 7, 7, 8, HAIR); rows(6, 7, 16, 16, HAIR);
      }
    }
    if (hs === 'bun') { rows(-2, 0, 10, 13, HAIR); rows(-3, -3, 11, 12, HAIR); }
    if (hs === 'braid') { rows(12, 27, 16, 17, HAIR); rows(28, 29, 16, 17, '#da3633'); }
  } else {
    rows(1, 1, 9, 14, HAIR); rows(2, 2, 8, 15, HAIR); rows(3, 14, 7, 16, HAIR);
    if (hs === 'spiky') for (const x of [8, 10, 12, 14]) rows(0, 0, x, x, HAIR);
    if (hs === 'bun') { rows(-2, 0, 10, 13, HAIR); rows(-3, -3, 11, 12, HAIR); }
    if (longHair && hs === 'long') rows(15, 23, 7, 16, HAIR);
    if (hs === 'braid') { rows(15, 29, 11, 12, HAIR); rows(30, 31, 11, 12, '#da3633'); }
    if (hs === 'bob') rows(15, 16, 7, 16, HAIR);
    if (hs === 'tail') rows(12, 22, 11, 12, HAIR);
  }

  // Головные уборы и шарф — часть силуэта.
  if (look.acc === 'cap') { rows(0, 3, 7, 16, '#da3633'); rows(-1, -1, 8, 15, '#da3633'); if (back) rows(3, 4, 4, 8, '#b62324'); else rows(4, 4, 13, 20, '#b62324'); }
  if (look.acc === 'ushanka') { rows(-2, 4, 6, 17, '#8b6b4a'); rows(5, 12, 5, 6, '#a3825e'); rows(5, 12, 17, 18, '#a3825e'); rows(4, 4, 6, 17, '#a3825e'); }
  if (look.acc === 'scarf') { rows(15, 17, 8, 15, '#da3633'); if (!back) rows(18, 24, 13, 14, '#da3633'); }
  if (look.acc === 'phones' || tool === 'mic') { rows(0, 0, 8, 15, '#6e7681'); rows(1, 2, 7, 7, '#6e7681'); rows(1, 2, 16, 16, '#6e7681'); rows(8, 11, 5, 6, '#3d444d'); rows(8, 11, 17, 18, '#3d444d'); }
  if (look.acc === 'bow' && !back) { rows(1, 2, 14, 15, '#f778ba'); rows(1, 2, 17, 18, '#f778ba'); rows(1, 2, 16, 16, '#db61a2'); }

  // Инструменты в руках — тоже в силуэте.
  if (tool === 'camHold') { rows(24, 27, armR - 1, armR + 3, '#21262d'); rows(25, 26, armR + 4, armR + 4, '#58a6ff'); rows(23, 23, armR, armR + 1, '#30363d'); }
  if (tool === 'camBack') rows(4, 7, 6, 17, '#21262d');
  if (tool === 'clapper') { rows(23, 26, armR, armR + 4, '#f0f6fc'); rows(22, 22, armR, armR + 4, '#1b1f24'); }
  if (tool === 'board') { rows(22, 28, armR, armR + 3, '#a0703c'); rows(23, 27, armR + 1, armR + 2, '#f0f6fc'); }
  if (tool === 'mic') { rows(22, 24, armR, armR + 1, '#30363d'); rows(25, 27, armR, armR, '#8b949e'); }
  if (tool === 'phone' && !back) rows(25, 28, armR + 1, armR + 2, '#c9d1d9');
  if (tool === 'brush' && pose === 'right') { rows(1, 6, armR + 1, armR + 1, '#a0703c'); rows(0, 0, armR, armR + 2, '#f778ba'); }

  // Свет и тень, лицо, детали одежды — поверх сплошных точек.
  shade(4, 13, 15, 16, '#000000', 0.1);
  shade(14, 15, 9, 14, '#000000', 0.08);
  shade(16, 16, 10, 13, '#000000', 0.28);
  shade(18, 29, bodyR - 1, bodyR, '#000000', 0.2);
  shade(18, 27, bodyL + 1, bodyL + 1, '#ffffff', 0.1);
  if (!back) {
    shade(2, 2, 9, 11, '#ffffff', 0.28); shade(3, 3, 13, 14, '#ffffff', 0.15); shade(4, 5, 12, 12, '#000000', 0.15);
    // Глаза-бусинки с бликом, брови, ресницы у женской фигуры.
    shade(9, 10, 9, 10, EYE, 1); shade(9, 10, 13, 14, EYE, 1);
    shade(9, 9, 10, 10, '#ffffff', 0.85); shade(9, 9, 14, 14, '#ffffff', 0.85);
    if (female) { shade(9, 9, 8, 8, EYE, 1); shade(9, 9, 15, 15, EYE, 1); shade(8, 8, 9, 10, HAIR, 0.7); shade(8, 8, 13, 14, HAIR, 0.7); }
    else { shade(8, 8, 9, 10, HAIR, 0.95); shade(8, 8, 13, 14, HAIR, 0.95); }
    over.push(['lid', sleep]);
    shade(11, 11, 12, 12, '#000000', 0.16);
    shade(12, 12, 8, 8, '#f08a8a', 0.45); shade(12, 12, 15, 15, '#f08a8a', 0.45);
    if (female) shade(13, 13, 11, 12, '#c25b6a', 1); else shade(13, 13, 11, 12, '#8a4a3a', 0.9);
    if (look.acc === 'earrings' && !longHair && hs !== 'bob') { shade(11, 12, 6, 6, '#e3b341', 1); shade(11, 12, 17, 17, '#e3b341', 1); }
    if (look.acc === 'earrings' && (longHair || hs === 'bob')) { shade(12, 12, 7, 7, '#e3b341', 1); shade(12, 12, 16, 16, '#e3b341', 1); }
    if (look.acc === 'glasses') {
      shade(8, 11, 8, 8, '#30363d', 1); shade(8, 11, 11, 11, '#30363d', 1); shade(8, 8, 9, 10, '#30363d', 1); shade(11, 11, 9, 10, '#30363d', 1);
      shade(8, 11, 12, 12, '#30363d', 1); shade(8, 11, 15, 15, '#30363d', 1); shade(8, 8, 13, 14, '#30363d', 1); shade(11, 11, 13, 14, '#30363d', 1);
      shade(9, 9, 11, 12, '#30363d', 1);
    }
    // Одежда.
    const top = look.top;
    if (top === 'tee' || dress || top === 'striped') { shade(17, 18, 10, 13, SKIN, 1); }
    if (tank) { shade(17, 19, 9, 14, SKIN, 1); shade(17, 17, bodyL + 1, bodyL + 1, SKIN, 1); shade(17, 17, bodyR - 1, bodyR - 1, SKIN, 1); shade(18, 18, bodyL, bodyL, SKIN, 1); shade(18, 18, bodyR, bodyR, SKIN, 1); }
    if (top === 'polo') { shade(17, 18, 8, 10, '#ffffff', 0.35); shade(17, 18, 13, 15, '#ffffff', 0.35); shade(17, 20, 11, 12, '#000000', 0.18); shade(18, 18, 11, 11, '#f0f6fc', 1); shade(20, 20, 11, 11, '#f0f6fc', 1); shade(22, 22, armL, armL + 1, '#ffffff', 0.25); shade(22, 22, armR, armR + 1, '#ffffff', 0.25); }
    if (top === 'striped') for (let y = 19; y <= 29; y += 2) { shade(y, y, bodyL, bodyR, '#f0f6fc', 0.75); if (pose !== 'up') { shade(y, y, armL, armL + 1, '#f0f6fc', 0.75); if (pose === 'down') shade(y, y, armR, armR + 1, '#f0f6fc', 0.75); } }
    if (top === 'blouse') { shade(17, 18, 8, 15, '#f0f6fc', 1); shade(18, 18, 11, 12, '#f778ba', 1); for (const y of [21, 24, 27]) shade(y, y, 11, 12, '#ffffff', 0.7); shade(26, 27, armL, armL + 1, '#ffffff', 0.25); shade(26, 27, armR, armR + 1, '#ffffff', 0.25); }
    if (top === 'cardigan') { shade(17, 29, 10, 13, '#f0f6fc', 1); for (const y of [20, 23, 26]) { shade(y, y, 9, 9, '#e3b341', 1); shade(y, y, 14, 14, '#e3b341', 1); } shade(28, 29, bodyL, bodyR, '#000000', 0.15); }
    if (top === 'vest') { shade(17, 22, 10, 13, '#e6edf3', 1); shade(19, 22, 11, 12, '#30363d', 1); shade(23, 23, 11, 12, '#30363d', 1); for (const y of [24, 26, 28]) shade(y, y, 11, 11, '#e3b341', 1); }
    if (coat) { shade(17, 21, 10, 13, '#f0f6fc', 0.9); shade(17, 22, 9, 9, '#000000', 0.3); shade(17, 22, 14, 14, '#000000', 0.3); for (const y of [23, 26, 29, 32]) { shade(y, y, 9, 9, '#1b1f24', 1); shade(y, y, 14, 14, '#1b1f24', 1); } shade(27, 27, bodyL, bodyR, '#000000', 0.25); shade(30, 34, 11, 12, '#000000', 0.18); }
    if (top === 'hood') { shade(15, 17, 8, 15, '#000000', 0.25); shade(18, 22, 10, 10, '#f0f6fc', 1); shade(18, 22, 13, 13, '#f0f6fc', 1); shade(24, 27, 8, 15, '#000000', 0.2); shade(24, 24, 8, 15, '#ffffff', 0.1); }
    if (top === 'shirt') { shade(17, 18, 8, 10, '#f0f6fc', 1); shade(17, 18, 13, 15, '#f0f6fc', 1); shade(19, 29, 11, 12, '#000000', 0.12); for (const y of [20, 23, 26]) shade(y, y, 11, 11, '#f0f6fc', 1); shade(20, 21, 8, 9, '#000000', 0.2); }
    if (top === 'sweater') {
      shade(17, 17, 9, 14, '#ffffff', 0.3); shade(21, 21, bodyL, bodyR, '#f0f6fc', 1); shade(23, 23, bodyL, bodyR, '#f0f6fc', 1);
      for (let x = bodyL; x <= bodyR; x += 2) shade(22, 22, x, x, '#da3633', 1);
      for (let x = bodyL + 1; x <= bodyR; x += 2) shade(22, 22, x, x, '#f0f6fc', 1);
    }
    if (top === 'jacket') { shade(17, 29, 10, 13, '#f0f6fc', 1); shade(17, 21, 9, 9, '#000000', 0.3); shade(17, 21, 14, 14, '#000000', 0.3); shade(24, 24, 7, 8, '#000000', 0.3); shade(24, 24, 15, 16, '#000000', 0.3); }
    if (dress) { shade(25, 25, bodyL, bodyR, '#ffffff', 0.4); for (const x of [8, 12, 15]) shade(32, 36, x, x, '#000000', 0.12); }
    if (tunic) {
      shade(17, 35, 11, 12, '#f0f6fc', 1); for (let y = 18; y <= 35; y += 2) shade(y, y, 11, 12, '#e3b341', 1);
      shade(34, 35, bodyL - 1, bodyR + 1, '#f0f6fc', 1); for (let x = bodyL - 1; x <= bodyR + 1; x += 2) shade(34, 34, x, x, '#da3633', 1);
      shade(26, 26, bodyL, bodyR, '#c9d1d9', 1); shade(26, 26, 11, 12, '#e3b341', 1);
    }
    if (look.acc === 'badge') { shade(17, 20, 14, 14, '#1f6feb', 1); shade(20, 23, 14, 15, '#f0f6fc', 1); shade(20, 20, 14, 15, '#1f6feb', 1); }
    if (look.acc === 'scarf') { shade(16, 16, 8, 15, '#f0f6fc', 0.6); shade(24, 24, 13, 14, '#f0f6fc', 1); }
    if (look.acc === 'cap') shade(1, 2, 11, 12, '#f0f6fc', 1);
    // Обувь: блик на носке и шнурки.
    shade(41, 41, 7, 8, '#ffffff', 0.3); shade(41, 41, 14, 15, '#ffffff', 0.3);
  } else {
    shade(2, 2, 9, 11, '#ffffff', 0.22); shade(4, 13, 14, 16, '#000000', 0.12);
    for (const y of [5, 8, 11]) shade(y, y + 1, 10, 10, '#000000', 0.12);
    if (look.top === 'hood') shade(15, 21, 8, 15, '#000000', 0.25);
    if (look.top === 'sweater') { shade(21, 21, bodyL, bodyR, '#f0f6fc', 1); shade(23, 23, bodyL, bodyR, '#f0f6fc', 1); for (let x = bodyL; x <= bodyR; x += 2) shade(22, 22, x, x, '#da3633', 1); }
    if (tunic) { shade(34, 35, bodyL - 1, bodyR + 1, '#f0f6fc', 1); shade(26, 26, bodyL, bodyR, '#c9d1d9', 1); }
    if (hs === 'braid') for (let y = 16; y < 30; y += 3) shade(y, y, 11, 12, '#000000', 0.25);
  }
  // Брюки: стрелка и тень; джинсы — светлые швы; юбка — складки.
  if (!dress && !tunic && !skirtLike && look.bottom !== 'shorts') {
    shade(33, 40, look.bottom === 'leggings' ? 15 : 16, look.bottom === 'leggings' ? 15 : 16, '#000000', 0.2);
    if (look.bottom === 'joggers') { shade(39, 40, 7, 10, '#000000', 0.25); shade(39, 40, 13, 16, '#000000', 0.25); if (!back) { shade(30, 31, 11, 11, '#f0f6fc', 0.9); shade(30, 31, 12, 12, '#f0f6fc', 0.9); } shade(33, 38, 8, 8, '#ffffff', 0.12); }
    if (look.bottom === 'cargo') { shade(34, 36, 7, 8, '#000000', 0.25); shade(34, 34, 7, 8, '#ffffff', 0.15); shade(34, 36, 15, 16, '#000000', 0.25); shade(34, 34, 15, 16, '#ffffff', 0.15); }
    if (look.bottom === 'leggings') shade(33, 40, 8, 8, '#ffffff', 0.15);
    if (look.bottom === 'jeans') { shade(30, 40, 8, 8, '#ffffff', 0.14); shade(30, 40, 14, 14, '#ffffff', 0.14); shade(40, 40, 7, 10, '#ffffff', 0.22); shade(40, 40, 13, 16, '#ffffff', 0.22); }
  }
  if (look.bottom === 'skirt' && !dress && !tunic) for (const x of [8, 11, 14]) shade(31, 34, x, x, '#000000', 0.15);
  if (longSkirt) { for (const x of [7, 10, 13, 16]) shade(32, 39, x, x, '#000000', 0.14); shade(39, 39, bodyL - 2, bodyR + 2, '#ffffff', 0.2); }
  if (!dress && !tunic && !coat && !['cardigan', 'blouse'].includes(look.top)) { shade(29, 29, bodyL, bodyR, '#1b1f24', 1); if (!back) shade(29, 29, 11, 12, '#e3b341', 1); }
  // Рука отделена от туловища тенью.
  if (pose !== 'up') { shade(18, sleeveEnd, armL + 1, armL + 1, '#000000', 0.18); if (pose === 'down') shade(18, sleeveEnd, armR, armR, '#000000', 0.12); }

  // Мелкие детали в полточки: пряди, нос, швы, манжеты, складки, карманы, шнурки, блики со стороны света (слева).
  const fine = (x, y, w, h, fill, opacity = 1) => over.push([x, y, w, h, fill, opacity]);
  const INK = '#000000';
  const LIGHT = '#ffffff';
  const shortHair = !longHair && hs !== 'bob';
  const covered = ['cap', 'ushanka'].includes(look.acc);
  if (!covered && hs !== 'spiky') {
    // Пряди и блик на макушке.
    for (const x of [9.5, 12, 14.5]) fine(x, 2, 0.5, back ? 10 : 3.5, INK, 0.18);
    fine(9, 1.5, 3.5, 0.5, LIGHT, 0.32);
    fine(8, 2.5, 1, 0.5, LIGHT, 0.18);
    if (!back && longHair) for (const x of [6.5, 16.5]) fine(x, 7, 0.5, 14, INK, 0.2);
    if (!back && (longHair || hs === 'bob')) { fine(7, 6, 0.5, 8, LIGHT, 0.14); fine(16, 6, 0.5, 8, INK, 0.14); }
    if (back && hs === 'long') for (const x of [9, 11.5, 14]) fine(x, 15, 0.5, 8, INK, 0.18);
  }
  if (hs === 'spiky' && !covered) for (const x of [8.5, 10.5, 12.5, 14.5]) fine(x, 0.5, 0.5, 1, LIGHT, 0.3);
  if (!back) {
    // Нос: блик на спинке и тень ноздрей; уголки губ; тень под скулами; ухо.
    fine(12, 9.5, 0.5, 1.5, LIGHT, 0.22);
    fine(11.5, 11.5, 1, 0.5, INK, 0.22);
    fine(10.5, 13, 0.5, 0.5, INK, 0.18);
    fine(13, 13, 0.5, 0.5, INK, 0.18);
    fine(8, 13, 0.5, 1, INK, 0.1);
    fine(15.5, 13, 0.5, 1, INK, 0.14);
    if (shortHair && !covered) { fine(6.25, 8.5, 0.5, 1.5, INK, 0.22); fine(17.25, 8.5, 0.5, 1.5, INK, 0.22); }
    // Нижние веки — взгляд живее.
    fine(9, 11, 2, 0.5, INK, 0.12);
    fine(13, 11, 2, 0.5, INK, 0.12);
  }
  // Ворот и плечевые швы.
  fine(bodyL + 1, 18.5, 2.5, 0.5, INK, 0.12);
  fine(bodyR - 2.5, 18.5, 2.5, 0.5, INK, 0.16);
  if (pose !== 'up') {
    // Манжеты или край короткого рукава, складка на локте, пальцы.
    for (const x of [armL, armR]) {
      if (pose === 'right' && x === armR) continue;
      if (longSleeves) fine(x, 26.5, 2, 0.5, INK, 0.3);
      else fine(x, 22.5, 2, 0.5, INK, 0.28);
      if (longSleeves) fine(x + 0.5, 23, 1, 0.5, INK, 0.18);
      fine(x + 0.5, 29, 0.5, 1, INK, 0.2);
      fine(x + 1.25, 29, 0.5, 1, INK, 0.14);
    }
    fine(armL, 18, 0.5, sleeveEnd - 17, LIGHT, 0.14);
  }
  if (!dress && !tunic) {
    // Складки ткани у пояса.
    fine(bodyL + 2, 26.5, 2, 0.5, INK, 0.12);
    fine(bodyR - 3.5, 27.5, 2, 0.5, INK, 0.14);
  }
  if (!back) {
    const top = look.top;
    if (top === 'tee') { fine(9.5, 20, 5, 2.5, LIGHT, 0.3); fine(10.5, 20.5, 3, 1.5, 'var(--hair)', 0.55); }
    if (top === 'hood') { fine(9.75, 22.5, 1, 0.75, '#c9d1d9'); fine(12.75, 22.5, 1, 0.75, '#c9d1d9'); }
    if (top === 'shirt') { fine(14, 20, 2, 0.5, INK, 0.25); fine(14, 20.5, 0.5, 1.5, INK, 0.15); fine(15.5, 20.5, 0.5, 1.5, INK, 0.15); }
    if (top === 'jacket') { for (let y = 18; y < 29; y += 1) fine(11.75, y + 0.25, 0.5, 0.5, '#8b949e', 0.9); fine(8, 25.5, 2, 0.5, INK, 0.3); fine(14, 25.5, 2, 0.5, INK, 0.3); }
    if (top === 'sweater') for (let x = bodyL + 0.5; x < bodyR; x += 2) fine(x, 25, 0.5, 4, INK, 0.08);
    if (dress) { fine(bodyL, 26, bodyR - bodyL + 1, 0.5, INK, 0.2); fine(11.25, 25.5, 1.5, 1, LIGHT, 0.5); }
  }
  if (!dress && !tunic && !skirtLike && !coat) {
    // Карманы, гульфик, колени, подгиб штанин.
    if (!back) {
      fine(7.5, 30.5, 2, 0.5, INK, 0.28);
      fine(14.5, 30.5, 2, 0.5, INK, 0.28);
      fine(11.75, 30, 0.5, 2.5, INK, 0.22);
    } else {
      fine(8, 31, 2.5, 2, INK, 0.16);
      fine(13.5, 31, 2.5, 2, INK, 0.16);
    }
    if (look.bottom !== 'shorts') {
      fine(7, 35.5, 4, 0.5, INK, 0.12);
      fine(13, 36, 4, 0.5, INK, 0.12);
      fine(7, 39.5, 4, 0.5, INK, 0.2);
      fine(13, 39.5, 4, 0.5, INK, 0.2);
      fine(7, 30, 0.5, 10, LIGHT, 0.1);
      if (look.bottom === 'jeans' && !back) { fine(7.5, 31, 0.5, 0.5, '#e3b341', 0.6); fine(9, 31, 0.5, 0.5, '#e3b341', 0.6); fine(14.5, 31, 0.5, 0.5, '#e3b341', 0.6); fine(16, 31, 0.5, 0.5, '#e3b341', 0.6); }
    }
  }
  // Обувь: подошва, шнурки, носок.
  fine(6, 42.5, 5, 0.5, INK, 0.3);
  fine(13, 42.5, 5, 0.5, INK, 0.3);
  if (!back) for (const x of [7.5, 8.5, 14.5, 15.5]) fine(x, 41.25, 0.5, 0.5, look.shoes === '#f0f6fc' ? '#8b949e' : '#f0f6fc', 0.85);

  // Сидя: бёдра уходят вперёд (их не видно), туловище опускается на 5 точек. Спиной к нам ног не видно совсем.
  const lift = sit ? 5 : 0;
  const mapY = (y) => (!sit ? y : y < 33 ? y + lift : back || y < 38 ? null : y);
  if (sit) {
    const moved = new Map();
    for (const [key, fill] of solid) { const [x, y] = key.split(',').map(Number); const ny = mapY(y); if (ny != null) moved.set(`${x},${ny}`, fill); }
    solid.clear();
    for (const [key, fill] of moved) solid.set(key, fill);
  }
  // Сборка: сплошные точки рядами, контур по силуэту, поверх — свет, тень и детали.
  const g = el('g', { transform: 'translate(-12 -44)', class: 'stpix' });
  const keys = [...solid.keys()].map((key) => key.split(',').map(Number));
  const outline = new Set();
  for (const [x, y] of keys) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid.has(`${x + dx},${y + dy}`)) outline.add(`${x + dx},${y + dy}`);
  const runs = (cells, fillOf) => {
    const byRow = new Map();
    for (const [x, y] of cells) { if (!byRow.has(y)) byRow.set(y, []); byRow.get(y).push(x); }
    for (const [y, xs] of byRow) {
      xs.sort((a, b) => a - b);
      let start = xs[0];
      let prev = xs[0];
      let fill = fillOf(start, y);
      for (const x of [...xs.slice(1), Infinity]) {
        const next = x === Infinity ? null : fillOf(x, y);
        if (x === prev + 1 && next === fill) { prev = x; continue; }
        g.append(rect(start, y, prev - start + 1, 1, fill));
        start = x; prev = x; fill = next;
      }
    }
  };
  runs([...outline].map((key) => key.split(',').map(Number)), () => '#14171c');
  runs(keys, (x, y) => solid.get(`${x},${y}`));
  for (const item of over) {
    if (item[0] === 'lid') {
      const ly = 9 + lift;
      g.append(el('g', { class: item[1] ? 'stlid stasleep' : 'stlid stblink' }, [rect(9, ly, 2, 2, SKIN), rect(13, ly, 2, 2, SKIN), rect(9, ly + 1, 2, 1, EYE, { opacity: 0.7 }), rect(13, ly + 1, 2, 1, EYE, { opacity: 0.7 })]));
      continue;
    }
    const [x, y, w, h, fill, opacity] = item;
    const extra = opacity === 1 ? {} : { opacity };
    if (!sit) { g.append(rect(x, y, w, h, fill, extra)); continue; }
    for (let row = y; row < y + h; row += 1) { const ny = mapY(Math.floor(row)); if (ny != null) g.append(rect(x, ny + (row - Math.floor(row)), w, Math.min(1, y + h - row), fill, extra)); }
  }
  // Сидя лицом к нам: колени — светлый верх бёдер и тень под коленями.
  if (sit && !back) { g.append(rect(7, 35, 10, 0.5, '#ffffff', { opacity: 0.18 }), rect(7, 37.5, 10, 0.5, '#000000', { opacity: 0.3 })); }
  if (typing) g.append(el('g', { class: 'sttype' }, [rect(armR, 27 + lift, 2, 2, SKIN)]));
  if (tool === 'phone' && !back) g.append(rect(armR + 1.3, 25.4 + lift, 1.4, 2.4, '#79c0ff', { class: 'stphone' }));
  if (tool === 'clapper') for (let x = armR; x <= armR + 4; x += 2) g.append(rect(x, 22 + lift, 1, 1, '#f0f6fc', { class: 'stclap' }));
  return g;
}

/** CSS-переменные цвета персонажа. */
function paint(node, look) {
  node.style.setProperty('--skin', look.skin);
  node.style.setProperty('--hair', look.hairColor);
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
  // Цилиндр: круг на полу в этой проекции — эллипс 2:1.
  const cylinder = (x, y, z0, z1, r, cTop, cSide, key) => {
    const [bx, by] = P(x, y, z0);
    const [tx, ty] = P(x, y, z1);
    const rx = f(r * 11.3);
    const ry = f(r * 5.66);
    if (z0 === 0) items.push({ key: -5, node: el('ellipse', { cx: f(bx + 1), cy: f(by + 0.6), rx: f(rx * 1.1), ry: f(ry * 1.1), fill: '#000000', opacity: 0.3 }) });
    items.push({ key, node: el('g', {}, [
      el('ellipse', { cx: f(bx), cy: f(by), rx, ry, fill: cSide }),
      rect(f(bx - rx), f(ty), f(rx * 2), f(by - ty), cSide),
      el('ellipse', { cx: f(tx), cy: f(ty), rx, ry, fill: cTop }),
    ]) });
  };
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
  // Предмет съёмки: белый круглый подиум, на нём ваза с веткой.
  cylinder(7.1, 2.1, 0, 0.75, 0.75, '#ffffff', '#c9d3dc', 9.2);
  cylinder(7.1, 2.1, 0.75, 1.45, 0.2, '#5f8fb8', '#3f6f9a', 9.3);
  cylinder(7.1, 2.1, 1.45, 1.55, 0.13, '#2d4e6e', '#3f6f9a', 9.31);
  line([[7.1, 2.1, 1.5], [7.0, 2.1, 2.3], [6.75, 2.1, 2.9]], '#5c4630', 0.6, 9.4);
  line([[7.0, 2.1, 2.2], [7.45, 2.1, 2.7]], '#5c4630', 0.5, 9.41);
  for (const [lx, lz] of [[6.75, 2.95], [6.9, 2.55], [7.45, 2.75], [7.25, 2.45], [6.6, 2.7]]) dot(lx, 2.1, lz, 1.1, '#56d364', 9.42);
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
      front(21.6, 22.6, y + 2.75, y + 2.95, 0.7, 1.25, '#4a515b', '#2d333b', '#21262d');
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
    front(x + 0.7, x + 1.7, y + 2.25, y + 2.45, 0.7, 1.25, '#4a515b', '#2d333b', '#21262d');
  }
  // Скамейка ожидания.
  box(12.6, 17.4, 8.2, 8.45, 0.9, 1.9, '#6e5236', '#5c4630', '#4a3826');
  box(12.6, 17.4, 8.2, 9.0, 0.75, 0.95, '#8a6a43', '#6e5236', '#5c4630');
  box(12.8, 13.1, 8.6, 8.9, 0, 0.75, '#30363d', '#21262d', '#161b22');
  box(16.9, 17.2, 8.6, 8.9, 0, 0.75, '#30363d', '#21262d', '#161b22');
  box(12.6, 17.4, 11.0, 11.25, 0.9, 1.9, '#6e5236', '#5c4630', '#4a3826');
  box(12.6, 17.4, 11.0, 11.8, 0.75, 0.95, '#8a6a43', '#6e5236', '#5c4630');
  box(12.8, 13.1, 11.4, 11.7, 0, 0.75, '#30363d', '#21262d', '#161b22');
  box(16.9, 17.2, 11.4, 11.7, 0, 0.75, '#30363d', '#21262d', '#161b22');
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
  // Ковёр с орнаментом в зоне ожидания.
  if (have.has('carpet')) {
    quad(floorQ(12.2, 18.2, 7.7, 13.0), '#7a1f3d', -4.3);
    quad(floorQ(12.5, 17.9, 8.0, 12.7), '#9b2c4f', -4.25);
    for (let x = 12.9; x < 17.6; x += 0.9) quad(floorQ(x, x + 0.45, 8.15, 8.45), '#e3b341', -4.2);
    for (let x = 12.9; x < 17.6; x += 0.9) quad(floorQ(x, x + 0.45, 12.25, 12.55), '#e3b341', -4.2);
  }
  // Пуфики.
  if (have.has('pouf')) {
    const colors = [['#f778ba', '#c8508f'], ['#79c0ff', '#3f86c9'], ['#e3b341', '#b07d12']];
    POUF_SEATS.forEach(([x, y], i) => cylinder(x, y - 0.45, 0, 0.55, 0.45, colors[i][0], colors[i][1], x + y - 0.45));
  }
  // Рельсы: две полосы со шпалами вдоль циклорамы, на них тележка.
  if (have.has('rails')) {
    for (let x = 3.4; x < 11.8; x += 0.7) quad(floorQ(x, x + 0.2, 10.0, 10.9), '#5c4630', -4.1);
    quad(floorQ(3.2, 11.9, 10.15, 10.27), '#c9d1d9', -4.05);
    quad(floorQ(3.2, 11.9, 10.63, 10.75), '#c9d1d9', -4.05);
    box(5.4, 6.6, 10.0, 10.9, 0.05, 0.35, '#3d444d', '#21262d', '#161b22');
  }
  // Кинокамера Arriflex: тяжёлый корпус, две бобины кассеты сверху, компендиум, на тележке.
  if (have.has('arri')) {
    box(9.7, 10.9, 9.1, 10.2, 0, 0.35, '#3d444d', '#21262d', '#161b22');
    box(10.2, 10.4, 9.55, 9.75, 0.35, 1.5, '#8b949e', '#6e7681', '#6e7681');
    box(9.8, 10.9, 9.3, 9.95, 1.5, 2.15, '#2d333b', '#161b22', '#0d1117');
    box(9.45, 9.8, 9.4, 9.85, 1.6, 2.05, '#1b1f24', '#0d1117', '#0d1117');
    cylinder(10.1, 9.62, 2.15, 2.75, 0.32, '#3d444d', '#21262d', 10.2 + 9.62 + 0.1);
    cylinder(10.65, 9.62, 2.15, 2.75, 0.32, '#3d444d', '#21262d', 10.65 + 9.62 + 0.1);
    dot(10.85, 9.35, 2.05, 0.45, '#ff4d4d', 20.3, { class: 'sttally' });
  }
  // Роборука: основание, два звена с шарнирами, камера смотрит на подиум.
  if (have.has('robot')) {
    cylinder(10.6, 1.6, 0, 0.45, 0.4, '#f0883e', '#c4641f', 12.2);
    line([[10.6, 1.6, 0.45], [10.6, 1.6, 1.9]], '#f0883e', 1.6, 12.3);
    dot(10.6, 1.6, 1.9, 0.9, '#30363d', 12.35);
    line([[10.6, 1.6, 1.9], [9.3, 2.0, 2.5]], '#f0883e', 1.3, 12.4);
    dot(9.3, 2.0, 2.5, 0.75, '#30363d', 12.45);
    box(8.5, 9.3, 1.75, 2.25, 2.15, 2.65, '#3d444d', '#161b22', '#21262d');
    box(8.25, 8.5, 1.85, 2.15, 2.25, 2.55, '#58a6ff', '#1f6feb', '#1f6feb');
  }
  // Телескопический кран: стойка, длинная стрела над циклорамой с камерой, противовес.
  if (have.has('telescope')) {
    box(12.5, 13.3, 3.4, 4.2, 0, 0.3, '#30363d', '#21262d', '#161b22');
    line([[12.9, 3.8, 0.3], [12.9, 3.8, 2.6]], '#8b949e', 1.1, 16.5);
    line([[14.6, 4.4, 2.2], [9.2, 3.0, 3.6]], '#c9d1d9', 0.9, 17);
    box(14.4, 15.0, 4.2, 4.8, 1.8, 2.4, '#484f58', '#30363d', '#21262d');
    box(8.8, 9.5, 2.7, 3.3, 3.1, 3.6, '#3d444d', '#161b22', '#21262d');
    dot(8.85, 3.0, 3.35, 0.45, '#58a6ff', 17.1);
  }
  // Бар: стойка, бутылки, табуреты.
  if (have.has('bar')) {
    box(19.5, 24.1, 15.4, 16.1, 0, 1.15, '#6e4a26', '#5c3d22', '#4a3018');
    box(19.4, 24.2, 15.3, 16.2, 1.15, 1.3, '#d29922', '#b07d12', '#9e6a03');
    [['#3fb950', 19.9], ['#d2a8ff', 20.5], ['#ffa657', 21.2], ['#79c0ff', 22.9], ['#f778ba', 23.6]].forEach(([color, x]) => box(x, x + 0.25, 15.5, 15.75, 1.3, 1.85, color, color, color));
    glow(21.8, 15.8, 0, 16, 'url(#st-pink)', -4);
    for (const [x, y] of BAR_SEATS) {
      box(x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0, 0.75, '#8b949e', '#6e7681', '#6e7681');
      cylinder(x, y, 0.75, 0.85, 0.32, '#f85149', '#b62324', x + y + 0.2);
    }
  }

  // Персонажи.
  const people = el('g');
  const s = 0.375;
  cast.forEach((person, n) => {
    const [sx, sy, back, sit] = person.slot;
    const wp = workPose(person.role, person.at, person.idle);
    const [x, y0] = P(sx, sy, 0);
    // Сидя лицом к нам (скамейка) — чуть выше: бёдра на сиденье, ноги свисают перед ним.
    const y = y0 - (sit && !back ? 1 : 0);
    const holder = el('g', { class: 'stperson', 'data-person': person.name, tabindex: 0, role: 'button', 'aria-label': labels.person?.(person) ?? person.name });
    holder.style.transform = `translate(${f(x)}px, ${f(y)}px)`;
    holder.addEventListener('click', (event) => { event.stopPropagation(); onPick(person.name); });
    holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(person.name); } });
    holder.append(el('ellipse', { cx: 0, cy: 0, rx: 5.2, ry: 2.3, fill: '#000000', opacity: 0.42 }));
    if (selected === person.name) holder.append(el('ellipse', { cx: 0, cy: 0, rx: 7, ry: 3.2, fill: 'none', class: 'string' }));
    const scale = el('g', { transform: `scale(${s})` });
    const bob = el('g', { class: 'stbob' }, [figure(person.look, { back: Boolean(back), sit: Boolean(sit), pose: wp.pose, tool: wp.tool, typing: wp.typing, sleep: wp.sleep })]);
    bob.style.animationDelay = `-${(n * 0.43).toFixed(2)}s`;
    paint(scale, person.look);
    // Отдельная группа для разворота по направлению ходьбы.
    scale.append(el('g', { class: 'stflip' }, [bob]));
    holder.append(scale);
    if (wp.glow) holder.append(el('ellipse', { cx: 2, cy: -12, rx: 5, ry: 4, fill: 'url(#st-cool)', class: 'stglow stphone' }));
    if (wp.flash) {
      const [fx, fy] = P(7.2, 2.2, 1.6);
      holder.append(el('circle', { cx: f(fx - x), cy: f(fy - y), r: 3.5, fill: '#ffffff', class: 'stglow stflash' }));
      glow(7.2, 2.2, 0, 22, 'url(#st-cool)', 6, 'stflash');
    }
    if (wp.sleep) {
      // Сидя голова ниже: буквы сна — сразу над ней.
      const top = sit ? -12 : -14;
      for (const [i, [zx, zy, char]] of [[3, top, 'z'], [4.5, top - 2, 'z'], [6, top - 4, 'Z']].entries()) {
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
    [labels.zone?.('mirror') ?? 'mirror', 0, 3.2, 1, 7, 'mirror'], [labels.zone?.('desk') ?? 'desk', 0, 10, 11, D, ''], [labels.zone?.('bench') ?? 'bench', 12.2, 19, 7.8, 13.2, ''],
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
