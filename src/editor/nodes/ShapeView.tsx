import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import type {ShapeConfig} from '../../document-model/types';
import {Trash2} from 'lucide-react';

function renderShapeSvg(cfg: ShapeConfig) {
  const w = cfg.width || 220;
  const h = cfg.height || 120;
  const sw = cfg.strokeWidth ?? 2;
  const pad = sw + 2;
  const common = {
    fill: cfg.fillColor || '#EBF2FC',
    stroke: cfg.strokeColor || '#185ABD',
    strokeWidth: sw,
  };

  switch (cfg.shapeType) {
    case 'rect':
      return <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} {...common} />;
    case 'rounded-rect':
      return <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} rx={16} ry={16} {...common} />;
    case 'circle':
    case 'ellipse':
      return <ellipse cx={w / 2} cy={h / 2} rx={(w - pad * 2) / 2} ry={(h - pad * 2) / 2} {...common} />;
    case 'triangle':
      return <polygon points={`${w / 2},${pad} ${w - pad},${h - pad} ${pad},${h - pad}`} {...common} />;
    case 'diamond':
      return <polygon points={`${w / 2},${pad} ${w - pad},${h / 2} ${w / 2},${h - pad} ${pad},${h / 2}`} {...common} />;
    case 'hexagon':
      return (
        <polygon
          points={`${w * 0.25},${pad} ${w * 0.75},${pad} ${w - pad},${h / 2} ${w * 0.75},${h - pad} ${w * 0.25},${h - pad} ${pad},${h / 2}`}
          {...common}
        />
      );
    case 'star': {
      const cx = w / 2;
      const cy = h / 2;
      const outer = Math.min(w, h) / 2 - pad;
      const inner = outer * 0.44;
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const r = i % 2 === 0 ? outer : inner;
        pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
      }
      return <polygon points={pts.join(' ')} {...common} />;
    }
    case 'arrow-right':
      return (
        <polygon
          points={`${pad},${h * 0.3} ${w * 0.68},${h * 0.3} ${w * 0.68},${pad} ${w - pad},${h / 2} ${w * 0.68},${h - pad} ${w * 0.68},${h * 0.7} ${pad},${h * 0.7}`}
          {...common}
        />
      );
    case 'arrow-left':
      return (
        <polygon
          points={`${w - pad},${h * 0.3} ${w * 0.32},${h * 0.3} ${w * 0.32},${pad} ${pad},${h / 2} ${w * 0.32},${h - pad} ${w * 0.32},${h * 0.7} ${w - pad},${h * 0.7}`}
          {...common}
        />
      );
    case 'callout':
      return (
        <path
          d={`M${pad},${pad} H${w - pad} V${h * 0.76} H${w * 0.42} L${w * 0.24},${h - pad} V${h * 0.76} H${pad} Z`}
          {...common}
        />
      );
    case 'line':
      return <line x1={pad} y1={h / 2} x2={w - pad} y2={h / 2} stroke={cfg.strokeColor || '#185ABD'} strokeWidth={Math.max(2, sw)} />;
    default:
      return <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} rx={8} {...common} />;
  }
}

export function ShapeView({node, selected, deleteNode, editor}: NodeViewProps) {
  const cfg = node.attrs as unknown as ShapeConfig;
  const alignClass =
    cfg.align === 'left' ? 'justify-start' : cfg.align === 'right' ? 'justify-end' : 'justify-center';

  return (
    <NodeViewWrapper className={`group relative my-3 flex ${alignClass}`} data-testid="shape-node">
      <div
        className={`relative inline-block cursor-pointer ${selected ? 'ring-2 ring-[#185ABD] ring-offset-2 rounded' : ''}`}
        style={{
          width: `${cfg.width || 220}px`,
          height: `${cfg.height || 120}px`,
          opacity: cfg.opacity ?? 1,
          transform: `rotate(${cfg.rotation || 0}deg)`,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${cfg.width || 220} ${cfg.height || 120}`}
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={cfg.text || cfg.shapeType}
        >
          {renderShapeSvg(cfg)}
          {cfg.text && (
            <text
              x="50%"
              y={cfg.shapeType === 'callout' ? '42%' : '52%'}
              dominantBaseline="middle"
              textAnchor="middle"
              fill={cfg.textColor || '#1E232A'}
              fontSize="14"
              fontFamily="IBM Plex Sans Arabic, Plus Jakarta Sans, sans-serif"
              fontWeight="600"
            >
              {cfg.text}
            </text>
          )}
        </svg>
        {editor.isEditable && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNode();
            }}
            className="no-print absolute -top-2 -end-2 hidden group-hover:flex p-1 bg-white border border-slate-300 rounded-full text-slate-600 hover:text-red-600 shadow-sm"
            aria-label="Delete shape"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </NodeViewWrapper>
  );
}
