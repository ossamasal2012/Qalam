import {useMemo, useState} from 'react';
import type {Editor} from '@tiptap/react';
import {ChevronRight, Search, X} from 'lucide-react';
import type {AppSettings, DocumentRecord} from '../document-model/types';
import {extractHeadingsFromJson} from '../utils/metrics';
import {getTranslations} from '../localization/i18n';

interface NavigationPaneProps {
  editor: Editor | null;
  doc: DocumentRecord;
  settings: AppSettings;
  initialTab?: 'headings' | 'pages' | 'search';
  onClose: () => void;
  onJumpToPage: (pageNum: number) => void;
}

export function NavigationPane({
  editor,
  doc,
  settings,
  initialTab = 'headings',
  onClose,
  onJumpToPage,
}: NavigationPaneProps) {
  const t = getTranslations(settings.uiLanguage);
  const [tab, setTab] = useState<'headings' | 'pages' | 'search'>(initialTab);
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);

  const headings = useMemo(() => extractHeadingsFromJson(doc.content), [doc.content]);

  const searchMatches = useMemo(() => {
    const q = query.trim();
    if (!q || !editor) return [];
    const results: Array<{from: number; to: number; snippet: string}> = [];
    const flags = matchCase ? 'g' : 'gi';
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, flags);

    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text) {
        let m: RegExpExecArray | null;
        re.lastIndex = 0;
        while ((m = re.exec(node.text)) !== null) {
          const from = pos + m.index;
          const to = from + m[0].length;
          const start = Math.max(0, m.index - 18);
          const end = Math.min(node.text.length, m.index + m[0].length + 18);
          results.push({from, to, snippet: node.text.slice(start, end)});
          if (results.length >= 120) return false;
        }
      }
      return true;
    });
    return results;
  }, [query, matchCase, doc.content, editor]);

  const selectMatch = (from: number, to: number) => {
    if (!editor) return;
    editor.chain().focus().setTextSelection({from, to}).scrollIntoView().run();
  };

  const replaceOne = () => {
    if (!editor || searchMatches.length === 0) return;
    const first = searchMatches[0];
    editor.chain().focus().insertContentAt({from: first.from, to: first.to}, replacement).run();
  };

  const replaceAll = () => {
    if (!editor || searchMatches.length === 0) return;
    const tr = editor.state.tr;
    // Replace from end to start so positions stay valid
    for (let i = searchMatches.length - 1; i >= 0; i--) {
      const m = searchMatches[i];
      tr.insertText(replacement, m.from, m.to);
    }
    editor.view.dispatch(tr);
  };

  const jumpHeading = (text: string) => {
    if (!editor) return;
    const els = editor.view.dom.querySelectorAll('h1, h2, h3, h4, h5, h6');
    for (const el of Array.from(els)) {
      if ((el.textContent || '').trim() === text.trim()) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
        break;
      }
    }
  };

  return (
    <aside className="no-print w-64 sm:w-72 bg-[var(--qalam-surface)] border-e border-[var(--qalam-border)] flex flex-col shrink-0 h-full overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--qalam-border)]">
        <span className="text-xs font-bold text-[var(--qalam-text)]">{t.navPane}</span>
        <button type="button" onClick={onClose} aria-label={t.close} className="p-1 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 border-b border-[var(--qalam-border)] text-[11px]">
        {(
          [
            {id: 'headings', label: t.navHeadings},
            {id: 'pages', label: t.navPages},
            {id: 'search', label: t.navSearch},
          ] as const
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`py-2 font-medium border-b-2 transition-colors ${
              tab === tb.id
                ? 'border-[#185ABD] text-[#185ABD] dark:text-[#4A8FE7]'
                : 'border-transparent text-[var(--qalam-muted)] hover:text-[var(--qalam-text)]'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto qalam-scroll p-3 space-y-2">
        {tab === 'headings' && (
          <>
            {headings.length === 0 ? (
              <p className="text-xs text-[var(--qalam-muted)] leading-relaxed">{t.noHeadings}</p>
            ) : (
              headings.map((h) => (
                <button
                  key={`${h.index}-${h.text}`}
                  type="button"
                  onClick={() => jumpHeading(h.text)}
                  style={{paddingInlineStart: `${(h.level - 1) * 12 + 8}px`}}
                  className="w-full flex items-center gap-1.5 py-1.5 pe-2 text-xs text-start text-[var(--qalam-text)] hover:bg-[var(--qalam-accent-soft)] hover:text-[var(--qalam-accent)] rounded transition-colors"
                >
                  <ChevronRight className="w-3 h-3 shrink-0 opacity-50" />
                  <span className="truncate">{h.text}</span>
                </button>
              ))
            )}
          </>
        )}

        {tab === 'pages' && (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({length: Math.max(1, doc.pageCount)}).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onJumpToPage(idx + 1)}
                className="aspect-[3/4] rounded border border-[var(--qalam-border)] bg-white hover:border-[#185ABD] flex flex-col items-center justify-between p-2 transition-colors shadow-sm"
              >
                <div className="w-full space-y-1">
                  <div className="h-1 bg-slate-200 rounded w-3/4" />
                  <div className="h-1 bg-slate-100 rounded w-full" />
                  <div className="h-1 bg-slate-100 rounded w-5/6" />
                </div>
                <span className="text-[11px] font-medium text-slate-600 tabular-nums">{idx + 1}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'search' && (
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--qalam-muted)] absolute top-1/2 -translate-y-1/2 start-2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.findPlaceholder}
                className="w-full h-8 ps-7 pe-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] outline-none focus:border-[#185ABD]"
                autoFocus
              />
            </div>
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder={t.replacePlaceholder}
              className="w-full h-8 px-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] outline-none focus:border-[#185ABD]"
            />
            <label className="flex items-center gap-1.5 text-[11px] text-[var(--qalam-muted)]">
              <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />
              <span>{t.matchCase}</span>
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={searchMatches.length === 0 || doc.metadata.readOnly}
                onClick={replaceOne}
                className="flex-1 py-1.5 text-xs rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40"
              >
                {t.replaceOne}
              </button>
              <button
                type="button"
                disabled={searchMatches.length === 0 || doc.metadata.readOnly}
                onClick={replaceAll}
                className="flex-1 py-1.5 text-xs rounded bg-[#185ABD] text-white hover:bg-[#134A9E] disabled:opacity-40"
              >
                {t.replaceAll}
              </button>
            </div>
            <div className="pt-2 border-t border-[var(--qalam-border)] space-y-1">
              <div className="text-[11px] text-[var(--qalam-muted)] tabular-nums">
                {query ? `${searchMatches.length}` : ''}
              </div>
              {query && searchMatches.length === 0 && (
                <p className="text-xs text-[var(--qalam-muted)]">{t.noResults}</p>
              )}
              {searchMatches.map((m, idx) => (
                <button
                  key={`${m.from}-${idx}`}
                  type="button"
                  onClick={() => selectMatch(m.from, m.to)}
                  className="w-full text-start p-2 rounded border border-[var(--qalam-border)] hover:border-[#185ABD] text-[11px] text-[var(--qalam-text)] bg-[var(--qalam-surface-subtle)] truncate"
                >
                  …{m.snippet}…
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
