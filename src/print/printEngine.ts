import {convertDigitsToLatin} from '../utils/arabicTools';
import {
  PRINT_PAPER_SIZES_MM,
  type PhysicalSheet,
  type PhysicalSheetCell,
  type PreflightWarning,
  type PrintPagesPerSheet,
  type PrintSettings,
  type PrintSummary,
} from './printTypes';

/**
 * Pure prepress, imposition, range parsing, preflight inspection, and vector SVG marks engine.
 * Zero DOM dependencies — 100% unit-testable with node:test.
 */

export function getPrintPaperDimensionsMm(settings: PrintSettings): {
  widthMm: number;
  heightMm: number;
} {
  const base =
    settings.paperSize === 'Custom'
      ? {
          width: Math.max(60, Math.min(1000, settings.customWidthMm || 210)),
          height: Math.max(60, Math.min(1400, settings.customHeightMm || 297)),
        }
      : PRINT_PAPER_SIZES_MM[settings.paperSize];

  return settings.orientation === 'landscape'
    ? {widthMm: base.height, heightMm: base.width}
    : {widthMm: base.width, heightMm: base.height};
}

/**
 * Extra slug/marks border around the bleed box when any prepress mark is enabled.
 */
export function getMarksMarginMm(settings: PrintSettings): number {
  const hasMarks =
    settings.showCropMarks ||
    settings.showBleedMarks ||
    settings.showRegistrationMarks ||
    settings.showColorBars ||
    settings.showSlugInfo;
  if (!hasMarks) return 0;
  return Math.max(12, settings.showColorBars || settings.showSlugInfo ? 14 : 10);
}

/**
 * Parses flexible page ranges supporting Arabic-Indic digits (e.g. "١-٣, ٥, 8-10").
 */
export function parsePageRange(input: string, totalPages: number): number[] {
  const max = Math.max(1, totalPages);
  const normalized = convertDigitsToLatin(input || '')
    .replace(/[،؛;]/g, ',')
    .replace(/[–—]/g, '-')
    .trim();

  if (!normalized) {
    return Array.from({length: max}, (_, i) => i + 1);
  }

  const out: number[] = [];
  const seen = new Set<number>();

  for (const rawToken of normalized.split(',')) {
    const token = rawToken.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      let a = Number(rangeMatch[1]);
      let b = Number(rangeMatch[2]);
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) {
        if (p >= 1 && p <= max && !seen.has(p)) {
          seen.add(p);
          out.push(p);
        }
      }
    } else if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p >= 1 && p <= max && !seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
    }
  }

  return out;
}

export function resolvePagesToPrint(
  totalPages: number,
  settings: PrintSettings,
  currentPage = 1
): number[] {
  const max = Math.max(1, totalPages);
  let pages: number[];

  if (settings.pageRangeMode === 'current') {
    const clamped = Math.max(1, Math.min(max, currentPage));
    pages = [clamped];
  } else if (settings.pageRangeMode === 'odd') {
    pages = Array.from({length: max}, (_, i) => i + 1).filter((p) => p % 2 === 1);
  } else if (settings.pageRangeMode === 'even') {
    pages = Array.from({length: max}, (_, i) => i + 1).filter((p) => p % 2 === 0);
    if (pages.length === 0) pages = [1];
  } else if (settings.pageRangeMode === 'custom') {
    pages = parsePageRange(settings.customRange, max);
    if (pages.length === 0) {
      pages = Array.from({length: max}, (_, i) => i + 1);
    }
  } else {
    pages = Array.from({length: max}, (_, i) => i + 1);
  }

  if (settings.reverseOrder) {
    pages = [...pages].reverse();
  }

  return pages;
}

export function getNUpGrid(pagesPerSheet: PrintPagesPerSheet): {cols: number; rows: number} {
  switch (pagesPerSheet) {
    case 2:
      return {cols: 2, rows: 1};
    case 4:
      return {cols: 2, rows: 2};
    case 6:
      return {cols: 3, rows: 2};
    case 9:
      return {cols: 3, rows: 3};
    case 16:
      return {cols: 4, rows: 4};
    default:
      return {cols: 1, rows: 1};
  }
}

