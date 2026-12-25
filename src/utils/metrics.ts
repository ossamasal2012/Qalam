export interface DocumentStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  arabicWords: number;
  latinWords: number;
  readingTimeMinutes: number;
  headings: Array<{level: number; text: string; index: number}>;
}

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const LATIN_RE = /[A-Za-z]/;

export function extractPlainTextFromJson(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as {type?: string; text?: string; content?: unknown[]; attrs?: Record<string, unknown>};
  if (n.type === 'text' && typeof n.text === 'string') return n.text;
  if (n.type === 'hardBreak') return '\n';
  if (n.type === 'mergeField' && typeof n.attrs?.field === 'string') return `«${n.attrs.field}»`;
  if (n.type === 'equation' && typeof n.attrs?.latex === 'string') return n.attrs.latex;
  if (n.type === 'textBox' && typeof n.attrs?.text === 'string') return n.attrs.text;
  if (Array.isArray(n.content)) {
    const parts = n.content.map(extractPlainTextFromJson);
    const blockTypes = new Set(['doc', 'paragraph', 'heading', 'blockquote', 'codeBlock', 'listItem', 'tableRow', 'table']);
    if (n.type && blockTypes.has(n.type)) {
      return parts.join('\n');
    }
    return parts.join(' ');
  }
  return '';
}

export function extractHeadingsFromJson(node: unknown): Array<{level: number; text: string; index: number}> {
  const headings: Array<{level: number; text: string; index: number}> = [];
  let idx = 0;

  function walk(curr: unknown) {
    if (!curr || typeof curr !== 'object') return;
    const n = curr as {type?: string; attrs?: {level?: number}; content?: unknown[]};
    if (n.type === 'heading') {
      const level = Number(n.attrs?.level || 1);
      const text = extractPlainTextFromJson(n).replace(/\s+/g, ' ').trim();
      if (text) {
        headings.push({level, text, index: idx++});
      }
      return;
    }
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
    }
  }

  walk(node);
  return headings;
}

export function computeTextStats(plainText: string, docJson?: unknown): DocumentStats {
  const normalized = plainText.replace(/\r\n/g, '\n');
  const trimmed = normalized.trim();
  const tokens = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];

  let arabicWords = 0;
  let latinWords = 0;
  for (const tok of tokens) {
    if (ARABIC_RE.test(tok)) arabicWords++;
    else if (LATIN_RE.test(tok)) latinWords++;
  }

  const paragraphs = trimmed
    ? normalized.split(/\n+/).filter((line) => line.trim().length > 0).length
    : 0;

  const characters = normalized.replace(/\n/g, '').length;
  const charactersNoSpaces = normalized.replace(/\s+/g, '').length;
  const readingTimeMinutes = tokens.length === 0 ? 0 : Math.max(1, Math.ceil(tokens.length / 200));

  return {
    words: tokens.length,
    characters,
    charactersNoSpaces,
    paragraphs,
    arabicWords,
    latinWords,
    readingTimeMinutes,
    headings: docJson ? extractHeadingsFromJson(docJson) : [],
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function estimateDocumentBytes(content: unknown): number {
  try {
    const str = JSON.stringify(content);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).byteLength;
    }
    return str.length * 2;
  } catch {
    return 0;
  }
}

export function countExplicitPageBreaks(node: unknown): number {
  let count = 0;
  function walk(curr: unknown) {
    if (!curr || typeof curr !== 'object') return;
    const n = curr as {type?: string; content?: unknown[]};
    if (n.type === 'pageBreak') count++;
    if (Array.isArray(n.content)) n.content.forEach(walk);
  }
  walk(node);
  return count;
}

export function toEasternArabicDigits(num: number): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/\d/g, (d) => map[Number(d)]);
}

export function toRomanNumeral(num: number): string {
  if (num <= 0) return String(num);
  const pairs: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let out = '';
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function formatPageNumber(num: number, format: 'arabic' | 'roman' | 'hindi'): string {
  if (format === 'hindi') return toEasternArabicDigits(num);
  if (format === 'roman') return toRomanNumeral(num);
  return String(num);
}
