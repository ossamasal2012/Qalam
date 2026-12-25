import {useRef, useState} from 'react';
import type {Editor} from '@tiptap/react';
import {Download, Plus, Trash2, Upload, X} from 'lucide-react';
import type {
  AppSettings,
  ChartConfig,
  CitationSource,
  CitationStyle,
  CustomFontAsset,
  DocumentRecord,
  ImportReport,
  ShapeConfig,
} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {computeTextStats, extractPlainTextFromJson, formatFileSize} from '../utils/metrics';
import {PAGE_SIZES_MM} from '../utils/pagination';
import {FONT_SIZES, getAllFontOptions} from '../utils/fonts';
import {buildChartSvgString} from '../editor/nodes/ChartView';
import {diffWords, summarizeDiff} from '../utils/diff';
import {formatInlineCitation} from '../utils/citations';
import {sanitizeUrl} from '../utils/sanitize';
import {generateId} from '../storage/db';

function ModalFrame({title, onClose, wide, children}: {title: string; onClose: () => void; wide?: boolean; children: React.ReactNode}) {
  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[88vh] flex flex-col rounded-lg bg-[var(--qalam-surface)] border border-[var(--qalam-border)] shadow-2xl overflow-hidden text-[var(--qalam-text)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--qalam-border)] shrink-0">
          <h2 className="text-sm font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto qalam-scroll space-y-4 text-xs">{children}</div>
      </div>
    </div>
  );
}

const SYMBOLS = [
  '©', '®', '™', '§', '¶', '•', '…', '—', '–', '«', '»', '„', '“', '”',
  '±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '∑', '∏', '√', '∫', '∂', '∆',
  'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'π', 'σ', 'Ω', '→', '←', '↔', '⇒',
  '°', '‰', '€', '£', '¥', '₪', '﷼', '✓', '✕', '★', '◆', '❖', '۞', '﷽',
];

export interface DialogHostProps {
  activeDialog: string | null;
  editor: Editor | null;
  doc: DocumentRecord;
  allDocs: DocumentRecord[];
  settings: AppSettings;
  customFonts: CustomFontAsset[];
  importReport: ImportReport | null;
  onClose: () => void;
  onUpdatePageSettings: (patch: Partial<DocumentRecord['pageSettings']>) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddCitation: (src: CitationSource) => void;
  onSetCitationStyle: (style: CitationStyle) => void;
  onUploadCustomFont: (file: File) => void;
  onDeleteCustomFont: (id: string) => void;
  onClearAllDocs: () => void;
}

