import {useState} from 'react';
import type {Editor} from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BarChart3,
  Bold,
  Bookmark,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clipboard,
  ClipboardPaste,
  Columns3,
  Copy,
  Eraser,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FlipHorizontal,
  FlipVertical,
  GitCompare,
  Grid,
  HelpCircle,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Keyboard,
  Link2,
  List,
  ListOrdered,
  Mail,
  Maximize,
  MessageSquare,
  MessageSquarePlus,
  Minimize2,
  PaintBucket,
  Paintbrush,
  Palette,
  PenLine,
  Pilcrow,
  Quote,
  RotateCcw,
  RotateCw,
  Ruler,
  Scissors,
  Search,
  SeparatorHorizontal,
  Shapes,
  SidebarOpen,
  Sigma,
  SpellCheck,
  Square,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  TextCursorInput,
  Underline,
  Undo2,
  CheckCheck,
  XCircle,
  ArrowRightLeft,
} from 'lucide-react';
import type {
  AppSettings,
  CustomFontAsset,
  DocumentRecord,
  PageViewLayout,
  RibbonTabId,
  ViewMode,
} from '../document-model/types';
import {FONT_SIZES, getAllFontOptions} from '../utils/fonts';
import {MARGIN_PRESETS_MM, PAGE_SIZES_MM} from '../utils/pagination';
import {getTranslations} from '../localization/i18n';

interface RibbonProps {
  editor: Editor | null;
  doc: DocumentRecord;
  settings: AppSettings;
  customFonts: CustomFontAsset[];
  activeTab: RibbonTabId;
  collapsed: boolean;
  viewMode: ViewMode;
  pageLayout: PageViewLayout;
  formatPainterActive: boolean;
  onSelectTab: (tab: RibbonTabId) => void;
  onToggleCollapse: () => void;
  onOpenFileBackstage: () => void;
  onUpdatePageSettings: (patch: Partial<DocumentRecord['pageSettings']>) => void;
  onUpdateDocDirection: (dir: 'rtl' | 'ltr') => void;
  onUpdateDocMetadata: (patch: Partial<DocumentRecord['metadata']>) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onChangeView: (mode: ViewMode) => void;
  onChangePageLayout: (layout: PageViewLayout) => void;
  onChangeZoom: (zoom: number) => void;
  onToggleFormatPainter: () => void;
  onOpenDialog: (dialog: string) => void;
  onTogglePanel: (panel: 'nav' | 'review' | 'mailings') => void;
  onToggleFocus: () => void;
  onToggleFullscreen: () => void;
  onAddComment: () => void;
  onAcceptAllChanges: () => void;
  onRejectAllChanges: () => void;
  onInsertDate: () => void;
  onInsertSignature: () => void;
  onInsertCoverPage: () => void;
  onInsertPageBreak: (kind: 'page' | 'section') => void;
  onInsertToc: () => void;
  onInsertBibliography: () => void;
  onInsertCaption: (kind: 'figure' | 'table') => void;
  onInsertFootnote: (kind: 'footnote' | 'endnote') => void;
  onInsertMergeField: (field: string) => void;
  onPastePlain: () => void;
  onChangeCase: (mode: 'upper' | 'lower' | 'title') => void;
  onArabicTransform: (mode: 'stripTashkeel' | 'toHindi' | 'toLatin') => void;
}

function RibbonGroup({label, children}: {label: string; children: React.ReactNode}) {
  return (
    <div className="flex flex-col justify-between h-full px-2.5 border-e border-[var(--qalam-border)] shrink-0">
      <div className="flex items-center gap-1 flex-1">{children}</div>
      <div className="text-[10px] text-[var(--qalam-muted)] text-center leading-tight pb-0.5 whitespace-nowrap">
        {label}
      </div>
    </div>
  );
}