export function orderNUpCells(
  slice: Array<number | null>,
  cols: number,
  rows: number,
  order: PrintSettings['nUpOrder']
): PhysicalSheetCell[] {
  const total = cols * rows;
  const grid: Array<number | null> = Array(total).fill(null);

  for (let i = 0; i < Math.min(slice.length, total); i++) {
    let r = 0;
    let c = 0;
    if (order === 'ltr-ttb') {
      r = Math.floor(i / cols);
      c = i % cols;
    } else if (order === 'rtl-ttb') {
      r = Math.floor(i / cols);
      c = cols - 1 - (i % cols);
    } else if (order === 'ttb-ltr') {
      c = Math.floor(i / rows);
      r = i % rows;
    } else {
      // ttb-rtl
      c = cols - 1 - Math.floor(i / rows);
      r = i % rows;
    }
    grid[r * cols + c] = slice[i] ?? null;
  }

  return grid.map((pageNumber) => ({pageNumber}));
}

/**
 * Commercial saddle-stitch booklet imposition supporting signatures & RTL/LTR reading order.
 * Each spread holds 2 pages side by side on front and back of a physical folded sheet.
 */
export function buildBookletSpreads(
  pages: number[],
  binding: 'rtl' | 'ltr',
  signatureSize: 0 | 8 | 12 | 16 | 32 = 0
): Array<{
  front: [number | null, number | null];
  back: [number | null, number | null];
  signatureIndex: number;
}> {
  const chunks: number[][] = [];
  if (signatureSize > 0 && pages.length > signatureSize) {
    for (let i = 0; i < pages.length; i += signatureSize) {
      chunks.push(pages.slice(i, i + signatureSize));
    }
  } else {
    chunks.push([...pages]);
  }

  const spreads: Array<{
    front: [number | null, number | null];
    back: [number | null, number | null];
    signatureIndex: number;
  }> = [];

  chunks.forEach((chunk, sigIdx) => {
    const padded: Array<number | null> = [...chunk];
    while (padded.length % 4 !== 0 || padded.length === 0) {
      padded.push(null);
    }
    const n = padded.length;
    const sheetCount = n / 4;

    for (let s = 0; s < sheetCount; s++) {
      const outsideOuter = padded[n - 1 - s * 2]; // back cover side
      const outsideInner = padded[s * 2]; // front cover side
      const insideInner = padded[s * 2 + 1]; // page 2 side
      const insideOuter = padded[n - 2 - s * 2]; // second-to-last side

      if (binding === 'rtl') {
        // Arabic spine on the RIGHT: Cover (first) sits on LEFT half of outside spread
        spreads.push({
          front: [outsideInner, outsideOuter],
          back: [insideOuter, insideInner],
          signatureIndex: sigIdx + 1,
        });
      } else {
        // English spine on the LEFT: Cover (first) sits on RIGHT half of outside spread
        spreads.push({
          front: [outsideOuter, outsideInner],
          back: [insideInner, insideOuter],
          signatureIndex: sigIdx + 1,
        });
      }
    }
  });

  return spreads;
}

