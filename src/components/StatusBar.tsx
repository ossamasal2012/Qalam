import {BookOpen, FileText, Globe, Minus, Plus, Maximize2} from 'lucide-react';
import type {AppSettings, DocumentRecord, ViewMode} from '../document-model/types';
import {getTranslations} from '../localization/i18n';

interface StatusBarProps {
  doc: DocumentRecord;
  settings: AppSettings;
  viewMode: ViewMode;
  zoom: number;
  wordCount: number;
  pageCount: number;
  onChangeView: (mode: ViewMode) => void;
  onChangeZoom: (z: number) => void;
  onToggleDirection: () => void;
  onOpenWordCount: () => void;
}

export function StatusBar({
  doc,
  settings,
  viewMode,
  zoom,
  wordCount,
  pageCount,
  onChangeView,
  onChangeZoom,
  onToggleDirection,
  onOpenWordCount,
}: StatusBarProps) {
  const t = getTranslations(settings.uiLanguage);

  return (
    <footer className="no-print h-7 bg-[var(--qalam-surface-subtle)] border-t border-[var(--qalam-border)] text-[var(--qalam-muted)] text-[11px] flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 select-none shrink-0 overflow-hidden">
      {/* Start metrics */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <span className="tabular-nums whitespace-nowrap shrink-0">
          {t.statusPage} 1 {t.statusOf} {pageCount}
        </span>
        <span className="opacity-40" aria-hidden="true">|</span>
        <button
          type="button"
          onClick={onOpenWordCount}
          className="hover:text-[var(--qalam-text)] tabular-nums whitespace-nowrap shrink-0"
          data-testid="status-word-count"
        >
          {wordCount.toLocaleString()} {t.words}
        </button>
        <span className="hidden sm:inline opacity-40" aria-hidden="true">|</span>
        <button
          type="button"
          onClick={onToggleDirection}
          className="hidden sm:inline-flex items-center gap-1 hover:text-[var(--qalam-text)] whitespace-nowrap shrink-0"
          title={t.docDirection}
        >
          <span>{doc.direction === 'rtl' ? 'RTL' : 'LTR'}</span>
        </button>
        <span className="hidden md:inline opacity-40" aria-hidden="true">|</span>
        <span className="hidden md:inline-flex items-center gap-1 whitespace-nowrap shrink-0">
          <Globe className="w-3 h-3" />
          <span>{t.statusProofing}</span>
        </span>
        {doc.metadata.trackChangesEnabled && (
          <span className="hidden lg:inline text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap shrink-0">
            · {t.trackChanges}
          </span>
        )}
      </div>

      {/* End view modes & zoom */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="hidden sm:flex items-center gap-0.5 border-e border-[var(--qalam-border)] pe-2">
          <button
            type="button"
            onClick={() => onChangeView('read')}
            title={t.readMode}
            aria-label={t.readMode}
            className={`p-1 rounded ${viewMode === 'read' ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeView('print')}
            title={t.printLayout}
            aria-label={t.printLayout}
            className={`p-1 rounded ${viewMode === 'print' ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeView('web')}
            title={t.webLayout}
            aria-label={t.webLayout}
            className={`p-1 rounded ${viewMode === 'web' ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChangeZoom(Math.max(50, zoom - 10))}
          aria-label={t.zoomOut}
          className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10"
        >
          <Minus className="w-3 h-3" />
        </button>
        <input
          type="range"
          min={50}
          max={200}
          step={5}
          value={zoom}
          onChange={(e) => onChangeZoom(Number(e.target.value))}
          aria-label={t.grpZoom}
          className="hidden sm:inline-block w-20 md:w-24 accent-[#185ABD] h-1 cursor-pointer"
        />
        <button
          type="button"
          onClick={() => onChangeZoom(Math.min(200, zoom + 10))}
          aria-label={t.zoomIn}
          className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10"
        >
          <Plus className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => onChangeZoom(100)}
          className="w-9 text-end tabular-nums hover:text-[var(--qalam-text)] font-medium"
          title={t.zoom100}
        >
          {zoom}%
        </button>
      </div>
    </footer>
  );
}
