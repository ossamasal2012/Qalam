import type {DocumentRecord} from '../document-model/types';
import {escapeHtml, sanitizeFileName, sanitizeImportedHtml} from '../utils/sanitize';
import {formatPageNumber} from '../utils/metrics';
import {
  buildPhysicalSheets,
  buildSheetSvgMarks,
  getColorFilterCss,
  getMarksMarginMm,
  getMirrorTransformCss,
  getPrintPaperDimensionsMm,
  resolvePagesToPrint,
} from './printEngine';
import {PRINT_STAMP_LABELS, type PhysicalSheet, type PrintSettings} from './printTypes';

const MM_TO_PDF_PT = 72 / 25.4;

export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
}

/**
 * Dependency-free pure PDF 1.4 binary writer.
 * Embeds JPEG sheet rasters at exact millimeter MediaBox sizes.
 * Compatible with Node.js (unit tests) and every modern browser.
 */
export function buildPdfFromJpegs(pages: PdfJpegPage[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('Cannot generate PDF with 0 pages.');
  }

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // index 0 = free object
  let bytePos = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    bytePos += bytes.length;
  };

  const pushStr = (str: string) => {
    pushBytes(enc.encode(str));
  };

  const startObj = (id: number) => {
    offsets[id] = bytePos;
    pushStr(`${id} 0 obj\n`);
  };

  const endObj = () => {
    pushStr('\nendobj\n');
  };

  // Header with binary comment bytes per PDF 1.4 spec
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageIds = pages.map((_, i) => 3 + i * 3 + 2);

  // 1: Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  // 2: Pages
  startObj(2);
  pushStr(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  endObj();

  pages.forEach((p, i) => {
    const imgId = 3 + i * 3;
    const contentId = 3 + i * 3 + 1;
    const pageId = 3 + i * 3 + 2;
    const wPt = (p.widthMm * MM_TO_PDF_PT).toFixed(2);
    const hPt = (p.heightMm * MM_TO_PDF_PT).toFixed(2);

    // Image XObject
    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream');
    endObj();

    // Content stream drawing image edge-to-edge
    const streamStr = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im${i} Do\nQ\n`;
    const streamBytes = enc.encode(streamStr);
    startObj(contentId);
    pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('endstream');
    endObj();

    // Page dictionary
    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
        `/Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    endObj();
  });

  // Cross-reference table
  const xrefPos = bytePos;
  const totalObjs = 3 + pages.length * 3;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  );

  // Merge chunks
  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