export function DialogHost(props: DialogHostProps) {
  const {activeDialog, editor, doc, allDocs, settings, customFonts, importReport, onClose} = props;
  const t = getTranslations(settings.uiLanguage);

  // Image state
  const [imgUrl, setImgUrl] = useState('');
  const [imgAlt, setImgAlt] = useState('');
  const imgFileRef = useRef<HTMLInputElement>(null);

  // Link & Bookmark
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [bmName, setBmName] = useState('');

  // Shape state
  const [shapeType, setShapeType] = useState<ShapeConfig['shapeType']>('rounded-rect');
  const [shapeFill, setShapeFill] = useState('#EBF2FC');
  const [shapeStroke, setShapeStroke] = useState('#185ABD');
  const [shapeText, setShapeText] = useState('');

  // Chart state
  const [chartType, setChartType] = useState<ChartConfig['type']>('column');
  const [chartTitle, setChartTitle] = useState('النتائج الربعية');
  const [chartLabels, setChartLabels] = useState('Q1, Q2, Q3, Q4');
  const [chartSeries, setChartSeries] = useState('45, 72, 61, 95');
  const [chartColor, setChartColor] = useState('#185ABD');

  // Citation state
  const [citAuthor, setCitAuthor] = useState('');
  const [citTitle, setCitTitle] = useState('');
  const [citYear, setCitYear] = useState('2026');
  const [citPublisher, setCitPublisher] = useState('');
  const [citType, setCitType] = useState<CitationSource['type']>('book');

  // Compare state
  const [compareDocId, setCompareDocId] = useState<string>('');

  // Settings tab
  const [settingsTab, setSettingsTab] = useState<'ui' | 'editing' | 'storage' | 'fonts'>('ui');
  const fontFileRef = useRef<HTMLInputElement>(null);
  const settingsImportRef = useRef<HTMLInputElement>(null);

  if (!activeDialog) return null;

  if (activeDialog === 'image') {
    const handleFile = (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && editor) {
          editor.chain().focus().setImage({src: reader.result, alt: imgAlt || file.name}).run();
          onClose();
        }
      };
      reader.readAsDataURL(file);
    };
    return (
      <ModalFrame title={t.picture} onClose={onClose}>
        <input
          ref={imgFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <button
          type="button"
          onClick={() => imgFileRef.current?.click()}
          className="w-full py-6 border-2 border-dashed border-[var(--qalam-border)] hover:border-[#185ABD] rounded-md flex flex-col items-center gap-2 text-[var(--qalam-muted)] hover:text-[#185ABD] transition-colors"
        >
          <Upload className="w-6 h-6" />
          <span className="font-medium">{t.upload}</span>
        </button>
        <div className="space-y-2">
          <label className="block space-y-1">
            <span>URL</span>
            <input
              type="url"
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
              placeholder="https://example.com/image.png"
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>{t.altText}</span>
            <input
              type="text"
              value={imgAlt}
              onChange={(e) => setImgAlt(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-[var(--qalam-border)]">{t.cancel}</button>
          <button
            type="button"
            disabled={!imgUrl.trim()}
            onClick={() => {
              editor?.chain().focus().setImage({src: sanitizeUrl(imgUrl), alt: imgAlt}).run();
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium disabled:opacity-40"
          >
            {t.insert}
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'link') {
    return (
      <ModalFrame title={t.link} onClose={onClose}>
        <label className="block space-y-1">
          <span>URL / mailto:</span>
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            autoFocus
          />
        </label>
        <label className="block space-y-1">
          <span>{t.grpText}</span>
          <input
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
          />
        </label>
        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              editor?.chain().focus().unsetLink().run();
              onClose();
            }}
            className="px-3 py-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            {t.delete}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-[var(--qalam-border)]">{t.cancel}</button>
            <button
              type="button"
              onClick={() => {
                const safe = sanitizeUrl(linkUrl);
                if (linkText.trim()) {
                  editor?.chain().focus().insertContent(`<a href="${safe}">${linkText.trim()}</a>`).run();
                } else {
                  editor?.chain().focus().setLink({href: safe}).run();
                }
                onClose();
              }}
              className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium"
            >
              {t.apply}
            </button>
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'bookmark') {
    return (
      <ModalFrame title={t.bookmark} onClose={onClose}>
        <label className="block space-y-1">
          <span>{t.sortName}</span>
          <input
            type="text"
            value={bmName}
            onChange={(e) => setBmName(e.target.value)}
            placeholder="intro-section"
            className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            autoFocus
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-[var(--qalam-border)]">{t.cancel}</button>
          <button
            type="button"
            disabled={!bmName.trim()}
            onClick={() => {
              editor?.chain().focus().setMark('bookmark', {name: bmName.trim()}).run();
              setBmName('');
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium disabled:opacity-40"
          >
            {t.insert}
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'shape') {
    const shapes: ShapeConfig['shapeType'][] = [
      'rect', 'rounded-rect', 'circle', 'ellipse', 'triangle', 'diamond',
      'hexagon', 'star', 'arrow-right', 'arrow-left', 'callout', 'line',
    ];
    return (
      <ModalFrame title={t.shape} onClose={onClose}>
        <div className="grid grid-cols-4 gap-2">
          {shapes.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShapeType(s)}
              className={`py-2 px-1 rounded border text-[11px] font-medium ${
                shapeType === s ? 'border-[#185ABD] bg-[var(--qalam-accent-soft)] text-[#185ABD]' : 'border-[var(--qalam-border)]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between">
            <span>Fill</span>
            <input type="color" value={shapeFill} onChange={(e) => setShapeFill(e.target.value)} />
          </label>
          <label className="flex items-center justify-between">
            <span>Border</span>
            <input type="color" value={shapeStroke} onChange={(e) => setShapeStroke(e.target.value)} />
          </label>
        </div>
        <label className="block space-y-1">
          <span>{t.grpText}</span>
          <input
            type="text"
            value={shapeText}
            onChange={(e) => setShapeText(e.target.value)}
            className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-[var(--qalam-border)]">{t.cancel}</button>
          <button
            type="button"
            onClick={() => {
              editor?.chain().focus().insertContent({
                type: 'shape',
                attrs: {
                  id: generateId('shp'),
                  shapeType,
                  width: 240,
                  height: shapeType === 'circle' ? 140 : shapeType === 'line' ? 40 : 120,
                  fillColor: shapeFill,
                  strokeColor: shapeStroke,
                  strokeWidth: 2,
                  opacity: 1,
                  rotation: 0,
                  text: shapeText,
                  textColor: '#1E232A',
                  align: 'center',
                },
              }).run();
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium"
          >
            {t.insert}
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'chart') {
    const parsedLabels = chartLabels.split(',').map((s) => s.trim()).filter(Boolean);
    const parsedVals = chartSeries.split(',').map((s) => Number(s.trim()) || 0);
    const previewCfg: ChartConfig = {
      id: generateId('cht'),
      type: chartType,
      title: chartTitle,
      labels: parsedLabels.length ? parsedLabels : ['A', 'B', 'C'],
      datasets: [{label: chartTitle || 'Data', color: chartColor, values: parsedVals.length ? parsedVals : [10, 20, 30]}],
      showLegend: true,
      showGrid: true,
      width: 520,
      height: 250,
    };
    return (
      <ModalFrame title={t.chart} onClose={onClose} wide>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span>Type</span>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value as ChartConfig['type'])}
              className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            >
              <option value="column">Column</option>
              <option value="bar">Bar</option>
              <option value="line">Line</option>
              <option value="area">Area</option>
              <option value="pie">Pie</option>
              <option value="scatter">Scatter</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span>{t.styleTitle}</span>
            <input
              type="text"
              value={chartTitle}
              onChange={(e) => setChartTitle(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>Labels (CSV)</span>
            <input
              type="text"
              value={chartLabels}
              onChange={(e) => setChartLabels(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>Values (CSV)</span>
            <input
              type="text"
              value={chartSeries}
              onChange={(e) => setChartSeries(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] font-mono"
            />
          </label>
        </div>
        <label className="flex items-center gap-2">
          <span>Color</span>
          <input type="color" value={chartColor} onChange={(e) => setChartColor(e.target.value)} />
        </label>
        <div
          className="border border-[var(--qalam-border)] rounded bg-white p-2 flex justify-center overflow-x-auto"
          dangerouslySetInnerHTML={{__html: buildChartSvgString(previewCfg)}}
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded border border-[var(--qalam-border)]">{t.cancel}</button>
          <button
            type="button"
            onClick={() => {
              editor?.chain().focus().insertContent({type: 'chart', attrs: {config: previewCfg}}).run();
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium"
          >
            {t.insert}
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'symbol') {
    return (
      <ModalFrame title={t.symbol} onClose={onClose}>
        <div className="grid grid-cols-7 gap-1.5">
          {SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => {
                editor?.chain().focus().insertContent(sym).run();
                onClose();
              }}
              className="h-9 text-base rounded border border-[var(--qalam-border)] hover:border-[#185ABD] hover:bg-[var(--qalam-accent-soft)] flex items-center justify-center"
            >
              {sym}
            </button>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'pageSetup') {
    const ps = doc.pageSettings;
    return (
      <ModalFrame title={t.grpPageSetup} onClose={onClose} wide>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span>{t.pageSize}</span>
            <select
              value={ps.size}
              onChange={(e) => props.onUpdatePageSettings({size: e.target.value as DocumentRecord['pageSettings']['size']})}
              className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            >
              {Object.entries(PAGE_SIZES_MM).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span>{t.orientation}</span>
            <select
              value={ps.orientation}
              onChange={(e) => props.onUpdatePageSettings({orientation: e.target.value as 'portrait' | 'landscape'})}
              className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            >
              <option value="portrait">{t.portrait}</option>
              <option value="landscape">{t.landscape}</option>
            </select>
          </label>
          {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
            <label key={side} className="block space-y-1">
              <span>{side.toUpperCase()} (mm)</span>
              <input
                type="number"
                min={5}
                max={80}
                value={ps.margins[side]}
                onChange={(e) =>
                  props.onUpdatePageSettings({
                    marginPreset: 'custom',
                    margins: {...ps.margins, [side]: Number(e.target.value) || 20},
                  })
                }
                className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] tabular-nums"
              />
            </label>
          ))}
          <label className="block space-y-1">
            <span>{t.header}</span>
            <input
              type="text"
              value={ps.headerText}
              onChange={(e) => props.onUpdatePageSettings({headerText: e.target.value})}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>{t.footer}</span>
            <input
              type="text"
              value={ps.footerText}
              onChange={(e) => props.onUpdatePageSettings({footerText: e.target.value})}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>{t.watermark}</span>
            <input
              type="text"
              value={ps.watermarkText || ''}
              onChange={(e) => props.onUpdatePageSettings({watermarkText: e.target.value})}
              placeholder="DRAFT / مسودة"
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            />
          </label>
          <label className="block space-y-1">
            <span>{t.pageNumber}</span>
            <select
              value={ps.pageNumberFormat}
              onChange={(e) => props.onUpdatePageSettings({pageNumberFormat: e.target.value as 'arabic' | 'roman' | 'hindi'})}
              className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            >
              <option value="arabic">1, 2, 3</option>
              <option value="hindi">١, ٢, ٣</option>
              <option value="roman">I, II, III</option>
            </select>
          </label>
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium">{t.close}</button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'font' || activeDialog === 'paragraph') {
    const fonts = getAllFontOptions(customFonts);
    return (
      <ModalFrame title={activeDialog === 'font' ? t.fontDialog : t.paraDialog} onClose={onClose}>
        {activeDialog === 'font' ? (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span>{t.grpFont}</span>
              <select
                onChange={(e) => editor?.chain().focus().setFontFamily(e.target.value).run()}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                {fonts.map((f) => <option key={f.family} value={f.family}>{f.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.defaultSizeLabel}</span>
              <select
                onChange={(e) => editor?.chain().focus().setFontSize(e.target.value).run()}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                {FONT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.letterSpacing}</span>
              <select
                onChange={(e) => editor?.chain().focus().setMark('letterSpacing', {spacing: e.target.value}).run()}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="0em">Normal</option>
                <option value="0.04em">+0.04em</option>
                <option value="0.08em">+0.08em</option>
                <option value="0.14em">+0.14em</option>
              </select>
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span>{t.lineSpacing}</span>
              <select
                onChange={(e) => editor?.chain().focus().updateAttributes('paragraph', {paraLineHeight: e.target.value}).run()}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="1.0">1.0</option>
                <option value="1.15">1.15</option>
                <option value="1.5">1.5</option>
                <option value="1.8">1.8</option>
                <option value="2.0">2.0</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.paraBorder}</span>
              <select
                onChange={(e) => editor?.chain().focus().updateAttributes('paragraph', {paraBorder: e.target.value || null}).run()}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="">None</option>
                <option value="box">Box</option>
                <option value="bottom">Bottom Rule</option>
              </select>
            </label>
            <label className="flex items-center justify-between">
              <span>{t.paraShading}</span>
              <input
                type="color"
                defaultValue="#F4F7FC"
                onChange={(e) => editor?.chain().focus().updateAttributes('paragraph', {paraShading: e.target.value}).run()}
              />
            </label>
          </div>
        )}
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium">{t.close}</button>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'citation') {
    return (
      <ModalFrame title={t.insertCitation} onClose={onClose} wide>
        <div className="flex items-center justify-between gap-2">
          <span>{t.citationStyle}</span>
          <select
            value={doc.citationStyle}
            onChange={(e) => props.onSetCitationStyle(e.target.value as CitationStyle)}
            className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
          >
            <option value="APA">APA 7th</option>
            <option value="MLA">MLA 9th</option>
            <option value="Chicago">Chicago</option>
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5 p-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]">
          <input value={citAuthor} onChange={(e) => setCitAuthor(e.target.value)} placeholder={t.authorLabel} className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]" />
          <input value={citTitle} onChange={(e) => setCitTitle(e.target.value)} placeholder={t.styleTitle} className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]" />
          <input value={citYear} onChange={(e) => setCitYear(e.target.value)} placeholder="Year" className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]" />
          <input value={citPublisher} onChange={(e) => setCitPublisher(e.target.value)} placeholder="Publisher / Journal" className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]" />
          <select value={citType} onChange={(e) => setCitType(e.target.value as CitationSource['type'])} className="h-8 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]">
            <option value="book">Book</option>
            <option value="article">Article</option>
            <option value="website">Website</option>
            <option value="report">Report</option>
          </select>
          <button
            type="button"
            disabled={!citAuthor.trim() || !citTitle.trim()}
            onClick={() => {
              const src: CitationSource = {
                id: generateId('cit'),
                type: citType,
                author: citAuthor.trim(),
                title: citTitle.trim(),
                year: citYear.trim() || '2026',
                publisher: citPublisher.trim(),
              };
              props.onAddCitation(src);
              editor?.chain().focus().insertContent(` ${formatInlineCitation(src, doc.citationStyle)} `).run();
              setCitAuthor('');
              setCitTitle('');
              setCitPublisher('');
              onClose();
            }}
            className="inline-flex items-center justify-center gap-1 h-8 rounded bg-[#185ABD] text-white font-medium disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.insert}
          </button>
        </div>

        {doc.citations.length > 0 && (
          <div className="space-y-1.5">
            {doc.citations.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-2 rounded border border-[var(--qalam-border)]">
                <span>{c.author} ({c.year}) — {c.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    editor?.chain().focus().insertContent(` ${formatInlineCitation(c, doc.citationStyle)} `).run();
                    onClose();
                  }}
                  className="px-2 py-1 rounded bg-[var(--qalam-accent-soft)] text-[#185ABD]"
                >
                  {t.insert}
                </button>
              </div>
            ))}
          </div>
        )}
      </ModalFrame>
    );
  }

  if (activeDialog === 'wordCount') {
    const plain = extractPlainTextFromJson(doc.content);
    const stats = computeTextStats(plain, doc.content);
    const rows = [
      [t.pages, doc.pageCount],
      [t.words, stats.words],
      [settings.uiLanguage === 'ar' ? 'كلمات عربية' : 'Arabic words', stats.arabicWords],
      [settings.uiLanguage === 'ar' ? 'كلمات لاتينية' : 'Latin words', stats.latinWords],
      [t.chars, stats.characters],
      [settings.uiLanguage === 'ar' ? 'أحرف بدون مسافات' : 'Chars (no spaces)', stats.charactersNoSpaces],
      [t.paragraphs, stats.paragraphs],
      [settings.uiLanguage === 'ar' ? 'وقت القراءة التقريبي (دقيقة)' : 'Reading time (min)', stats.readingTimeMinutes],
      [t.sizeLabel, formatFileSize(doc.sizeBytes)],
    ];
    return (
      <ModalFrame title={t.wordCount} onClose={onClose}>
        <div className="divide-y divide-[var(--qalam-border)] border border-[var(--qalam-border)] rounded">
          {rows.map(([label, val]) => (
            <div key={String(label)} className="flex justify-between px-3 py-2">
              <span className="text-[var(--qalam-muted)]">{label}</span>
              <span className="font-semibold tabular-nums">{String(val)}</span>
            </div>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'compare') {
    const others = allDocs.filter((d) => d.id !== doc.id && !d.deletedAt);
    const targetDoc = others.find((d) => d.id === compareDocId) || others[0];
    const diff = targetDoc
      ? diffWords(extractPlainTextFromJson(targetDoc.content), extractPlainTextFromJson(doc.content))
      : [];
    const summary = summarizeDiff(diff);

    return (
      <ModalFrame title={t.compareDocs} onClose={onClose} wide>
        {others.length === 0 ? (
          <p className="text-[var(--qalam-muted)]">
            {settings.uiLanguage === 'ar'
              ? 'أنشئ مستنداً آخر أولاً للمقارنة بين المستندين.'
              : 'Create another document first to compare two documents.'}
          </p>
        ) : (
          <>
            <select
              value={targetDoc?.id || ''}
              onChange={(e) => setCompareDocId(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
            >
              {others.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
            </select>
            <div className="flex gap-4 text-[11px] tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">+ {summary.insertions}</span>
              <span className="text-red-700 dark:text-red-400 font-semibold">− {summary.deletions}</span>
              <span className="text-[var(--qalam-muted)]">= {summary.unchanged}</span>
            </div>
            <div className="p-4 rounded border border-[var(--qalam-border)] bg-white text-slate-900 max-h-72 overflow-y-auto whitespace-pre-wrap leading-relaxed" dir={doc.direction}>
              {diff.map((tok, i) => (
                <span
                  key={i}
                  className={
                    tok.type === 'insert'
                      ? 'bg-emerald-100 text-emerald-900 underline'
                      : tok.type === 'delete'
                        ? 'bg-red-100 text-red-900 line-through'
                        : ''
                  }
                >
                  {tok.value}
                </span>
              ))}
            </div>
          </>
        )}
      </ModalFrame>
    );
  }

  if (activeDialog === 'settings') {
    const fonts = getAllFontOptions(customFonts);
    return (
      <ModalFrame title={t.startSettings} onClose={onClose} wide>
        <div className="flex gap-1 border-b border-[var(--qalam-border)] pb-2">
          {(
            [
              {id: 'ui', label: t.settingsUi},
              {id: 'editing', label: t.settingsEditing},
              {id: 'fonts', label: t.settingsFonts},
              {id: 'storage', label: t.settingsStorage},
            ] as const
          ).map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setSettingsTab(tb.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                settingsTab === tb.id ? 'bg-[#185ABD] text-white' : 'hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {settingsTab === 'ui' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span>{t.languageLabel}</span>
              <select
                value={settings.uiLanguage}
                onChange={(e) => props.onUpdateSettings({uiLanguage: e.target.value as 'ar' | 'en'})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.themeLabel}</span>
              <select
                value={settings.theme}
                onChange={(e) => props.onUpdateSettings({theme: e.target.value as 'light' | 'dark'})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="light">{t.lightMode}</option>
                <option value="dark">{t.darkMode}</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.densityLabel}</span>
              <select
                value={settings.ribbonDensity}
                onChange={(e) => props.onUpdateSettings({ribbonDensity: e.target.value as 'normal' | 'compact'})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="normal">{t.densityNormal}</option>
                <option value="compact">{t.densityCompact}</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.rulerUnitLabel}</span>
              <select
                value={settings.rulerUnit}
                onChange={(e) => props.onUpdateSettings({rulerUnit: e.target.value as 'cm' | 'in'})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="cm">cm</option>
                <option value="in">in</option>
              </select>
            </label>
          </div>
        )}

        {settingsTab === 'editing' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span>{t.defaultFontLabel}</span>
              <select
                value={settings.defaultFontFamily}
                onChange={(e) => props.onUpdateSettings({defaultFontFamily: e.target.value})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                {fonts.map((f) => <option key={f.family} value={f.family}>{f.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.defaultSizeLabel}</span>
              <select
                value={settings.defaultFontSize}
                onChange={(e) => props.onUpdateSettings({defaultFontSize: e.target.value})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                {FONT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.defaultDirLabel}</span>
              <select
                value={settings.defaultDirection}
                onChange={(e) => props.onUpdateSettings({defaultDirection: e.target.value as 'rtl' | 'ltr'})}
                className="w-full h-9 px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              >
                <option value="rtl">RTL</option>
                <option value="ltr">LTR</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>{t.authorLabel}</span>
              <input
                type="text"
                value={settings.authorName}
                onChange={(e) => props.onUpdateSettings({authorName: e.target.value})}
                className="w-full h-9 px-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
              />
            </label>
            <label className="flex items-center gap-2 col-span-full">
              <input
                type="checkbox"
                checked={settings.autoSaveEnabled}
                onChange={(e) => props.onUpdateSettings({autoSaveEnabled: e.target.checked})}
              />
              <span>{t.autoSaveLabel}</span>
            </label>
          </div>
        )}

        {settingsTab === 'fonts' && (
          <div className="space-y-3">
            <input
              ref={fontFileRef}
              type="file"
              accept=".ttf,.otf,.woff2"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) props.onUploadCustomFont(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fontFileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#185ABD] text-white font-medium"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.uploadFontLabel}
            </button>
            <div className="divide-y divide-[var(--qalam-border)] border border-[var(--qalam-border)] rounded">
              {customFonts.length === 0 ? (
                <div className="p-4 text-[var(--qalam-muted)] text-center">
                  {settings.uiLanguage === 'ar' ? 'لم تُحمّل خطوط إضافية بعد.' : 'No custom fonts loaded yet.'}
                </div>
              ) : (
                customFonts.map((f) => (
                  <div key={f.id} className="flex items-center justify-between px-3 py-2">
                    <span style={{fontFamily: f.family}}>{f.family} ({f.format.toUpperCase()})</span>
                    <button type="button" onClick={() => props.onDeleteCustomFont(f.id)} className="text-red-600 p-1">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {settingsTab === 'storage' && (
          <div className="space-y-3">
            <p className="text-[var(--qalam-muted)] leading-relaxed">{t.privacyNote}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(settings, null, 2)], {type: 'application/json'});
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'qalam-settings.json';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--qalam-border)]"
              >
                <Download className="w-3.5 h-3.5" />
                {t.exportSettings}
              </button>
              <input
                ref={settingsImportRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    try {
                      const parsed = JSON.parse(await f.text()) as Partial<AppSettings>;
                      props.onUpdateSettings(parsed);
                    } catch {
                      // ignore malformed
                    }
                  }
                }}
              />
              <button
                type="button"
                onClick={() => settingsImportRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--qalam-border)]"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.importSettings}
              </button>
              <button
                type="button"
                onClick={() => {
                  props.onClearAllDocs();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.clearAllData}
              </button>
            </div>
          </div>
        )}
      </ModalFrame>
    );
  }

  if (activeDialog === 'shortcuts') {
    const list = [
      ['Ctrl + N', t.blankDocument],
      ['Ctrl + S', t.save],
      ['Ctrl + P', t.filePrint],
      ['Ctrl + Z / Y', `${t.undo} / ${t.redo}`],
      ['Ctrl + B / I / U', `${t.bold} / ${t.italic} / ${t.underline}`],
      ['Ctrl + F / H', `${t.find} / ${t.replace}`],
      ['Ctrl + K', t.link],
    ];
    return (
      <ModalFrame title={t.shortcutsTitle} onClose={onClose}>
        <div className="divide-y divide-[var(--qalam-border)] border border-[var(--qalam-border)] rounded">
          {list.map(([k, v]) => (
            <div key={k} className="flex justify-between px-3 py-2">
              <kbd className="font-mono text-[11px] bg-[var(--qalam-surface-subtle)] px-1.5 py-0.5 rounded border border-[var(--qalam-border)]">{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'importReport' && importReport) {
    return (
      <ModalFrame title={`Import Report — ${importReport.fileName}`} onClose={onClose}>
        <div className="space-y-3">
          <div className="text-[var(--qalam-muted)] tabular-nums">
            {importReport.format.toUpperCase()} · {formatFileSize(importReport.originalSizeBytes)}
          </div>
          {importReport.preservedFeatures.length > 0 && (
            <div>
              <div className="font-semibold text-emerald-700 mb-1">Preserved</div>
              <ul className="list-disc ps-5 space-y-0.5">{importReport.preservedFeatures.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {importReport.unsupportedFeatures.length > 0 && (
            <div>
              <div className="font-semibold text-amber-700 mb-1">Unsupported / Simplified</div>
              <ul className="list-disc ps-5 space-y-0.5">{importReport.unsupportedFeatures.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {importReport.warnings.length > 0 && (
            <div>
              <div className="font-semibold text-red-700 mb-1">Warnings</div>
              <ul className="list-disc ps-5 space-y-0.5">{importReport.warnings.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#185ABD] text-white font-medium">{t.ok}</button>
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (activeDialog === 'help') {
    return (
      <ModalFrame title={t.aboutTitle} onClose={onClose}>
        <div className="space-y-3 leading-relaxed">
          <div className="text-base font-bold text-[#185ABD]">{t.appName} — {t.appTagline}</div>
          <p>{t.privacyNote}</p>
          <p className="text-[var(--qalam-muted)]">
            {settings.uiLanguage === 'ar'
              ? 'مبني باستخدام React 19 وTypeScript وTiptap/ProseMirror وdocx (OOXML) وmammoth وJSZip وKaTeX وIndexedDB.'
              : 'Built with React 19, TypeScript, Tiptap/ProseMirror, docx (OOXML), mammoth, JSZip, KaTeX, and IndexedDB.'}
          </p>
        </div>
      </ModalFrame>
    );
  }

  return null;
}
