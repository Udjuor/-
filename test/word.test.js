'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildWord, TEXT_WIDTH } = require('../src/main/word');
const { readZip } = require('../src/main/memo');

test('документ Word: части пакета, абзацы, таблица по ширине текста, экранирование', () => {
  const docx = buildWord([
    { text: 'Заместителю директора по учебной части Габышеву Р. А.', indent: 5103 },
    { text: 'ДОКЛАДНАЯ ЗАПИСКА', align: 'center', bold: true },
    { text: 'Закон «Об образовании» & правила <распорядка>', align: 'both', firstLine: 709 },
    { type: 'table', head: ['№', 'Дата', 'Преподаватель'], rows: [['1', '27.11.2026', 'Иванова А. А.'], ['2', '28.11.2026']] },
    { text: 'bad\u0001char', align: 'weird', indent: -5 },
  ]);
  const parts = new Map(readZip(docx).map((entry) => [entry.name, entry.data.toString('utf8')]));
  assert.deepEqual([...parts.keys()].sort(), ['[Content_Types].xml', '_rels/.rels', 'word/_rels/document.xml.rels', 'word/document.xml', 'word/styles.xml']);
  const xml = parts.get('word/document.xml');
  assert.match(xml, /w:left="5103"[\s\S]*Габышеву Р\. А\./);
  assert.match(xml, /<w:jc w:val="center"\/><\/w:pPr><w:r><w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">ДОКЛАДНАЯ ЗАПИСКА/);
  assert.match(xml, /«Об образовании» &amp; правила &lt;распорядка&gt;/);
  assert.match(xml, />badchar</, 'управляющие знаки убраны');
  assert.match(xml, /<w:jc w:val="left"\/>[^]*badchar/, 'незнакомое выравнивание — по левому краю');
  const grid = [...xml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1]));
  assert.equal(grid.length, 3);
  assert.equal(grid.reduce((a, b) => a + b, 0), TEXT_WIDTH, 'таблица ровно по ширине текста');
  assert.ok(grid[0] < grid[2], '№ уже, чем ФИО преподавателя');
  assert.equal((xml.match(/<w:tr>/g) ?? []).length, 3, 'заголовок и две строки; недостающие ячейки пустые');
  assert.match(xml, /<w:tblHeader\/>/, 'заголовок таблицы повторяется на каждой странице');
  assert.match(parts.get('word/styles.xml'), /Times New Roman[\s\S]*w:val="28"/);
});
