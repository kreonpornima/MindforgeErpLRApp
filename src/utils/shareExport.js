/**
 * shareExport.js
 * PDF : pure-JS minimal PDF generator — Helvetica/Helvetica-Bold (PDF standard
 *       fonts, always available in every viewer, zero embedding, zero libraries).
 * CSV : plain text via react-native-fs
 * Share: react-native-share
 */

import Share from 'react-native-share';
import RNFS from 'react-native-fs';

/* ─────────────────────────────────────────────────────────────
   ROW BUILDERS
   First row = headers, last row = totals, middle rows = data
───────────────────────────────────────────────────────────── */

export const buildSalesRows = (list, summary, formatCurrency) => {
  if (!list || list.length === 0) return [];

  const first   = list[0];
  const allKeys = Object.keys(first);
  const qtyKey  = allKeys.find(k => k.toLowerCase().includes('qty'));
  const uomKey  = allKeys.find(k => k.toLowerCase().includes('uom'));
  const titleKey = allKeys.find(k => k !== 'netamt' && k !== qtyKey && k !== uomKey);
  const hasQty  = Boolean(qtyKey);

  const headers = [titleKey ? humanise(titleKey) : 'Name'];
  if (hasQty) headers.push('Qty');
  headers.push('Amount');

  const rows = [headers];
  list.forEach(item => {
    const row = [(item[titleKey] ?? '-').toString()];
    if (hasQty) {
      let qty = parseFloat(item[qtyKey] || 0).toString();
      if (uomKey && item[uomKey]) qty += ` ${item[uomKey]}`;
      row.push(qty);
    }
    row.push(formatCurrency(item.netamt));
    rows.push(row);
  });

  const totalRow = new Array(headers.length).fill('');
  totalRow[0] = 'Total Amount';
  totalRow[totalRow.length - 1] = formatCurrency(summary?.totalAmount ?? 0);
  rows.push(totalRow);
  return rows;
};

export const buildBillRows = (list, summary, formatCurrency) => {
  if (!list || list.length === 0) return [];

  const headers = ['Party Name', 'Bill No', 'Date', 'Amount'];
  const rows    = [headers];
  list.forEach(item => {
    rows.push([
      item.partyname ?? '-',
      item.entno     ?? '-',
      formatEntDate(item.entdt),
      formatCurrency(item.netamt),
    ]);
  });
  rows.push(['Total Amount', '', '', formatCurrency(summary?.totalAmount ?? 0)]);
  return rows;
};

/* ─────────────────────────────────────────────────────────────
   SHARE FUNCTIONS
───────────────────────────────────────────────────────────── */

export const shareAsPDF = async (rows, title = 'Report') => {
  if (!rows || rows.length < 2) return;

  const pdfText  = buildPdf(rows, title);
  const fileName = `${sanitise(title)}_${timestamp()}.pdf`;
  const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

  await RNFS.writeFile(filePath, pdfText, 'utf8');

  await Share.open({
    url:          `file://${filePath}`,
    type:         'application/pdf',
    title:        `Share ${title}`,
    filename:     fileName,
    failOnCancel: false,
  });
};

export const shareAsCSV = async (rows, title = 'Report') => {
  const csv = rows
    .map(row =>
      row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','),
    )
    .join('\n');

  const fileName = `${sanitise(title)}_${timestamp()}.csv`;
  const filePath = `${RNFS.CachesDirectoryPath}/${fileName}`;
  await RNFS.writeFile(filePath, csv, 'utf8');

  await Share.open({
    url:          `file://${filePath}`,
    type:         'text/csv',
    title:        `Share ${title}`,
    filename:     fileName,
    failOnCancel: false,
  });
};

/* ─────────────────────────────────────────────────────────────
   PURE-JS PDF GENERATOR
   Uses Helvetica / Helvetica-Bold (PDF-14 standard fonts).
   These fonts are built into every PDF viewer — no embedding,
   no fontkit, no VFS, no Hermes incompatibility.
───────────────────────────────────────────────────────────── */

const PW = 595;   // A4 width  (pt)
const PH = 842;   // A4 height (pt)
const ML = 40;    // left/right margin
const LH = 16;    // line height
const CW = PW - ML * 2;

/** Escape a value as a safe PDF string literal (ASCII only). */
const pdfStr = v =>
  String(v ?? '')
    .replace(/₹/g,  'Rs.')
    .replace(/–/g,  '-')
    .replace(/—/g,  '-')
    .replace(/[^\x20-\x7E]/g, '')   // strip remaining non-ASCII
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

/** Zero-pad a number to 10 digits (for xref table). */
const p10 = n => String(n).padStart(10, '0');

/**
 * Build PDF page content streams.
 * Returns an array of strings (one per page).
 */
