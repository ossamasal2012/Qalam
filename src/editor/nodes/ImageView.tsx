import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import {useRef} from 'react';
import {Trash2} from 'lucide-react';

export function ImageView({node, updateAttributes, selected, deleteNode, editor}: NodeViewProps) {
  const src = (node.attrs.src as string) || '';
  const alt = (node.attrs.alt as string) || '';
  const widthPct = Number(node.attrs.widthPercent) || 70;
  const rotation = Number(node.attrs.rotation) || 0;
  const flipH = Boolean(node.attrs.flipH);
  const flipV = Boolean(node.attrs.flipV);
  const align = (node.attrs.align as string) || 'center';
  const wrap = (node.attrs.wrap as string) || 'inline';
  const cropPct = Number(node.attrs.cropPercent) || 0;

  const startXRef = useRef<number>(0);
  const startWRef = useRef<number>(widthPct);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    startXRef.current = e.clientX;
    startWRef.current = widthPct;
    const parentW = containerRef.current?.parentElement?.clientWidth || 600;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startXRef.current;
      const nextPct = Math.max(15, Math.min(100, Math.round(startWRef.current + (dx / parentW) * 100)));
      updateAttributes({widthPercent: nextPct});
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const wrapStyle: React.CSSProperties =
    wrap === 'left'
      ? {float: 'left', marginRight: '16px', marginBottom: '8px', width: `${widthPct}%`}
      : wrap === 'right'
        ? {float: 'right', marginLeft: '16px', marginBottom: '8px', width: `${widthPct}%`}
        : {width: '100%'};

  const alignClass =
    wrap !== 'inline'
      ? ''
      : align === 'left'
        ? 'justify-start'
        : align === 'right'
          ? 'justify-end'
          : 'justify-center';

  return (
    <NodeViewWrapper
      ref={containerRef}
      className={`group relative my-2 ${wrap === 'inline' ? `flex ${alignClass}` : 'block'}`}
      style={wrapStyle}
      data-testid="image-node"
    >
      <div
        className={`relative inline-block overflow-hidden rounded ${
          selected ? 'ring-2 ring-[#185ABD] ring-offset-2' : ''
        }`}
        style={{width: wrap === 'inline' ? `${widthPct}%` : '100%'}}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="block w-full h-auto max-w-full object-contain"
          style={{
            transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
            clipPath: cropPct > 0 ? `inset(${cropPct}% ${cropPct}% ${cropPct}% ${cropPct}%)` : undefined,
          }}
        />
        {editor.isEditable && selected && (
          <button
            type="button"
            onPointerDown={handleResizeStart}
            aria-label="Resize image"
            className="no-print absolute bottom-1 end-1 w-3.5 h-3.5 bg-[#185ABD] border-2 border-white rounded-sm cursor-nwse-resize shadow"
          />
        )}
        {editor.isEditable && (
          <button
            type="button"
            onClick={deleteNode}
            className="no-print absolute top-1.5 end-1.5 hidden group-hover:flex p-1 bg-white/95 border border-slate-300 rounded text-slate-700 hover:text-red-600 shadow-sm"
            aria-label="Delete image"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </NodeViewWrapper>
  );
}
