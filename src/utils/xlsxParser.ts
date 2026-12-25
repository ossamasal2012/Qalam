import JSZip from 'jszip';

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, string>[];
  sheetName: string;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, '&');
}

function colRefToIndex(ref: string): number {
  const letters = (ref.match(/^[A-Z]+/i)?.[0] || '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function parseSharedStrings(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRe.exec(xml)) !== null) {
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
    let tMatch: RegExpExecArray | null;
    let text = '';
    while ((tMatch = tRe.exec(siMatch[1])) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    out.push(text);
  }
  return out;
}

function extractFirstSheetPath(workbookXml: string, relsXml: string): {sheetPath: string; sheetName: string} {
  const sheetMatch = workbookXml.match(/<sheet\b[^>]*name="([^"]*)"[^>]*r:id="([^"]+)"/i);
  const sheetName = sheetMatch ? decodeXmlEntities(sheetMatch[1]) : 'Sheet1';
  const rId = sheetMatch?.[2];

  if (rId && relsXml) {
    const relRe = new RegExp(`<Relationship\\b[^>]*Id="${rId}"[^>]*Target="([^"]+)"`, 'i');
    const relMatch = relsXml.match(relRe);
    if (relMatch) {
      const target = relMatch[1].replace(/^\/+/, '');
      return {
        sheetPath: target.startsWith('xl/') ? target : `xl/${target}`,
        sheetName,
      };
    }
  }
  return {sheetPath: 'xl/worksheets/sheet1.xml', sheetName};
}

/**
 * Dependency-free OOXML .xlsx parser built on JSZip.
 * Works identically in browser and Node (for unit tests) with zero external vulnerabilities.
 */
export async function parseXlsxBuffer(buffer: ArrayBuffer | Uint8Array): Promise<ParsedSpreadsheet> {
  const zip = await JSZip.loadAsync(buffer);
  const sharedStringsXml = (await zip.file('xl/sharedStrings.xml')?.async('text')) || '';
  const sharedStrings = sharedStringsXml ? parseSharedStrings(sharedStringsXml) : [];

  const workbookXml = (await zip.file('xl/workbook.xml')?.async('text')) || '';
  const relsXml = (await zip.file('xl/_rels/workbook.xml.rels')?.async('text')) || '';
  const {sheetPath, sheetName} = extractFirstSheetPath(workbookXml, relsXml);

  const sheetXml =
    (await zip.file(sheetPath)?.async('text')) ||
    (await zip.file('xl/worksheets/sheet1.xml')?.async('text'));

  if (!sheetXml) {
    throw new Error('Invalid XLSX file: missing worksheet XML.');
  }

  const matrix: string[][] = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRe.exec(sheetXml)) !== null) {
    const rowValues: string[] = [];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cellMatch: RegExpExecArray | null;
    let nextIdx = 0;

    while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1] || '';
      const body = cellMatch[2] || '';
      const refMatch = attrs.match(/\br="([A-Z]+\d+)"/i);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]) : nextIdx;
      nextIdx = colIdx + 1;

      const typeMatch = attrs.match(/\bt="([^"]+)"/i);
      const cellType = typeMatch?.[1] || '';

      let value = '';
      if (cellType === 'inlineStr') {
        const tMatches = body.match(/<t\b[^>]*>([\s\S]*?)<\/t>/gi) || [];
        value = tMatches
          .map((t) => decodeXmlEntities(t.replace(/^<t\b[^>]*>|<\/t>$/gi, '')))
          .join('');
      } else {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const idx = Number(rawV);
          value = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else if (cellType === 'b') {
          value = rawV === '1' ? 'TRUE' : 'FALSE';
        } else {
          value = rawV;
        }
      }

      rowValues[colIdx] = value.trim();
    }

    if (rowValues.some((v) => v && v.length > 0)) {
      matrix.push(rowValues);
    }
  }

  if (matrix.length === 0) {
    return {headers: [], rows: [], sheetName};
  }

  const headers = Array.from({length: matrix[0].length}, (_, i) => matrix[0][i] || `Column_${i + 1}`);
  const rows = matrix.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = r[idx] ?? '';
    });
    return rec;
  });

  return {headers, rows, sheetName};
}