export function buildPhysicalSheets(
  totalPages: number,
  settings: PrintSettings,
  currentPage = 1
): PhysicalSheet[] {
  const pages = resolvePagesToPrint(totalPages, settings, currentPage);
  const copies = Math.max(1, Math.min(999, Math.round(settings.copies || 1)));
  const baseSheets: Array<Omit<PhysicalSheet, 'copyIndex' | 'sheetIndex'>> = [];

  if (settings.impositionMode === 'booklet') {
    const spreads = buildBookletSpreads(pages, settings.bookletBinding, settings.signatureSize);
    spreads.forEach((sp) => {
      baseSheets.push({
        face: 'front',
        cols: 2,
        rows: 1,
        cells: [{pageNumber: sp.front[0]}, {pageNumber: sp.front[1]}],
        foldLine: 'vertical',
        signatureIndex: sp.signatureIndex,
      });
      baseSheets.push({
        face: 'back',
        cols: 2,
        rows: 1,
        cells: [{pageNumber: sp.back[0]}, {pageNumber: sp.back[1]}],
        foldLine: 'vertical',
        signatureIndex: sp.signatureIndex,
      });
    });
  } else if (settings.impositionMode === 'poster') {
    const cols = Math.max(1, Math.min(6, Math.round(settings.posterCols || 2)));
    const rows = Math.max(1, Math.min(6, Math.round(settings.posterRows || 2)));
    pages.forEach((p) => {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          baseSheets.push({
            face: 'front',
            cols: 1,
            rows: 1,
            cells: [{pageNumber: p, tileRow: r, tileCol: c}],
          });
        }
      }
    });
  } else {
    const {cols, rows} = getNUpGrid(settings.pagesPerSheet);
    const perSheet = cols * rows;
    const isDuplex = settings.duplexMode !== 'simplex';
    let idx = 0;
    for (let i = 0; i < pages.length; i += perSheet) {
      const slice = pages.slice(i, i + perSheet);
      const cells =
        perSheet === 1
          ? [{pageNumber: slice[0] ?? null}]
          : orderNUpCells(slice, cols, rows, settings.nUpOrder);
      baseSheets.push({
        face: isDuplex && idx % 2 === 1 ? 'back' : 'front',
        cols,
        rows,
        cells,
      });
      idx++;
    }
  }

  // Apply copies + collation
  const expanded: PhysicalSheet[] = [];
  if (settings.collate) {
    for (let c = 1; c <= copies; c++) {
      baseSheets.forEach((sh, i) => {
        expanded.push({...sh, copyIndex: c, sheetIndex: i + 1});
      });
    }
  } else {
    baseSheets.forEach((sh, i) => {
      for (let c = 1; c <= copies; c++) {
        expanded.push({...sh, copyIndex: c, sheetIndex: i + 1});
      }
    });
  }

  // Manual duplex / face filter
  if (settings.frontBackFilter === 'front') {
    return expanded.filter((s) => s.face === 'front');
  }
  if (settings.frontBackFilter === 'back') {
    return expanded.filter((s) => s.face === 'back');
  }
  return expanded;
}

