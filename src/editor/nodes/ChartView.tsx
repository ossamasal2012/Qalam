import {NodeViewWrapper, type NodeViewProps} from '@tiptap/react';
import type {ChartConfig} from '../../document-model/types';
import {Trash2} from 'lucide-react';

export function buildChartSvgString(cfg: ChartConfig): string {
  const w = cfg.width || 560;
  const h = cfg.height || 300;
  const padL = 52;
  const padR = 24;
  const padT = cfg.title ? 44 : 20;
  const padB = cfg.showLegend ? 62 : 40;
  const plotW = Math.max(100, w - padL - padR);
  const plotH = Math.max(80, h - padT - padB);
  const labels = cfg.labels.length ? cfg.labels : ['Q1', 'Q2', 'Q3', 'Q4'];
  const datasets = cfg.datasets.length ? cfg.datasets : [{label: 'Series 1', color: '#185ABD', values: [40, 65, 55, 80]}];

  const allVals = datasets.flatMap((d) => d.values);
  const maxVal = Math.max(1, ...allVals) * 1.12;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  let inner = `<rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff" rx="6" stroke="#e2e8f0" />`;
  if (cfg.title) {
    inner += `<text x="${w / 2}" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="#1e293b" font-family="IBM Plex Sans Arabic, Plus Jakarta Sans, sans-serif">${esc(cfg.title)}</text>`;
  }

  if (cfg.type === 'pie') {
    const cx = w / 2;
    const cy = padT + plotH / 2;
    const radius = Math.min(plotW, plotH) * 0.42;
    const values = datasets[0].values;
    const total = Math.max(1, values.reduce((a, b) => a + Math.max(0, b), 0));
    const palette = ['#185ABD', '#0F766E', '#D97706', '#6D28D9', '#DC2626', '#2563EB', '#059669'];
    let angle = -Math.PI / 2;
    values.forEach((v, idx) => {
      const slice = (Math.max(0, v) / total) * Math.PI * 2;
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(angle + slice);
      const y2 = cy + radius * Math.sin(angle + slice);
      const large = slice > Math.PI ? 1 : 0;
      const color = palette[idx % palette.length];
      inner += `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${radius},${radius} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
      angle += slice;
    });
    if (cfg.showLegend) {
      let lx = 24;
      labels.forEach((lbl, idx) => {
        const color = palette[idx % palette.length];
        inner += `<rect x="${lx}" y="${h - 24}" width="10" height="10" rx="2" fill="${color}"/>`;
        inner += `<text x="${lx + 14}" y="${h - 15}" font-size="11" fill="#475569" font-family="IBM Plex Sans Arabic, sans-serif">${esc(lbl)} (${values[idx] ?? 0})</text>`;
        lx += Math.min(130, 56 + lbl.length * 9);
      });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
  }

  // Grid lines & Y axis
  const ticks = 4;
  if (cfg.showGrid !== false) {
    for (let t = 0; t <= ticks; t++) {
      const y = padT + plotH - (t / ticks) * plotH;
      const val = Math.round((t / ticks) * maxVal);
      inner += `<line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`;
      if (cfg.type !== 'bar') {
        inner += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">${val}</text>`;
      }
    }
  }
  inner += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1"/>`;
  inner += `<line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1"/>`;

  if (cfg.type === 'column') {
    const groupW = plotW / labels.length;
    const barW = Math.max(8, (groupW * 0.72) / datasets.length);
    labels.forEach((lbl, li) => {
      const gx = padL + li * groupW + groupW * 0.14;
      datasets.forEach((ds, di) => {
        const val = Math.max(0, ds.values[li] ?? 0);
        const bh = (val / maxVal) * plotH;
        const x = gx + di * barW;
        const y = padT + plotH - bh;
        inner += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 2).toFixed(1)}" height="${bh.toFixed(1)}" fill="${ds.color}" rx="2"/>`;
      });
      inner += `<text x="${(padL + li * groupW + groupW / 2).toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="11" fill="#334155" font-family="IBM Plex Sans Arabic, sans-serif">${esc(lbl)}</text>`;
    });
  } else if (cfg.type === 'bar') {
    const groupH = plotH / labels.length;
    const barH = Math.max(6, (groupH * 0.68) / datasets.length);
    labels.forEach((lbl, li) => {
      const gy = padT + li * groupH + groupH * 0.16;
      datasets.forEach((ds, di) => {
        const val = Math.max(0, ds.values[li] ?? 0);
        const bw = (val / maxVal) * plotW;
        inner += `<rect x="${padL}" y="${(gy + di * barH).toFixed(1)}" width="${bw.toFixed(1)}" height="${(barH - 2).toFixed(1)}" fill="${ds.color}" rx="2"/>`;
      });
      inner += `<text x="${padL - 8}" y="${(padT + li * groupH + groupH / 2 + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#334155" font-family="IBM Plex Sans Arabic, sans-serif">${esc(lbl)}</text>`;
    });
  } else if (cfg.type === 'line' || cfg.type === 'area' || cfg.type === 'scatter') {
    const stepX = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
    datasets.forEach((ds) => {
      const pts = labels.map((_, li) => {
        const val = Math.max(0, ds.values[li] ?? 0);
        return {x: padL + li * stepX, y: padT + plotH - (val / maxVal) * plotH};
      });
      if (cfg.type === 'area' && pts.length > 1) {
        const path = `M${pts[0].x},${padT + plotH} ` + pts.map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1].x},${padT + plotH} Z`;
        inner += `<path d="${path}" fill="${ds.color}" opacity="0.18"/>`;
      }
      if (cfg.type !== 'scatter' && pts.length > 1) {
        const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        inner += `<polyline fill="none" stroke="${ds.color}" stroke-width="2.5" points="${poly}"/>`;
      }
      pts.forEach((p) => {
        inner += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${ds.color}" stroke="#ffffff" stroke-width="1.5"/>`;
      });
    });
    labels.forEach((lbl, li) => {
      inner += `<text x="${(padL + li * stepX).toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="11" fill="#334155" font-family="IBM Plex Sans Arabic, sans-serif">${esc(lbl)}</text>`;
    });
  }

  if (cfg.showLegend) {
    let lx = padL;
    datasets.forEach((ds) => {
      inner += `<rect x="${lx}" y="${h - 20}" width="10" height="10" rx="2" fill="${ds.color}"/>`;
      inner += `<text x="${lx + 14}" y="${h - 11}" font-size="11" fill="#475569" font-family="IBM Plex Sans Arabic, sans-serif">${esc(ds.label)}</text>`;
      lx += 48 + ds.label.length * 8;
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
}

export function ChartView({node, selected, deleteNode, editor}: NodeViewProps) {
  const cfg = node.attrs.config as ChartConfig;
  if (!cfg) return null;
  const svg = buildChartSvgString(cfg);

  return (
    <NodeViewWrapper className="group relative my-3 flex justify-center" data-testid="chart-node">
      <div
        className={`relative max-w-full rounded-md ${selected ? 'ring-2 ring-[#185ABD] ring-offset-2' : ''}`}
        style={{direction: 'ltr'}}
      >
        <div className="max-w-full overflow-x-auto" dangerouslySetInnerHTML={{__html: svg}} />
        {editor.isEditable && (
          <button
            type="button"
            onClick={deleteNode}
            className="no-print absolute top-2 end-2 hidden group-hover:flex p-1.5 bg-white border border-slate-300 rounded text-slate-600 hover:text-red-600 shadow-sm"
            aria-label="Delete chart"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </NodeViewWrapper>
  );
}
