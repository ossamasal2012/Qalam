export type UiLanguage = 'ar' | 'en';
export type TextDirection = 'rtl' | 'ltr';
export type ThemeMode = 'light' | 'dark';
export type PageSizeId = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'Tabloid' | 'Custom';
export type MarginPresetId = 'normal' | 'narrow' | 'moderate' | 'wide' | 'mirrored' | 'custom';
export type ViewMode = 'print' | 'read' | 'web' | 'draft';
export type PageViewLayout = 'single' | 'two' | 'multi';
export type RibbonDensity = 'normal' | 'compact';
export type CitationStyle = 'APA' | 'MLA' | 'Chicago';
export type RibbonTabId =
  | 'file'
  | 'home'
  | 'insert'
  | 'layout'
  | 'references'
  | 'mailings'
  | 'review'
  | 'view'
  | 'help'
  | 'table'
  | 'picture'
  | 'shape';

export interface PageMarginsMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PageSettings {
  size: PageSizeId;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: 'portrait' | 'landscape';
  marginPreset: MarginPresetId;
  margins: PageMarginsMm;
  columns: 1 | 2 | 3;
  columnGapMm: number;
  pageColor: string;
  pageBorder: 'none' | 'thin' | 'double' | 'shadow' | 'accent';
  pageBorderColor: string;
  headerText: string;
  footerText: string;
  showPageNumbers: boolean;
  pageNumberPosition: 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';
  pageNumberFormat: 'arabic' | 'roman' | 'hindi';
  pageNumberStart: number;
  differentFirstPage: boolean;
  differentOddEven: boolean;
  hidePageNumberOnFirst: boolean;
  headerEvenText?: string;
  footerEvenText?: string;
  watermarkText?: string;
}

