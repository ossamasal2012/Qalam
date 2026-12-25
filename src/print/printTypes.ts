import type {PageSizeId} from '../document-model/types';

export type PrintPaperSizeId = PageSizeId | 'A6' | 'B5';
export type PrintPageRangeMode = 'all' | 'current' | 'odd' | 'even' | 'custom';
export type PrintDuplexMode = 'simplex' | 'long-edge' | 'short-edge' | 'manual-duplex';
export type PrintMarginPreset = 'document' | 'none' | 'narrow' | 'normal' | 'wide' | 'custom';
export type PrintScaleMode = 'fit' | 'actual' | 'shrink' | 'custom';
export type PrintPagesPerSheet = 1 | 2 | 4 | 6 | 9 | 16;
export type PrintNUpOrder = 'rtl-ttb' | 'ltr-ttb' | 'ttb-rtl' | 'ttb-ltr';
export type PrintImpositionMode = 'standard' | 'booklet' | 'poster';
export type PrintColorMode =
  | 'color'
  | 'cmyk-sim'
  | 'grayscale'
  | 'bw-threshold'
  | 'sepia'
  | 'ink-saver';
export type PrintStampId = 'none' | 'draft' | 'confidential' | 'approved' | 'copy' | 'urgent';

export interface PrintWatermarkConfig {
  enabled: boolean;
  text: string;
  opacity: number; // 0.05..0.6
  angle: number; // -60..60
  color: string;
  sizePt: number;
}

export interface PrintMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PrintSettings {
  // Basic / Job
  copies: number;
  collate: boolean;
  pageRangeMode: PrintPageRangeMode;
  customRange: string;
  reverseOrder: boolean;
  duplexMode: PrintDuplexMode;
  frontBackFilter: 'all' | 'front' | 'back';

  // Paper & Layout
  paperSize: PrintPaperSizeId;
  customWidthMm: number;
  customHeightMm: number;
  orientation: 'portrait' | 'landscape';
  marginPreset: PrintMarginPreset;
  marginsMm: PrintMarginsMm;
  gutterMm: number;
  gutterSide: 'start' | 'top';
  mirroredMargins: boolean;

  // Scaling & Imposition
  scaleMode: PrintScaleMode;
  scalePercent: number;
  pagesPerSheet: PrintPagesPerSheet;
  nUpOrder: PrintNUpOrder;
  nUpBorder: boolean;
  impositionMode: PrintImpositionMode;
  bookletBinding: 'rtl' | 'ltr';
  signatureSize: 0 | 8 | 12 | 16 | 32;
  posterCols: number;
  posterRows: number;
  posterOverlapMm: number;

  // Prepress & Print Shop Marks
  bleedMm: number;
  showCropMarks: boolean;
  showBleedMarks: boolean;
  showRegistrationMarks: boolean;
  showColorBars: boolean;
  showSlugInfo: boolean;
  showFoldLines: boolean;
  showSafeAreaGuide: boolean;

  // Color, Ink & Quality
  colorMode: PrintColorMode;
  dpi: 150 | 300 | 600;
  brightness: number; // 50..150
  contrast: number; // 50..150
  mirrorHorizontal: boolean;
  mirrorVertical: boolean;
  invertColors: boolean;
  printBackgrounds: boolean;

  // Overlays & Content
  includeHeaderFooter: boolean;
  includePageNumbers: boolean;
  includeComments: boolean;
  stamp: PrintStampId;
  watermark: PrintWatermarkConfig;
}

export interface PrintPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  isCustom?: boolean;
  patch: Partial<PrintSettings>;
}

export interface PrintJobRecord {
  id: string;
  title: string;
  method: 'pdf' | 'printer' | 'html';
  pagesPrinted: number;
  physicalSheets: number;
  copies: number;
  paperSize: string;
  colorMode: PrintColorMode;
  timestamp: string;
}

export interface PhysicalSheetCell {
  pageNumber: number | null; // null = blank padding sheet
  tileRow?: number;
  tileCol?: number;
}