function base64ToUint8(b64: string): Uint8Array {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function buildEffectiveMarginsMm(doc: DocumentRecord, printSettings: PrintSettings, pageNumber: number) {
  let base =
    printSettings.marginPreset === 'document'
      ? {...doc.pageSettings.margins}
      : printSettings.marginPreset === 'none'
        ? {top: 0, right: 0, bottom: 0, left: 0}
        : printSettings.marginPreset === 'narrow'
          ? {top: 10, right: 10, bottom: 10, left: 10}
          : printSettings.marginPreset === 'wide'
            ? {top: 25.4, right: 38, bottom: 25.4, left: 38}
            : printSettings.marginPreset === 'normal'
              ? {top: 20, right: 20, bottom: 20, left: 20}
              : {...printSettings.marginsMm};

  const gutter = Math.max(0, printSettings.gutterMm || 0);
  if (gutter > 0) {
    if (printSettings.gutterSide === 'top') {
      base.top += gutter;
    } else if (doc.direction === 'rtl') {
      if (printSettings.mirroredMargins && pageNumber % 2 === 0) base.left += gutter;
      else base.right += gutter;
    } else {
      if (printSettings.mirroredMargins && pageNumber % 2 === 0) base.right += gutter;
      else base.left += gutter;
    }
  }
  return base;
}

export function buildDocumentCssForPrint(doc: DocumentRecord, printSettings: PrintSettings): string {
  const pageBg = printSettings.printBackgrounds ? doc.pageSettings.pageColor || '#ffffff' : '#ffffff';
  const bgStrip = printSettings.printBackgrounds
    ? ''
    : '.q-doc-body blockquote, .q-doc-body pre, .q-doc-body code, .q-doc-body th, .q-doc-body td { background: transparent !important; }';

  return `
    .q-doc-body {
      font-family: "IBM Plex Sans Arabic", "Amiri", "Cairo", "Plus Jakarta Sans", system-ui, sans-serif;
      color: #1a1d21;
      font-size: 11.5pt;
      line-height: 1.55;
      direction: ${doc.direction};
      text-align: ${doc.direction === 'rtl' ? 'right' : 'left'};
      unicode-bidi: plaintext;
      word-break: break-word;
    }
    .q-doc-body p { margin: 0 0 0.55em 0; }
    .q-doc-body h1 { font-size: 1.9em; font-weight: 700; color: #123e7a; margin: 0.4em 0 0.35em; line-height: 1.25; }
    .q-doc-body h2 { font-size: 1.4em; font-weight: 700; color: #185ABD; margin: 0.55em 0 0.3em; line-height: 1.3; }
    .q-doc-body h3 { font-size: 1.15em; font-weight: 600; color: #21354f; margin: 0.45em 0 0.25em; }
    .q-doc-body ul { list-style-type: disc; padding-inline-start: 1.5em; margin: 0 0 0.55em; }
    .q-doc-body ol { list-style-type: decimal; padding-inline-start: 1.5em; margin: 0 0 0.55em; }
    .q-doc-body li { margin-bottom: 0.2em; display: list-item; }
    .q-doc-body blockquote { margin: 0.6em 0; padding: 0.45em 0.9em; border-inline-start: 3px solid #185ABD; background: #f4f7fc; color: #334155; font-style: italic; }
    .q-doc-body table { border-collapse: collapse; width: 100%; margin: 0.6em 0; table-layout: fixed; }
    .q-doc-body th, .q-doc-body td { border: 1px solid #9aa5b4; padding: 5px 8px; vertical-align: top; }
    .q-doc-body th { background: #185ABD; font-weight: 700; color: #ffffff; border-color: #124594; }
    .q-doc-body img { max-width: 100%; height: auto; }
    .q-doc-body pre { background: #f4f5f7; border: 1px solid #dfe3e8; padding: 8px 10px; border-radius: 4px; direction: ltr; text-align: left; font-size: 0.85em; }
    .q-doc-body code { background: #f0f2f5; padding: 1px 4px; border-radius: 3px; font-size: 0.88em; }
    .q-doc-body .qalam-page-break { display: none; }
    .q-page-surface { background: ${pageBg}; position: relative; overflow: hidden; }
    ${bgStrip}
  `;
}

/**
 * Splits a document's HTML roughly into per-page fragments using explicit page breaks
 * and block height heuristics so each sheet cell displays real content for that page.
 */
export function splitHtmlIntoLogicalPages(html: string, totalPages: number): string[] {
  const safeTotal = Math.max(1, totalPages);
  // First split on explicit Qalam page breaks
  const explicit = html
    .split(/<div[^>]*data-type=["']page-break["'][^>]*>[\s\S]*?<\/div>|<div[^>]*class=["'][^"']*qalam-page-break[^"']*["'][^>]*>[\s\S]*?<\/div>/gi)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (explicit.length >= safeTotal) {
    return explicit.slice(0, safeTotal);
  }
  if (explicit.length > 1 && safeTotal === explicit.length) {
    return explicit;
  }

  // Fallback: distribute top-level blocks evenly across safeTotal pages
  if (safeTotal === 1) return [html];

  const blocks =
    html.match(/<(p|h[1-6]|ul|ol|table|blockquote|pre|hr|div|figure)\b[\s\S]*?<\/\1>|<hr\b[^>]*\/?>/gi) || [];

  if (blocks.length === 0) {
    return [html];
  }

  const pages: string[] = [];
  if (explicit.length > 1) {
    // Keep explicit chunks and subdivide only if fewer than totalPages
    return Array.from({length: safeTotal}, (_, idx) => explicit[idx] || '');
  }

  const perPage = Math.ceil(blocks.length / safeTotal);
  for (let i = 0; i < safeTotal; i++) {
    const slice = blocks.slice(i * perPage, (i + 1) * perPage).join('');
    pages.push(slice);
  }
  return pages;
}

/**
 * Builds the inner HTML for one physical sheet (in mm units) including:
 * N-up / booklet / poster tiling, margins, header/footer, page numbers,
 * watermark, stamp, color filters, mirror flip, and vector SVG prepress marks.
 */
export function buildSheetMarkup(
  doc: DocumentRecord,
  logicalPages: string[],
  sheet: PhysicalSheet,
  printSettings: PrintSettings,
  totalLogicalPages: number,
  uiLang: 'ar' | 'en'
): string {
  const {widthMm, heightMm} = getPrintPaperDimensionsMm(printSettings);
  const bleedMm = Math.max(0, printSettings.bleedMm || 0);
  const marksMarginMm = getMarksMarginMm(printSettings);
  const totalW = widthMm + (bleedMm + marksMarginMm) * 2;
  const totalH = heightMm + (bleedMm + marksMarginMm) * 2;
  const filterCss = getColorFilterCss(printSettings);
  const mirrorCss = getMirrorTransformCss(printSettings);
  const scaleFactor =
    printSettings.scaleMode === 'custom'
      ? Math.max(0.25, Math.min(4, printSettings.scalePercent / 100))
      : printSettings.scaleMode === 'actual'
        ? 1
        : 1;

  const pageBg = printSettings.printBackgrounds ? doc.pageSettings.pageColor || '#ffffff' : '#ffffff';
  const cellW = widthMm / sheet.cols;
  const cellH = heightMm / sheet.rows;

  const nowStr = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());
  const slug = `${doc.title.slice(0, 28)} | ${widthMm}x${heightMm}mm | ${sheet.face.toUpperCase()} S${sheet.sheetIndex} C${sheet.copyIndex} | ${nowStr}`;
  const svgMarks = buildSheetSvgMarks(widthMm, heightMm, printSettings, slug);

  const stampCfg = printSettings.stamp !== 'none' ? PRINT_STAMP_LABELS[printSettings.stamp] : null;

  const cellsHtml = sheet.cells
    .map((cell, idx) => {
      const col = idx % sheet.cols;
      const row = Math.floor(idx / sheet.cols);
      const borderStyle =
        printSettings.nUpBorder && (sheet.cols > 1 || sheet.rows > 1)
          ? 'border:0.35mm solid #94a3b8;'
          : '';

      if (cell.pageNumber === null) {
        return `<div style="position:absolute;left:${col * cellW}mm;top:${row * cellH}mm;width:${cellW}mm;height:${cellH}mm;${borderStyle}background:${pageBg};"></div>`;
      }

      const content = sanitizeImportedHtml(logicalPages[cell.pageNumber - 1] ?? '');
      const margins = buildEffectiveMarginsMm(doc, printSettings, cell.pageNumber);
      const mScale = sheet.cols > 1 ? 1 / sheet.cols : 1;
      const showHeader = printSettings.includeHeaderFooter && doc.pageSettings.headerText && !(doc.pageSettings.differentFirstPage && cell.pageNumber === 1);
      const showFooter = printSettings.includeHeaderFooter && (doc.pageSettings.footerText || printSettings.includePageNumbers);
      const formattedNum = formatPageNumber(cell.pageNumber, doc.pageSettings.pageNumberFormat);
      const totalFormatted = formatPageNumber(totalLogicalPages, doc.pageSettings.pageNumberFormat);
      const showNum = printSettings.includePageNumbers && !(doc.pageSettings.hidePageNumberOnFirst && cell.pageNumber === 1);
      const footerLine = [
        doc.pageSettings.footerText ? escapeHtml(doc.pageSettings.footerText) : '',
        showNum ? `${uiLang === 'ar' ? 'صفحة' : 'Page'} ${formattedNum} / ${totalFormatted}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      // Poster tiling transform if active
      const posterStyle =
        printSettings.impositionMode === 'poster' &&
        typeof cell.tileCol === 'number' &&
        typeof cell.tileRow === 'number'
          ? (() => {
              const pCols = Math.max(1, printSettings.posterCols);
              const pRows = Math.max(1, printSettings.posterRows);
              const overlap = Math.max(0, printSettings.posterOverlapMm || 0);
              const fullW = pCols * cellW - (pCols - 1) * overlap;
              const fullH = pRows * cellH - (pRows - 1) * overlap;
              const tx = -(cell.tileCol * (cellW - overlap));
              const ty = -(cell.tileRow * (cellH - overlap));
              return {fullW, fullH, tx, ty};
            })()
          : null;

      const innerContentHtml = posterStyle
        ? `<div style="position:absolute;left:${posterStyle.tx}mm;top:${posterStyle.ty}mm;width:${posterStyle.fullW}mm;height:${posterStyle.fullH}mm;padding:${margins.top * pScale(printSettings)}mm ${margins.right * pScale(printSettings)}mm ${margins.bottom * pScale(printSettings)}mm ${margins.left * pScale(printSettings)}mm;overflow:hidden;">
             <div class="q-doc-body" style="font-size:${11.5 * pScale(printSettings)}pt;">${content}</div>
           </div>`
        : `<div style="position:relative;width:100%;height:100%;padding:${margins.top * mScale}mm ${margins.right * mScale}mm ${margins.bottom * mScale}mm ${margins.left * mScale}mm;display:flex;flex-direction:column;justify-content:space-between;transform:scale(${scaleFactor});transform-origin:top center;">
             ${showHeader ? `<div style="font-size:${8 * mScale}pt;color:#64748b;border-bottom:0.2mm solid #e2e8f0;padding-bottom:${1.5 * mScale}mm;margin-bottom:${2 * mScale}mm;">${escapeHtml(doc.pageSettings.headerText)}</div>` : ''}
             <div class="q-doc-body" style="flex:1;overflow:hidden;font-size:${11.5 * mScale}pt;">${content}</div>
             ${showFooter ? `<div style="font-size:${8 * mScale}pt;color:#64748b;border-top:0.2mm solid #e2e8f0;padding-top:${1.5 * mScale}mm;margin-top:${2 * mScale}mm;text-align:center;">${footerLine}</div>` : ''}
           </div>`;

      const watermarkHtml = printSettings.watermark.enabled && printSettings.watermark.text
        ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:10;overflow:hidden;">
             <span style="transform:rotate(${printSettings.watermark.angle}deg);color:${escapeHtml(printSettings.watermark.color)};opacity:${printSettings.watermark.opacity};font-size:${printSettings.watermark.sizePt * mScale}pt;font-weight:800;white-space:nowrap;letter-spacing:0.04em;">${escapeHtml(printSettings.watermark.text)}</span>
           </div>`
        : '';

      const stampHtml = stampCfg
        ? `<div style="position:absolute;top:${10 * mScale}mm;${doc.direction === 'rtl' ? `left:${10 * mScale}mm` : `right:${10 * mScale}mm`};transform:rotate(-12deg);border:${0.8 * mScale}mm solid ${stampCfg.color};color:${stampCfg.color};padding:${1.2 * mScale}mm ${4 * mScale}mm;font-size:${11 * mScale}pt;font-weight:800;letter-spacing:0.08em;opacity:0.82;border-radius:1.2mm;pointer-events:none;z-index:12;">${uiLang === 'ar' ? stampCfg.ar : stampCfg.en}</div>`
        : '';

      return `<div style="position:absolute;left:${col * cellW}mm;top:${row * cellH}mm;width:${cellW}mm;height:${cellH}mm;overflow:hidden;background:${pageBg};${borderStyle}">
        ${innerContentHtml}
        ${watermarkHtml}
        ${stampHtml}
      </div>`;
    })
    .join('');

  return `
    <div class="q-print-sheet" style="position:relative;width:${totalW}mm;height:${totalH}mm;background:#ffffff;overflow:hidden;page-break-after:always;break-after:page;">
      <div style="position:absolute;left:${marksMarginMm}mm;top:${marksMarginMm}mm;width:${widthMm + bleedMm * 2}mm;height:${heightMm + bleedMm * 2}mm;background:${pageBg};overflow:hidden;filter:${filterCss};transform:${mirrorCss};">
        <div style="position:absolute;left:${bleedMm}mm;top:${bleedMm}mm;width:${widthMm}mm;height:${heightMm}mm;">
          ${cellsHtml}
        </div>
      </div>
      ${svgMarks}
    </div>
  `;
}

function pScale(ps: PrintSettings): number {
  return Math.max(1, (ps.posterCols + ps.posterRows) / 2);
}

/**
 * Generates a fully self-contained standalone printable HTML document containing all imposed sheets.
 */
export function buildStandalonePrintHtml(
  doc: DocumentRecord,
  htmlBody: string,
  printSettings: PrintSettings,
  uiLang: 'ar' | 'en',
  autoPrint = false
): string {
  const {widthMm, heightMm} = getPrintPaperDimensionsMm(printSettings);
  const bleedMm = Math.max(0, printSettings.bleedMm || 0);
  const marksMarginMm = getMarksMarginMm(printSettings);
  const totalW = widthMm + (bleedMm + marksMarginMm) * 2;
  const totalH = heightMm + (bleedMm + marksMarginMm) * 2;

  const logicalPages = splitHtmlIntoLogicalPages(htmlBody, doc.pageCount);
  const sheets = buildPhysicalSheets(logicalPages.length, printSettings, 1);

  const sheetsHtml = sheets
    .map((sh) => buildSheetMarkup(doc, logicalPages, sh, printSettings, logicalPages.length, uiLang))
    .join('');

  const commentsAppendix =
    printSettings.includeComments && doc.comments.length > 0
      ? `<div class="q-print-sheet" style="position:relative;width:${totalW}mm;height:${totalH}mm;padding:18mm;background:#ffffff;direction:${doc.direction};">
          <h2 style="font-size:15pt;color:#185ABD;margin-bottom:8mm;">${uiLang === 'ar' ? 'ملخص التعليقات والمراجعة' : 'Comments & Review Summary'}</h2>
          ${doc.comments
            .map(
              (c) => `<div style="border-bottom:0.2mm solid #cbd5e1;padding:3mm 0;font-size:10pt;">
                <strong>${escapeHtml(c.author)}</strong> — <span>${escapeHtml(c.content)}</span>
              </div>`
            )
            .join('')}
        </div>`
      : '';

  const printScript = autoPrint
    ? `<script>window.addEventListener('load',function(){setTimeout(function(){window.focus();window.print();},250);});</script>`
    : '';

  return `<!doctype html>
<html lang="${uiLang}" dir="${doc.direction}">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(doc.title)} — Qalam Print</title>
<style>
  @page { size: ${totalW}mm ${totalH}mm; margin: 0; }
  html, body { margin: 0; padding: 0; background: #1e293b; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .q-print-sheet { margin: 12px auto; box-shadow: 0 8px 28px rgba(0,0,0,0.35); }
  @media print {
    html, body { background: #ffffff !important; }
    .q-print-sheet { margin: 0 !important; box-shadow: none !important; }
  }
  ${buildDocumentCssForPrint(doc, printSettings)}
</style>
</head>
<body>
${sheetsHtml}
${commentsAppendix}
${printScript}
</body>
</html>`;
}

const XML_NAMED_ENTITIES: Record<string, string> = {
  nbsp: '&#160;',
  mdash: '&#8212;',
  ndash: '&#8211;',
  laquo: '&#171;',
  raquo: '&#187;',
  lsquo: '&#8216;',
  rsquo: '&#8217;',
  ldquo: '&#8220;',
  rdquo: '&#8221;',
  hellip: '&#8230;',
  bull: '&#8226;',
  middot: '&#183;',
  copy: '&#169;',
  reg: '&#174;',
  trade: '&#8482;',
  times: '&#215;',
  divide: '&#247;',
  plusmn: '&#177;',
  deg: '&#176;',
  sect: '&#167;',
  para: '&#182;',
  euro: '&#8364;',
  pound: '&#163;',
  yen: '&#165;',
  cent: '&#162;',
  rarr: '&#8594;',
  larr: '&#8592;',
  harr: '&#8596;',
};

const XML_SAFE_ENTITIES = new Set(['amp', 'lt', 'gt', 'quot', 'apos']);

export function normalizeToXhtml(html: string): string {
  return html
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => {
      const lower = name.toLowerCase();
      if (XML_SAFE_ENTITIES.has(lower)) return match;
      return XML_NAMED_ENTITIES[lower] ?? `&amp;${name};`;
    })
    .replace(/&(?!#(?:\d+|x[0-9a-fA-F]+);|[a-zA-Z]+;)/g, '&amp;')
    .replace(
      /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)(\b(?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/gi,
      (_match, tag: string, attrs: string) => `<${tag}${attrs}/>`
    );
}

/**
 * Renders one imposed sheet to JPEG bytes via SVG foreignObject -> Canvas.
 * Uses Chromium/browser native HarfBuzz Arabic shaper so letters stay connected.
 */
async function renderSheetToJpeg(
  doc: DocumentRecord,
  sheetHtml: string,
  totalWMm: number,
  totalHMm: number,
  dpi: number,
  printSettings: PrintSettings
): Promise<PdfJpegPage> {
  // Clamp pixel budget so large posters stay snappy and never crash mobile tabs
  const effectiveDpi = Math.min(dpi, 220);
  const mmToPx = effectiveDpi / 25.4;
  const widthPx = Math.max(400, Math.min(2480, Math.round(totalWMm * mmToPx)));
  const heightPx = Math.max(400, Math.min(3508, Math.round(totalHMm * mmToPx)));

  const safeBody = normalizeToXhtml(sheetHtml);
  const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${totalWMm}mm;height:${totalHMm}mm;margin:0;padding:0;background:#fff;">
    <style>${buildDocumentCssForPrint(doc, printSettings)}</style>
    ${safeBody}
  </div>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${totalWMm * 3.7795275591} ${totalHMm * 3.7795275591}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject>` +
    `</svg>`;

  const rasterizeSvgString = async (svgStr: string): Promise<PdfJpegPage> => {
    // Use UTF-8 data URI (NOT Blob URL) so Chromium never taints the canvas on toDataURL()!
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG sheet rasterization failed'));
      el.src = svgDataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const b64 = dataUrl.split(',')[1] || '';
    return {
      jpegBytes: base64ToUint8(b64),
      widthPx,
      heightPx,
      widthMm: totalWMm,
      heightMm: totalHMm,
    };
  };

  try {
    return await rasterizeSvgString(svg);
  } catch (err) {
    // Fallback if a cross-origin external <img src="https://..."> tainted the canvas: strip remote img tags and retry
    const strippedSvg = svg.replace(/<img\b[^>]*src="https?:\/\/[^"]*"[^>]*\/?>/gi, '');
    if (strippedSvg !== svg) {
      return rasterizeSvgString(strippedSvg);
    }
    throw err;
  }
}

/**
 * Generates and downloads a real print-ready multi-page PDF DIRECTLY inside Qalam —
 * zero browser print dialog required!
 */
export async function exportPrintReadyPdf(
  doc: DocumentRecord,
  htmlBody: string,
  printSettings: PrintSettings,
  uiLang: 'ar' | 'en',
  onProgress?: (current: number, total: number) => void
): Promise<{sheetsExported: number; pagesPrinted: number}> {
  const {widthMm, heightMm} = getPrintPaperDimensionsMm(printSettings);
  const bleedMm = Math.max(0, printSettings.bleedMm || 0);
  const marksMarginMm = getMarksMarginMm(printSettings);
  const totalW = widthMm + (bleedMm + marksMarginMm) * 2;
  const totalH = heightMm + (bleedMm + marksMarginMm) * 2;

  const logicalPages = splitHtmlIntoLogicalPages(htmlBody, doc.pageCount);
  const sheets = buildPhysicalSheets(logicalPages.length, printSettings, 1);
  const pagesPrinted = resolvePagesToPrint(logicalPages.length, printSettings, 1).length;

  const pdfPages: PdfJpegPage[] = [];
  for (let i = 0; i < sheets.length; i++) {
    onProgress?.(i + 1, sheets.length);
    const markup = buildSheetMarkup(doc, logicalPages, sheets[i], printSettings, logicalPages.length, uiLang);
    const jpegPage = await renderSheetToJpeg(doc, markup, totalW, totalH, printSettings.dpi, printSettings);
    pdfPages.push(jpegPage);
  }

  const pdfBytes = buildPdfFromJpegs(pdfPages);
  const blob = new Blob([pdfBytes as unknown as BlobPart], {type: 'application/pdf'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(doc.title)}-print-ready.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {sheetsExported: sheets.length, pagesPrinted};
}

/**
 * Downloads a standalone self-contained print-ready HTML package containing all imposed sheets & marks.
 */
export function downloadStandalonePrintHtml(
  doc: DocumentRecord,
  htmlBody: string,
  printSettings: PrintSettings,
  uiLang: 'ar' | 'en'
): void {
  const html = buildStandalonePrintHtml(doc, htmlBody, printSettings, uiLang, false);
  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(doc.title)}-print-sheet.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Dispatches the exact composed prepress sheets through an isolated hidden iframe
 * so the user stays inside Qalam Print Studio with zero app chrome leaking onto paper.
 */
export function dispatchPrintToIframe(
  doc: DocumentRecord,
  htmlBody: string,
  printSettings: PrintSettings,
  uiLang: 'ar' | 'en'
): void {
  const html = buildStandalonePrintHtml(doc, htmlBody, printSettings, uiLang, false);
  const existing = document.getElementById('qalam-print-iframe');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'qalam-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  if (!win) {
    iframe.remove();
    throw new Error('Print frame unavailable.');
  }

  win.document.open();
  win.document.write(html);
  win.document.close();

  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      setTimeout(() => iframe.remove(), 4000);
    }
  }, 300);
}
