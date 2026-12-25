import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import {Trash2} from 'lucide-react';
import {useState} from 'react';

export function PageBreakView({node, deleteNode, editor}: NodeViewProps) {
  const kind = (node.attrs.kind as string) || 'page';
  const label = kind === 'section' ? 'فاصل مقطع / Section Break' : 'فاصل صفحات / Page Break';
  return (
    <NodeViewWrapper className="qalam-page-break group" contentEditable={false} data-testid="page-break-node">
      <span className="qalam-page-break-label">{label}</span>
      {editor.isEditable && (
        <button
          type="button"
          onClick={deleteNode}
          className="no-print ms-2 relative hidden group-hover:inline-flex p-0.5 bg-white border border-slate-300 rounded text-slate-500 hover:text-red-600"
          aria-label="Delete break"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </NodeViewWrapper>
  );
}

export function TextBoxView({node, updateAttributes, deleteNode, selected, editor}: NodeViewProps) {
  const text = (node.attrs.text as string) || 'مربع نص — اضغط للتحرير';
  const bg = (node.attrs.backgroundColor as string) || '#F4F7FC';
  const border = (node.attrs.borderColor as string) || '#185ABD';
  const [editing, setEditing] = useState(false);

  return (
    <NodeViewWrapper
      className={`group relative my-3 p-3 rounded-md border ${selected ? 'ring-2 ring-[#185ABD]' : ''}`}
      style={{backgroundColor: bg, borderColor: border}}
      contentEditable={false}
      data-testid="textbox-node"
    >
      {editing && editor.isEditable ? (
        <textarea
          value={text}
          onChange={(e) => updateAttributes({text: e.target.value})}
          onBlur={() => setEditing(false)}
          rows={3}
          autoFocus
          className="w-full bg-transparent text-sm text-slate-900 outline-none resize-y"
        />
      ) : (
        <div
          className="text-sm text-slate-900 whitespace-pre-wrap min-h-[2.2em] cursor-text"
          onClick={() => editor.isEditable && setEditing(true)}
        >
          {text}
        </div>
      )}
      {editor.isEditable && (
        <button
          type="button"
          onClick={deleteNode}
          className="no-print absolute top-1.5 end-1.5 hidden group-hover:flex p-1 bg-white border border-slate-300 rounded text-slate-600 hover:text-red-600"
          aria-label="Delete text box"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </NodeViewWrapper>
  );
}

export function FootnoteMarkerView({node}: NodeViewProps) {
  const num = (node.attrs.number as number) || 1;
  const text = (node.attrs.text as string) || '';
  const kind = (node.attrs.kind as string) || 'footnote';
  return (
    <NodeViewWrapper as="span" className="inline" contentEditable={false}>
      <sup
        title={`${kind === 'endnote' ? 'حاشية ختامية' : 'حاشية سفلية'} ${num}: ${text}`}
        className="px-0.5 text-[11px] font-bold text-[#185ABD] cursor-help"
      >
        [{num}]
      </sup>
    </NodeViewWrapper>
  );
}

export function MergeFieldView({node}: NodeViewProps) {
  const field = (node.attrs.field as string) || 'field';
  const previewValue = node.attrs.previewValue as string | undefined;
  return (
    <NodeViewWrapper as="span" className="inline" contentEditable={false}>
      <span
        className={`inline-block px-1.5 py-0 rounded text-[0.92em] font-medium ${
          previewValue !== undefined
            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
            : 'bg-blue-50 text-[#185ABD] border border-blue-200'
        }`}
        data-merge-field={field}
      >
        {previewValue !== undefined ? previewValue : `«${field}»`}
      </span>
    </NodeViewWrapper>
  );
}