export interface PhysicalSheet {
  sheetIndex: number; // 1-based physical sheet number
  face: 'front' | 'back';
  copyIndex: number; // 1-based copy index
  cols: number;
  rows: number;
  cells: PhysicalSheetCell[];
  foldLine?: 'vertical' | 'horizontal';
  signatureIndex?: number;
}

export interface PreflightWarning {
  id: string;
  severity: 'warn' | 'info' | 'error';
  messageAr: string;
  messageEn: string;
  fixPatch?: Partial<PrintSettings>;
  fixLabelAr?: string;
  fixLabelEn?: string;
}

export interface PrintSummary {
  pagesToPrint: number[];
  impressions: number;
  sheetsPerCopy: number;
  totalPhysicalSheets: number;
  blankPaddingPages: number;
  paperWidthMm: number;
  paperHeightMm: number;
  finalWidthMm: number;
  finalHeightMm: number;
  estimatedInkPercent: number;
  warnings: PreflightWarning[];
}

export const PRINT_PAPER_SIZES_MM: Record<
  Exclude<PrintPaperSizeId, 'Custom'>,
  {width: number; height: number; label: string}
> = {
  A4: {width: 210, height: 297, label: 'A4 (210 × 297 mm)'},
  A3: {width: 297, height: 420, label: 'A3 (297 × 420 mm)'},
  A5: {width: 148, height: 210, label: 'A5 (148 × 210 mm)'},
  A6: {width: 105, height: 148, label: 'A6 (105 × 148 mm)'},
  B5: {width: 176, height: 250, label: 'B5 (176 × 250 mm)'},
  Letter: {width: 215.9, height: 279.4, label: 'Letter (216 × 279 mm)'},
  Legal: {width: 215.9, height: 355.6, label: 'Legal (216 × 356 mm)'},
  Tabloid: {width: 279.4, height: 431.8, label: 'Tabloid (279 × 432 mm)'},
};

export const PRINT_STAMP_LABELS: Record<
  Exclude<PrintStampId, 'none'>,
  {ar: string; en: string; color: string}
> = {
  draft: {ar: 'مسودة', en: 'DRAFT', color: '#64748b'},
  confidential: {ar: 'سري للغاية', en: 'CONFIDENTIAL', color: '#dc2626'},
  approved: {ar: 'معتمد', en: 'APPROVED', color: '#059669'},
  copy: {ar: 'نسخة', en: 'COPY', color: '#2563eb'},
  urgent: {ar: 'عاجل', en: 'URGENT', color: '#d97706'},
};

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  copies: 1,
  collate: true,
  pageRangeMode: 'all',
  customRange: '',
  reverseOrder: false,
  duplexMode: 'simplex',
  frontBackFilter: 'all',

  paperSize: 'A4',
  customWidthMm: 210,
  customHeightMm: 297,
  orientation: 'portrait',
  marginPreset: 'document',
  marginsMm: {top: 18, right: 18, bottom: 18, left: 18},
  gutterMm: 0,
  gutterSide: 'start',
  mirroredMargins: false,

  scaleMode: 'fit',
  scalePercent: 100,
  pagesPerSheet: 1,
  nUpOrder: 'rtl-ttb',
  nUpBorder: false,
  impositionMode: 'standard',
  bookletBinding: 'rtl',
  signatureSize: 0,
  posterCols: 2,
  posterRows: 2,
  posterOverlapMm: 10,

  bleedMm: 0,
  showCropMarks: false,
  showBleedMarks: false,
  showRegistrationMarks: false,
  showColorBars: false,
  showSlugInfo: false,
  showFoldLines: true,
  showSafeAreaGuide: false,

  colorMode: 'color',
  dpi: 300,
  brightness: 100,
  contrast: 100,
  mirrorHorizontal: false,
  mirrorVertical: false,
  invertColors: false,
  printBackgrounds: true,

  includeHeaderFooter: true,
  includePageNumbers: true,
  includeComments: false,
  stamp: 'none',
  watermark: {
    enabled: false,
    text: 'نسخة رسمية',
    opacity: 0.14,
    angle: -32,
    color: '#185ABD',
    sizePt: 48,
  },
};

