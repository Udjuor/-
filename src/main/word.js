'use strict';
// Документ Word (docx) из простых блоков: абзацы и таблицы. Нужен, чтобы докладную
// можно было открыть в Word, поправить и распечатать на бланке колледжа.
// Оформление — по правилам делопроизводства: A4, поля 30/15/20/20 мм, Times New Roman 14,
// абзацный отступ 1,25 см, таблица — 12 пт.
const { writeZip } = require('./memo');

/** Ширина текста на A4 с полями 30 и 15 мм, в twips (1/20 пункта). */
const PAGE = { width: 11906, height: 16838, top: 1134, bottom: 1134, left: 1701, right: 851 };
const TEXT_WIDTH = PAGE.width - PAGE.left - PAGE.right;
const MAX_BLOCKS = 400;
const MAX_TEXT = 4000;
const ALIGN = new Set(['left', 'center', 'right', 'both']);

const escape = (text) => String(text ?? '')
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
  .slice(0, MAX_TEXT)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const twips = (value, max) => (Number.isInteger(value) && value > 0 ? Math.min(value, max) : 0);

function run(text, { bold = false, size = 0 } = {}) {
  const props = [bold && '<w:b/>', size && `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`].filter(Boolean).join('');
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
}

function paragraph(block, size = 0) {
  const align = ALIGN.has(block.align) ? block.align : 'left';
  const ind = [
    twips(block.indent, 8000) && `w:left="${twips(block.indent, 8000)}"`,
    twips(block.firstLine, 2000) && `w:firstLine="${twips(block.firstLine, 2000)}"`,
  ].filter(Boolean).join(' ');
  const spacing = `<w:spacing w:before="${twips(block.before, 2000)}" w:after="${twips(block.after, 2000)}" w:line="240" w:lineRule="auto"/>`;
  const props = `<w:pPr>${block.keepNext ? '<w:keepNext/>' : ''}${spacing}${ind ? `<w:ind ${ind}/>` : ''}<w:jc w:val="${align}"/></w:pPr>`;
  return `<w:p>${props}${run(block.text, { bold: block.bold === true, size })}</w:p>`;
}

/**
 * Ширины столбцов: каждому — не меньше самого длинного слова (дата, время и «Преподаватель»
 * не переносятся по буквам), остальное место — пропорционально длине текста.
 */
const CHAR = 115; // средняя ширина знака Times New Roman 12 пт в twips
function columnWidths(head, rows) {
  if (!head.length) return [];
  const cells = head.map((name, i) => [String(name), ...rows.map((row) => String(row[i] ?? ''))]);
  // Заголовок полужирный: его знаки шире примерно на пятую часть.
  const longest = (text, k = 1) => Math.max(...text.split(/\s+/).map((part) => Math.ceil(part.length * k)));
  const word = cells.map(([name, ...list]) => Math.max(longest(name, 1.2), ...list.map((text) => longest(text))));
  const line = cells.map((list) => Math.max(...list.map((text) => text.length)));
  const min = word.map((n) => Math.min(Math.max(n * CHAR + 200, 450), 3200));
  const sumMin = min.reduce((a, b) => a + b, 0);
  let widths;
  if (sumMin >= TEXT_WIDTH) widths = min.map((w) => Math.floor((w * TEXT_WIDTH) / sumMin));
  else {
    const want = line.map((n, i) => Math.max(0, n * CHAR + 200 - min[i]));
    const sumWant = want.reduce((a, b) => a + b, 0);
    const extra = TEXT_WIDTH - sumMin;
    widths = min.map((w, i) => w + Math.floor(sumWant ? (extra * Math.min(want[i], extra)) / Math.max(sumWant, extra) : 0));
  }
  // Остаток — самому длинному по тексту столбцу.
  const widest = line.indexOf(Math.max(...line));
  widths[widest] += TEXT_WIDTH - widths.reduce((a, b) => a + b, 0);
  return widths;
}

function table(block) {
  const head = (Array.isArray(block.head) ? block.head : []).slice(0, 12).map(String);
  const rows = (Array.isArray(block.rows) ? block.rows : []).slice(0, 2000)
    .map((row) => head.map((_, i) => String((Array.isArray(row) ? row[i] : '') ?? '')));
  if (!head.length) return '';
  const widths = columnWidths(head, rows);
  const border = (side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`;
  const cell = (text, width, bold) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraph({ text, bold }, 24)}</w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${TEXT_WIDTH}" w:type="dxa"/><w:tblLayout w:type="fixed"/>`
    + `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('')}</w:tblBorders>`
    + '<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>'
    + `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
    + `<w:tr><w:trPr><w:tblHeader/></w:trPr>${head.map((name, i) => cell(name, widths[i], true)).join('')}</w:tr>`
    + rows.map((row) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row.map((text, i) => cell(text, widths[i], false)).join('')}</w:tr>`).join('')
    + '</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>';
}

function documentXml(blocks) {
  const body = (Array.isArray(blocks) ? blocks : []).slice(0, MAX_BLOCKS)
    .map((block) => (block?.type === 'table' ? table(block) : paragraph(block ?? {})))
    .join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + `<w:body>${body}<w:sectPr><w:pgSz w:w="${PAGE.width}" w:h="${PAGE.height}"/>`
    + `<w:pgMar w:top="${PAGE.top}" w:right="${PAGE.right}" w:bottom="${PAGE.bottom}" w:left="${PAGE.left}" w:header="709" w:footer="709" w:gutter="0"/>`
    + '</w:sectPr></w:body></w:document>';
}

const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
  + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>'
  + '<w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="ru-RU" w:eastAsia="ru-RU" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>'
  + '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
  + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
  + '</w:styles>';

const CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
  + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
  + '<Default Extension="xml" ContentType="application/xml"/>'
  + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
  + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
  + '</Types>';

const ROOT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
  + '</Relationships>';

const DOCUMENT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
  + '</Relationships>';

/**
 * Готовый docx. Блоки: { text, align, bold, indent, firstLine, before, after, keepNext }
 * или { type: 'table', head: [...], rows: [[...]] }.
 */
function buildWord(blocks) {
  const file = (name, text) => ({ name, data: Buffer.from(text, 'utf8') });
  return writeZip([
    file('[Content_Types].xml', CONTENT_TYPES),
    file('_rels/.rels', ROOT_RELS),
    file('word/_rels/document.xml.rels', DOCUMENT_RELS),
    file('word/document.xml', documentXml(blocks)),
    file('word/styles.xml', STYLES),
  ]);
}

module.exports = { buildWord, documentXml, TEXT_WIDTH };
