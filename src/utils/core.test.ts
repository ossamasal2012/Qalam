import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTextStats,
  extractHeadingsFromJson,
  extractPlainTextFromJson,
  formatFileSize,
  formatPageNumber,
  toEasternArabicDigits,
  toRomanNumeral,
} from './metrics';
import {
  buildPrintPageCss,
  computePageCountFromHeight,
  getPageDimensionsMm,
  getPageDimensionsPx,
  mmToTwips,
} from './pagination';
import {parseCsv, resolveMergeTemplate, serializeToCsv} from './csv';
import {diffWords, summarizeDiff} from './diff';
import {formatBibliographyEntry, formatInlineCitation, sortBibliography} from './citations';
import {sanitizeFileName, sanitizeImportedHtml, sanitizeUrl} from './sanitize';
import {runLocalSpellCheck} from './spellcheck';
import {DEFAULT_PAGE_SETTINGS} from '../document-model/types';

test('metrics computes Arabic, Latin, words, chars, and paragraphs accurately', () => {
  const sample = 'مرحباً بكم في قلم Qalam Studio.\nهذا اختبار عملي لعام 2026.';
  const stats = computeTextStats(sample);
  assert.equal(stats.paragraphs, 2);
  assert.equal(stats.arabicWords, 8);
  assert.equal(stats.latinWords, 2);
  assert.equal(stats.words, 11);
  assert.ok(stats.characters > stats.charactersNoSpaces);
});

test('metrics extracts headings and plain text from structured Tiptap JSON', () => {
  const doc = {
    type: 'doc',
    content: [
      {type: 'heading', attrs: {level: 1}, content: [{type: 'text', text: 'العنوان الأول'}]},
      {type: 'paragraph', content: [{type: 'text', text: 'نص تجريبي'}]},
      {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: 'Section Two'}]},
    ],
  };
  const headings = extractHeadingsFromJson(doc);
  assert.equal(headings.length, 2);
  assert.equal(headings[0].level, 1);
  assert.equal(headings[1].text, 'Section Two');
  assert.match(extractPlainTextFromJson(doc), /العنوان الأول/);
});

test('page numbers format properly in arabic, hindi, and roman numerals', () => {
  assert.equal(toEasternArabicDigits(2026), '٢٠٢٦');
  assert.equal(toRomanNumeral(14), 'XIV');
  assert.equal(formatPageNumber(5, 'hindi'), '٥');
  assert.equal(formatPageNumber(4, 'roman'), 'IV');
  assert.equal(formatFileSize(1536), '1.5 KB');
});

test('pagination converts A4 portrait/landscape dimensions and margins accurately', () => {
  const port = getPageDimensionsMm(DEFAULT_PAGE_SETTINGS);
  assert.equal(port.widthMm, 210);
  assert.equal(port.heightMm, 297);

  const land = getPageDimensionsMm({...DEFAULT_PAGE_SETTINGS, orientation: 'landscape'});
  assert.equal(land.widthMm, 297);
  assert.equal(land.heightMm, 210);

  const px = getPageDimensionsPx(DEFAULT_PAGE_SETTINGS);
  assert.ok(px.widthPx > px.contentWidthPx);
  assert.equal(mmToTwips(25.4), 1440);
  assert.equal(computePageCountFromHeight(2000, 900, 0), 3);
  assert.equal(computePageCountFromHeight(400, 900, 2), 3);
  assert.match(buildPrintPageCss(DEFAULT_PAGE_SETTINGS), /@page \{ size: 210mm 297mm;/);
});

test('CSV parser handles UTF-8 BOM, Arabic headers, quotes, and Mail Merge resolution', () => {
  const raw = '\uFEFFالاسم,الوظيفة,ملاحظة\r\n"أحمد, علي",مهندس,"قال ""مرحباً"""\r\nSara,Designer,Active';
  const parsed = parseCsv(raw);
  assert.deepEqual(parsed.headers, ['الاسم', 'الوظيفة', 'ملاحظة']);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0]['الاسم'], 'أحمد, علي');
  assert.equal(parsed.rows[0]['ملاحظة'], 'قال "مرحباً"');

  const merged = resolveMergeTemplate('السيد «الاسم» - {{الوظيفة}}', parsed.rows[0]);
  assert.equal(merged, 'السيد أحمد, علي - مهندس');

  const roundTrip = parseCsv(serializeToCsv(parsed.headers, parsed.rows));
  assert.equal(roundTrip.rows.length, 2);
});

test('diff engine detects insertions and deletions in Arabic and English', () => {
  const tokens = diffWords('هذا مستند تجريبي قديم', 'هذا مستند احترافي جديد');
  const sum = summarizeDiff(tokens);
  assert.equal(sum.unchanged, 2);
  assert.equal(sum.deletions, 2);
  assert.equal(sum.insertions, 2);
});

test('citations format cleanly in APA, MLA, and Chicago', () => {
  const src = {
    id: 'c1',
    type: 'book' as const,
    author: 'ابن خلدون، عبدالرحمن',
    title: 'المقدمة',
    year: '1377',
    publisher: 'دار الفكر',
    pages: '45',
  };
  assert.equal(formatInlineCitation(src, 'APA'), '(ابن خلدون, 1377)');
  assert.equal(formatInlineCitation(src, 'MLA'), '(ابن خلدون 45)');
  assert.match(formatBibliographyEntry(src, 'Chicago'), /1377/);
  assert.equal(sortBibliography([src], 'APA').length, 1);
});

test('sanitize neutralizes javascript URLs, scripts, and unsafe filenames', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), '#');
  assert.equal(sanitizeUrl('example.com'), 'https://example.com');
  assert.equal(sanitizeUrl('mailto:test@example.com'), 'mailto:test@example.com');
  assert.equal(sanitizeFileName('تقرير:2026/01?.docx'), 'تقرير_2026_01_.docx');
  const clean = sanitizeImportedHtml('<p onclick="alert(1)">Hello</p><script>bad()</script>');
  assert.doesNotMatch(clean, /script|onclick/i);
  assert.match(clean, /Hello/);
});

test('spellcheck catches Arabic/English typos and repeated words while honoring personal dictionary', () => {
  const issues = runLocalSpellCheck('هاذا المستند teh teh جيد', ['teh']);
  assert.ok(issues.some((i) => i.word === 'هاذا' && i.suggestion === 'هذا'));
  assert.ok(!issues.some((i) => i.word === 'teh'));
});
