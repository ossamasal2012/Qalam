import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  computeReadability,
  convertDigitsToHindi,
  convertDigitsToLatin,
  countNonWhitespaceChars,
  hasArabicTashkeel,
  stripArabicTashkeel,
} from './arabicTools';
import {parseXlsxBuffer} from './xlsxParser';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from './cryptoBackup';
import {runLocalSpellCheck} from './spellcheck';

test('arabicTools detects and strips Tashkeel accurately', () => {
  const vowelized = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
  assert.equal(hasArabicTashkeel(vowelized), true);
  assert.equal(hasArabicTashkeel('بسم الله الرحمن الرحيم'), false);
  const stripped = stripArabicTashkeel(vowelized);
  assert.equal(stripped, 'بسم الله الرحمن الرحيم');
  assert.equal(hasArabicTashkeel(stripped), false);
});

test('arabicTools converts digits bidirectionally and computes readability', () => {
  assert.equal(convertDigitsToHindi('عام 2026 - رقم 45'), 'عام ٢٠٢٦ - رقم ٤٥');
  assert.equal(convertDigitsToLatin('عام ٢٠٢٦ - رقم ۴۵'), 'عام 2026 - رقم 45');
  assert.equal(countNonWhitespaceChars('قلم\t  Pro\n2026'), 10);
  const stats = computeReadability('هذه جملة أولى قصيرة. وهذه جملة ثانية مفيدة!');
  assert.equal(stats.sentences, 2);
  assert.equal(stats.avgWordsPerSentence, 4);
  assert.equal(stats.level, 'easy');
});

test('xlsxParser reads Arabic shared strings, inline strings, numbers, and booleans', async () => {
  const zip = new JSZip();
  zip.file(
    'xl/workbook.xml',
    '<?xml version="1.0" encoding="UTF-8"?><workbook><sheets><sheet name="العملاء" sheetId="1" r:id="rId1"/></sheets></workbook>'
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'
  );
  zip.file(
    'xl/sharedStrings.xml',
    '<?xml version="1.0" encoding="UTF-8"?><sst>' +
      '<si><t>الاسم</t></si>' +
      '<si><t>المدينة</t></si>' +
      '<si><t>أحمد</t></si>' +
      '<si><t>الرياض</t></si>' +
      '</sst>'
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    '<?xml version="1.0" encoding="UTF-8"?><worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>الرقم</t></is></c><c r="D1" t="inlineStr"><is><t>نشط</t></is></c></row>' +
      '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c><c r="C2"><v>42</v></c><c r="D2" t="b"><v>1</v></c></row>' +
      '</sheetData></worksheet>'
  );
  const buffer = await zip.generateAsync({type: 'uint8array'});
  const parsed = await parseXlsxBuffer(buffer);
  assert.equal(parsed.sheetName, 'العملاء');
  assert.deepEqual(parsed.headers, ['الاسم', 'المدينة', 'الرقم', 'نشط']);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0]['الاسم'], 'أحمد');
  assert.equal(parsed.rows[0]['المدينة'], 'الرياض');
  assert.equal(parsed.rows[0]['الرقم'], '42');
  assert.equal(parsed.rows[0]['نشط'], 'TRUE');
});

test('cryptoBackup encrypts/decrypts roundtrip and rejects wrong password or tampering', async () => {
  const payload = JSON.stringify({title: 'وثيقة سرية', words: 120});
  const envelope = await encryptBackupPayload(payload, 'S3cret!Pass', 1000);
  assert.equal(isEncryptedBackupEnvelope(envelope), true);
  assert.equal(envelope.alg, 'AES-256-GCM');
  assert.equal(envelope.ciphertext.includes('وثيقة'), false);

  const decrypted = await decryptBackupPayload(envelope, 'S3cret!Pass');
  assert.equal(decrypted, payload);

  await assert.rejects(() => decryptBackupPayload(envelope, 'WrongPassword'));

  const tampered = {...envelope, ciphertext: envelope.ciphertext.slice(0, -2) + 'AA'};
  await assert.rejects(() => decryptBackupPayload(tampered, 'S3cret!Pass'));
});

test('expanded spellcheck catches Arabic & English common errors', () => {
  const issues = runLocalSpellCheck('هذا إجتماع رسمي حول مسؤلية الادارة في شركه teh enviroment.', [], []);
  const words = issues.map((i) => i.word);
  assert.ok(words.includes('إجتماع'));
  assert.ok(words.includes('مسؤلية'));
  assert.ok(words.includes('شركه'));
  assert.ok(words.includes('teh'));
  assert.ok(words.includes('enviroment'));
});

test('xlsxParser fills missing sparse headers with Column_N instead of array holes', async () => {
  const zip = new JSZip();
  zip.file(
    'xl/worksheets/sheet1.xml',
    '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="C1" t="inlineStr"><is><t>City</t></is></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>Ali</t></is></c><c r="C2" t="inlineStr"><is><t>Riyadh</t></is></c></row>' +
      '</sheetData></worksheet>'
  );
  const buffer = await zip.generateAsync({type: 'uint8array'});
  const parsed = await parseXlsxBuffer(buffer);
  assert.deepEqual(parsed.headers, ['Name', 'Column_2', 'City']);
  assert.equal(parsed.rows[0].Column_2, '');
  assert.equal(parsed.rows[0].City, 'Riyadh');
});