export interface DocumentCommentReply {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface DocumentComment {
  id: string;
  author: string;
  content: string;
  quotedText: string;
  createdAt: string;
  updatedAt?: string;
  resolved: boolean;
  replies: DocumentCommentReply[];
}

export interface TrackChangeRecord {
  id: string;
  type: 'insert' | 'delete';
  author: string;
  text: string;
  createdAt: string;
}

export interface CitationSource {
  id: string;
  type: 'book' | 'article' | 'website' | 'report' | 'thesis';
  author: string;
  title: string;
  year: string;
  publisher?: string;
  journal?: string;
  volume?: string;
  pages?: string;
  url?: string;
  city?: string;
}

export interface FootnoteEntry {
  id: string;
  number: number;
  text: string;
  kind: 'footnote' | 'endnote';
}

export interface CustomStyleDef {
  id: string;
  name: string;
  tag: 'p' | 'h1' | 'h2' | 'h3' | 'blockquote';
  fontFamily: string;
  fontSize: string;
  color: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'right' | 'left' | 'center' | 'justify';
  backgroundColor?: string;
  lineHeight?: string;
}

export interface MailMergeConfig {
  enabled: boolean;
  mode: 'letters' | 'envelopes' | 'labels';
  fields: string[];
  records: Record<string, string>[];
  activeRecordIndex: number;
  previewMode: boolean;
}

export interface DocumentMetadata {
  author: string;
  subject: string;
  keywords: string;
  category: string;
  readOnly: boolean;
  trackChangesEnabled: boolean;
  proofingLang: string;
  passwordHint?: string;
  lockedHash?: string;
  stripMetadataOnExport?: boolean;
}

export interface DocumentRecord {
  id: string;
  title: string;
  /** Structured Tiptap/ProseMirror JSON document — single source of truth */
  content: Record<string, unknown>;
  /** Direction of the document content (independent from UI language) */
  direction: TextDirection;
  pageSettings: PageSettings;
  metadata: DocumentMetadata;
  comments: DocumentComment[];
  citations: CitationSource[];
  citationStyle: CitationStyle;
  footnotes: FootnoteEntry[];
  customStyles: CustomStyleDef[];
  mailMerge: MailMergeConfig;
  pinned: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  wordCount: number;
  pageCount: number;
  sizeBytes: number;
  isTemplate?: boolean;
}

export interface VersionSnapshot {
  id: string;
  documentId: string;
  label: string;
  createdAt: string;
  wordCount: number;
  content: Record<string, unknown>;
  pageSettings: PageSettings;
}

export interface DocumentTemplate {
  id: string;
  titleAr: string;
  titleEn: string;
  category: 'general' | 'academic' | 'business' | 'personal' | 'legal' | 'custom';
  descriptionAr: string;
  descriptionEn: string;
  direction: TextDirection;
  accentColor: string;
  pageSettings: PageSettings;
  content: Record<string, unknown>;
  isCustom?: boolean;
}

export interface CustomFontAsset {
  id: string;
  family: string;
  format: 'ttf' | 'otf' | 'woff2';
  dataUrl: string;
  addedAt: string;
}

export interface AppSettings {
  uiLanguage: UiLanguage;
  theme: ThemeMode;
  ribbonDensity: RibbonDensity;
  uiScale: number;
  defaultFontFamily: string;
  defaultFontSize: string;
  defaultDirection: TextDirection;
  defaultProofingLang: string;
  authorName: string;
  autoSaveEnabled: boolean;
  autoSaveIntervalMs: number;
  pastePlainByDefault: boolean;
  showRuler: boolean;
  rulerUnit: 'cm' | 'in';
  showGridlines: boolean;
  showFormattingMarks: boolean;
  showBoundaries: boolean;
  showNavigationPane: boolean;
  trashRetentionDays: number;
  maxVersionsPerDoc: number;
  keepPageGap: boolean;
}

export interface ImportReport {
  fileName: string;
  format: string;
  warnings: string[];
  preservedFeatures: string[];
  unsupportedFeatures: string[];
  originalSizeBytes: number;
  timestamp: string;
}

export interface ChartDataset {
  label: string;
  color: string;
  values: number[];
}

export interface ChartConfig {
  id: string;
  type: 'column' | 'bar' | 'line' | 'pie' | 'area' | 'scatter';
  title: string;
  labels: string[];
  datasets: ChartDataset[];
  showLegend: boolean;
  showGrid: boolean;
  width: number;
  height: number;
}

export interface ShapeConfig {
  id: string;
  shapeType:
    | 'rect'
    | 'rounded-rect'
    | 'circle'
    | 'ellipse'
    | 'triangle'
    | 'diamond'
    | 'arrow-right'
    | 'arrow-left'
    | 'line'
    | 'callout'
    | 'star'
    | 'hexagon';
  width: number;
  height: number;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  rotation: number;
  text: string;
  textColor: string;
  align: 'left' | 'center' | 'right';
}

export const DEFAULT_PAGE_SETTINGS: PageSettings = {
  size: 'A4',
  orientation: 'portrait',
  marginPreset: 'normal',
  margins: {top: 25.4, bottom: 25.4, left: 25.4, right: 25.4},
  columns: 1,
  columnGapMm: 10,
  pageColor: '#FFFFFF',
  pageBorder: 'none',
  pageBorderColor: '#185ABD',
  headerText: '',
  footerText: '',
  showPageNumbers: true,
  pageNumberPosition: 'bottom-center',
  pageNumberFormat: 'arabic',
  pageNumberStart: 1,
  differentFirstPage: false,
  differentOddEven: false,
  hidePageNumberOnFirst: false,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  uiLanguage: 'ar',
  theme: 'light',
  ribbonDensity: 'normal',
  uiScale: 100,
  defaultFontFamily: 'IBM Plex Sans Arabic',
  defaultFontSize: '12pt',
  defaultDirection: 'rtl',
  defaultProofingLang: 'ar-SA',
  authorName: 'كاتب المستند',
  autoSaveEnabled: true,
  autoSaveIntervalMs: 1200,
  pastePlainByDefault: false,
  showRuler: true,
  rulerUnit: 'cm',
  showGridlines: false,
  showFormattingMarks: false,
  showBoundaries: false,
  showNavigationPane: false,
  trashRetentionDays: 30,
  maxVersionsPerDoc: 20,
  keepPageGap: true,
};

export const DEFAULT_MAIL_MERGE: MailMergeConfig = {
  enabled: false,
  mode: 'letters',
  fields: ['الاسم', 'المسمى_الوظيفي', 'المؤسسة', 'البريد'],
  records: [
    {
      الاسم: 'أحمد العتيبي',
      المسمى_الوظيفي: 'مدير المشاريع',
      المؤسسة: 'دار المعرفة للنشر',
      البريد: 'ahmed@example.org',
    },
    {
      الاسم: 'سارة المنصور',
      المسمى_الوظيفي: 'رئيسة التحرير',
      المؤسسة: 'أكاديمية البيان',
      البريد: 'sara@example.org',
    },
    {
      الاسم: 'David Chen',
      المسمى_الوظيفي: 'Product Lead',
      المؤسسة: 'Northwind Press',
      البريد: 'david@example.org',
    },
  ],
  activeRecordIndex: 0,
  previewMode: false,
};
