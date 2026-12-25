import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookletSpreads,
  buildPhysicalSheets,
  buildSheetSvgMarks,
  computePrintSummary,
  getColorFilterCss,
  getMirrorTransformCss,
  parsePageRange,
  resolvePagesToPrint,
} from './printEngine';
import {buildPdfFromJpegs, normalizeToXhtml} from './pdfGenerator';
import {DEFAULT_PRINT_SETTINGS} from './printTypes';

test('parsePageRange handles Latin, Arabic-Indic digits, ranges, and deduplication', () => {
  assert.deepEqual(parsePageRange('1-3, 5, 2, 12', 8), [1, 2, 3, 5]);
  assert.deepEqual(parsePageRange('١-٣، ٥', 6), [1, 2, 3, 5]);
  assert.deepEqual(parsePageRange('4-2', 5), [4, 3, 2]);
  assert.deepEqual(parsePageRange('', 4), [1, 2, 3, 4]);
});

test('resolvePagesToPrint honors odd, even, current, custom, and reverseOrder', () => {
  assert.deepEqual(resolvePagesToPrint(6, {...DEFAULT_PRINT_SETTINGS, pageRangeMode: 'odd'}), [1, 3, 5]);
  assert.deepEqual(resolvePagesToPrint(6, {...DEFAULT_PRINT_SETTINGS, pageRangeMode: 'even'}), [2, 4, 6]);
  assert.deepEqual(resolvePagesToPrint(6, {...DEFAULT_PRINT_SETTINGS, pageRangeMode: 'current'}, 4), [4]);
  assert.deepEqual(
    resolvePagesToPrint(5, {...DEFAULT_PRINT_SETTINGS, pageRangeMode: 'custom', customRange: '1,3,5', reverseOrder: true}),
    [5, 3, 1]
  );
});

test('buildBookletSpreads produces correct RTL and LTR saddle-stitch imposition with padding', () => {
  const rtl = buildBookletSpreads([1, 2, 3, 4], 'rtl');
  assert.equal(rtl.length, 1);
  // Arabic spine on right -> front cover (1) left of back cover (4)
  assert.deepEqual(rtl[0].front, [1, 4]);
  assert.deepEqual(rtl[0].back, [3, 2]);

  const ltr = buildBookletSpreads([1, 2, 3, 4], 'ltr');
  assert.deepEqual(ltr[0].front, [4, 1]);
  assert.deepEqual(ltr[0].back, [2, 3]);

  // 5 pages padded to 8 -> 2 spreads, 3 null blanks
  const padded = buildBookletSpreads([1, 2, 3, 4, 5], 'rtl');
  assert.equal(padded.length, 2);
  const blanks = padded.flatMap((s) => [...s.front, ...s.back]).filter((p) => p === null).length;
  assert.equal(blanks, 3);
});

test('buildPhysicalSheets handles N-up RTL ordering, poster tiling, collate, and manual duplex filter', () => {
  const nupRtl = buildPhysicalSheets(4, {
    ...DEFAULT_PRINT_SETTINGS,
    pagesPerSheet: 4,
    nUpOrder: 'rtl-ttb',
  });
  assert.equal(nupRtl.length, 1);
  assert.deepEqual(
    nupRtl[0].cells.map((c) => c.pageNumber),
    [2, 1, 4, 3]
  );

  const poster = buildPhysicalSheets(1, {
    ...DEFAULT_PRINT_SETTINGS,
    impositionMode: 'poster',
    posterCols: 2,
    posterRows: 2,
  });
  assert.equal(poster.length, 4);
  assert.deepEqual([poster[3].cells[0].tileRow, poster[3].cells[0].tileCol], [1, 1]);

  const collated = buildPhysicalSheets(2, {
    ...DEFAULT_PRINT_SETTINGS,
    copies: 2,
    collate: true,
  });
  assert.deepEqual(
    collated.map((s) => s.cells[0].pageNumber),
    [1, 2, 1, 2]
  );

  const uncollated = buildPhysicalSheets(2, {
    ...DEFAULT_PRINT_SETTINGS,
    copies: 2,
    collate: false,
  });
  assert.deepEqual(
    uncollated.map((s) => s.cells[0].pageNumber),
    [1, 1, 2, 2]
  );

  const frontOnly = buildPhysicalSheets(4, {
    ...DEFAULT_PRINT_SETTINGS,
    duplexMode: 'manual-duplex',
    frontBackFilter: 'front',
  });
  assert.deepEqual(
    frontOnly.map((s) => s.cells[0].pageNumber),
    [1, 3]
  );
});