function buildPageStreams(rows, title) {
  const headers  = rows[0];
  const dataRows = rows.slice(1, -1);
  const totalRow = rows[rows.length - 1];
  const colW     = CW / headers.length;

  const pages = [];
  let   s     = '';
  let   y     = PH - ML;

  /** Flush current page and start a new one if not enough space. */
  const ensureY = (needed = LH) => {
    if (y - needed < ML + LH) {
      pages.push(s);
      s = '';
      y = PH - ML;
    }
  };

  // ── Title ──────────────────────────────────────────────────
  ensureY(30);
  s += `BT /F2 16 Tf ${ML} ${y} Td (${pdfStr(title)}) Tj ET\n`;
  y -= 26;

  // ── Date line ──────────────────────────────────────────────
  ensureY(16);
  s += `BT /F1 9 Tf ${ML} ${y} Td (Generated: ${pdfStr(new Date().toLocaleDateString('en-IN'))}) Tj ET\n`;
  y -= 18;

  // ── Column header row (blue bg, white text) ────────────────
  ensureY(LH + 6);
  s += `0.29 0.46 0.72 rg ${ML} ${y - 2} ${CW} ${LH + 2} re f\n1 g\n`;
  headers.forEach((h, i) => {
    s += `BT /F2 9 Tf ${ML + i * colW + 3} ${y} Td (${pdfStr(h)}) Tj ET\n`;
  });
  s += `0 g\n`;
  y -= LH + 6;

  // ── Data rows (alternating stripe) ────────────────────────
  dataRows.forEach((row, ri) => {
    ensureY(LH);
    if (ri % 2 === 1) {
      s += `0.95 0.97 1 rg ${ML} ${y - 2} ${CW} ${LH} re f\n0 g\n`;
    }
    row.forEach((cell, i) => {
      s += `BT /F1 9 Tf ${ML + i * colW + 3} ${y} Td (${pdfStr(cell)}) Tj ET\n`;
    });
    y -= LH;
  });

  // ── Total row (light blue bg, bold text) ──────────────────
  ensureY(LH + 6);
  s += `0.90 0.93 0.97 rg ${ML} ${y - 2} ${CW} ${LH + 2} re f\n0 g\n`;
  totalRow.forEach((cell, i) => {
    s += `BT /F2 9 Tf ${ML + i * colW + 3} ${y} Td (${pdfStr(cell)}) Tj ET\n`;
  });

  pages.push(s);
  return pages;
}

/**
 * Assemble a complete PDF string from page content streams.
 */
function assemblePdf(pageStreams) {
  const fontDict =
    '/F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica' +
    '       /Encoding /WinAnsiEncoding >>' +
    ' /F2 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold' +
    '       /Encoding /WinAnsiEncoding >>';

  // Collect all objects: { id, content }
  const objs = {};
  let nextId = 0;
  const newId = () => ++nextId;

  const catId    = newId(); // 1
  const pagesId  = newId(); // 2

  const pageIds = pageStreams.map(ps => {
    const csId = newId();
    const pgId = newId();
    objs[csId] =
      `<< /Length ${ps.length} >>\nstream\n${ps}\nendstream`;
    objs[pgId] =
      `<< /Type /Page /Parent ${pagesId} 0 R` +
      ` /MediaBox [0 0 ${PW} ${PH}]` +
      ` /Contents ${csId} 0 R` +
      ` /Resources << /Font << ${fontDict} >> >> >>`;
    return pgId;
  });

  objs[catId]   = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId] =
    `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}]` +
    ` /Count ${pageIds.length} >>`;

  // ── Emit objects in ID order ───────────────────────────────
  let body = '%PDF-1.4\n';
  const offsets = {};

  for (let id = 1; id <= nextId; id++) {
    offsets[id] = body.length;
    body += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }

  // ── Cross-reference table ──────────────────────────────────
  const xrefPos = body.length;
  body += `xref\n0 ${nextId + 1}\n`;
  body += `0000000000 65535 f \n`;
  for (let id = 1; id <= nextId; id++) {
    body += `${p10(offsets[id])} 00000 n \n`;
  }

  // ── Trailer ────────────────────────────────────────────────
  body +=
    `trailer\n<< /Size ${nextId + 1} /Root ${catId} 0 R >>\n` +
    `startxref\n${xrefPos}\n%%EOF`;

  return body;
}

/** Public: build a complete PDF string for the given rows + title. */
function buildPdf(rows, title) {
  const streams = buildPageStreams(rows, title);
  return assemblePdf(streams);
}

/* ─────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────── */

const humanise = key =>
  key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()).trim();

const sanitise = str => str.replace(/[^a-zA-Z0-9_-]/g, '_');

const timestamp = () => new Date().toISOString().slice(0, 10);

const formatEntDate = dateObj => {
  if (!dateObj?.date) return '';
  const parts = dateObj.date.split(' ')[0].split('-');
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
};
