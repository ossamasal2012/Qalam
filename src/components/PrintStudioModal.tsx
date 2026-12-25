import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  FlipHorizontal2,
  Grid3X3,
  History,
  Info,
  Layers,
  Palette,
  Printer,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Square,
} from 'lucide-react';
import type {AppSettings, DocumentRecord} from '../document-model/types';
import {
  buildPhysicalSheets,
  computePrintSummary,
  getMarksMarginMm,
  getPrintPaperDimensionsMm,
} from '../print/printEngine';
import {
  buildDocumentCssForPrint,
  buildSheetMarkup,
  dispatchPrintToIframe,
  downloadStandalonePrintHtml,
  exportPrintReadyPdf,
  splitHtmlIntoLogicalPages,
} from '../print/pdfGenerator';
import {
  BUILT_IN_PRINT_PRESETS,
  DEFAULT_PRINT_SETTINGS,
  PRINT_PAPER_SIZES_MM,
  PRINT_STAMP_LABELS,
  type PrintColorMode,
  type PrintJobRecord,
  type PrintPaperSizeId,
  type PrintPreset,
  type PrintSettings,
  type PrintStampId,
} from '../print/printTypes';

type StudioTab = 'basic' | 'imposition' | 'marks' | 'color' | 'extras' | 'history';

const PRESETS_KEY = 'qalam_print_presets_v1';
const JOBS_KEY = 'qalam_print_jobs_v1';

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

interface PrintStudioModalProps {
  doc: DocumentRecord;
  htmlBody: string;
  settings: AppSettings;
  onClose: () => void;
  onNotify: (msg: string, kind: 'success' | 'info' | 'error') => void;
}

