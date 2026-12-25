import {useEffect, useRef, useState} from 'react';
import type {Editor} from '@tiptap/react';
import {
  Bold,
  Highlighter,
  Italic,
  Link2,
  MessageSquarePlus,
  Minus,
  Plus,
  Strikethrough,
  Underline,
} from 'lucide-react';
import type {AppSettings} from '../document-model/types';
import {getTranslations} from '../localization/i18n';

interface MiniToolbarProps {
  editor: Editor | null;
  settings: AppSettings;
  readOnly: boolean;
  onOpenLink: () => void;
  onAddComment: () => void;
  onTransformSelection?: (mode: 'stripTashkeel' | 'toHindi' | 'toLatin') => void;
}

export function MiniToolbar({
  editor,
  settings,
  readOnly,
  onOpenLink,
  onAddComment,
  onTransformSelection,
}: MiniToolbarProps) {
  const t = getTranslations(settings.uiLanguage);
  const [pos, setPos] = useState<{top: number; left: number} | null>(null);
  const [, forceUpdate] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editor || readOnly) {
      setPos(null);
      return;
    }

    const update = () => {
      if (!editor || editor.isDestroyed) return;
      const {selection} = editor.state;
      if (selection.empty || !editor.isFocused) {
        setPos(null);
        return;
      }
      // Skip non-text node selections (e.g. image/shape/equation)
      if ('node' in selection && selection.node) {
        setPos(null);
        return;
      }
      const selText = editor.state.doc.textBetween(selection.from, selection.to, ' ').trim();
      if (!selText) {
        setPos(null);
        return;
      }
      try {
        const start = editor.view.coordsAtPos(selection.from);
        const end = editor.view.coordsAtPos(selection.to);
        const midX = (start.left + end.right) / 2;
        const topY = Math.min(start.top, end.top);
        const bottomY = Math.max(start.bottom, end.bottom);
        const barW = 360;
        const clampedLeft = Math.max(barW / 2 + 8, Math.min(window.innerWidth - barW / 2 - 8, midX));
        const showBelow = topY < 130;
        setPos({
          left: clampedLeft,
          top: showBelow ? bottomY + 10 : topY - 48,
        });
        forceUpdate((v) => v + 1);
      } catch {
        setPos(null);
      }
    };

    const onBlur = () => {
      setTimeout(() => {
        if (!barRef.current?.contains(document.activeElement)) {
          setPos(null);
        }
      }, 120);
    };

    editor.on('selectionUpdate', update);
    editor.on('transaction', update);
    editor.on('blur', onBlur);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);

    return () => {
      editor.off('selectionUpdate', update);
      editor.off('transaction', update);
      editor.off('blur', onBlur);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [editor, readOnly]);

  if (!editor || !pos || readOnly) return null;

  const currentSizePt = (() => {
    const raw = String(editor.getAttributes('textStyle')?.fontSize || settings.defaultFontSize || '12pt');
    const m = raw.match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : 12;
  })();

  const keepFocus = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const adjustSize = (delta: number) => {
    const next = Math.max(8, Math.min(72, Math.round(currentSizePt + delta)));
    editor.chain().focus().setFontSize(`${next}pt`).run();
  };

  const btnCls = (active?: boolean) =>
    `p-1.5 rounded transition-colors ${
      active
        ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]'
        : 'text-[var(--qalam-text)] hover:bg-black/8 dark:hover:bg-white/10'
    }`;

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label={settings.uiLanguage === 'ar' ? 'شريط التنسيق السريع' : 'Mini Formatting Toolbar'}
      data-testid="mini-toolbar"
      onMouseDown={keepFocus}
      className="no-print fixed z-40 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-1 rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface)]/98 shadow-xl backdrop-blur-sm select-none"
      style={{left: `${pos.left}px`, top: `${pos.top}px`}}
    >
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => adjustSize(-1)}
        title={settings.uiLanguage === 'ar' ? 'تصغير الخط' : 'Decrease font size'}
        aria-label={settings.uiLanguage === 'ar' ? 'تصغير الخط' : 'Decrease font size'}
        className={btnCls()}
      >
        <Minus className="w-3 h-3" />
      </button>
      <span className="text-[11px] font-semibold tabular-nums px-1 text-[var(--qalam-text)] min-w-[24px] text-center">
        {currentSizePt}
      </span>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => adjustSize(1)}
        title={settings.uiLanguage === 'ar' ? 'تكبير الخط' : 'Increase font size'}
        aria-label={settings.uiLanguage === 'ar' ? 'تكبير الخط' : 'Increase font size'}
        className={btnCls()}
      >
        <Plus className="w-3 h-3" />
      </button>

      <div className="w-px h-4 bg-[var(--qalam-border)] mx-0.5" />

      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBold().run()}
        title={t.bold}
        aria-label={t.bold}
        className={btnCls(editor.isActive('bold'))}
      >
        <Bold className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        title={t.italic}
        aria-label={t.italic}
        className={btnCls(editor.isActive('italic'))}
      >
        <Italic className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        title={t.underline}
        aria-label={t.underline}
        className={btnCls(editor.isActive('underline'))}
      >
        <Underline className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        title={t.strikethrough}
        aria-label={t.strikethrough}
        className={btnCls(editor.isActive('strike'))}
      >
        <Strikethrough className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-[var(--qalam-border)] mx-0.5" />

      <label
        className="inline-flex items-center px-1.5 py-1 rounded hover:bg-black/8 dark:hover:bg-white/10 cursor-pointer"
        title={t.fontColor}
      >
        <span className="text-xs font-bold leading-none text-[var(--qalam-text)] border-b-2 border-[#185ABD]">
          A
        </span>
        <input
          type="color"
          className="sr-only"
          onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
        />
      </label>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHighlight({color: '#FEF08A'}).run()}
        title={t.highlight}
        aria-label={t.highlight}
        className={btnCls(editor.isActive('highlight'))}
      >
        <Highlighter className="w-3.5 h-3.5 text-amber-500" />
      </button>

      <div className="w-px h-4 bg-[var(--qalam-border)] mx-0.5" />

      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={onOpenLink}
        title={t.link}
        aria-label={t.link}
        className={btnCls(editor.isActive('link'))}
      >
        <Link2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={onAddComment}
        title={t.newComment}
        aria-label={t.newComment}
        className={btnCls()}
      >
        <MessageSquarePlus className="w-3.5 h-3.5" />
      </button>

      {onTransformSelection && (
        <>
          <div className="w-px h-4 bg-[var(--qalam-border)] mx-0.5" />
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => onTransformSelection('toHindi')}
            title={settings.uiLanguage === 'ar' ? 'تحويل إلى أرقام هندية (١٢٣)' : 'Convert to Arabic-Indic digits'}
            className="px-1.5 py-1 text-[10px] font-bold rounded hover:bg-black/8 dark:hover:bg-white/10 text-[var(--qalam-text)]"
          >
            ١٢٣
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => onTransformSelection('toLatin')}
            title={settings.uiLanguage === 'ar' ? 'تحويل إلى أرقام لاتينية (123)' : 'Convert to Latin digits'}
            className="px-1.5 py-1 text-[10px] font-bold rounded hover:bg-black/8 dark:hover:bg-white/10 text-[var(--qalam-text)]"
          >
            123
          </button>
        </>
      )}
    </div>
  );
}
