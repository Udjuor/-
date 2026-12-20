'use strict';
// Настройки хранятся в обычном config.ini, чтобы администратор мог
// подготовить его заранее или поправить в блокноте.
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const LANGUAGES = ['auto', 'ru', 'en'];
/** Языки прежних версий: такие устройства переходят на английский. */
const DROPPED_LANGUAGES = ['es', 'zh', 'ja', 'ko'];

function parseIni(text) {
  const values = {};
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(';') || line.startsWith('#') || line.startsWith('[')) continue;
    const eq = line.indexOf('=');
    if (eq > 0) values[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return values;
}

const splitPeers = (text) => String(text || '').split(/[\s,;]+/).filter(Boolean);

function saveConfig(homeDir, config) {
  fs.mkdirSync(homeDir, { recursive: true });
  const lines = [
    '[calendar]',
    `dataDir=${config.dataDir}`,
    `deviceId=${config.deviceId}`,
    `deviceName=${config.deviceName}`,
    `syncKey=${config.syncKey}`,
    `peers=${config.peers.join(',')}`,
    `showAll=${config.showAll ? 1 : 0}`,
    `theme=${config.theme}`,
    `uiSize=${config.uiSize}`,
    `lightMode=${config.lightMode}`,
    `tier=${config.tier}`,
    `lang=${config.lang}`,
    `setupDone=${config.setupDone ? 1 : 0}`,
    `memoFrom=${config.memoFrom}`,
    `memoSigner=${config.memoSigner}`,
    `reportTo=${config.reportTo}`,
    `teacherName=${config.teacherName}`,
    `scheduleGroups=${(config.scheduleGroups ?? []).join(',')}`,
    `backupDir=${config.backupDir}`,
    `summaryAuto=${config.summaryAuto ? 1 : 0}`,
    `summaryDir=${config.summaryDir}`,
    `summaryWeek=${config.summaryWeek}`,
    `access=${config.access ?? ''}`,
    `sitimAddress=${config.sitimAddress ?? ''}`,
    `sitimCode=${config.sitimCode ?? ''}`,
  ];
  fs.writeFileSync(path.join(homeDir, 'config.ini'), `${lines.join('\r\n')}\r\n`, 'utf8');
}

/** Папка данных из настроек, записанных до переезда из StudentCalendar. */
function movedDataDir(dataDir, homeDir) {
  const old = path.join(path.dirname(homeDir), 'StudentCalendar');
  if (!dataDir || homeDir === old || !dataDir.startsWith(`${old}${path.sep}`) || fs.existsSync(dataDir)) return dataDir;
  return path.join(homeDir, dataDir.slice(old.length));
}


function loadConfig(homeDir) {
  const file = path.join(homeDir, 'config.ini');
  let values = {};
  try {
    values = parseIni(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('config.ini не прочитан:', err.message);
  }
  const config = {
    dataDir: movedDataDir(values.dataDir, homeDir) || path.join(homeDir, 'data'),
    deviceId: values.deviceId || crypto.randomUUID(),
    deviceName: values.deviceName || os.hostname(),
    syncKey: values.syncKey || '',
    peers: splitPeers(values.peers),
    showAll: values.showAll === '1',
    theme: ['dark', 'light', 'system'].includes(values.theme) ? values.theme : 'dark',
    uiSize: ['small', 'medium', 'large'].includes(values.uiSize) ? values.uiSize : 'medium',
    // Лёгкий режим для слабых компьютеров: без анимаций и праздничного оформления.
    lightMode: ['auto', 'on', 'off'].includes(values.lightMode) ? values.lightMode : 'auto',
    // Уровень компьютера преподавателей: главный хранит всё, преподавательский — текущий семестр.
    // Панель (клиентская редакция) всегда хранит только ближние недели.
    tier: values.tier === 'teacher' ? 'teacher' : 'main',
    // Уже работающие устройства остаются на русском, новые определяют язык по Windows.
    // Мастер первого запуска: не для работающих устройств и не для установки с готовым ключом.
    setupDone: values.setupDone === undefined ? Boolean(values.deviceId || values.syncKey) : values.setupDone === '1',
    lang: LANGUAGES.includes(values.lang) ? values.lang
      : DROPPED_LANGUAGES.includes(values.lang) ? 'en'
      : (values.deviceId ? 'ru' : 'auto'),
    memoFrom: values.memoFrom || 'Семенова И. А.',
    memoSigner: values.memoSigner || 'Семенов И. А.',
    // Кому докладная о нарушениях студента.
    reportTo: values.reportTo || 'Заместителю директора по учебной части Габышеву Р. А.',
    // Чей это компьютер: по этому ФИО кнопка «Мой отчёт» собирает отчёт преподавателя.
    teacherName: values.teacherName || '',
    // Группы своего ПЦК для загрузки расписания. Пусто — все группы файла.
    scheduleGroups: String(values.scheduleGroups ?? '').split(',').map((code) => code.trim()).filter(Boolean),
    backupDir: values.backupDir || path.join(homeDir, 'backups'),
    // Сводка для учебной части: сама сохраняется по понедельникам за прошлую неделю.
    summaryAuto: values.summaryAuto === '1',
    summaryDir: values.summaryDir || '',
    summaryWeek: /^\d{4}-\d{2}-\d{2}$/.test(values.summaryWeek ?? '') ? values.summaryWeek : '',
    // Код доступа при разделении по ПЦК: полный (учебная часть) или с пропусками (ПЦК, куратор, панель).
    access: values.access || '',
    // Связь с «Ситим»: адрес основного компьютера карты ПЦК и код связи из её настроек.
    sitimAddress: values.sitimAddress || '',
    sitimCode: values.sitimCode || '',
  };
  if (!values.deviceId) {
    try {
      saveConfig(homeDir, config);
    } catch (err) {
      console.error('Номер устройства не сохранён:', err.message);
    }
  }
  return config;
}

module.exports = { loadConfig, saveConfig, parseIni, splitPeers, LANGUAGES };
