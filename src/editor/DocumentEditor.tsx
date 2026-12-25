import {EditorContent, type Editor} from '@tiptap/react';
import {useEffect, useRef, useState} from 'react';
import type {AppSettings, DocumentRecord, PageViewLayout, ViewMode} from '../document-model/types';
import {
  buildPrintPageCss,
  computePageCountFromHeight,
  getPageDimensionsPx,
} from '../utils/pagination';
import {countExplicitPageBreaks, formatPageNumber} from '../utils/metrics';
import {getTranslations} from '../localization/i18n';
import {Ruler} from '../components/Ruler';

interface DocumentEditorProps {
  editor: Editor | null;
  doc: DocumentRecord;
  settings: AppSettings;
  viewMode: ViewMode;
  pageLayout: PageViewLayout;
  zoom: number;
  onUpdatePageCount: (count: number) => void;
  onUpdateHeaderFooter: (header: string, footer: string) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onActiveCommentClick?: (commentId: string) => void;
  containerScrollRef: React.RefObject<HTMLDivElement | null>;
}

export function DocumentEditor({
  editor,
  doc,
  settings,
  viewMode,
  pageLayout,
  zoom,
  onUpdatePageCount,
  onUpdateHeaderFooter,
  onContextMenu,
  onActiveCommentClick,
  containerScrollRef,
}: DocumentEditorProps) {
  const t = getTranslations(settings.uiLanguage);
  const pageDims = getPageDimensionsPx(doc.pageSettings);
  const contentRef = useRef<HTMLDivElement>(null);
  const [measuredPages, setMeasuredPages] = useState(1);

  const [editingHeader, setEditingHeader] = useState(false);
  const [editingFooter, setEditingFooter] = useState(false);
  const [headerDraft, setHeaderDraft] = useState(doc.pageSettings.headerText);
  const [footerDraft, setFooterDraft] = useState(doc.pageSettings.footerText);
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobile = viewportWidth < 768;

  useEffect(() => {
    setHeaderDraft(doc.pageSettings.headerText);
    setFooterDraft(doc.pageSettings.footerText);
  }, [doc.id, doc.pageSettings.headerText, doc.pageSettings.footerText]);

  // Inject dynamic @page rule for genuine vector print / PDF export
  useEffect(() => {
    const id = 'qalam-dynamic-print-page';
    let styleEl = document.getElementById(id) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = id;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { ${buildPrintPageCss(doc.pageSettings)} }`;
  }, [doc.pageSettings]);

  // Measure real content height to compute true page count & visual page break guides
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const recalc = () => {
      const explicitBreaks = countExplicitPageBreaks(doc.content);
      const pages = computePageCountFromHeight(el.scrollHeight, pageDims.contentHeightPx, explicitBreaks);
      setMeasuredPages(pages);
      onUpdatePageCount(pages);
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc.content, pageDims.contentHeightPx, doc.pageSettings.columns, onUpdatePageCount]);

  // Detect clicks on comment highlights inside the document
  const handleCanvasClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const commentEl = target?.closest('[data-comment-id]') as HTMLElement | null;
    if (commentEl && onActiveCommentClick) {
      const cid = commentEl.getAttribute('data-comment-id');
      if (cid) onActiveCommentClick(cid);
    }
  };

  const borderStyle = (() => {
    const c = doc.pageSettings.pageBorderColor || '#185ABD';
    switch (doc.pageSettings.pageBorder) {
      case 'thin':
        return `1px solid ${c}`;
      case 'double':
        return `4px double ${c}`;
      case 'shadow':
        return `2px solid ${c}`;
      case 'accent':
        return `3px solid ${c}`;
      default:
        return undefined;
    }
  })();

  const isWebLike = viewMode === 'web' || viewMode === 'draft';
  const isFluid = isWebLike || isMobile;
  const effectiveZoom = viewMode === 'read' ? Math.max(zoom, 105) : zoom;
  const pageScale = isMobile ? 1 : effectiveZoom / 100;

  const pageWidthPx = isWebLike ? Math.min(1120, Math.max(320, viewportWidth - 48)) : pageDims.widthPx;
  const totalHeightPx = isFluid
    ? 'auto'
    : `${Math.max(pageDims.heightPx, measuredPages * pageDims.heightPx)}px`;

  const columnsClass =
    doc.pageSettings.columns === 2
      ? 'qalam-columns-2'
      : doc.pageSettings.columns === 3
        ? 'qalam-columns-3'
        : '';

  const pageNumberLabel = formatPageNumber(
    doc.pageSettings.pageNumberStart || 1,
    doc.pageSettings.pageNumberFormat
  );

  const footnotes = doc.footnotes.filter((f) => f.kind === 'footnote');
  const endnotes = doc.footnotes.filter((f) => f.kind === 'endnote');

  const showTopNum =
    doc.pageSettings.showPageNumbers &&
    !doc.pageSettings.hidePageNumberOnFirst &&
    doc.pageSettings.pageNumberPosition.startsWith('top');
  const showBottomNum =
    doc.pageSettings.showPageNumbers &&
    !doc.pageSettings.hidePageNumberOnFirst &&
    doc.pageSettings.pageNumberPosition.startsWith('bottom');

  const numAlignClass = (pos: string) =>
    pos.endsWith('start') ? 'text-start' : pos.endsWith('end') ? 'text-end' : 'text-center';

  return (
    <div
      ref={containerScrollRef}
      className="qalam-print-canvas qalam-scroll flex-1 overflow-y-auto overflow-x-auto bg-[var(--qalam-canvas)] flex flex-col items-center py-3 sm:py-5 px-2 sm:px-6 min-w-0 w-full"
      dir="ltr"
    >
      {/* Horizontal Ruler (hidden on mobile or when disabled) */}
      {settings.showRuler && !isFluid && viewMode !== 'read' && (
        <div
          className="no-print hidden md:block mb-3 origin-top"
          style={{
            width: `${pageWidthPx * pageScale}px`,
          }}
        >
          <Ruler
            widthPx={pageWidthPx * pageScale}
            marginLeftPx={pageDims.marginLeftPx * pageScale}
            marginRightPx={pageDims.marginRightPx * pageScale}
            unit={settings.rulerUnit}
            dir={doc.direction}
          />
        </div>
      )}

      {/* Zoom wrapper */}
      <div
        className="qalam-print-zoom-wrapper relative origin-top transition-transform duration-100"
        style={{
          transform: pageScale !== 1 ? `scale(${pageScale})` : undefined,
          marginBottom: pageScale > 1 ? `${(pageScale - 1) * pageDims.heightPx}px` : isMobile ? '20px' : '40px',
          width: isFluid ? '100%' : `${pageWidthPx}px`,
          maxWidth: isWebLike ? '1120px' : isMobile ? '100%' : undefined,
        }}
      >
        <div
          className={`qalam-page-sheet mx-auto max-w-full ${settings.showGridlines ? 'gridlines-on' : ''} ${
            settings.showFormattingMarks ? 'show-marks' : ''
          } ${settings.showBoundaries ? 'show-boundaries' : ''}`}
          style={{
            width: isFluid ? '100%' : `${pageWidthPx}px`,
            minHeight: isFluid ? '72vh' : totalHeightPx,
            paddingTop: isMobile ? '20px' : isWebLike ? '32px' : `${pageDims.marginTopPx}px`,
            paddingBottom: isMobile ? '44px' : isWebLike ? '40px' : `${pageDims.marginBottomPx}px`,
            paddingLeft: isMobile ? '18px' : isWebLike ? '40px' : `${pageDims.marginLeftPx}px`,
            paddingRight: isMobile ? '18px' : isWebLike ? '40px' : `${pageDims.marginRightPx}px`,
            border: borderStyle,
            ['--page-bg' as string]: doc.pageSettings.pageColor || '#FFFFFF',
            ['--margin-top' as string]: `${pageDims.marginTopPx}px`,
            ['--margin-right' as string]: `${pageDims.marginRightPx}px`,
            ['--margin-bottom' as string]: `${pageDims.marginBottomPx}px`,
            ['--margin-left' as string]: `${pageDims.marginLeftPx}px`,
            fontFamily: `"${settings.defaultFontFamily}", "IBM Plex Sans Arabic", sans-serif`,
            fontSize: settings.defaultFontSize,
          }}
          dir={doc.direction}
          onContextMenu={onContextMenu}
          onClick={handleCanvasClick}
          data-testid="document-page-sheet"
          data-page-count={measuredPages}
          data-doc-dir={doc.direction}
        >
          {/* Optional Watermark */}
          {doc.pageSettings.watermarkText && (
            <div
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
              aria-hidden="true"
            >
              <span
                className="text-7xl font-bold tracking-widest uppercase opacity-[0.06] text-slate-900 -rotate-30 whitespace-nowrap"
              >
                {doc.pageSettings.watermarkText}
              </span>
            </div>
          )}

          {/* Header Band */}
          {!isFluid && (
            <div
              className="relative z-10 mb-4 pb-1.5 border-b border-transparent hover:border-slate-200 transition-colors"
              style={{marginTop: `-${Math.min(48, Math.round(pageDims.marginTopPx * 0.55))}px`}}
            >
              {editingHeader && !doc.metadata.readOnly ? (
                <input
                  type="text"
                  value={headerDraft}
                  onChange={(e) => setHeaderDraft(e.target.value)}
                  onBlur={() => {
                    setEditingHeader(false);
                    onUpdateHeaderFooter(headerDraft, doc.pageSettings.footerText);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setEditingHeader(false);
                      onUpdateHeaderFooter(headerDraft, doc.pageSettings.footerText);
                    }
                  }}
                  placeholder={t.headerPlaceholder}
                  autoFocus
                  className="w-full text-xs text-slate-600 bg-blue-50/50 border border-[#185ABD]/40 rounded px-2 py-0.5 outline-none"
                />
              ) : (
                <div
                  onDoubleClick={() => !doc.metadata.readOnly && setEditingHeader(true)}
                  className="min-h-[18px] text-[11px] text-slate-500 flex items-center justify-between gap-2 cursor-text"
                  title={t.headerPlaceholder}
                >
                  <span className="truncate">{doc.pageSettings.headerText}</span>
                  {showTopNum && (
                    <span className={`tabular-nums shrink-0 ${numAlignClass(doc.pageSettings.pageNumberPosition)}`}>
                      {pageNumberLabel}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Main Tiptap Document Body */}
          <div ref={contentRef} className={`relative z-10 ${columnsClass}`}>
            <EditorContent editor={editor} className="qalam-prosemirror" />
          </div>

          {/* Footnotes / Endnotes rendered cleanly at document bottom */}
          {(footnotes.length > 0 || endnotes.length > 0) && (
            <div className="relative z-10 mt-10 pt-3 border-t border-slate-300 space-y-1.5 text-xs text-slate-700">
              {footnotes.map((fn) => (
                <div key={fn.id} className="flex items-start gap-1.5">
                  <span className="font-bold text-[#185ABD] tabular-nums">[{fn.number}]</span>
                  <span>{fn.text}</span>
                </div>
              ))}
              {endnotes.map((en) => (
                <div key={en.id} className="flex items-start gap-1.5">
                  <span className="font-bold text-slate-600 tabular-nums">({en.number})</span>
                  <span>{en.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Visual multi-page horizontal dividers for Print Layout */}
          {!isFluid &&
            settings.keepPageGap &&
            measuredPages > 1 &&
            Array.from({length: measuredPages - 1}).map((_, idx) => {
              const topPx = (idx + 1) * pageDims.heightPx;
              return (
                <div
                  key={idx}
                  className="qalam-visual-page-guide no-print pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center"
                  style={{top: `${topPx}px`}}
                  aria-hidden="true"
                >
                  <div className="w-full h-3 bg-[var(--qalam-canvas)] border-y border-slate-300/70 shadow-inner" />
                  <span className="absolute -top-2.5 px-2 py-0.5 text-[10px] font-medium bg-white text-slate-500 border border-slate-300 rounded shadow-sm tabular-nums">
                    {t.statusPage} {formatPageNumber(idx + 2, doc.pageSettings.pageNumberFormat)}
                  </span>
                </div>
              );
            })}

          {/* Footer Band */}
          {!isFluid && (
            <div
              className="absolute inset-x-0 bottom-0 z-10 px-[inherit] pb-3 pt-1.5 border-t border-transparent hover:border-slate-200 transition-colors"
              style={{
                paddingLeft: `${pageDims.marginLeftPx}px`,
                paddingRight: `${pageDims.marginRightPx}px`,
              }}
            >
              {editingFooter && !doc.metadata.readOnly ? (
                <input
                  type="text"
                  value={footerDraft}
                  onChange={(e) => setFooterDraft(e.target.value)}
                  onBlur={() => {
                    setEditingFooter(false);
                    onUpdateHeaderFooter(doc.pageSettings.headerText, footerDraft);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setEditingFooter(false);
                      onUpdateHeaderFooter(doc.pageSettings.headerText, footerDraft);
                    }
                  }}
                  placeholder={t.footerPlaceholder}
                  autoFocus
                  className="w-full text-xs text-slate-600 bg-blue-50/50 border border-[#185ABD]/40 rounded px-2 py-0.5 outline-none"
                />
              ) : (
                <div
                  onDoubleClick={() => !doc.metadata.readOnly && setEditingFooter(true)}
                  className="min-h-[18px] text-[11px] text-slate-500 flex items-center justify-between gap-2 cursor-text"
                  title={t.footerPlaceholder}
                >
                  <span className="truncate">{doc.pageSettings.footerText}</span>
                  {showBottomNum && (
                    <span
                      className={`tabular-nums shrink-0 ${
                        doc.pageSettings.pageNumberPosition === 'bottom-center' ? 'mx-auto' : ''
                      }`}
                    >
                      {t.statusPage} {pageNumberLabel} {t.statusOf}{' '}
                      {formatPageNumber(measuredPages, doc.pageSettings.pageNumberFormat)}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Multi-page layout hint badge when two/multi view active */}
        {!isWebLike && pageLayout !== 'single' && (
          <div className="no-print mt-3 text-center text-[11px] text-[var(--qalam-muted)] tabular-nums">
            {pageLayout === 'two' ? t.twoPages : t.multiPages} · {measuredPages} {t.pages}
          </div>
        )}
      </div>
    </div>
  );
}