export function PrintStudioModal({
  doc,
  htmlBody,
  settings,
  onClose,
  onNotify,
}: PrintStudioModalProps) {
  const isAr = settings.uiLanguage === 'ar';
  const [ps, setPs] = useState<PrintSettings>(() => ({
    ...DEFAULT_PRINT_SETTINGS,
    paperSize: doc.pageSettings.size,
    customWidthMm: doc.pageSettings.customWidthMm || 210,
    customHeightMm: doc.pageSettings.customHeightMm || 297,
    orientation: doc.pageSettings.orientation,
    marginsMm: {...doc.pageSettings.margins},
    bookletBinding: doc.direction === 'rtl' ? 'rtl' : 'ltr',
    nUpOrder: doc.direction === 'rtl' ? 'rtl-ttb' : 'ltr-ttb',
  }));
  const [activeTab, setActiveTab] = useState<StudioTab>('basic');
  const [previewMode, setPreviewMode] = useState<'single' | 'grid'>('single');
  const [sheetCursor, setSheetCursor] = useState(0);
  const [previewZoom, setPreviewZoom] = useState(0.55);
  const [pdfBusy, setPdfBusy] = useState<{current: number; total: number} | null>(null);
  const [customPresets, setCustomPresets] = useState<PrintPreset[]>(() =>
    loadJsonStorage<PrintPreset[]>(PRESETS_KEY, [])
  );
  const [newPresetName, setNewPresetName] = useState('');
  const [jobs, setJobs] = useState<PrintJobRecord[]>(() =>
    loadJsonStorage<PrintJobRecord[]>(JOBS_KEY, [])
  );
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const patchPs = (patch: Partial<PrintSettings>) => {
    setPs((prev) => ({...prev, ...patch}));
  };

  // Escape closes studio
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pdfBusy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, pdfBusy]);

  const logicalPages = useMemo(
    () => splitHtmlIntoLogicalPages(htmlBody, doc.pageCount),
    [htmlBody, doc.pageCount]
  );
  const totalLogicalPages = Math.max(1, logicalPages.length);

  const sheets = useMemo(
    () => buildPhysicalSheets(totalLogicalPages, ps, 1),
    [totalLogicalPages, ps]
  );

  const summary = useMemo(
    () => computePrintSummary(totalLogicalPages, ps, 1),
    [totalLogicalPages, ps]
  );

  const safeCursor = Math.min(sheetCursor, Math.max(0, sheets.length - 1));
  const currentSheet = sheets[safeCursor] || sheets[0];

  const {widthMm, heightMm} = getPrintPaperDimensionsMm(ps);
  const marksMarginMm = getMarksMarginMm(ps);
  const bleedMm = Math.max(0, ps.bleedMm || 0);
  const totalWMm = widthMm + (bleedMm + marksMarginMm) * 2;
  const totalHMm = heightMm + (bleedMm + marksMarginMm) * 2;
  const MM_TO_PX = 96 / 25.4;

  const currentSheetHtml = useMemo(() => {
    if (!currentSheet) return '';
    return buildSheetMarkup(doc, logicalPages, currentSheet, ps, totalLogicalPages, settings.uiLanguage);
  }, [currentSheet, doc, logicalPages, ps, totalLogicalPages, settings.uiLanguage]);

  const fitPreview = () => {
    const el = previewContainerRef.current;
    if (!el) return;
    const availW = Math.max(240, el.clientWidth - 48);
    const availH = Math.max(240, el.clientHeight - 48);
    const zW = availW / (totalWMm * MM_TO_PX);
    const zH = availH / (totalHMm * MM_TO_PX);
    setPreviewZoom(Math.max(0.2, Math.min(1.5, Math.round(Math.min(zW, zH) * 100) / 100)));
  };

  useEffect(() => {
    const id = requestAnimationFrame(fitPreview);
    const el = previewContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(id);
    }
    const ro = new ResizeObserver(() => fitPreview());
    ro.observe(el);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalWMm, totalHMm, previewMode]);

  const previewDocCss = useMemo(() => buildDocumentCssForPrint(doc, ps), [doc, ps]);

  const recordJob = (method: PrintJobRecord['method']) => {
    const next: PrintJobRecord = {
      id: `job_${Date.now()}`,
      title: doc.title,
      method,
      pagesPrinted: summary.pagesToPrint.length,
      physicalSheets: summary.totalPhysicalSheets,
      copies: ps.copies,
      paperSize: `${ps.paperSize} (${ps.orientation === 'landscape' ? 'L' : 'P'})`,
      colorMode: ps.colorMode,
      timestamp: new Date().toISOString(),
    };
    const updated = [next, ...jobs].slice(0, 30);
    setJobs(updated);
    saveJsonStorage(JOBS_KEY, updated);
  };

  const handleExportPdf = async () => {
    try {
      setPdfBusy({current: 1, total: sheets.length});
      const res = await exportPrintReadyPdf(
        doc,
        htmlBody,
        ps,
        settings.uiLanguage,
        (current, total) => setPdfBusy({current, total})
      );
      recordJob('pdf');
      onNotify(
        isAr
          ? `تم توليد وتحميل ملف PDF جاهز للطباعة (${res.sheetsExported} لوح/وجه)`
          : `Print-ready PDF downloaded (${res.sheetsExported} sheets)`,
        'success'
      );
    } catch (err) {
      onNotify(
        `${isAr ? 'تعذر إنشاء PDF:' : 'PDF export failed:'} ${err instanceof Error ? err.message : 'Unknown error'}`,
        'error'
      );
    } finally {
      setPdfBusy(null);
    }
  };

  const handleExportHtml = () => {
    try {
      downloadStandalonePrintHtml(doc, htmlBody, ps, settings.uiLanguage);
      recordJob('html');
      onNotify(
        isAr ? 'تم تنزيل ملف الطباعة المستقل (.html) بكامل علامات المطبعة' : 'Standalone print-sheet HTML downloaded',
        'success'
      );
    } catch (err) {
      onNotify(`${isAr ? 'خطأ:' : 'Error:'} ${err instanceof Error ? err.message : 'Failed'}`, 'error');
    }
  };

  const handleDispatchPrinter = () => {
    try {
      dispatchPrintToIframe(doc, htmlBody, ps, settings.uiLanguage);
      recordJob('printer');
      onNotify(
        isAr ? 'تم تجهيز الأوراق وإرسالها إلى الطابعة' : 'Sheets sent to printer queue',
        'info'
      );
    } catch (err) {
      onNotify(`${isAr ? 'تعذر الإرسال للطابعة:' : 'Print failed:'} ${err instanceof Error ? err.message : 'Failed'}`, 'error');
    }
  };

  const handleSavePreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    const preset: PrintPreset = {
      id: `custom_${Date.now()}`,
      nameAr: name,
      nameEn: name,
      descAr: `${ps.paperSize} · ${ps.colorMode} · ${ps.impositionMode}`,
      descEn: `${ps.paperSize} · ${ps.colorMode} · ${ps.impositionMode}`,
      isCustom: true,
      patch: structuredClone(ps),
    };
    const next = [preset, ...customPresets];
    setCustomPresets(next);
    saveJsonStorage(PRESETS_KEY, next);
    setNewPresetName('');
    onNotify(isAr ? 'تم حفظ إعداد الطباعة المخصص' : 'Custom print preset saved', 'success');
  };

  const allPresets = [...BUILT_IN_PRINT_PRESETS, ...customPresets];

  const tabs: Array<{id: StudioTab; labelAr: string; labelEn: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'basic', labelAr: 'الورق والنسخ', labelEn: 'Basic', icon: SlidersHorizontal},
    {id: 'imposition', labelAr: 'الفرض', labelEn: 'Layout', icon: Layers},
    {id: 'marks', labelAr: 'علامات المطبعة', labelEn: 'Marks', icon: Scissors},
    {id: 'color', labelAr: 'الألوان والحبر', labelEn: 'Color', icon: Palette},
    {id: 'extras', labelAr: 'إضافات', labelEn: 'Extras', icon: Sparkles},
    {id: 'history', labelAr: 'السجل', labelEn: 'Jobs', icon: History},
  ];

  const sectionLabel = (txt: string) => (
    <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--qalam-muted)] mb-1.5">
      {txt}
    </div>
  );

  const toggleRow = (
    checked: boolean,
    onChange: (v: boolean) => void,
    title: string,
    desc?: string,
    testId?: string
  ) => (
    <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]/70 hover:border-[#185ABD]/60 cursor-pointer transition-colors">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[var(--qalam-text)]">{title}</div>
        {desc && <div className="text-[11px] text-[var(--qalam-muted)] leading-snug mt-0.5">{desc}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        data-testid={testId}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-[#185ABD] w-4 h-4 shrink-0 mt-0.5"
      />
    </label>
  );

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex flex-col bg-[#161B22] text-[var(--qalam-text)] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مطبعة قلم — استوديو الطباعة الاحترافي' : 'Qalam Print Studio'}
      data-testid="print-studio-modal"
    >
      <style>{previewDocCss}</style>
      {/* Top Studio Action Bar */}
      <header className="h-auto min-h-14 px-3 sm:px-5 py-2 bg-[#0F2952] text-white border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <Printer className="w-4 h-4 text-sky-200" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold leading-tight truncate">
              {isAr ? 'مطبعة قلم — استوديو الطباعة الاحترافي' : 'Qalam Print Studio'}
            </h1>
            <p className="text-[11px] text-white/70 truncate flex items-center gap-1.5">
              <span className="truncate">{doc.title}</span>
              <span>·</span>
              <span dir="ltr" className="tabular-nums shrink-0">{summary.finalWidthMm} × {summary.finalHeightMm} mm · {ps.dpi} DPI</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            disabled={Boolean(pdfBusy)}
            onClick={() => void handleExportPdf()}
            data-testid="btn-print-studio-pdf"
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-[#185ABD] hover:bg-[#1E6CE0] text-white text-xs font-bold shadow-md disabled:opacity-60 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {pdfBusy
                ? isAr
                  ? `جارٍ التوليد (${pdfBusy.current}/${pdfBusy.total})...`
                  : `Building (${pdfBusy.current}/${pdfBusy.total})...`
                : isAr
                  ? 'تحميل PDF جاهز للمطبعة'
                  : 'Download Print-Ready PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportHtml}
            data-testid="btn-print-studio-html"
            title={isAr ? 'ملف طباعة مستقل يمكن تسليمه للمطبعة مباشرة' : 'Standalone prepress HTML package'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'حزمة طباعة HTML' : 'Print HTML'}</span>
          </button>

          <button
            type="button"
            onClick={handleDispatchPrinter}
            data-testid="btn-print-studio-dispatch"
            title={isAr ? 'إرسال الألواح الجاهزة مباشرة إلى الطابعة' : 'Send prepared sheets to printer'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isAr ? 'طباعة مباشرة' : 'Print Now'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق استوديو الطباعة' : 'Close Print Studio'}
            data-testid="btn-print-studio-close"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace: Sidebar + Live Prepress Canvas */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Controls Sidebar */}
        <aside className="w-full lg:w-[390px] xl:w-[420px] max-h-[46vh] lg:max-h-none bg-[var(--qalam-surface)] border-b lg:border-b-0 lg:border-e border-[var(--qalam-border)] flex flex-col shrink-0 overflow-hidden">
          {/* Quick Presets Strip */}
          <div className="px-3 py-2 border-b border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[10px] font-bold text-[var(--qalam-muted)] uppercase flex items-center gap-1">
                <Bookmark className="w-3 h-3" />
                {isAr ? 'قوالب طباعة جاهزة' : 'Print Presets'}
              </span>
              <button
                type="button"
                onClick={() => patchPs(DEFAULT_PRINT_SETTINGS)}
                className="inline-flex items-center gap-1 text-[10px] text-[#185ABD] hover:underline font-medium"
              >
                <RotateCcw className="w-3 h-3" />
                {isAr ? 'إعادة ضبط' : 'Reset'}
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 qalam-scroll">
              {allPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    patchPs(preset.patch);
                    setSheetCursor(0);
                    onNotify(isAr ? `تم تطبيق: ${preset.nameAr}` : `Applied: ${preset.nameEn}`, 'info');
                  }}
                  title={isAr ? preset.descAr : preset.descEn}
                  data-testid={`print-preset-${preset.id}`}
                  className="px-2.5 py-1.5 text-[11px] font-semibold rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] hover:text-[#185ABD] whitespace-nowrap shrink-0 transition-colors"
                >
                  {isAr ? preset.nameAr : preset.nameEn}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Strip */}
          <div className="grid grid-cols-6 border-b border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  data-testid={`print-tab-${tab.id}`}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 text-[10px] font-semibold border-b-2 transition-colors ${
                    active
                      ? 'border-[#185ABD] text-[#185ABD] bg-[var(--qalam-surface)]'
                      : 'border-transparent text-[var(--qalam-muted)] hover:text-[var(--qalam-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{isAr ? tab.labelAr : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          <div className="flex-1 overflow-y-auto qalam-scroll p-3.5 space-y-4">
            {/* TAB 1: BASIC & PAPER */}
            {activeTab === 'basic' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    {sectionLabel(isAr ? 'عدد النسخ' : 'Copies')}
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={ps.copies}
                      data-testid="print-input-copies"
                      onChange={(e) => patchPs({copies: Math.max(1, Math.min(999, Number(e.target.value) || 1))})}
                      className="h-9 w-full px-3 text-xs font-semibold rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] tabular-nums"
                    />
                  </div>
                  <div>
                    {sectionLabel(isAr ? 'الوجهين (Duplex)' : 'Duplex Mode')}
                    <select
                      value={ps.duplexMode}
                      onChange={(e) => patchPs({duplexMode: e.target.value as PrintSettings['duplexMode']})}
                      className="h-9 w-full px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                    >
                      <option value="simplex">{isAr ? 'وجه واحد (Simplex)' : 'One-sided'}</option>
                      <option value="long-edge">{isAr ? 'وجهين — قلب طويل' : 'Two-sided (Long edge)'}</option>
                      <option value="short-edge">{isAr ? 'وجهين — قلب قصير' : 'Two-sided (Short edge)'}</option>
                      <option value="manual-duplex">{isAr ? 'قلب يدوي (فرز الوجهين)' : 'Manual Duplex'}</option>
                    </select>
                  </div>
                </div>

                {(ps.duplexMode === 'manual-duplex' || ps.impositionMode === 'booklet') && (
                  <div className="p-2.5 rounded-lg border border-sky-400/40 bg-sky-50/70 dark:bg-sky-950/30 space-y-2">
                    <div className="text-[11px] font-bold text-sky-900 dark:text-sky-200">
                      {isAr ? 'فرز الوجه الأمامي / الخلفي للقلب اليدوي' : 'Manual Duplex Pass Filter'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        {id: 'all', label: isAr ? 'الكل' : 'All'},
                        {id: 'front', label: isAr ? 'الأمامي فقط' : 'Front Only'},
                        {id: 'back', label: isAr ? 'الخلفي فقط' : 'Back Only'},
                      ] as const).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            patchPs({frontBackFilter: f.id});
                            setSheetCursor(0);
                          }}
                          className={`py-1.5 text-[11px] font-semibold rounded border ${
                            ps.frontBackFilter === f.id
                              ? 'bg-[#185ABD] text-white border-[#185ABD]'
                              : 'bg-[var(--qalam-surface)] border-[var(--qalam-border)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  {sectionLabel(isAr ? 'نطاق الصفحات' : 'Page Range')}
                  <select
                    value={ps.pageRangeMode}
                    onChange={(e) => {
                      patchPs({pageRangeMode: e.target.value as PrintSettings['pageRangeMode']});
                      setSheetCursor(0);
                    }}
                    className="h-9 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] mb-2"
                  >
                    <option value="all">{isAr ? `جميع الصفحات (1–${totalLogicalPages})` : `All Pages (1–${totalLogicalPages})`}</option>
                    <option value="current">{isAr ? 'الصفحة الحالية فقط' : 'Current Page'}</option>
                    <option value="odd">{isAr ? 'الصفحات الفردية فقط (1, 3, 5...)' : 'Odd Pages Only'}</option>
                    <option value="even">{isAr ? 'الصفحات الزوجية فقط (2, 4, 6...)' : 'Even Pages Only'}</option>
                    <option value="custom">{isAr ? 'نطاق مخصص (مثل: 1-3, 5)' : 'Custom Range'}</option>
                  </select>
                  {ps.pageRangeMode === 'custom' && (
                    <input
                      type="text"
                      value={ps.customRange}
                      onChange={(e) => {
                        patchPs({customRange: e.target.value});
                        setSheetCursor(0);
                      }}
                      placeholder={isAr ? 'مثال: 1-2, 4 أو ١-٣' : 'e.g. 1-3, 5, 8'}
                      className="h-9 w-full px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {toggleRow(ps.collate, (v) => patchPs({collate: v}), isAr ? 'جمع النسخ' : 'Collate', '1,2,3 · 1,2,3')}
                  {toggleRow(ps.reverseOrder, (v) => patchPs({reverseOrder: v}), isAr ? 'عكس الترتيب' : 'Reverse Order', isAr ? 'من الأخيرة للأولى' : 'Last to first')}
                </div>

                <div>
                  {sectionLabel(isAr ? 'مقاس الورق والاتجاه' : 'Paper Size & Orientation')}
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    <select
                      value={ps.paperSize}
                      onChange={(e) => patchPs({paperSize: e.target.value as PrintPaperSizeId})}
                      className="col-span-2 h-9 px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                    >
                      {(Object.keys(PRINT_PAPER_SIZES_MM) as Array<Exclude<PrintPaperSizeId, 'Custom'>>).map((k) => (
                        <option key={k} value={k}>
                          {PRINT_PAPER_SIZES_MM[k].label}
                        </option>
                      ))}
                      <option value="Custom">{isAr ? 'مقاس مخصص (mm)' : 'Custom (mm)'}</option>
                    </select>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => patchPs({orientation: 'portrait'})}
                        className={`text-[10px] font-bold rounded border ${ps.orientation === 'portrait' ? 'bg-[#185ABD] text-white border-[#185ABD]' : 'border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]'}`}
                      >
                        {isAr ? 'عمودي' : 'Port'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patchPs({orientation: 'landscape'})}
                        className={`text-[10px] font-bold rounded border ${ps.orientation === 'landscape' ? 'bg-[#185ABD] text-white border-[#185ABD]' : 'border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]'}`}
                      >
                        {isAr ? 'أفقي' : 'Land'}
                      </button>
                    </div>
                  </div>
                  {ps.paperSize === 'Custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={60}
                        max={1000}
                        value={ps.customWidthMm}
                        onChange={(e) => patchPs({customWidthMm: Number(e.target.value) || 210})}
                        placeholder="W mm"
                        className="h-8 px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                      />
                      <input
                        type="number"
                        min={60}
                        max={1400}
                        value={ps.customHeightMm}
                        onChange={(e) => patchPs({customHeightMm: Number(e.target.value) || 297})}
                        placeholder="H mm"
                        className="h-8 px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                      />
                    </div>
                  )}
                </div>

                <div>
                  {sectionLabel(isAr ? 'الهوامش والتجليد (Gutter)' : 'Margins & Binding Gutter')}
                  <select
                    value={ps.marginPreset}
                    onChange={(e) => patchPs({marginPreset: e.target.value as PrintSettings['marginPreset']})}
                    className="h-9 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] mb-2"
                  >
                    <option value="document">{isAr ? 'هوامش المستند الحالية' : 'Document Default'}</option>
                    <option value="none">{isAr ? 'بدون هوامش (0mm)' : 'None (Borderless 0mm)'}</option>
                    <option value="narrow">{isAr ? 'ضيق (10mm)' : 'Narrow (10mm)'}</option>
                    <option value="normal">{isAr ? 'عادي (20mm)' : 'Normal (20mm)'}</option>
                    <option value="wide">{isAr ? 'واسع (25/38mm)' : 'Wide (25/38mm)'}</option>
                    <option value="custom">{isAr ? 'مخصص (mm)' : 'Custom (mm)'}</option>
                  </select>
                  {ps.marginPreset === 'custom' && (
                    <div className="grid grid-cols-4 gap-1.5 mb-2">
                      {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                        <div key={side}>
                          <div className="text-[10px] text-[var(--qalam-muted)] text-center mb-0.5 uppercase">{side[0]}</div>
                          <input
                            type="number"
                            min={0}
                            max={80}
                            value={ps.marginsMm[side]}
                            onChange={(e) =>
                              patchPs({marginsMm: {...ps.marginsMm, [side]: Math.max(0, Number(e.target.value) || 0)}})
                            }
                            className="h-8 w-full px-1 text-center text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-[10px] text-[var(--qalam-muted)] mb-0.5">
                        {isAr ? `هامش التجليد (${ps.gutterMm}mm)` : `Gutter (${ps.gutterMm}mm)`}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={ps.gutterMm}
                        onChange={(e) => patchPs({gutterMm: Number(e.target.value)})}
                        className="w-full accent-[#185ABD]"
                      />
                    </div>
                    <select
                      value={ps.gutterSide}
                      onChange={(e) => patchPs({gutterSide: e.target.value as 'start' | 'top'})}
                      className="h-8 px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] self-end"
                    >
                      <option value="start">{isAr ? 'جانب الكعب (Start)' : 'Spine Side'}</option>
                      <option value="top">{isAr ? 'أعلى (Top)' : 'Top'}</option>
                    </select>
                  </div>
                  <div className="mt-2">
                    {toggleRow(ps.mirroredMargins, (v) => patchPs({mirroredMargins: v}), isAr ? 'هوامش متقابلة للكتب' : 'Mirrored Margins', isAr ? 'يعكس هامش التجليد بين الفردي والزوجي' : 'Alternates inner margin for facing pages')}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: IMPOSITION & LAYOUT */}
            {activeTab === 'imposition' && (
              <>
                <div>
                  {sectionLabel(isAr ? 'وضع فرض الصفحات (Imposition)' : 'Imposition Mode')}
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      {id: 'standard', ar: 'قياسي / N-Up', en: 'Standard', icon: Square},
                      {id: 'booklet', ar: 'كتيب مطوي', en: 'Booklet', icon: BookOpen},
                      {id: 'poster', ar: 'ملصق (Poster)', en: 'Poster', icon: Grid3X3},
                    ] as const).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`print-imposition-${m.id}`}
                          onClick={() => {
                            patchPs({
                              impositionMode: m.id,
                              orientation: m.id === 'booklet' ? 'landscape' : ps.orientation,
                            });
                            setSheetCursor(0);
                          }}
                          className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            ps.impositionMode === m.id
                              ? 'border-[#185ABD] bg-[var(--qalam-accent-soft)] text-[#185ABD]'
                              : 'border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{isAr ? m.ar : m.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {ps.impositionMode === 'standard' && (
                  <>
                    <div>
                      {sectionLabel(isAr ? 'عدد الصفحات في الورقة (N-Up)' : 'Pages per Sheet (N-Up)')}
                      <div className="grid grid-cols-6 gap-1">
                        {([1, 2, 4, 6, 9, 16] as const).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => {
                              patchPs({pagesPerSheet: n});
                              setSheetCursor(0);
                            }}
                            className={`h-9 text-xs font-bold rounded border tabular-nums ${
                              ps.pagesPerSheet === n
                                ? 'bg-[#185ABD] text-white border-[#185ABD]'
                                : 'bg-[var(--qalam-surface-subtle)] border-[var(--qalam-border)]'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    {ps.pagesPerSheet > 1 && (
                      <>
                        <div>
                          {sectionLabel(isAr ? 'ترتيب توزيع الصفحات' : 'Page Order')}
                          <select
                            value={ps.nUpOrder}
                            onChange={(e) => patchPs({nUpOrder: e.target.value as PrintSettings['nUpOrder']})}
                            className="h-9 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                          >
                            <option value="rtl-ttb">{isAr ? 'أفقي عربي (يمين → يسار، أعلى → أسفل)' : 'RTL Horizontal'}</option>
                            <option value="ltr-ttb">{isAr ? 'أفقي إنجليزي (يسار → يمين، أعلى → أسفل)' : 'LTR Horizontal'}</option>
                            <option value="ttb-rtl">{isAr ? 'عمودي عربي (أعلى → أسفل، يمين → يسار)' : 'RTL Vertical'}</option>
                            <option value="ttb-ltr">{isAr ? 'عمودي إنجليزي (أعلى → أسفل، يسار → يمين)' : 'LTR Vertical'}</option>
                          </select>
                        </div>
                        {toggleRow(ps.nUpBorder, (v) => patchPs({nUpBorder: v}), isAr ? 'إطار حول كل صفحة مصغّرة' : 'Page Cell Borders')}
                      </>
                    )}
                  </>
                )}

                {ps.impositionMode === 'booklet' && (
                  <div className="p-3 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-3">
                    <div>
                      {sectionLabel(isAr ? 'اتجاه تجليد الكتيب (Saddle-Stitch)' : 'Booklet Binding Spine')}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => patchPs({bookletBinding: 'rtl'})}
                          className={`py-2 text-xs font-bold rounded border ${ps.bookletBinding === 'rtl' ? 'bg-[#185ABD] text-white border-[#185ABD]' : 'bg-[var(--qalam-surface)] border-[var(--qalam-border)]'}`}
                        >
                          {isAr ? 'عربي (كعب يمين)' : 'Arabic (Right Spine)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => patchPs({bookletBinding: 'ltr'})}
                          className={`py-2 text-xs font-bold rounded border ${ps.bookletBinding === 'ltr' ? 'bg-[#185ABD] text-white border-[#185ABD]' : 'bg-[var(--qalam-surface)] border-[var(--qalam-border)]'}`}
                        >
                          {isAr ? 'إنجليزي (كعب يسار)' : 'English (Left Spine)'}
                        </button>
                      </div>
                    </div>
                    <div>
                      {sectionLabel(isAr ? 'حجم الملزمة (Signature)' : 'Signature Grouping')}
                      <select
                        value={ps.signatureSize}
                        onChange={(e) => patchPs({signatureSize: Number(e.target.value) as PrintSettings['signatureSize']})}
                        className="h-9 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                      >
                        <option value={0}>{isAr ? 'ملزمة واحدة (كل الصفحات)' : 'Single Booklet'}</option>
                        <option value={8}>{isAr ? 'ملازم من 8 صفحات' : '8-page signatures'}</option>
                        <option value={12}>{isAr ? 'ملازم من 12 صفحة' : '12-page signatures'}</option>
                        <option value={16}>{isAr ? 'ملازم من 16 صفحة' : '16-page signatures'}</option>
                        <option value={32}>{isAr ? 'ملازم من 32 صفحة' : '32-page signatures'}</option>
                      </select>
                    </div>
                    {toggleRow(ps.showFoldLines, (v) => patchPs({showFoldLines: v}), isAr ? 'إظهار خط الطي الأوسط' : 'Show Center Fold Line')}
                  </div>
                )}

                {ps.impositionMode === 'poster' && (
                  <div className="p-3 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[10px] text-[var(--qalam-muted)] mb-0.5">{isAr ? 'الأعمدة' : 'Cols'}</div>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={ps.posterCols}
                          onChange={(e) => patchPs({posterCols: Math.max(1, Math.min(6, Number(e.target.value) || 2))})}
                          className="h-8 w-full px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                        />
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--qalam-muted)] mb-0.5">{isAr ? 'الصفوف' : 'Rows'}</div>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={ps.posterRows}
                          onChange={(e) => patchPs({posterRows: Math.max(1, Math.min(6, Number(e.target.value) || 2))})}
                          className="h-8 w-full px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                        />
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--qalam-muted)] mb-0.5">{isAr ? 'تراكب (mm)' : 'Overlap'}</div>
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={ps.posterOverlapMm}
                          onChange={(e) => patchPs({posterOverlapMm: Math.max(0, Math.min(40, Number(e.target.value) || 0))})}
                          className="h-8 w-full px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  {sectionLabel(isAr ? 'التحجيم (Scaling)' : 'Scaling')}
                  <select
                    value={ps.scaleMode}
                    onChange={(e) => patchPs({scaleMode: e.target.value as PrintSettings['scaleMode']})}
                    className="h-9 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] mb-2"
                  >
                    <option value="fit">{isAr ? 'ملاءمة للورقة (Fit to Page)' : 'Fit to Page'}</option>
                    <option value="actual">{isAr ? 'الحجم الفعلي (100%)' : 'Actual Size (100%)'}</option>
                    <option value="custom">{isAr ? 'نسبة مخصصة (%)' : 'Custom Scale (%)'}</option>
                  </select>
                  {ps.scaleMode === 'custom' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={25}
                        max={200}
                        value={ps.scalePercent}
                        onChange={(e) => patchPs({scalePercent: Number(e.target.value)})}
                        className="flex-1 accent-[#185ABD]"
                      />
                      <span className="text-xs font-bold tabular-nums w-12 text-end">{ps.scalePercent}%</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 3: PREPRESS MARKS */}
            {activeTab === 'marks' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    patchPs({
                      bleedMm: 3,
                      showCropMarks: true,
                      showBleedMarks: true,
                      showRegistrationMarks: true,
                      showColorBars: true,
                      showSlugInfo: true,
                      showSafeAreaGuide: true,
                    })
                  }
                  className="w-full py-2 text-xs font-bold rounded-lg bg-[#185ABD]/10 text-[#185ABD] border border-[#185ABD]/30 hover:bg-[#185ABD]/20 transition-colors"
                >
                  {isAr ? 'تفعيل جميع علامات المطبعة (3mm Bleed + الكل)' : 'Enable Full Print Shop Marks (3mm Bleed)'}
                </button>

                <div>
                  {sectionLabel(isAr ? 'هامش النزيف / القص (Bleed)' : 'Bleed Allowance')}
                  <div className="grid grid-cols-5 gap-1">
                    {[0, 2, 3, 5, 6].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => patchPs({bleedMm: b})}
                        className={`h-9 text-xs font-bold rounded border tabular-nums ${
                          ps.bleedMm === b
                            ? 'bg-[#185ABD] text-white border-[#185ABD]'
                            : 'bg-[var(--qalam-surface-subtle)] border-[var(--qalam-border)]'
                        }`}
                      >
                        {b}mm
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {toggleRow(ps.showCropMarks, (v) => patchPs({showCropMarks: v}), isAr ? 'علامات القص (Crop / Trim Marks)' : 'Crop / Trim Marks', isAr ? 'خطوط الزوايا الدقيقة لسكين القص' : 'Corner hairline trim guides', 'print-toggle-crop')}
                  {toggleRow(ps.showBleedMarks, (v) => patchPs({showBleedMarks: v}), isAr ? 'علامات النزيف (Bleed Box)' : 'Bleed Marks', isAr ? 'إطار سماوي متقطع حول منطقة النزيف' : 'Dashed cyan outer bleed box')}
                  {toggleRow(ps.showRegistrationMarks, (v) => patchPs({showRegistrationMarks: v}), isAr ? 'علامات التطابق اللوني (Registration)' : 'Registration Targets', isAr ? 'أهداف معايرة ألواح الأوفست في الحواف الأربع' : 'Bullseye alignment targets on all sides')}
                  {toggleRow(ps.showColorBars, (v) => patchPs({showColorBars: v}), isAr ? 'أشرطة معايرة الألوان (CMYK Bars)' : 'CMYK Color Bars', isAr ? 'مربعات السيان والماجنتا والأصفر والأسود وتدرج الرمادي' : 'Calibration swatches for CMYK & gray ramp')}
                  {toggleRow(ps.showSlugInfo, (v) => patchPs({showSlugInfo: v}), isAr ? 'شريط بيانات المهمة (Slug Info)' : 'Page Information (Slug)', isAr ? 'يطبع اسم الملف والمقاس ورقم اللوح والتاريخ في الهامش' : 'File name, size, face & timestamp outside trim')}
                  {toggleRow(ps.showSafeAreaGuide, (v) => patchPs({showSafeAreaGuide: v}), isAr ? 'دليل منطقة الأمان (Safe Area)' : 'Safe Area Guide', isAr ? 'إطار أخضر متقطع بعمق 6mm داخل حدود القص' : 'Inner 6mm green safety guide')}
                </div>
              </>
            )}

            {/* TAB 4: COLOR, INK & QUALITY */}
            {activeTab === 'color' && (
              <>
                <div>
                  {sectionLabel(isAr ? 'وضع الألوان ومحاكاة الطباعة' : 'Color Mode')}
                  <div className="grid grid-cols-2 gap-1.5">
                    {([
                      {id: 'color', ar: 'ألوان كاملة (RGB)', en: 'Full Color'},
                      {id: 'cmyk-sim', ar: 'محاكاة أوفست CMYK', en: 'CMYK Press Sim'},
                      {id: 'grayscale', ar: 'تدرج رمادي (Grayscale)', en: 'Grayscale'},
                      {id: 'bw-threshold', ar: 'أبيض وأسود حاد', en: 'High-Contrast B&W'},
                      {id: 'ink-saver', ar: 'توفير الحبر (Draft)', en: 'Ink Saver'},
                      {id: 'sepia', ar: 'سيبيا دافئ', en: 'Sepia'},
                    ] as Array<{id: PrintColorMode; ar: string; en: string}>).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`print-color-${m.id}`}
                        onClick={() => patchPs({colorMode: m.id})}
                        className={`py-2 px-2.5 text-xs font-semibold rounded-lg border text-start transition-colors ${
                          ps.colorMode === m.id
                            ? 'border-[#185ABD] bg-[var(--qalam-accent-soft)] text-[#185ABD]'
                            : 'border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]'
                        }`}
                      >
                        {isAr ? m.ar : m.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  {sectionLabel(isAr ? 'دقة الإخراج (DPI)' : 'Output Resolution (DPI)')}
                  <div className="grid grid-cols-3 gap-1.5">
                    {([150, 300, 600] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => patchPs({dpi: d})}
                        className={`py-2 text-xs font-bold rounded border tabular-nums ${
                          ps.dpi === d
                            ? 'bg-[#185ABD] text-white border-[#185ABD]'
                            : 'bg-[var(--qalam-surface-subtle)] border-[var(--qalam-border)]'
                        }`}
                      >
                        {d} DPI
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 p-3 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-semibold">{isAr ? 'السطوع (Brightness)' : 'Brightness'}</span>
                      <span className="tabular-nums font-bold">{ps.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={ps.brightness}
                      onChange={(e) => patchPs({brightness: Number(e.target.value)})}
                      className="w-full accent-[#185ABD]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-semibold">{isAr ? 'التباين (Contrast)' : 'Contrast'}</span>
                      <span className="tabular-nums font-bold">{ps.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={ps.contrast}
                      onChange={(e) => patchPs({contrast: Number(e.target.value)})}
                      className="w-full accent-[#185ABD]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {toggleRow(ps.printBackgrounds, (v) => patchPs({printBackgrounds: v}), isAr ? 'طباعة الخلفيات والألوان' : 'Print Backgrounds', isAr ? 'إيقافها يوفّر الحبر عند طباعة الجداول والمظللات' : 'Turn off to save ink on shaded tables')}
                  {toggleRow(ps.mirrorHorizontal, (v) => patchPs({mirrorHorizontal: v}), isAr ? 'قلب أفقي (Mirror / Sublimation)' : 'Mirror Horizontal', isAr ? 'للّطباعة الحرارية ونقل الصور على الأقمشة' : 'For heat transfers & sublimation', 'print-toggle-mirror')}
                  {toggleRow(ps.mirrorVertical, (v) => patchPs({mirrorVertical: v}), isAr ? 'قلب عمودي (Flip Vertical)' : 'Flip Vertical')}
                  {toggleRow(ps.invertColors, (v) => patchPs({invertColors: v}), isAr ? 'عكس الألوان (Negative Film)' : 'Invert Colors (Negative)', isAr ? 'لطباعة الأفلام السالبة والشاشة الحريرية' : 'For negative film / screen printing')}
                </div>
              </>
            )}

            {/* TAB 5: EXTRAS */}
            {activeTab === 'extras' && (
              <>
                <div className="space-y-2">
                  {toggleRow(ps.includeHeaderFooter, (v) => patchPs({includeHeaderFooter: v}), isAr ? 'تضمين الترويسة والتذييل' : 'Include Header & Footer')}
                  {toggleRow(ps.includePageNumbers, (v) => patchPs({includePageNumbers: v}), isAr ? 'تضمين أرقام الصفحات' : 'Include Page Numbers')}
                  {toggleRow(ps.includeComments, (v) => patchPs({includeComments: v}), isAr ? 'ملحق التعليقات والمراجعة' : 'Append Comments Summary', isAr ? `${doc.comments.length} تعليق في المستند` : `${doc.comments.length} comment(s) in document`)}
                </div>

                <div>
                  {sectionLabel(isAr ? 'ختم رسمي سريع' : 'Quick Stamp')}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'draft', 'confidential', 'approved', 'copy', 'urgent'] as PrintStampId[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => patchPs({stamp: st})}
                        className={`py-1.5 px-2 text-[11px] font-bold rounded border ${
                          ps.stamp === st
                            ? 'bg-[#185ABD] text-white border-[#185ABD]'
                            : 'bg-[var(--qalam-surface-subtle)] border-[var(--qalam-border)]'
                        }`}
                      >
                        {st === 'none'
                          ? isAr ? 'بدون' : 'None'
                          : isAr
                            ? PRINT_STAMP_LABELS[st].ar
                            : PRINT_STAMP_LABELS[st].en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold">{isAr ? 'العلامة المائية (Watermark)' : 'Watermark Overlay'}</span>
                    <input
                      type="checkbox"
                      checked={ps.watermark.enabled}
                      onChange={(e) => patchPs({watermark: {...ps.watermark, enabled: e.target.checked}})}
                      className="accent-[#185ABD] w-4 h-4"
                    />
                  </label>
                  {ps.watermark.enabled && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={ps.watermark.text}
                        onChange={(e) => patchPs({watermark: {...ps.watermark, text: e.target.value}})}
                        placeholder={isAr ? 'نص العلامة المائية...' : 'Watermark text...'}
                        className="h-8 w-full px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="text-[10px] text-[var(--qalam-muted)]">{isAr ? `الشفافية ${Math.round(ps.watermark.opacity * 100)}%` : `Opacity ${Math.round(ps.watermark.opacity * 100)}%`}</div>
                          <input
                            type="range"
                            min={0.05}
                            max={0.6}
                            step={0.02}
                            value={ps.watermark.opacity}
                            onChange={(e) => patchPs({watermark: {...ps.watermark, opacity: Number(e.target.value)}})}
                            className="w-full accent-[#185ABD]"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-[var(--qalam-muted)]">{isAr ? `الزاوية ${ps.watermark.angle}°` : `Angle ${ps.watermark.angle}°`}</div>
                          <input
                            type="range"
                            min={-60}
                            max={60}
                            step={2}
                            value={ps.watermark.angle}
                            onChange={(e) => patchPs({watermark: {...ps.watermark, angle: Number(e.target.value)}})}
                            className="w-full accent-[#185ABD]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 items-center">
                        <div>
                          <div className="text-[10px] text-[var(--qalam-muted)]">{isAr ? `الحجم ${ps.watermark.sizePt}pt` : `Size ${ps.watermark.sizePt}pt`}</div>
                          <input
                            type="range"
                            min={20}
                            max={96}
                            value={ps.watermark.sizePt}
                            onChange={(e) => patchPs({watermark: {...ps.watermark, sizePt: Number(e.target.value)}})}
                            className="w-full accent-[#185ABD]"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-[11px] font-medium justify-end">
                          <span>{isAr ? 'اللون' : 'Color'}</span>
                          <input
                            type="color"
                            value={ps.watermark.color}
                            onChange={(e) => patchPs({watermark: {...ps.watermark, color: e.target.value}})}
                            className="w-7 h-7 rounded cursor-pointer border-0"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 6: PRESETS & JOBS HISTORY */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-2">
                  <div className="text-xs font-bold">{isAr ? 'حفظ الإعدادات الحالية كقالب مخصص' : 'Save Current Setup as Preset'}</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder={isAr ? 'مثال: كروت شخصية 300 DPI' : 'e.g. Flyers 300 DPI'}
                      className="h-8 flex-1 min-w-0 px-2.5 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                    />
                    <button
                      type="button"
                      onClick={handleSavePreset}
                      className="px-3 h-8 rounded bg-[#185ABD] text-white text-xs font-bold shrink-0"
                    >
                      {isAr ? 'حفظ' : 'Save'}
                    </button>
                  </div>
                  {customPresets.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {customPresets.map((cp) => (
                        <div key={cp.id} className="flex items-center justify-between text-xs px-2 py-1 rounded bg-[var(--qalam-surface)] border border-[var(--qalam-border)]">
                          <button type="button" onClick={() => patchPs(cp.patch)} className="font-semibold hover:text-[#185ABD] truncate">
                            {cp.nameAr}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = customPresets.filter((x) => x.id !== cp.id);
                              setCustomPresets(next);
                              saveJsonStorage(PRESETS_KEY, next);
                            }}
                            className="p-1 text-red-500 hover:bg-red-500/10 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    {sectionLabel(isAr ? 'سجل مهام الطباعة الأخيرة' : 'Recent Print Jobs')}
                    {jobs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setJobs([]);
                          saveJsonStorage(JOBS_KEY, []);
                        }}
                        className="text-[10px] text-red-500 hover:underline"
                      >
                        {isAr ? 'مسح السجل' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {jobs.length === 0 ? (
                    <div className="text-xs text-[var(--qalam-muted)] p-4 text-center rounded border border-dashed border-[var(--qalam-border)]">
                      {isAr ? 'لا توجد مهام طباعة مسجّلة بعد.' : 'No print jobs yet.'}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {jobs.map((j) => (
                        <div key={j.id} className="p-2.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-[11px] flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold truncate">{j.title}</div>
                            <div className="text-[var(--qalam-muted)]">
                              {j.paperSize} · {j.physicalSheets} {isAr ? 'ورقة' : 'sheets'} · ×{j.copies} · {j.method.toUpperCase()}
                            </div>
                          </div>
                          <span className="text-[10px] text-[var(--qalam-muted)] shrink-0 tabular-nums">
                            {new Date(j.timestamp).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {hour: '2-digit', minute: '2-digit'})}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Live Prepress Preview Canvas */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#1B2028] overflow-hidden">
          {/* Preview Toolbar */}
          <div className="h-10 px-3 bg-[#14181F] border-b border-white/10 text-white/90 flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewMode('single')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold ${previewMode === 'single' ? 'bg-white/20 text-white' : 'text-white/60 hover:bg-white/10'}`}
              >
                {isAr ? 'معاينة لوح' : 'Sheet'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('grid')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold ${previewMode === 'grid' ? 'bg-white/20 text-white' : 'text-white/60 hover:bg-white/10'}`}
              >
                {isAr ? `كل الألواح (${sheets.length})` : `All (${sheets.length})`}
              </button>
            </div>

            {previewMode === 'single' && currentSheet && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={safeCursor === 0}
                  onClick={() => setSheetCursor((c) => Math.max(0, c - 1))}
                  className="p-1 rounded hover:bg-white/15 disabled:opacity-30"
                  aria-label="Prev sheet"
                >
                  {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <span className="tabular-nums text-[11px] font-bold px-1.5">
                  {safeCursor + 1} / {sheets.length}
                </span>
                <button
                  type="button"
                  disabled={safeCursor >= sheets.length - 1}
                  onClick={() => setSheetCursor((c) => Math.min(sheets.length - 1, c + 1))}
                  className="p-1 rounded hover:bg-white/15 disabled:opacity-30"
                  aria-label="Next sheet"
                >
                  {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 text-[10px] font-bold">
                  {currentSheet.face === 'front' ? (isAr ? 'الوجه الأمامي' : 'FRONT') : (isAr ? 'الوجه الخلفي' : 'BACK')}
                  {currentSheet.copyIndex > 1 ? ` · C${currentSheet.copyIndex}` : ''}
                </span>
                {ps.mirrorHorizontal && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold flex items-center gap-1">
                    <FlipHorizontal2 className="w-3 h-3" />
                    {isAr ? 'معكوس' : 'MIRROR'}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.2, Math.round((z - 0.1) * 100) / 100))}
                className="p-1 rounded hover:bg-white/15"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitPreview}
                className="px-1.5 text-[11px] font-semibold tabular-nums hover:text-sky-300"
              >
                {Math.round(previewZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 100) / 100))}
                className="p-1 rounded hover:bg-white/15"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Preview Viewport */}
          <div
            ref={previewContainerRef}
            className="flex-1 overflow-auto qalam-scroll p-6 flex items-start justify-center"
          >
            {previewMode === 'single' ? (
              <div
                style={{
                  width: `${totalWMm * MM_TO_PX * previewZoom}px`,
                  height: `${totalHMm * MM_TO_PX * previewZoom}px`,
                  position: 'relative',
                  flexShrink: 0,
                }}
                className="shadow-2xl ring-1 ring-black/40 bg-white"
              >
                <div
                  style={{
                    width: `${totalWMm}mm`,
                    height: `${totalHMm}mm`,
                    transform: `scale(${previewZoom})`,
                    transformOrigin: 'top left',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                  }}
                  dangerouslySetInnerHTML={{__html: currentSheetHtml}}
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 w-full max-w-5xl">
                {sheets.slice(0, 24).map((sh, idx) => {
                  const thumbScale = Math.min(0.24, 170 / (totalWMm * MM_TO_PX));
                  const thumbHtml = buildSheetMarkup(doc, logicalPages, sh, ps, totalLogicalPages, settings.uiLanguage);
                  return (
                    <button
                      key={`${sh.copyIndex}-${sh.sheetIndex}-${sh.face}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSheetCursor(idx);
                        setPreviewMode('single');
                      }}
                      className={`p-2 rounded-lg border transition-all flex flex-col items-center gap-1.5 ${
                        idx === safeCursor
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-white/10 bg-white/5 hover:border-white/30'
                      }`}
                    >
                      <div
                        style={{
                          width: `${totalWMm * MM_TO_PX * thumbScale}px`,
                          height: `${totalHMm * MM_TO_PX * thumbScale}px`,
                          position: 'relative',
                          overflow: 'hidden',
                        }}
                        className="bg-white shadow-md"
                      >
                        <div
                          style={{
                            width: `${totalWMm}mm`,
                            height: `${totalHMm}mm`,
                            transform: `scale(${thumbScale})`,
                            transformOrigin: 'top left',
                            position: 'absolute',
                            top: 0,
                            left: 0,
                          }}
                          dangerouslySetInnerHTML={{__html: thumbHtml}}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-white/80 tabular-nums">
                        {isAr ? 'لوح' : 'Sheet'} {idx + 1} · {sh.face === 'front' ? (isAr ? 'أمام' : 'F') : (isAr ? 'خلف' : 'B')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Preflight & Job Summary Strip */}
          <footer className="px-4 py-2 bg-[#14181F] border-t border-white/10 text-white/90 text-[11px] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span>
                <strong className="text-sky-300">{summary.totalPhysicalSheets}</strong>{' '}
                {isAr ? 'ورقة فعلية' : 'sheets'}
              </span>
              <span className="opacity-30">|</span>
              <span>
                <strong className="text-white">{summary.impressions}</strong>{' '}
                {isAr ? 'وجه/نسخة' : 'faces/copy'}
              </span>
              <span className="opacity-30">|</span>
              <span>
                {isAr ? 'استهلاك حبر تقديري:' : 'Est. ink:'}{' '}
                <strong className={summary.estimatedInkPercent > 50 ? 'text-amber-300' : 'text-emerald-300'}>
                  {summary.estimatedInkPercent}%
                </strong>
              </span>
              <span className="opacity-30 hidden sm:inline">|</span>
              <span className="hidden sm:inline text-white/60">
                {ps.impositionMode === 'booklet'
                  ? isAr ? `كتيب ${ps.bookletBinding === 'rtl' ? 'عربي' : 'إنجليزي'}` : 'Booklet'
                  : ps.impositionMode === 'poster'
                    ? isAr ? `ملصق ${ps.posterCols}×${ps.posterRows}` : `Poster ${ps.posterCols}x${ps.posterRows}`
                    : <span dir="ltr" className="inline-block">{`${ps.pagesPerSheet}-Up`}</span>}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {summary.warnings.length === 0 ? (
                <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isAr ? 'الفحص المسبق: جاهز للمطبعة' : 'Preflight: Print-ready'}
                </span>
              ) : (
                summary.warnings.slice(0, 2).map((w) => (
                  <span
                    key={w.id}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] ${
                      w.severity === 'warn'
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                        : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    }`}
                  >
                    {w.severity === 'warn' ? <AlertTriangle className="w-3 h-3 shrink-0" /> : <Info className="w-3 h-3 shrink-0" />}
                    <span>{isAr ? w.messageAr : w.messageEn}</span>
                    {w.fixPatch && (
                      <button
                        type="button"
                        onClick={() => patchPs(w.fixPatch!)}
                        className="underline font-bold hover:text-white ms-1"
                      >
                        {isAr ? w.fixLabelAr : w.fixLabelEn}
                      </button>
                    )}
                  </span>
                ))
              )}
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