function BigBtn({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  testId,
}: {
  icon: React.ComponentType<{className?: string}>;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`flex flex-col items-center justify-center gap-0.5 min-w-[50px] px-2 py-1 rounded text-[11px] leading-tight transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
        active
          ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)] font-medium'
          : 'text-[var(--qalam-text)] hover:bg-black/5 dark:hover:bg-white/10'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}

function IconBtn({
  icon: Icon,
  title,
  onClick,
  active,
  disabled,
  testId,
}: {
  icon: React.ComponentType<{className?: string}>;
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      data-testid={testId}
      className={`p-1.5 rounded transition-colors shrink-0 disabled:opacity-35 ${
        active
          ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]'
          : 'text-[var(--qalam-text)] hover:bg-black/5 dark:hover:bg-white/10'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

export function Ribbon(props: RibbonProps) {
  const {
    editor,
    doc,
    settings,
    customFonts,
    activeTab,
    collapsed,
    viewMode,
    pageLayout,
    formatPainterActive,
    onSelectTab,
    onToggleCollapse,
    onOpenFileBackstage,
  } = props;

  const t = getTranslations(settings.uiLanguage);
  const [fontColor, setFontColor] = useState('#1E232A');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');
  const [tableGridHover, setTableGridHover] = useState<{r: number; c: number} | null>(null);
  const [showTablePicker, setShowTablePicker] = useState(false);

  const inTable = Boolean(editor?.isActive('table'));
  const inImage = Boolean(editor?.isActive('image'));
  const inShape = Boolean(editor?.isActive('shape'));
  const fonts = getAllFontOptions(customFonts);
  const readOnly = doc.metadata.readOnly;

  const mainTabs: Array<{id: RibbonTabId; label: string; isFile?: boolean}> = [
    {id: 'file', label: t.tabFile, isFile: true},
    {id: 'home', label: t.tabHome},
    {id: 'insert', label: t.tabInsert},
    {id: 'layout', label: t.tabLayout},
    {id: 'references', label: t.tabReferences},
    {id: 'mailings', label: t.tabMailings},
    {id: 'review', label: t.tabReview},
    {id: 'view', label: t.tabView},
    {id: 'help', label: t.tabHelp},
  ];

  const contextualTabs: Array<{id: RibbonTabId; label: string}> = [];
  if (inTable) contextualTabs.push({id: 'table', label: t.tabTable});
  if (inImage) contextualTabs.push({id: 'picture', label: t.tabPicture});
  if (inShape) contextualTabs.push({id: 'shape', label: t.tabShape});

  const currentFont = (editor?.getAttributes('textStyle')?.fontFamily as string) || settings.defaultFontFamily;
  const currentSize = (editor?.getAttributes('textStyle')?.fontSize as string) || settings.defaultFontSize;

  const ribbonHeight = settings.ribbonDensity === 'compact' ? 'h-[86px]' : 'h-[102px]';

  const applyParaAttr = (attrs: Record<string, unknown>) => {
    if (!editor) return;
    if (editor.isActive('heading')) {
      editor.chain().focus().updateAttributes('heading', attrs).run();
    } else if (editor.isActive('blockquote')) {
      editor.chain().focus().updateAttributes('blockquote', attrs).run();
    } else {
      editor.chain().focus().updateAttributes('paragraph', attrs).run();
    }
  };

  const adjustIndent = (delta: number) => {
    if (!editor) return;
    const nodeType = editor.isActive('heading') ? 'heading' : 'paragraph';
    const curr = Number(editor.getAttributes(nodeType)?.indent || 0);
    applyParaAttr({indent: Math.max(0, Math.min(8, curr + delta))});
  };

  return (
    <div className="no-print w-full max-w-full overflow-hidden bg-[var(--qalam-surface-subtle)] border-b border-[var(--qalam-border)] shrink-0 select-none">
      {/* Ribbon Tab Bar */}
      <div className="flex items-center justify-between gap-2 px-2 h-8 min-w-0 border-b border-[var(--qalam-border)] overflow-x-auto qalam-scroll">
        <div className="flex items-center gap-0.5 shrink-0" role="tablist">
          {mainTabs.map((tab) =>
            tab.isFile ? (
              <button
                key={tab.id}
                type="button"
                onClick={onOpenFileBackstage}
                className="px-3.5 py-1 text-xs font-semibold rounded-t bg-[#185ABD] text-white hover:bg-[#134A9E] transition-colors whitespace-nowrap shrink-0 me-1"
                data-testid="ribbon-tab-file"
              >
                {tab.label}
              </button>
            ) : (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => {
                  if (collapsed) onToggleCollapse();
                  onSelectTab(tab.id);
                }}
                data-testid={`ribbon-tab-${tab.id}`}
                className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === tab.id
                    ? 'border-[#185ABD] dark:border-[#4A8FE7] text-[#185ABD] dark:text-[#4A8FE7] font-semibold bg-[var(--qalam-surface)]'
                    : 'border-transparent text-[var(--qalam-text)] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            )
          )}

          {contextualTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => {
                if (collapsed) onToggleCollapse();
                onSelectTab(tab.id);
              }}
              className={`px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ms-1 ${
                activeTab === tab.id
                  ? 'border-amber-600 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                  : 'border-transparent text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? t.expandRibbon : t.collapseRibbon}
          aria-label={collapsed ? t.expandRibbon : t.collapseRibbon}
          className="p-1 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded shrink-0"
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Ribbon Content Surface */}
      {!collapsed && (
        <div
          className={`${ribbonHeight} bg-[var(--qalam-surface)] flex items-stretch px-1.5 py-1 overflow-x-auto overflow-y-hidden qalam-scroll`}
        >
          {/* HOME TAB */}
          {activeTab === 'home' && (
            <>
              <RibbonGroup label={t.grpClipboard}>
                <BigBtn
                  icon={ClipboardPaste}
                  label={t.paste}
                  disabled={readOnly}
                  onClick={async () => {
                    try {
                      const txt = await navigator.clipboard.readText();
                      if (txt && editor) editor.chain().focus().insertContent(txt).run();
                    } catch {
                      document.execCommand('paste');
                    }
                  }}
                />
                <div className="flex flex-col gap-0 justify-center">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => document.execCommand('cut')}
                    className="flex items-center gap-1 px-1.5 py-[1px] text-[10.5px] leading-tight rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Scissors className="w-3 h-3" />
                    <span>{t.cut}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => document.execCommand('copy')}
                    className="flex items-center gap-1 px-1.5 py-[1px] text-[10.5px] leading-tight rounded hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{t.copy}</span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={props.onToggleFormatPainter}
                    className={`flex items-center gap-1 px-1.5 py-[1px] text-[10.5px] leading-tight rounded whitespace-nowrap ${
                      formatPainterActive
                        ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)] font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <Paintbrush className="w-3 h-3" />
                    <span>{t.formatPainter}</span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={props.onPastePlain}
                    title={t.pastePlain}
                    className="flex items-center gap-1 px-1.5 py-[1px] text-[10.5px] leading-tight rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Clipboard className="w-3 h-3" />
                    <span>{t.pastePlain}</span>
                  </button>
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpFont}>
                <div className="flex flex-col gap-1 justify-center">
                  <div className="flex items-center gap-1">
                    <select
                      aria-label={t.grpFont}
                      disabled={readOnly || !editor}
                      value={currentFont.replace(/['"]/g, '')}
                      onChange={(e) => editor?.chain().focus().setFontFamily(e.target.value).run()}
                      className="h-6 w-44 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] text-[var(--qalam-text)]"
                    >
                      {fonts.map((f) => (
                        <option key={f.family} value={f.family}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={t.defaultSizeLabel}
                      disabled={readOnly || !editor}
                      value={currentSize}
                      onChange={(e) => editor?.chain().focus().setFontSize(e.target.value).run()}
                      className="h-6 w-16 text-xs px-1 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] text-[var(--qalam-text)] tabular-nums"
                    >
                      {FONT_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz.replace('pt', '')}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={t.changeCase}
                      disabled={readOnly || !editor}
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          props.onChangeCase(e.target.value as 'upper' | 'lower' | 'title');
                          e.target.value = '';
                        }
                      }}
                      className="h-6 w-14 text-[11px] px-1 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] text-[var(--qalam-text)]"
                    >
                      <option value="">Aa</option>
                      <option value="upper">AA</option>
                      <option value="lower">aa</option>
                      <option value="title">Ab</option>
                    </select>
                    <IconBtn
                      icon={Eraser}
                      title={t.clearFormatting}
                      disabled={readOnly || !editor}
                      onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
                    />
                  </div>
                  <div className="flex items-center gap-0.5">
                    <IconBtn
                      icon={Bold}
                      title={`${t.bold} (Ctrl+B)`}
                      active={editor?.isActive('bold')}
                      disabled={readOnly}
                      testId="btn-bold"
                      onClick={() => editor?.chain().focus().toggleBold().run()}
                    />
                    <IconBtn
                      icon={Italic}
                      title={`${t.italic} (Ctrl+I)`}
                      active={editor?.isActive('italic')}
                      disabled={readOnly}
                      testId="btn-italic"
                      onClick={() => editor?.chain().focus().toggleItalic().run()}
                    />
                    <IconBtn
                      icon={Underline}
                      title={`${t.underline} (Ctrl+U)`}
                      active={editor?.isActive('underline')}
                      disabled={readOnly}
                      testId="btn-underline"
                      onClick={() => editor?.chain().focus().toggleUnderline().run()}
                    />
                    <button
                      type="button"
                      disabled={readOnly}
                      title={t.doubleUnderline}
                      onClick={() => editor?.chain().focus().toggleMark('doubleUnderline').run()}
                      className={`px-1.5 py-0.5 text-[11px] font-semibold rounded underline decoration-double ${
                        editor?.isActive('doubleUnderline')
                          ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]'
                          : 'hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      U
                    </button>
                    <IconBtn
                      icon={Strikethrough}
                      title={t.strikethrough}
                      active={editor?.isActive('strike')}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().toggleStrike().run()}
                    />
                    <IconBtn
                      icon={Subscript}
                      title={t.subscript}
                      active={editor?.isActive('subscript')}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().toggleSubscript().run()}
                    />
                    <IconBtn
                      icon={Superscript}
                      title={t.superscript}
                      active={editor?.isActive('superscript')}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().toggleSuperscript().run()}
                    />
                    <div className="h-4 w-px bg-[var(--qalam-border)] mx-0.5" />
                    <label
                      className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title={t.fontColor}
                    >
                      <span
                        className="text-xs font-bold leading-none text-[var(--qalam-text)]"
                        style={{borderBottom: `2.5px solid ${fontColor === '#1E232A' && settings.theme === 'dark' ? '#EDF0F5' : fontColor}`}}
                      >
                        A
                      </span>
                      <input
                        type="color"
                        value={fontColor}
                        disabled={readOnly}
                        onChange={(e) => {
                          setFontColor(e.target.value);
                          editor?.chain().focus().setColor(e.target.value).run();
                        }}
                        className="sr-only"
                      />
                    </label>
                    <label
                      className="inline-flex items-center gap-0.5 p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title={t.highlight}
                    >
                      <Highlighter className="w-3.5 h-3.5" style={{color: highlightColor === '#FEF08A' ? '#ca8a04' : highlightColor}} />
                      <input
                        type="color"
                        value={highlightColor}
                        disabled={readOnly}
                        onChange={(e) => {
                          setHighlightColor(e.target.value);
                          editor?.chain().focus().toggleHighlight({color: e.target.value}).run();
                        }}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => props.onOpenDialog('font')}
                      className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--qalam-border)] text-[var(--qalam-muted)] hover:text-[var(--qalam-text)]"
                      title={t.fontDialog}
                    >
                      ⋯
                    </button>
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpParagraph}>
                <div className="flex flex-col gap-1 justify-center">
                  <div className="flex items-center gap-0.5">
                    <IconBtn
                      icon={List}
                      title={t.bulletList}
                      active={editor?.isActive('bulletList')}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().toggleBulletList().run()}
                    />
                    <IconBtn
                      icon={ListOrdered}
                      title={t.numberedList}
                      active={editor?.isActive('orderedList')}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                    />
                    <div className="h-4 w-px bg-[var(--qalam-border)] mx-0.5" />
                    <IconBtn icon={IndentDecrease} title={t.decreaseIndent} disabled={readOnly} onClick={() => adjustIndent(-1)} />
                    <IconBtn icon={IndentIncrease} title={t.increaseIndent} disabled={readOnly} onClick={() => adjustIndent(1)} />
                    <div className="h-4 w-px bg-[var(--qalam-border)] mx-0.5" />
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        applyParaAttr({dir: 'rtl'});
                        editor?.chain().focus().setTextAlign('right').run();
                      }}
                      title={t.dirRtl}
                      className="px-1.5 py-0.5 text-[10px] font-bold rounded hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      RTL
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        applyParaAttr({dir: 'ltr'});
                        editor?.chain().focus().setTextAlign('left').run();
                      }}
                      title={t.dirLtr}
                      className="px-1.5 py-0.5 text-[10px] font-bold rounded hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      LTR
                    </button>
                    <IconBtn
                      icon={Pilcrow}
                      title={t.showMarks}
                      active={settings.showFormattingMarks}
                      onClick={() => props.onUpdateSettings({showFormattingMarks: !settings.showFormattingMarks})}
                    />
                  </div>
                  <div className="flex items-center gap-0.5">
                    <IconBtn
                      icon={AlignRight}
                      title={t.alignRight}
                      active={editor?.isActive({textAlign: 'right'})}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                    />
                    <IconBtn
                      icon={AlignCenter}
                      title={t.alignCenter}
                      active={editor?.isActive({textAlign: 'center'})}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                    />
                    <IconBtn
                      icon={AlignLeft}
                      title={t.alignLeft}
                      active={editor?.isActive({textAlign: 'left'})}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                    />
                    <IconBtn
                      icon={AlignJustify}
                      title={t.alignJustify}
                      active={editor?.isActive({textAlign: 'justify'})}
                      disabled={readOnly}
                      onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
                    />
                    <select
                      aria-label={t.lineSpacing}
                      disabled={readOnly}
                      defaultValue="1.6"
                      onChange={(e) => applyParaAttr({paraLineHeight: e.target.value})}
                      className="h-6 w-14 text-[11px] px-1 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] tabular-nums"
                    >
                      <option value="1.0">1.0</option>
                      <option value="1.15">1.15</option>
                      <option value="1.5">1.5</option>
                      <option value="1.6">1.6</option>
                      <option value="2.0">2.0</option>
                      <option value="2.5">2.5</option>
                    </select>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => props.onOpenDialog('paragraph')}
                      className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--qalam-border)] text-[var(--qalam-muted)] hover:text-[var(--qalam-text)]"
                      title={t.paraDialog}
                    >
                      ⋯
                    </button>
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpStyles}>
                <div className="flex items-center gap-1">
                  {[
                    {id: 'p', label: t.styleNormal, cls: 'text-xs font-normal text-[var(--qalam-text)]', action: () => editor?.chain().focus().setParagraph().run()},
                    {id: 'h1', label: t.styleH1, cls: 'text-xs font-bold text-[#123e7a] dark:text-sky-300', action: () => editor?.chain().focus().toggleHeading({level: 1}).run()},
                    {id: 'h2', label: t.styleH2, cls: 'text-xs font-semibold text-[#185ABD] dark:text-blue-300', action: () => editor?.chain().focus().toggleHeading({level: 2}).run()},
                    {id: 'h3', label: t.styleH3, cls: 'text-xs font-semibold text-slate-700 dark:text-slate-200', action: () => editor?.chain().focus().toggleHeading({level: 3}).run()},
                    {id: 'q', label: t.styleQuote, cls: 'text-xs italic text-slate-600 dark:text-slate-300', action: () => editor?.chain().focus().toggleBlockquote().run()},
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      disabled={readOnly}
                      onClick={st.action}
                      className={`h-11 min-w-[60px] px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] hover:bg-[var(--qalam-accent-soft)] transition-colors whitespace-nowrap shrink-0 ${st.cls}`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpEditing}>
                <BigBtn icon={Search} label={t.find} onClick={() => props.onTogglePanel('nav')} />
                <BigBtn icon={TextCursorInput} label={t.selectAll} onClick={() => editor?.chain().focus().selectAll().run()} />
              </RibbonGroup>
            </>
          )}

          {/* INSERT TAB */}
          {activeTab === 'insert' && (
            <>
              <RibbonGroup label={t.grpPages}>
                <BigBtn icon={BookOpen} label={t.coverPage} disabled={readOnly} onClick={props.onInsertCoverPage} />
                <BigBtn icon={FilePlus} label={t.blankPage} disabled={readOnly} onClick={() => props.onInsertPageBreak('page')} />
                <BigBtn icon={SeparatorHorizontal} label={t.pageBreak} disabled={readOnly} onClick={() => props.onInsertPageBreak('page')} />
              </RibbonGroup>

              <RibbonGroup label={t.grpTables}>
                <div className="relative">
                  <BigBtn
                    icon={Table2}
                    label={t.table}
                    disabled={readOnly}
                    testId="btn-insert-table"
                    onClick={() => setShowTablePicker((v) => !v)}
                  />
                  {showTablePicker && (
                    <div className="fixed mt-1 p-3 bg-[var(--qalam-surface)] border border-[var(--qalam-border)] rounded-md shadow-xl z-50">
                      <div className="text-[11px] font-medium text-[var(--qalam-text)] mb-2 tabular-nums">
                        {tableGridHover ? `${tableGridHover.r} × ${tableGridHover.c}` : t.table}
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {Array.from({length: 36}).map((_, idx) => {
                          const r = Math.floor(idx / 6) + 1;
                          const c = (idx % 6) + 1;
                          const lit = tableGridHover && r <= tableGridHover.r && c <= tableGridHover.c;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onMouseEnter={() => setTableGridHover({r, c})}
                              onClick={() => {
                                editor?.chain().focus().insertTable({rows: r, cols: c, withHeaderRow: true}).run();
                                setShowTablePicker(false);
                              }}
                              className={`w-5 h-5 border rounded-sm ${
                                lit ? 'bg-[#185ABD]/25 border-[#185ABD]' : 'bg-[var(--qalam-surface-subtle)] border-[var(--qalam-border)]'
                              }`}
                              aria-label={`${r} by ${c} table`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpMedia}>
                <BigBtn icon={ImageIcon} label={t.picture} disabled={readOnly} onClick={() => props.onOpenDialog('image')} />
                <BigBtn icon={Shapes} label={t.shape} disabled={readOnly} onClick={() => props.onOpenDialog('shape')} />
                <BigBtn icon={BarChart3} label={t.chart} disabled={readOnly} onClick={() => props.onOpenDialog('chart')} />
              </RibbonGroup>

              <RibbonGroup label={t.grpLinks}>
                <BigBtn icon={Link2} label={t.link} disabled={readOnly} onClick={() => props.onOpenDialog('link')} />
                <BigBtn icon={Bookmark} label={t.bookmark} disabled={readOnly} onClick={() => props.onOpenDialog('bookmark')} />
              </RibbonGroup>

              <RibbonGroup label={t.grpHeaderFooter}>
                <BigBtn icon={FileText} label={t.header} disabled={readOnly} onClick={() => props.onOpenDialog('pageSetup')} />
                <BigBtn icon={FileText} label={t.footer} disabled={readOnly} onClick={() => props.onOpenDialog('pageSetup')} />
                <BigBtn
                  icon={PenLine}
                  label={t.pageNumber}
                  disabled={readOnly}
                  onClick={() => props.onUpdatePageSettings({showPageNumbers: !doc.pageSettings.showPageNumbers})}
                  active={doc.pageSettings.showPageNumbers}
                />
              </RibbonGroup>

              <RibbonGroup label={t.grpText}>
                <BigBtn
                  icon={Square}
                  label={t.textBox}
                  disabled={readOnly}
                  onClick={() => editor?.chain().focus().insertContent({type: 'textBox'}).run()}
                />
                <BigBtn icon={Calendar} label={t.dateTime} disabled={readOnly} onClick={props.onInsertDate} />
                <BigBtn icon={PenLine} label={t.signatureLine} disabled={readOnly} onClick={props.onInsertSignature} />
              </RibbonGroup>

              <RibbonGroup label={t.grpSymbols}>
                <BigBtn
                  icon={Sigma}
                  label={t.equation}
                  disabled={readOnly}
                  testId="btn-insert-equation"
                  onClick={() =>
                    editor
                      ?.chain()
                      .focus()
                      .insertContent({type: 'equation', attrs: {latex: '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', displayMode: true}})
                      .run()
                  }
                />
                <BigBtn icon={Palette} label={t.symbol} disabled={readOnly} onClick={() => props.onOpenDialog('symbol')} />
              </RibbonGroup>
            </>
          )}

          {/* LAYOUT TAB */}
          {activeTab === 'layout' && (
            <>
              <RibbonGroup label={t.grpPageSetup}>
                <div className="flex flex-col gap-1 justify-center">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--qalam-muted)]">{t.margins}</span>
                    <select
                      aria-label={t.margins}
                      value={doc.pageSettings.marginPreset}
                      onChange={(e) => {
                        const preset = e.target.value as keyof typeof MARGIN_PRESETS_MM;
                        if (preset in MARGIN_PRESETS_MM) {
                          props.onUpdatePageSettings({marginPreset: preset, margins: {...MARGIN_PRESETS_MM[preset]}});
                        }
                      }}
                      className="h-6 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                    >
                      <option value="normal">{t.marginNormal}</option>
                      <option value="narrow">{t.marginNarrow}</option>
                      <option value="moderate">{t.marginModerate}</option>
                      <option value="wide">{t.marginWide}</option>
                      <option value="mirrored">{t.marginMirrored}</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--qalam-muted)]">{t.pageSize}</span>
                    <select
                      aria-label={t.pageSize}
                      value={doc.pageSettings.size}
                      onChange={(e) => props.onUpdatePageSettings({size: e.target.value as DocumentRecord['pageSettings']['size']})}
                      className="h-6 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                    >
                      {Object.entries(PAGE_SIZES_MM).map(([key, val]) => (
                        <option key={key} value={key}>
                          {val.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <BigBtn
                  icon={RotateCw}
                  label={doc.pageSettings.orientation === 'portrait' ? t.portrait : t.landscape}
                  onClick={() =>
                    props.onUpdatePageSettings({
                      orientation: doc.pageSettings.orientation === 'portrait' ? 'landscape' : 'portrait',
                    })
                  }
                />
                <div className="flex flex-col gap-1 justify-center">
                  <div className="flex items-center gap-1.5">
                    <Columns3 className="w-3.5 h-3.5 text-[var(--qalam-muted)]" />
                    <select
                      aria-label={t.columns}
                      value={doc.pageSettings.columns}
                      onChange={(e) => props.onUpdatePageSettings({columns: Number(e.target.value) as 1 | 2 | 3})}
                      className="h-6 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                    >
                      <option value={1}>{t.col1}</option>
                      <option value={2}>{t.col2}</option>
                      <option value={3}>{t.col3}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onOpenDialog('pageSetup')}
                    className="text-[11px] px-2 py-0.5 rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    {t.customMargins}
                  </button>
                </div>
              </RibbonGroup>

              <RibbonGroup label={t.grpBreaks}>
                <BigBtn icon={SeparatorHorizontal} label={t.pageBreak} disabled={readOnly} onClick={() => props.onInsertPageBreak('page')} />
                <BigBtn icon={FilePlus} label={t.sectionBreak} disabled={readOnly} onClick={() => props.onInsertPageBreak('section')} />
              </RibbonGroup>

              <RibbonGroup label={t.grpPageBackground}>
                <label className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer text-[11px]">
                  <PaintBucket className="w-4 h-4" />
                  <span>{t.pageColor}</span>
                  <input
                    type="color"
                    value={doc.pageSettings.pageColor || '#FFFFFF'}
                    onChange={(e) => props.onUpdatePageSettings({pageColor: e.target.value})}
                    className="sr-only"
                  />
                </label>
                <div className="flex flex-col gap-1 justify-center">
                  <select
                    aria-label={t.pageBorders}
                    value={doc.pageSettings.pageBorder}
                    onChange={(e) =>
                      props.onUpdatePageSettings({pageBorder: e.target.value as DocumentRecord['pageSettings']['pageBorder']})
                    }
                    className="h-6 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                  >
                    <option value="none">— {t.pageBorders} —</option>
                    <option value="thin">Thin</option>
                    <option value="double">Double</option>
                    <option value="accent">Accent</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => props.onUpdateDocDirection(doc.direction === 'rtl' ? 'ltr' : 'rtl')}
                    className="inline-flex items-center justify-center gap-1 text-[11px] px-2 py-0.5 rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                    <span>{doc.direction.toUpperCase()}</span>
                  </button>
                </div>
              </RibbonGroup>
            </>
          )}

          {/* REFERENCES TAB */}
          {activeTab === 'references' && (
            <>
              <RibbonGroup label={t.grpToc}>
                <BigBtn icon={BookOpen} label={t.insertToc} disabled={readOnly} testId="btn-insert-toc" onClick={props.onInsertToc} />
              </RibbonGroup>
              <RibbonGroup label={t.grpFootnotes}>
                <BigBtn icon={Quote} label={t.insertFootnote} disabled={readOnly} onClick={() => props.onInsertFootnote('footnote')} />
                <BigBtn icon={FileText} label={t.insertEndnote} disabled={readOnly} onClick={() => props.onInsertFootnote('endnote')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpCitations}>
                <BigBtn icon={Bookmark} label={t.insertCitation} disabled={readOnly} onClick={() => props.onOpenDialog('citation')} />
                <BigBtn icon={FileText} label={t.bibliography} disabled={readOnly} onClick={props.onInsertBibliography} />
              </RibbonGroup>
              <RibbonGroup label={t.grpCaptions}>
                <BigBtn icon={ImageIcon} label={t.listOfFigures} disabled={readOnly} onClick={() => props.onInsertCaption('figure')} />
                <BigBtn icon={Table2} label={t.listOfTables} disabled={readOnly} onClick={() => props.onInsertCaption('table')} />
              </RibbonGroup>
            </>
          )}

          {/* MAILINGS TAB */}
          {activeTab === 'mailings' && (
            <>
              <RibbonGroup label={t.grpMailStart}>
                <BigBtn icon={Mail} label={t.manageRecipients} onClick={() => props.onTogglePanel('mailings')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpMailFields}>
                <div className="flex items-center gap-1 flex-wrap max-w-[360px]">
                  {doc.mailMerge.fields.slice(0, 5).map((f) => (
                    <button
                      key={f}
                      type="button"
                      disabled={readOnly}
                      onClick={() => props.onInsertMergeField(f)}
                      className="px-2 py-1 text-xs rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#185ABD] dark:text-[#64A1EE] hover:bg-blue-100 whitespace-nowrap"
                    >
                      «{f}»
                    </button>
                  ))}
                </div>
              </RibbonGroup>
              <RibbonGroup label={t.grpMailFinish}>
                <BigBtn icon={FileSpreadsheet} label={t.importCsv} onClick={() => props.onTogglePanel('mailings')} />
              </RibbonGroup>
            </>
          )}

          {/* REVIEW TAB */}
          {activeTab === 'review' && (
            <>
              <RibbonGroup label={t.grpProofing}>
                <BigBtn icon={SpellCheck} label={t.spellCheck} onClick={() => props.onTogglePanel('review')} />
                <BigBtn icon={FileText} label={t.wordCount} onClick={() => props.onOpenDialog('wordCount')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpComments}>
                <BigBtn icon={MessageSquarePlus} label={t.newComment} onClick={props.onAddComment} testId="btn-new-comment" />
                <BigBtn icon={MessageSquare} label={t.showComments} onClick={() => props.onTogglePanel('review')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpTracking}>
                <BigBtn
                  icon={PenLine}
                  label={t.trackChanges}
                  active={doc.metadata.trackChangesEnabled}
                  testId="btn-track-changes"
                  onClick={() => props.onUpdateDocMetadata({trackChangesEnabled: !doc.metadata.trackChangesEnabled})}
                />
              </RibbonGroup>
              <RibbonGroup label={t.grpChanges}>
                <BigBtn icon={CheckCheck} label={t.acceptAll} disabled={readOnly} onClick={props.onAcceptAllChanges} />
                <BigBtn icon={XCircle} label={t.rejectAll} disabled={readOnly} onClick={props.onRejectAllChanges} />
              </RibbonGroup>
              <RibbonGroup label={t.grpCompare}>
                <BigBtn icon={GitCompare} label={t.compareDocs} onClick={() => props.onOpenDialog('compare')} />
              </RibbonGroup>
              <RibbonGroup label={settings.uiLanguage === 'ar' ? 'أدوات العربية' : 'Arabic Tools'}>
                <div className="flex flex-col gap-0.5 justify-center">
                  <button
                    type="button"
                    disabled={readOnly}
                    data-testid="btn-strip-tashkeel"
                    onClick={() => props.onArabicTransform('stripTashkeel')}
                    className="px-2 py-0.5 text-[11px] rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] hover:bg-[var(--qalam-accent-soft)] whitespace-nowrap disabled:opacity-40"
                  >
                    {settings.uiLanguage === 'ar' ? 'إزالة التشكيل' : 'Strip Tashkeel'}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={readOnly}
                      data-testid="btn-digits-hindi"
                      onClick={() => props.onArabicTransform('toHindi')}
                      className="flex-1 px-1.5 py-0.5 text-[10.5px] font-semibold rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] whitespace-nowrap disabled:opacity-40"
                      title={settings.uiLanguage === 'ar' ? 'تحويل الأرقام إلى هندية (٠-٩)' : 'Convert digits to Arabic-Indic'}
                    >
                      ١٢٣
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      data-testid="btn-digits-latin"
                      onClick={() => props.onArabicTransform('toLatin')}
                      className="flex-1 px-1.5 py-0.5 text-[10.5px] font-semibold rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] whitespace-nowrap disabled:opacity-40"
                      title={settings.uiLanguage === 'ar' ? 'تحويل الأرقام إلى لاتينية (0-9)' : 'Convert digits to Latin'}
                    >
                      123
                    </button>
                  </div>
                </div>
              </RibbonGroup>
            </>
          )}

          {/* VIEW TAB */}
          {activeTab === 'view' && (
            <>
              <RibbonGroup label={t.grpViews}>
                <BigBtn icon={FileText} label={t.printLayout} active={viewMode === 'print'} onClick={() => props.onChangeView('print')} />
                <BigBtn icon={BookOpen} label={t.readMode} active={viewMode === 'read'} onClick={() => props.onChangeView('read')} />
                <BigBtn icon={Maximize} label={t.webLayout} active={viewMode === 'web'} onClick={() => props.onChangeView('web')} />
                <BigBtn icon={PenLine} label={t.draftView} active={viewMode === 'draft'} onClick={() => props.onChangeView('draft')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpShow}>
                <div className="flex flex-col gap-0.5 justify-center text-[11px]">
                  <label className="flex items-center gap-1.5 cursor-pointer px-1.5">
                    <input
                      type="checkbox"
                      checked={settings.showRuler}
                      onChange={(e) => props.onUpdateSettings({showRuler: e.target.checked})}
                    />
                    <Ruler className="w-3 h-3" />
                    <span>{t.ruler}</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer px-1.5">
                    <input
                      type="checkbox"
                      checked={settings.showGridlines}
                      onChange={(e) => props.onUpdateSettings({showGridlines: e.target.checked})}
                    />
                    <Grid className="w-3 h-3" />
                    <span>{t.gridlines}</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer px-1.5">
                    <input
                      type="checkbox"
                      checked={settings.showNavigationPane}
                      onChange={(e) => props.onUpdateSettings({showNavigationPane: e.target.checked})}
                    />
                    <SidebarOpen className="w-3 h-3" />
                    <span>{t.navPane}</span>
                  </label>
                </div>
              </RibbonGroup>
              <RibbonGroup label={t.grpZoom}>
                <BigBtn icon={Search} label={t.zoom100} onClick={() => props.onChangeZoom(100)} />
                <BigBtn icon={FileText} label={t.singlePage} active={pageLayout === 'single'} onClick={() => props.onChangePageLayout('single')} />
                <BigBtn icon={Columns3} label={t.twoPages} active={pageLayout === 'two'} onClick={() => props.onChangePageLayout('two')} />
              </RibbonGroup>
              <RibbonGroup label={t.grpWindow}>
                <BigBtn icon={Minimize2} label={t.focusMode} onClick={props.onToggleFocus} />
                <BigBtn icon={Maximize} label={t.fullscreen} onClick={props.onToggleFullscreen} />
              </RibbonGroup>
            </>
          )}

          {/* HELP TAB */}
          {activeTab === 'help' && (
            <>
              <RibbonGroup label={t.tabHelp}>
                <BigBtn icon={Keyboard} label={t.shortcutsTitle} onClick={() => props.onOpenDialog('shortcuts')} />
                <BigBtn icon={HelpCircle} label={t.aboutTitle} onClick={() => props.onOpenDialog('help')} />
              </RibbonGroup>
            </>
          )}

          {/* CONTEXTUAL TABLE TAB */}
          {activeTab === 'table' && editor && (
            <>
              <RibbonGroup label={t.grpTables}>
                <BigBtn icon={Table2} label={t.insertRowAbove} onClick={() => editor.chain().focus().addRowBefore().run()} />
                <BigBtn icon={Table2} label={t.insertRowBelow} onClick={() => editor.chain().focus().addRowAfter().run()} />
                <BigBtn icon={Table2} label={t.insertColBefore} onClick={() => editor.chain().focus().addColumnBefore().run()} />
                <BigBtn icon={Table2} label={t.insertColAfter} onClick={() => editor.chain().focus().addColumnAfter().run()} />
                <BigBtn icon={XCircle} label={t.deleteRow} onClick={() => editor.chain().focus().deleteRow().run()} />
                <BigBtn icon={XCircle} label={t.deleteCol} onClick={() => editor.chain().focus().deleteColumn().run()} />
                <BigBtn icon={XCircle} label={t.deleteTable} onClick={() => editor.chain().focus().deleteTable().run()} />
              </RibbonGroup>
              <RibbonGroup label={t.mergeCells}>
                <BigBtn icon={Grid} label={t.mergeCells} onClick={() => editor.chain().focus().mergeCells().run()} />
                <BigBtn icon={Grid} label={t.splitCell} onClick={() => editor.chain().focus().splitCell().run()} />
                <BigBtn icon={Table2} label={t.toggleHeaderRow} onClick={() => editor.chain().focus().toggleHeaderRow().run()} />
              </RibbonGroup>
              <RibbonGroup label={t.grpStyles}>
                <select
                  aria-label="Table Style"
                  onChange={(e) => editor.chain().focus().updateAttributes('table', {tableStyle: e.target.value}).run()}
                  className="h-7 text-xs px-2 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                >
                  <option value="table-default">{t.tableStyleDefault}</option>
                  <option value="table-striped">{t.tableStyleStriped}</option>
                  <option value="table-dark-header">{t.tableStyleDark}</option>
                  <option value="table-minimal">{t.tableStyleMinimal}</option>
                  <option value="table-borderless">{t.tableStyleBorderless}</option>
                </select>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().updateAttributes('table', {dir: 'rtl'}).run()}
                  className="px-2 py-1 text-xs rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  {t.tableDirRtl}
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().updateAttributes('table', {dir: 'ltr'}).run()}
                  className="px-2 py-1 text-xs rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  {t.tableDirLtr}
                </button>
                <label className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--qalam-border)] cursor-pointer">
                  <PaintBucket className="w-3.5 h-3.5" />
                  <span>{t.cellShading}</span>
                  <input
                    type="color"
                    defaultValue="#EBF2FC"
                    onChange={(e) => editor.chain().focus().setCellAttribute('backgroundColor', e.target.value).run()}
                    className="sr-only"
                  />
                </label>
              </RibbonGroup>
            </>
          )}

          {/* CONTEXTUAL PICTURE TAB */}
          {activeTab === 'picture' && editor && (
            <>
              <RibbonGroup label={t.tabPicture}>
                <BigBtn
                  icon={RotateCcw}
                  label={t.rotateLeft}
                  onClick={() => {
                    const curr = Number(editor.getAttributes('image').rotation || 0);
                    editor.chain().focus().updateAttributes('image', {rotation: curr - 90}).run();
                  }}
                />
                <BigBtn
                  icon={RotateCw}
                  label={t.rotateRight}
                  onClick={() => {
                    const curr = Number(editor.getAttributes('image').rotation || 0);
                    editor.chain().focus().updateAttributes('image', {rotation: curr + 90}).run();
                  }}
                />
                <BigBtn
                  icon={FlipHorizontal}
                  label={t.flipH}
                  onClick={() =>
                    editor.chain().focus().updateAttributes('image', {flipH: !editor.getAttributes('image').flipH}).run()
                  }
                />
                <BigBtn
                  icon={FlipVertical}
                  label={t.flipV}
                  onClick={() =>
                    editor.chain().focus().updateAttributes('image', {flipV: !editor.getAttributes('image').flipV}).run()
                  }
                />
                <div className="flex flex-col gap-1 justify-center px-1">
                  <select
                    aria-label="Image wrap"
                    value={(editor.getAttributes('image').wrap as string) || 'inline'}
                    onChange={(e) => editor.chain().focus().updateAttributes('image', {wrap: e.target.value}).run()}
                    className="h-6 text-xs px-1.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                  >
                    <option value="inline">{t.wrapInline}</option>
                    <option value="left">{t.wrapLeft}</option>
                    <option value="right">{t.wrapRight}</option>
                  </select>
                  <div className="flex items-center gap-1 text-[10px] tabular-nums">
                    <span>{t.widthLabel}</span>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={Number(editor.getAttributes('image').widthPercent || 70)}
                      onChange={(e) => editor.chain().focus().updateAttributes('image', {widthPercent: Number(e.target.value)}).run()}
                      className="w-20 accent-[#185ABD]"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1 justify-center px-1">
                  <span className="text-[10px] text-[var(--qalam-muted)]">{t.cropImage}</span>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={Number(editor.getAttributes('image').cropPercent || 0)}
                    onChange={(e) => editor.chain().focus().updateAttributes('image', {cropPercent: Number(e.target.value)}).run()}
                    className="w-20 accent-[#185ABD]"
                  />
                </div>
              </RibbonGroup>
            </>
          )}

          {/* CONTEXTUAL SHAPE TAB */}
          {activeTab === 'shape' && editor && (
            <RibbonGroup label={t.tabShape}>
              <label className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--qalam-border)] cursor-pointer">
                <PaintBucket className="w-3.5 h-3.5" />
                <input
                  type="color"
                  value={(editor.getAttributes('shape').fillColor as string) || '#EBF2FC'}
                  onChange={(e) => editor.chain().focus().updateAttributes('shape', {fillColor: e.target.value}).run()}
                  className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--qalam-border)] cursor-pointer">
                <PenLine className="w-3.5 h-3.5" />
                <input
                  type="color"
                  value={(editor.getAttributes('shape').strokeColor as string) || '#185ABD'}
                  onChange={(e) => editor.chain().focus().updateAttributes('shape', {strokeColor: e.target.value}).run()}
                  className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                />
              </label>
              <BigBtn
                icon={Undo2}
                label={t.rotateLeft}
                onClick={() =>
                  editor.chain().focus().updateAttributes('shape', {rotation: Number(editor.getAttributes('shape').rotation || 0) - 15}).run()
                }
              />
              <BigBtn
                icon={RotateCw}
                label={t.rotateRight}
                onClick={() =>
                  editor.chain().focus().updateAttributes('shape', {rotation: Number(editor.getAttributes('shape').rotation || 0) + 15}).run()
                }
              />
            </RibbonGroup>
          )}
        </div>
      )}
    </div>
  );
}