export function getColorFilterCss(settings: PrintSettings): string {
  const parts: string[] = [];
  switch (settings.colorMode) {
    case 'grayscale':
      parts.push('grayscale(1)');
      break;
    case 'bw-threshold':
      parts.push('grayscale(1) contrast(1.85) brightness(1.05)');
      break;
    case 'cmyk-sim':
      // Mild press gamut simulation: slightly muted saturation + subtle warmth
      parts.push('saturate(0.84) contrast(1.04) sepia(0.04)');
      break;
    case 'sepia':
      parts.push('sepia(0.65)');
      break;
    case 'ink-saver':
      parts.push('grayscale(0.95) brightness(1.22) contrast(0.86)');
      break;
    default:
      break;
  }

  if (settings.brightness !== 100) {
    parts.push(`brightness(${(settings.brightness / 100).toFixed(2)})`);
  }
  if (settings.contrast !== 100) {
    parts.push(`contrast(${(settings.contrast / 100).toFixed(2)})`);
  }
  if (settings.invertColors) {
    parts.push('invert(1)');
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getMirrorTransformCss(settings: PrintSettings): string {
  const sx = settings.mirrorHorizontal ? -1 : 1;
  const sy = settings.mirrorVertical ? -1 : 1;
  if (sx === 1 && sy === 1) return 'none';
  return `scale(${sx}, ${sy})`;
}

export function estimateInkUsagePercent(settings: PrintSettings): number {
  let base = settings.printBackgrounds ? 28 : 11;
  if (settings.colorMode === 'ink-saver') base *= 0.42;
  else if (settings.colorMode === 'grayscale') base *= 0.68;
  else if (settings.colorMode === 'bw-threshold') base *= 0.78;
  else if (settings.colorMode === 'cmyk-sim') base *= 1.05;
  if (settings.invertColors) base = Math.max(base, 75);
  base *= Math.max(0.5, settings.brightness === 100 ? 1 : 2 - settings.brightness / 100);
  if (settings.pagesPerSheet > 1) base *= Math.max(0.55, 1 / Math.sqrt(settings.pagesPerSheet) + 0.25);
  if (settings.dpi === 600) base *= 1.15;
  else if (settings.dpi === 150) base *= 0.85;
  return Math.max(3, Math.min(99, Math.round(base)));
}

export function computePrintSummary(
  totalPages: number,
  settings: PrintSettings,
  currentPage = 1
): PrintSummary {
  const pagesToPrint = resolvePagesToPrint(totalPages, settings, currentPage);
  const {widthMm, heightMm} = getPrintPaperDimensionsMm(settings);
  const marksMm = getMarksMarginMm(settings);
  const bleedMm = settings.bleedMm || 0;
  const finalWidthMm = Math.round((widthMm + (bleedMm + marksMm) * 2) * 10) / 10;
  const finalHeightMm = Math.round((heightMm + (bleedMm + marksMm) * 2) * 10) / 10;

  const singleCopySettings: PrintSettings = {...settings, copies: 1, frontBackFilter: 'all'};
  const singleCopyFaces = buildPhysicalSheets(totalPages, singleCopySettings, currentPage);
  const impressions = singleCopyFaces.length;
  const isDuplex = settings.impositionMode === 'booklet' || settings.duplexMode !== 'simplex';
  const sheetsPerCopy = isDuplex ? Math.ceil(impressions / 2) : impressions;
  const copies = Math.max(1, Math.min(999, Math.round(settings.copies || 1)));
  const totalPhysicalSheets = sheetsPerCopy * copies;

  let blankPaddingPages = 0;
  if (settings.impositionMode === 'booklet') {
    blankPaddingPages = singleCopyFaces.reduce(
      (acc, sh) => acc + sh.cells.filter((c) => c.pageNumber === null).length,
      0
    );
  }

  const warnings: PreflightWarning[] = [];

  if (settings.showCropMarks && bleedMm === 0) {
    warnings.push({
      id: 'missing-bleed',
      severity: 'warn',
      messageAr: 'علامات القص مفعّلة بدون هامش نزيف (Bleed) — يُوصى بـ 3mm للمطابع.',
      messageEn: 'Crop marks are enabled with 0mm bleed. 3mm bleed is recommended for print shops.',
      fixPatch: {bleedMm: 3, showBleedMarks: true},
      fixLabelAr: 'تفعيل 3mm',
      fixLabelEn: 'Set 3mm',
    });
  }

  if (settings.dpi < 300 && settings.colorMode !== 'ink-saver') {
    warnings.push({
      id: 'low-dpi',
      severity: 'info',
      messageAr: `دقة التصدير الحالية ${settings.dpi} DPI — يفضّل 300 DPI للطباعة الاحترافية.`,
      messageEn: `Export resolution is ${settings.dpi} DPI. 300 DPI is recommended for sharp print.`,
      fixPatch: {dpi: 300},
      fixLabelAr: 'رفع إلى 300 DPI',
      fixLabelEn: 'Set 300 DPI',
    });
  }

  if (settings.impositionMode === 'booklet' && blankPaddingPages > 0) {
    warnings.push({
      id: 'booklet-padding',
      severity: 'info',
      messageAr: `تمت إضافة ${blankPaddingPages} صفحة فارغة تلقائياً لموازنة الكتيب (مضاعفات 4).`,
      messageEn: `${blankPaddingPages} blank page(s) auto-added to balance the folded booklet (multiple of 4).`,
    });
  }

  if (settings.impositionMode === 'booklet' && settings.orientation === 'portrait') {
    warnings.push({
      id: 'booklet-portrait',
      severity: 'warn',
      messageAr: 'الكتيب المطوي يظهر بأفضل شكل في الوضع الأفقي (Landscape).',
      messageEn: 'Folded booklets work best in Landscape orientation.',
      fixPatch: {orientation: 'landscape'},
      fixLabelAr: 'تحويل لأفقي',
      fixLabelEn: 'Use Landscape',
    });
  }

  if (settings.duplexMode !== 'simplex' && impressions % 2 === 1 && settings.impositionMode !== 'booklet') {
    warnings.push({
      id: 'duplex-odd',
      severity: 'info',
      messageAr: 'عدد الوجوه فردي؛ سيظل الوجه الخلفي للورقة الأخيرة فارغاً.',
      messageEn: 'Odd number of faces — the back of the final sheet will remain blank.',
    });
  }

  if (settings.invertColors) {
    warnings.push({
      id: 'high-ink-invert',
      severity: 'warn',
      messageAr: 'عكس الألوان يستهلك كمية كبيرة جداً من الحبر الأسود (مخصص للأفلام).',
      messageEn: 'Inverted colors consume heavy ink (intended for negative film workflows).',
    });
  }

  return {
    pagesToPrint,
    impressions,
    sheetsPerCopy,
    totalPhysicalSheets,
    blankPaddingPages,
    paperWidthMm: widthMm,
    paperHeightMm: heightMm,
    finalWidthMm,
    finalHeightMm,
    estimatedInkPercent: estimateInkUsagePercent(settings),
    warnings,
  };
}

/**
 * Generates crisp vector SVG markup for commercial prepress marks:
 * Crop marks, Bleed marks, Registration Targets, CMYK/Grayscale Color Bars, Fold Lines, and Slug Info.
 */
export function buildSheetSvgMarks(
  trimW: number,
  trimH: number,
  settings: PrintSettings,
  slugText: string
): string {
  const bleed = Math.max(0, settings.bleedMm || 0);
  const marksMargin = getMarksMarginMm(settings);
  if (marksMargin === 0) return '';

  const totalW = trimW + (bleed + marksMargin) * 2;
  const totalH = trimH + (bleed + marksMargin) * 2;
  const x0 = bleed + marksMargin; // trim left
  const y0 = bleed + marksMargin; // trim top
  const x1 = x0 + trimW; // trim right
  const y1 = y0 + trimH; // trim bottom
  const bx0 = marksMargin; // bleed left
  const by0 = marksMargin; // bleed top
  const bx1 = bx0 + trimW + bleed * 2;
  const by1 = by0 + trimH + bleed * 2;
  const offset = 2.5;
  const len = 6;
  const parts: string[] = [];

  if (settings.showCropMarks) {
    const stroke = '#000000';
    parts.push(
      `<g stroke="${stroke}" stroke-width="0.25" fill="none">` +
        // Top-left
        `<line x1="${x0 - offset - len}" y1="${y0}" x2="${x0 - offset}" y2="${y0}"/>` +
        `<line x1="${x0}" y1="${y0 - offset - len}" x2="${x0}" y2="${y0 - offset}"/>` +
        // Top-right
        `<line x1="${x1 + offset}" y1="${y0}" x2="${x1 + offset + len}" y2="${y0}"/>` +
        `<line x1="${x1}" y1="${y0 - offset - len}" x2="${x1}" y2="${y0 - offset}"/>` +
        // Bottom-left
        `<line x1="${x0 - offset - len}" y1="${y1}" x2="${x0 - offset}" y2="${y1}"/>` +
        `<line x1="${x0}" y1="${y1 + offset}" x2="${x0}" y2="${y1 + offset + len}"/>` +
        // Bottom-right
        `<line x1="${x1 + offset}" y1="${y1}" x2="${x1 + offset + len}" y2="${y1}"/>` +
        `<line x1="${x1}" y1="${y1 + offset}" x2="${x1}" y2="${y1 + offset + len}"/>` +
        `</g>`
    );
  }

  if (settings.showBleedMarks && bleed > 0) {
    parts.push(
      `<rect x="${bx0}" y="${by0}" width="${bx1 - bx0}" height="${by1 - by0}" ` +
        `fill="none" stroke="#06b6d4" stroke-width="0.22" stroke-dasharray="1.8,1.2"/>`
    );
  }

  if (settings.showRegistrationMarks) {
    const targets: Array<[number, number]> = [
      [totalW / 2, marksMargin / 2],
      [totalW / 2, totalH - marksMargin / 2],
      [marksMargin / 2, totalH / 2],
      [totalW - marksMargin / 2, totalH / 2],
    ];
    for (const [cx, cy] of targets) {
      parts.push(
        `<g stroke="#000000" stroke-width="0.22" fill="none">` +
          `<circle cx="${cx}" cy="${cy}" r="2.2"/>` +
          `<circle cx="${cx}" cy="${cy}" r="0.9" fill="#000000"/>` +
          `<line x1="${cx - 3.6}" y1="${cy}" x2="${cx + 3.6}" y2="${cy}"/>` +
          `<line x1="${cx}" y1="${cy - 3.6}" x2="${cx}" y2="${cy + 3.6}"/>` +
          `</g>`
      );
    }
  }

  if (settings.showColorBars) {
    const swatches = [
      '#00FFFF', // C
      '#FF00FF', // M
      '#FFFF00', // Y
      '#000000', // K
      '#808080',
      '#FF0000',
      '#00FF00',
      '#0000FF',
      '#E6E6E6',
      '#B3B3B3',
      '#666666',
      '#333333',
    ];
    const sw = 4.2;
    const sh = 3.2;
    const barW = swatches.length * sw;
    const startX = (totalW - barW) / 2;
    const barY = Math.max(1.5, marksMargin / 2 - sh / 2);
    // Shift slightly left/right of center registration target if both on
    const offsetX = settings.showRegistrationMarks ? x0 + 6 : startX;
    let rects = '';
    swatches.forEach((hex, idx) => {
      rects += `<rect x="${offsetX + idx * sw}" y="${barY}" width="${sw}" height="${sh}" fill="${hex}" stroke="#333" stroke-width="0.1"/>`;
    });
    parts.push(`<g>${rects}</g>`);
  }

  if (settings.showSlugInfo && slugText) {
    const safeSlug = slugText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    parts.push(
      `<text x="${x0}" y="${totalH - 3.2}" font-size="2.7" font-family="ui-monospace, monospace" fill="#334155" text-anchor="start" style="direction:ltr;unicode-bidi:isolate;">${safeSlug}</text>`
    );
  }

  if (settings.impositionMode === 'booklet' && settings.showFoldLines) {
    parts.push(
      `<line x1="${totalW / 2}" y1="${y0 - 3}" x2="${totalW / 2}" y2="${y1 + 3}" ` +
        `stroke="#64748b" stroke-width="0.28" stroke-dasharray="2.5,2"/>`
    );
  }

  if (settings.showSafeAreaGuide) {
    const inset = 6;
    parts.push(
      `<rect x="${x0 + inset}" y="${y0 + inset}" width="${Math.max(10, trimW - inset * 2)}" height="${Math.max(10, trimH - inset * 2)}" ` +
        `fill="none" stroke="#22c55e" stroke-width="0.18" stroke-dasharray="1.5,1.5" opacity="0.65"/>`
    );
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" ` +
    `width="100%" height="100%" style="position:absolute;inset:0;pointer-events:none;z-index:20;overflow:visible;direction:ltr;">` +
    parts.join('') +
    `</svg>`
  );
}
