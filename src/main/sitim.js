'use strict';
// Связь с «Ситим» — картой ПЦК. Компьютер преподавателя пересылает на основной
// компьютер Ситим пары, мероприятия, отметки с панелей и справочник групп и студентов.
// Ситим только читает эти данные: в Kerdiis ничего не возвращается.
//
// Отправка — обычный HTTP POST по сети колледжа на http://<адрес>:17850/api/kerdiis
// с кодом связи, который выдаёт Ситим. Отправляется, только если что-то изменилось,
// и раз в 10 минут для проверки связи.
const crypto = require('node:crypto');

const SITIM_PORT = 17850;
const PAST_DAYS = 200;
const FUTURE_DAYS = 60;
const EVERY_MS = 60_000;
const HEARTBEAT_MS = 10 * 60_000;
const TIMEOUT_MS = 15_000;
const SENT_KINDS = new Set(['group', 'student', 'teacher']);

const dayISO = (ms) => new Date(ms).toLocaleDateString('sv');

/** Адрес вида 192.168.1.20 или 192.168.1.20:17850 → URL приёма Ситим. */
function sitimUrl(address) {
  const text = String(address ?? '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!/^[\w.-]+(:\d{1,5})?$/.test(text)) return null;
  return `http://${text.includes(':') ? text : `${text}:${SITIM_PORT}`}/api/kerdiis`;
}

/** Что уходит в Ситим: только нужные поля, без ролей, техники, студии и заметок. */
function snapshot(records, nowMs) {
  const from = dayISO(nowMs - PAST_DAYS * 86400000);
  const to = dayISO(nowMs + FUTURE_DAYS * 86400000);
  const since = new Date(nowMs - PAST_DAYS * 86400000).toISOString();
  const events = new Set();
  const out = [];
  for (const r of records) {
    if (r.kind || r.deleted) continue;
    if (r.date < from || r.date > to) continue;
    events.add(r.id);
    out.push({
      id: r.id, type: r.type, title: r.title, date: r.date, start: r.start, end: r.end,
      allDay: r.allDay === true, offsite: r.offsite === true, cancelled: r.cancelled === true, pending: r.pending === true,
      place: r.place, responsible: r.responsible, participants: r.participants, unit: r.unit ?? '',
      updatedAt: r.updatedAt, updatedBy: r.updatedBy,
    });
  }
  for (const r of records) {
    if (r.deleted) {
      if (r.updatedAt >= since) out.push({ id: r.id, deleted: true, updatedAt: r.updatedAt, updatedBy: r.updatedBy });
    } else if (r.kind === 'attendance' && events.has(r.eventId)) {
      out.push({
        id: r.id, kind: 'attendance', eventId: r.eventId, marks: r.marks,
        lock: r.lock ? { at: r.lock.at, teacher: r.lock.teacher, participants: r.lock.participants, excused: r.lock.excused } : null,
        start: r.start ? { at: r.start.at } : null,
        updatedAt: r.updatedAt, updatedBy: r.updatedBy,
      });
    } else if (SENT_KINDS.has(r.kind)) {
      const ref = { id: r.id, kind: r.kind, name: r.name, updatedAt: r.updatedAt, updatedBy: r.updatedBy };
      if (r.kind === 'student') ref.groupId = r.groupId ?? '';
      out.push(ref);
    }
  }
  return out;
}

class SitimLink {
  /**
   * @param options.store хранилище Kerdiis
   * @param options.settings () => { address, code, deviceId, deviceName, version }
   */
  constructor({ store, settings, fetchImpl = globalThis.fetch, clock = () => Date.now() }) {
    this.store = store;
    this.settings = settings;
    this.fetch = fetchImpl;
    this.clock = clock;
    this.lastHash = '';
    this.lastSent = 0;
    this.state = { ok: null, at: null, error: '', count: 0 };
    this.timer = null;
    this.busy = null;
  }

  start() {
    this.stop();
    this.timer = setInterval(() => this.tick().catch(() => {}), EVERY_MS);
    setTimeout(() => this.tick().catch(() => {}), 5000);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Настройки сменились: отправить заново при следующей проверке. */
  reset() {
    this.lastHash = '';
    this.lastSent = 0;
    this.state = { ok: null, at: null, error: '', count: 0 };
  }

  status() {
    const { address, code } = this.settings();
    return { address, hasCode: Boolean(code), on: Boolean(sitimUrl(address) && code), ...this.state };
  }

  async tick(force = false) {
    const { address, code } = this.settings();
    if (!sitimUrl(address) || !code) return this.status();
    if (this.busy) return this.busy;
    this.busy = this.send(force).finally(() => { this.busy = null; });
    return this.busy;
  }

  async send(force) {
    const { address, code, deviceId, deviceName, version } = this.settings();
    const now = this.clock();
    const records = snapshot(await this.store.records(), now);
    const hash = crypto.createHash('sha256').update(JSON.stringify(records)).digest('hex');
    if (!force && hash === this.lastHash && now - this.lastSent < HEARTBEAT_MS) return this.status();
    const body = JSON.stringify({ code, device: { id: deviceId, name: deviceName }, version, sentAt: new Date(now).toISOString(), records });
    try {
      const res = await this.fetch(sitimUrl(address), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const text = await res.text();
      if (!res.ok) throw Object.assign(new Error(text || `HTTP ${res.status}`), { status: res.status });
      this.lastHash = hash;
      this.lastSent = now;
      this.state = { ok: true, at: new Date(now).toISOString(), error: '', count: records.length };
    } catch (err) {
      const reason = err.status === 403 ? 'code'
        : err.status ? 'server'
        : err.name === 'TimeoutError' || err.name === 'AbortError' ? 'timeout'
        : 'offline';
      this.state = { ...this.state, ok: false, error: reason, failedAt: new Date(now).toISOString() };
    }
    return this.status();
  }
}

module.exports = { SitimLink, snapshot, sitimUrl, SITIM_PORT };
