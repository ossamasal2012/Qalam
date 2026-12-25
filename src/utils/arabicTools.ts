/**
 * Pure Arabic writing, numeral conversion, diacritics (Tashkeel), and readability helpers.
 */

const TASHKEEL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E8\u06EA-\u06ED]/g;
const HINDI_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function hasArabicTashkeel(text: string): boolean {
  TASHKEEL_RE.lastIndex = 0;
  return TASHKEEL_RE.test(text);
}

export function stripArabicTashkeel(text: string): string {
  return text.replace(TASHKEEL_RE, '');
}

export function convertDigitsToHindi(text: string): string {
  return text.replace(/[0-9]/g, (d) => HINDI_DIGITS[Number(d)] ?? d);
}

export function convertDigitsToLatin(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function countNonWhitespaceChars(text: string): number {
  return text.replace(/\s+/g, '').length;
}

export interface ReadabilityStats {
  sentences: number;
  avgWordsPerSentence: number;
  level: 'easy' | 'moderate' | 'dense';
}

export function computeReadability(text: string): ReadabilityStats {
  const cleaned = text.trim();
  if (!cleaned) return {sentences: 0, avgWordsPerSentence: 0, level: 'easy'};
  const words = cleaned.split(/\s+/).filter(Boolean).length;
  const sentences = Math.max(
    1,
    cleaned.split(/[.!?؟؛\n]+/).filter((s) => s.trim().length > 0).length
  );
  const avg = Math.round((words / sentences) * 10) / 10;
  const level = avg <= 14 ? 'easy' : avg <= 24 ? 'moderate' : 'dense';
  return {sentences, avgWordsPerSentence: avg, level};
}