export const BUILT_IN_PRINT_PRESETS: PrintPreset[] = [
  {
    id: 'preset-standard',
    nameAr: 'قياسي A4',
    nameEn: 'Standard A4',
    descAr: 'طباعة مكتبية عالية الدقة بدون علامات مطبعة',
    descEn: 'Clean office print at 300 DPI',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      impositionMode: 'standard',
      pagesPerSheet: 1,
      bleedMm: 0,
      showCropMarks: false,
      showBleedMarks: false,
      showRegistrationMarks: false,
      showColorBars: false,
      showSlugInfo: false,
      colorMode: 'color',
      duplexMode: 'simplex',
      mirrorHorizontal: false,
      mirrorVertical: false,
      invertColors: false,
      dpi: 300,
    },
  },
  {
    id: 'preset-press',
    nameAr: 'مطبعة أوفست احترافية',
    nameEn: 'Offset Print Shop',
    descAr: 'Bleed 3mm + علامات قص وتطابق وأشرطة CMYK + معلومات الشغل',
    descEn: '3mm bleed, crop marks, registration targets, CMYK bars & slug',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      impositionMode: 'standard',
      pagesPerSheet: 1,
      bleedMm: 3,
      showCropMarks: true,
      showBleedMarks: true,
      showRegistrationMarks: true,
      showColorBars: true,
      showSlugInfo: true,
      showSafeAreaGuide: true,
      colorMode: 'cmyk-sim',
      dpi: 300,
      printBackgrounds: true,
    },
  },
  {
    id: 'preset-booklet-rtl',
    nameAr: 'كتيب عربي مطوي (Booklet)',
    nameEn: 'Arabic Booklet (Saddle-Stitch)',
    descAr: 'فرض صفحات تلقائي للطي على اليمين وجه وظهر',
    descEn: 'Automatic RTL saddle-stitch imposition duplex',
    patch: {
      paperSize: 'A4',
      orientation: 'landscape',
      impositionMode: 'booklet',
      bookletBinding: 'rtl',
      duplexMode: 'short-edge',
      showFoldLines: true,
      showCropMarks: true,
      bleedMm: 0,
      pagesPerSheet: 1,
    },
  },
  {
    id: 'preset-ink-saver',
    nameAr: 'توفير الحبر (مسودة)',
    nameEn: 'Ink Saver Draft',
    descAr: 'رمادي فاتح بدون خلفيات لتقليل استهلاك الحبر',
    descEn: 'Light grayscale draft without backgrounds',
    patch: {
      colorMode: 'ink-saver',
      printBackgrounds: false,
      dpi: 150,
      bleedMm: 0,
      showCropMarks: false,
      showColorBars: false,
      showRegistrationMarks: false,
    },
  },
  {
    id: 'preset-handout-4up',
    nameAr: 'نشرة 4 صفحات في ورقة',
    nameEn: '4-Up Handout',
    descAr: 'تقسيم 4 صفحات بإطار واضح لترتيب عربي RTL',
    descEn: '4 pages per sheet with crisp borders',
    patch: {
      impositionMode: 'standard',
      pagesPerSheet: 4,
      nUpOrder: 'rtl-ttb',
      nUpBorder: true,
      orientation: 'portrait',
    },
  },
  {
    id: 'preset-sublimation',
    nameAr: 'طباعة حرارية معكوسة',
    nameEn: 'Heat Transfer / Mirror',
    descAr: 'قلب أفقي جاهز لورق السبليميشن والتيشيرتات',
    descEn: 'Horizontal mirror flip for sublimation & transfers',
    patch: {
      impositionMode: 'standard',
      pagesPerSheet: 1,
      mirrorHorizontal: true,
      mirrorVertical: false,
      colorMode: 'color',
      dpi: 300,
    },
  },
  {
    id: 'preset-poster',
    nameAr: 'ملصق جداري 2×2 (Poster)',
    nameEn: 'Poster Tiling 2×2',
    descAr: 'تقسيم الصفحة على 4 أوراق مع هامش تراكب للّصق',
    descEn: 'Tiles one sheet across 4 papers with overlap guides',
    patch: {
      impositionMode: 'poster',
      posterCols: 2,
      posterRows: 2,
      posterOverlapMm: 10,
      showCropMarks: true,
    },
  },
];