test('computePrintSummary flags missing bleed, portrait booklet, and reports accurate sheets', () => {
  const summary = computePrintSummary(5, {
    ...DEFAULT_PRINT_SETTINGS,
    impositionMode: 'booklet',
    orientation: 'portrait',
    showCropMarks: true,
    bleedMm: 0,
    copies: 3,
  });
  assert.equal(summary.impressions, 4);
  assert.equal(summary.sheetsPerCopy, 2);
  assert.equal(summary.totalPhysicalSheets, 6);
  assert.equal(summary.blankPaddingPages, 3);
  const ids = summary.warnings.map((w) => w.id);
  assert.ok(ids.includes('missing-bleed'));
  assert.ok(ids.includes('booklet-portrait'));
  assert.ok(ids.includes('booklet-padding'));
});

test('buildSheetSvgMarks emits crop, bleed, registration, color bars, fold line, and slug XML', () => {
  const svg = buildSheetSvgMarks(
    210,
    297,
    {
      ...DEFAULT_PRINT_SETTINGS,
      impositionMode: 'booklet',
      bleedMm: 3,
      showCropMarks: true,
      showBleedMarks: true,
      showRegistrationMarks: true,
      showColorBars: true,
      showSlugInfo: true,
      showFoldLines: true,
    },
    'Qalam Test <Job>'
  );
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('#00FFFF')); // cyan color bar
  assert.ok(svg.includes('stroke="#06b6d4"')); // bleed mark
  assert.ok(svg.includes('&lt;Job&gt;')); // escaped slug
  assert.ok(getColorFilterCss({...DEFAULT_PRINT_SETTINGS, colorMode: 'grayscale', invertColors: true}).includes('invert(1)'));
  assert.equal(getMirrorTransformCss({...DEFAULT_PRINT_SETTINGS, mirrorHorizontal: true}), 'scale(-1, 1)');
});

test('buildPdfFromJpegs creates valid PDF 1.4 binary with exact page count and xref', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = buildPdfFromJpegs([
    {jpegBytes: fakeJpeg, widthPx: 100, heightPx: 140, widthMm: 210, heightMm: 297},
    {jpegBytes: fakeJpeg, widthPx: 100, heightPx: 140, widthMm: 210, heightMm: 297},
  ]);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Count 2'));
  assert.ok(text.includes('/MediaBox [0 0 595.28 841.89]'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('xref\n0 9\n'));
  assert.ok(text.endsWith('%%EOF\n'));
});

test('normalizeToXhtml self-closes all HTML5 void tags including Tiptap <col> and escapes non-XML entities', () => {
  const raw =
    '<colgroup><col style="width:120px"><col></colgroup>' +
    '<p>A&nbsp;B &copy; 2026 &mdash; 1 &times; 2 &amp; &lt;ok&gt; &unknownent; &#x200F;</p>' +
    '<br><hr class="x"><img src="a.png" alt="a>b">';
  const xhtml = normalizeToXhtml(raw);
  assert.ok(xhtml.includes('<colgroup><col style="width:120px"/><col/></colgroup>'));
  assert.ok(xhtml.includes('A&#160;B &#169; 2026 &#8212; 1 &#215; 2 &amp; &lt;ok&gt; &amp;unknownent; &#x200F;'));
  assert.ok(xhtml.includes('<br/><hr class="x"/><img src="a.png" alt="a>b"/>'));
});

