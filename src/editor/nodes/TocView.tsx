import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import {extractHeadingsFromJson} from '../../utils/metrics';
import {RefreshCw, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';

export function TocView({editor, deleteNode, node}: NodeViewProps) {
  const [tick, setTick] = useState(0);
  const title = (node.attrs.title as string) || 'جدول المحتويات';

  const headings = useMemo(() => {
    void tick;
    return extractHeadingsFromJson(editor.getJSON());
  }, [editor, tick]);

  const jumpToHeading = (text: string) => {
    const dom = editor.view.dom;
    const els = dom.querySelectorAll('h1, h2, h3, h4, h5, h6');
    for (const el of Array.from(els)) {
      if ((el.textContent || '').trim() === text.trim()) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
        break;
      }
    }
  };

  return (
    <NodeViewWrapper
      className="my-4 p-4 rounded-md border border-slate-300 bg-slate-50/70"
      contentEditable={false}
      data-testid="toc-node"
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200">
        <span className="text-sm font-bold text-[#123e7a]">{title}</span>
        {editor.isEditable && (
          <div className="no-print flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTick((t) => t + 1)}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-white border border-slate-300 rounded hover:bg-slate-100 text-slate-700"
            >
              <RefreshCw className="w-3 h-3" />
              تحديث
            </button>
            <button
              type="button"
              onClick={deleteNode}
              className="p-1 text-slate-500 hover:text-red-600 rounded"
              aria-label="Remove Table of Contents"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
      {headings.length === 0 ? (
        <p className="text-xs text-slate-500 italic">
          أضف عناوين (عنوان 1، عنوان 2...) ثم اضغط تحديث لبناء جدول المحتويات.
        </p>
      ) : (
        <ol className="space-y-1 text-sm">
          {headings.map((h) => (
            <li
              key={`${h.index}-${h.text}`}
              style={{paddingInlineStart: `${(h.level - 1) * 16}px`}}
              className="flex items-baseline justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => jumpToHeading(h.text)}
                className="text-start text-[#185ABD] hover:underline truncate"
              >
                {h.text}
              </button>
              <span className="text-xs text-slate-400 tabular-nums shrink-0">H{h.level}</span>
            </li>
          ))}
        </ol>
      )}
    </NodeViewWrapper>
  );
}
