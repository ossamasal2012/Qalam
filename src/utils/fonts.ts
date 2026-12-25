import type {CustomFontAsset} from '../document-model/types';

export interface FontOption {
  family: string;
  label: string;
  category: 'arabic' | 'latin' | 'serif' | 'mono' | 'system' | 'custom';
  cssStack: string;
  licenseNote?: string;
}

export const BUILT_IN_FONTS: FontOption[] = [
  // Arabic-first curated Google Fonts (SIL OFL / Apache 2.0)
  {family: 'IBM Plex Sans Arabic', label: 'IBM Plex Sans Arabic', category: 'arabic', cssStack: '"IBM Plex Sans Arabic", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'Cairo', label: 'Cairo (القاهرة)', category: 'arabic', cssStack: '"Cairo", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'Tajawal', label: 'Tajawal (تجوّل)', category: 'arabic', cssStack: '"Tajawal", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'Amiri', label: 'Amiri (أميري - نسخي)', category: 'arabic', cssStack: '"Amiri", serif', licenseNote: 'SIL OFL'},
  {family: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic', category: 'arabic', cssStack: '"Noto Naskh Arabic", serif', licenseNote: 'SIL OFL'},
  {family: 'Noto Sans Arabic', label: 'Noto Sans Arabic', category: 'arabic', cssStack: '"Noto Sans Arabic", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'Scheherazade New', label: 'Scheherazade New (شهرزاد)', category: 'arabic', cssStack: '"Scheherazade New", serif', licenseNote: 'SIL OFL'},
  // Editorial Latin & Serif
  {family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'latin', cssStack: '"Plus Jakarta Sans", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'DM Sans', label: 'DM Sans', category: 'latin', cssStack: '"DM Sans", sans-serif', licenseNote: 'SIL OFL'},
  {family: 'Source Serif 4', label: 'Source Serif 4', category: 'serif', cssStack: '"Source Serif 4", serif', licenseNote: 'SIL OFL'},
  {family: 'Lora', label: 'Lora', category: 'serif', cssStack: '"Lora", serif', licenseNote: 'SIL OFL'},
  // Monospace
  {family: 'JetBrains Mono', label: 'JetBrains Mono', category: 'mono', cssStack: '"JetBrains Mono", monospace', licenseNote: 'SIL OFL'},
  // Widely installed OS system fonts
  {family: 'Arial', label: 'Arial', category: 'system', cssStack: 'Arial, sans-serif'},
  {family: 'Tahoma', label: 'Tahoma', category: 'system', cssStack: 'Tahoma, sans-serif'},
  {family: 'Georgia', label: 'Georgia', category: 'system', cssStack: 'Georgia, serif'},
  {family: 'Times New Roman', label: 'Times New Roman', category: 'system', cssStack: '"Times New Roman", Times, serif'},
  {family: 'Courier New', label: 'Courier New', category: 'system', cssStack: '"Courier New", monospace'},
];

export const FONT_SIZES = ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '20pt', '24pt', '28pt', '32pt', '36pt', '48pt', '64pt', '72pt'];

export async function registerCustomFontInBrowser(asset: CustomFontAsset): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false;
  try {
    const face = new FontFace(asset.family, `url(${asset.dataUrl})`);
    await face.load();
    document.fonts.add(face);
    return true;
  } catch {
    return false;
  }
}

export function getAllFontOptions(customFonts: CustomFontAsset[]): FontOption[] {
  const custom: FontOption[] = customFonts.map((f) => ({
    family: f.family,
    label: f.family,
    category: 'custom',
    cssStack: `"${f.family}", sans-serif`,
  }));
  return [...custom, ...BUILT_IN_FONTS];
}
