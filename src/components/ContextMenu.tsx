import {useEffect} from 'react';
import type {Editor} from '@tiptap/react';
import {
  Bold,
  Copy,
  Italic,
  Link2,
  MessageSquarePlus,
  Scissors,
  Table2,
  Trash2,
  Underline,
  AlignRight,
  AlignLeft,
} from 'lucide-react';
import type {UiLanguage} from '../document-model/types';
import {getTranslations} from '../localization/i18n';

interface ContextMenuProps {
  x: number;
  y: number;
  editor: Editor;
  lang: UiLanguage;
  onClose: () => void;
  onOpenLink: () => void;
  onAddComment: () => void;
}

export function ContextMenu({
  x,
  y,
  editor,
  lang,
  onClose,
  onOpenLink,
  onAddComment,
}: ContextMenuProps) {
  const t = getTranslations(lang);
  const inTable = editor.isActive('table');
  const inImage = editor.isActive('image');
  const inLink = editor.isActive('link');

  useEffect(() => {
    const close = () => onClose();
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const safeLeft = Math.min(x, window.innerWidth - 220);
  const safeTop = Math.min(y, window.innerHeight - 320);

  const itemCls =
    'w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[var(--qalam-text)] hover:bg-[var(--qalam-accent-soft)] hover:text-[var(--qalam-accent)] text-start rounded';

  return (
    <div
      className="no-print fixed z-[90] w-52 bg-[var(--qalam-surface)] border border-[var(--qalam-border)] rounded-md shadow-xl p-1"
      style={{left: Math.max(8, safeLeft), top: Math.max(8, safeTop)}}
      onClick={(e) => e.stopPropagation()}
      role="menu"
    >
      <button
        type="button"
        className={itemCls}
        onClick={() => {
          document.execCommand('cut');
          onClose();
        }}
      >
        <Scissors className="w-3.5 h-3.5" />
        <span>{t.cut}</span>
      </button>
      <button
        type="button"
        className={itemCls}
        onClick={() => {
          document.execCommand('copy');
          onClose();
        }}
      >
        <Copy className="w-3.5 h-3.5" />
        <span>{t.copy}</span>
      </button>

      <div className="my-1 border-t border-[var(--qalam-border)]" />

      <div className="flex items-center gap-1 px-2 py-1">
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().toggleBold().run();
            onClose();
          }}
          className="p-1.5 rounded hover:bg-[var(--qalam-accent-soft)]"
          aria-label={t.bold}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().toggleItalic().run();
            onClose();
          }}
          className="p-1.5 rounded hover:bg-[var(--qalam-accent-soft)]"
          aria-label={t.italic}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().toggleUnderline().run();
            onClose();
          }}
          className="p-1.5 rounded hover:bg-[var(--qalam-accent-soft)]"
          aria-label={t.underline}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().updateAttributes('paragraph', {dir: 'rtl'}).setTextAlign('right').run();
            onClose();
          }}
          className="p-1.5 rounded hover:bg-[var(--qalam-accent-soft)]"
          aria-label={t.dirRtl}
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().updateAttributes('paragraph', {dir: 'ltr'}).setTextAlign('left').run();
            onClose();
          }}
          className="p-1.5 rounded hover:bg-[var(--qalam-accent-soft)]"
          aria-label={t.dirLtr}
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="my-1 border-t border-[var(--qalam-border)]" />

      <button
        type="button"
        className={itemCls}
        onClick={() => {
          onOpenLink();
          onClose();
        }}
      >
        <Link2 className="w-3.5 h-3.5" />
        <span>{inLink ? t.edit : t.link}</span>
      </button>
      <button
        type="button"
        className={itemCls}
        onClick={() => {
          onAddComment();
          onClose();
        }}
      >
        <MessageSquarePlus className="w-3.5 h-3.5" />
        <span>{t.newComment}</span>
      </button>

      {inTable && (
        <>
          <div className="my-1 border-t border-[var(--qalam-border)]" />
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              editor.chain().focus().addRowAfter().run();
              onClose();
            }}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{t.insertRowBelow}</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              editor.chain().focus().addColumnAfter().run();
              onClose();
            }}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{t.insertColAfter}</span>
          </button>
          <button
            type="button"
            className={`${itemCls} text-red-600`}
            onClick={() => {
              editor.chain().focus().deleteTable().run();
              onClose();
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.deleteTable}</span>
          </button>
        </>
      )}

      {inImage && (
        <>
          <div className="my-1 border-t border-[var(--qalam-border)]" />
          <button
            type="button"
            className={`${itemCls} text-red-600`}
            onClick={() => {
              editor.chain().focus().deleteSelection().run();
              onClose();
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.delete}</span>
          </button>
        </>
      )}
    </div>
  );
}
