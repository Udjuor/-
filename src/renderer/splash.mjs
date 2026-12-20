// Панель-визитка при запуске. Окном и временем показа управляет главный процесс.
import { t, translatePage } from './i18n.mjs';

translatePage();
document.getElementById('splash-logo').append(Object.assign(document.createElement('img'), { src: 'icon.png', alt: '' }));
document.body.addEventListener('click', () => window.calendar.skipSplash(), { once: true });

const { version } = await window.calendar.getSettings();
document.getElementById('splash-version').textContent = t('Версия {0}', [version]);
