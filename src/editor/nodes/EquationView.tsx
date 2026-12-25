import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import katex from 'katex';
import {useMemo, useState} from 'react';
import {Check, Pencil, Trash2, X} from 'lucide-react';

const QUICK_MATH_SYMBOLS = [
  {label: 'a/b', insert: '\\frac{a}{b}'},
  {label: '√x', insert: '\\sqrt{x}'},
  {label: 'xⁿ', insert: 'x^{n}'},
  {label: 'xᵢ', insert: 'x_{i}'},
  {label: '∑', insert: '\\sum_{i=1}^{n}'},
  {label: '∫', insert: '\\int_{a}^{b}'},
  {label: 'lim', insert: '\\lim_{x \\to 0}'},
  {label: 'π', insert: '\\pi'},
  {label: 'α', insert: '\\alpha'},
  {label: 'β', insert: '\\beta'},
  {label: '∞', insert: '\\infty'},
  {label: '±', insert: '\\pm'},
  {label: '≤', insert: '\\leq'},
  {label: '≥', insert: '\\geq'},
  {label: '≠', insert: '\\neq'},
  {label: '[ ]', insert: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'},
];

export function EquationView({node, updateAttributes, deleteNode, selected, editor}: NodeViewProps) {
  const latex = (node.attrs.latex as string) || 'E = mc^2';
  const displayMode = node.attrs.displayMode !== false;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(latex);

  const renderedHtml = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return `<span style="color:#dc2626">${latex}</span>`;
    }
  }, [latex, displayMode]);

  const canEdit = editor.isEditable;

  const commit = () => {
    updateAttributes({latex: draft.trim() || 'x = 0'});
    setEditing(false);
  };

  return (
    <NodeViewWrapper
      as={displayMode ? 'div' : 'span'}
      className={`group relative my-2 ${displayMode ? 'block text-center py-2 px-3' : 'inline-block px-1'} rounded border transition-colors ${
        selected ? 'border-[#185ABD] bg-[#185ABD]/5' : 'border-transparent hover:border-slate-300'
      }`}
      data-testid="equation-node"
    >
      {!editing ? (
        <div
          className="cursor-pointer select-none"
          style={{direction: 'ltr'}}
          onClick={() => {
            if (canEdit) {
              setDraft(latex);
              setEditing(true);
            }
          }}
          dangerouslySetInnerHTML={{__html: renderedHtml}}
        />
      ) : (
        <div
          className="p-3 bg-white border border-[#185ABD] rounded-md shadow-sm text-start"
          style={{direction: 'ltr'}}
          contentEditable={false}
        >
          <div className="flex flex-wrap gap-1 mb-2">
            {QUICK_MATH_SYMBOLS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setDraft((prev) => `${prev} ${s.insert}`.trim())}
                className="px-2 py-0.5 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-800 rounded border border-slate-200"
              >
                {s.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              }
              if (e.key === 'Escape') setEditing(false);
            }}
            className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded text-slate-900 bg-white"
            aria-label="LaTeX equation"
            autoFocus
          />
          <div className="mt-2 py-2 px-3 bg-slate-50 rounded border border-slate-200 text-center overflow-x-auto">
            <div
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(draft || '...', {displayMode: true, throwOnError: false}),
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={displayMode}
                onChange={(e) => updateAttributes({displayMode: e.target.checked})}
              />
              Display block
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={commit}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-[#185ABD] text-white hover:bg-[#134A9E]"
              >
                <Check className="w-3.5 h-3.5" />
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
      {canEdit && !editing && (
        <div className="no-print absolute top-1 end-1 hidden group-hover:flex items-center gap-1 bg-white border border-slate-200 rounded shadow-sm p-0.5">
          <button
            type="button"
            onClick={() => {
              setDraft(latex);
              setEditing(true);
            }}
            className="p-1 text-slate-600 hover:text-[#185ABD]"
            aria-label="Edit equation"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteNode}
            className="p-1 text-slate-600 hover:text-red-600"
            aria-label="Delete equation"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}
