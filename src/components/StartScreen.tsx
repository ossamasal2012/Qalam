import {useMemo, useRef, useState} from 'react';
import {
  Copy,
  FilePlus2,
  FileText,
  FolderOpen,
  Globe,
  Grid2x2,
  Home,
  List,
  Moon,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react';
import type {AppSettings, DocumentRecord, DocumentTemplate} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {formatFileSize} from '../utils/metrics';
import {PWAInstallButton} from './PWAInstallButton';

interface StartScreenProps {
  documents: DocumentRecord[];
  templates: DocumentTemplate[];
  settings: AppSettings;
  onCreateFromTemplate: (tpl: DocumentTemplate) => void;
  onOpenDocument: (id: string) => void;
  onImportFile: (file: File) => void;
  onRenameDocument: (id: string, title: string) => void;
  onDuplicateDocument: (id: string) => void;
  onTogglePin: (id: string) => void;
  onSoftDelete: (id: string) => void;
  onRestoreDocument: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
}

type Section = 'home' | 'new' | 'pinned' | 'trash';

function TemplateThumbnail({tpl}: {tpl: DocumentTemplate}) {
  const accent = tpl.accentColor || '#185ABD';
  const id = tpl.id;
  if (id === 'tpl-blank') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-300">
        <FilePlus2 className="w-7 h-7 stroke-[1.5]" />
        <span className="text-[10px] text-slate-400 font-medium">{tpl.pageSettings.size}</span>
      </div>
    );
  }
  if (id === 'tpl-report') {
    return (
      <div className="flex-1 flex flex-col gap-2">
        <div className="rounded-sm p-2 text-white" style={{backgroundColor: accent}}>
          <div className="h-1.5 w-3/4 bg-white/90 rounded-sm mb-1" />
          <div className="h-1 w-1/2 bg-white/60 rounded-sm" />
        </div>
        <div className="grid grid-cols-3 gap-1">
          <div className="h-5 rounded-sm bg-slate-100 border border-slate-200/80" />
          <div className="h-5 rounded-sm bg-slate-100 border border-slate-200/80" />
          <div className="h-5 rounded-sm bg-slate-100 border border-slate-200/80" />
        </div>
        <div className="space-y-1 pt-0.5">
          <div className="h-1.5 w-2/3 rounded-sm bg-slate-300" />
          <div className="h-1 w-full rounded-sm bg-slate-200/80" />
          <div className="h-1 w-5/6 rounded-sm bg-slate-200/80" />
        </div>
        <div className="mt-auto border border-slate-200 rounded-sm overflow-hidden">
          <div className="h-2.5 w-full" style={{backgroundColor: `${accent}cc`}} />
          <div className="h-2 w-full bg-slate-50 border-t border-slate-200" />
          <div className="h-2 w-full bg-white border-t border-slate-200" />
          <div className="h-2 w-full bg-slate-50 border-t border-slate-200" />
        </div>
      </div>
    );
  }
  if (id === 'tpl-research') {
    return (
      <div className="flex-1 flex flex-col gap-2 pt-1">
        <div className="flex flex-col items-center gap-1 pb-1.5 border-b border-slate-200">
          <div className="h-2 w-4/5 rounded-sm" style={{backgroundColor: accent}} />
          <div className="h-1 w-1/2 rounded-sm bg-slate-300" />
        </div>
        <div className="bg-slate-50 border border-slate-200/80 rounded-sm p-1.5 space-y-1">
          <div className="h-1 w-1/3 rounded-sm bg-slate-400" />
          <div className="h-1 w-full rounded-sm bg-slate-200" />
          <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          <div className="space-y-1">
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-2/3 rounded-sm bg-slate-200" />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
          </div>
        </div>
        <div className="h-4 rounded-sm border border-dashed border-slate-300 flex items-center justify-center">
          <span className="text-[7px] font-serif text-slate-400">∫ f(x) dx</span>
        </div>
      </div>
    );
  }
  if (id === 'tpl-letter' || tpl.category === 'legal') {
    return (
      <div className="flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between pb-1.5 border-b-2" style={{borderColor: accent}}>
          <div className="h-3 w-3 rounded-sm" style={{backgroundColor: accent}} />
          <div className="space-y-0.5 flex flex-col items-end">
            <div className="h-1.5 w-10 rounded-sm bg-slate-400" />
            <div className="h-1 w-7 rounded-sm bg-slate-200" />
          </div>
        </div>
        <div className="space-y-1 pt-1">
          <div className="h-1.5 w-1/3 rounded-sm bg-slate-300" />
          <div className="h-1 w-full rounded-sm bg-slate-200" />
          <div className="h-1 w-11/12 rounded-sm bg-slate-200" />
          <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
        </div>
        <div className="space-y-1 pt-1">
          <div className="h-1 w-full rounded-sm bg-slate-200" />
          <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
          <div className="h-1 w-2/3 rounded-sm bg-slate-200" />
        </div>
        <div className="mt-auto pt-2 flex justify-between items-end">
          <div className="space-y-0.5">
            <div className="h-1 w-10 rounded-sm bg-slate-300" />
            <div className="h-0.5 w-14 bg-slate-400" />
          </div>
          <div className="w-5 h-5 rounded-full border-2 border-slate-200" />
        </div>
      </div>
    );
  }
  if (id === 'tpl-cv' || tpl.category === 'personal') {
    return (
      <div className="flex-1 flex gap-2">
        <div className="w-1/3 rounded-sm p-1.5 flex flex-col items-center gap-1.5" style={{backgroundColor: `${accent}18`}}>
          <div className="w-6 h-6 rounded-full" style={{backgroundColor: `${accent}cc`}} />
          <div className="h-1 w-full rounded-sm bg-slate-300" />
          <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
          <div className="w-full space-y-1 mt-1">
            <div className="h-1 w-full rounded-sm" style={{backgroundColor: `${accent}55`}} />
            <div className="h-1 w-3/4 rounded-sm" style={{backgroundColor: `${accent}55`}} />
            <div className="h-1 w-5/6 rounded-sm" style={{backgroundColor: `${accent}55`}} />
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-1.5 py-0.5">
          <div className="h-2 w-4/5 rounded-sm" style={{backgroundColor: accent}} />
          <div className="h-1 w-1/2 rounded-sm bg-slate-300" />
          <div className="space-y-1 pt-1">
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
            <div className="h-1 w-full rounded-sm bg-slate-200" />
          </div>
          <div className="h-1.5 w-1/2 rounded-sm bg-slate-300 mt-1" />
          <div className="space-y-1">
            <div className="h-1 w-full rounded-sm bg-slate-200" />
            <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex-1 flex flex-col gap-1.5">
      <div className="h-2 w-2/3 rounded-sm" style={{backgroundColor: accent}} />
      <div className="h-1.5 w-4/5 rounded-sm bg-slate-300" />
      <div className="h-1 w-full rounded-sm bg-slate-200" />
      <div className="h-1 w-5/6 rounded-sm bg-slate-200" />
      <div className="h-1 w-3/4 rounded-sm bg-slate-200" />
      <div className="mt-2 h-1.5 w-1/2 rounded-sm bg-slate-300" />
      <div className="h-1 w-full rounded-sm bg-slate-200" />
      <div className="h-1 w-4/5 rounded-sm bg-slate-200" />
    </div>
  );
}

export function StartScreen({
  documents,
  templates,
  settings,
  onCreateFromTemplate,
  onOpenDocument,
  onImportFile,
  onRenameDocument,
  onDuplicateDocument,
  onTogglePin,
  onSoftDelete,
  onRestoreDocument,
  onDeleteForever,
  onOpenSettings,
  onToggleLanguage,
  onToggleTheme,
}: StartScreenProps) {
  const t = getTranslations(settings.uiLanguage);
  const [section, setSection] = useState<Section>('home');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'name'>('updated');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [tplCategory, setTplCategory] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeDocs = useMemo(() => documents.filter((d) => !d.deletedAt), [documents]);
  const pinnedDocs = useMemo(() => activeDocs.filter((d) => d.pinned), [activeDocs]);
  const trashDocs = useMemo(() => documents.filter((d) => Boolean(d.deletedAt)), [documents]);

  const displayedDocs = useMemo(() => {
    const base = section === 'pinned' ? pinnedDocs : section === 'trash' ? trashDocs : activeDocs;
    const q = search.trim().toLowerCase();
    const filtered = q ? base.filter((d) => d.title.toLowerCase().includes(q)) : base;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title, settings.uiLanguage);
      if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [activeDocs, pinnedDocs, trashDocs, section, search, sortBy, settings.uiLanguage]);

  const filteredTemplates = useMemo(() => {
    if (tplCategory === 'all') return templates;
    return templates.filter((tpl) => tpl.category === tplCategory);
  }, [templates, tplCategory]);

  const blankTpl = templates.find((tpl) => tpl.id === 'tpl-blank') || templates[0];

  const navItems: Array<{id: Section; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'home', label: t.startHome, icon: Home},
    {id: 'new', label: t.startNew, icon: FilePlus2},
    {id: 'pinned', label: t.startPinned, icon: Pin},
    {id: 'trash', label: t.startTrash, icon: Trash2},
  ];

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(settings.uiLanguage === 'ar' ? 'ar-SA' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  return (
    <div className="h-screen w-screen flex bg-[var(--qalam-surface-subtle)] text-[var(--qalam-text)] overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.odt,.html,.htm,.md,.txt,.rtf,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Sidebar */}
      <aside className="w-16 md:w-52 bg-[#185ABD] dark:bg-[#132238] text-white flex flex-col justify-between py-4 shrink-0 select-none">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-4">
            <img src="./icon.svg" alt="" className="w-8 h-8 rounded-md shrink-0" />
            <div className="hidden md:block min-w-0">
              <div className="text-base font-bold leading-tight truncate">{t.appName}</div>
            </div>
          </div>

          <nav className="flex flex-col gap-0.5 px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                    active ? 'bg-white/20 font-semibold text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline truncate">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors mt-2"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline truncate">{t.openFromDevice}</span>
            </button>
          </nav>
        </div>

        <div className="flex flex-col gap-1 px-2">
          <div className="hidden md:block px-1 mb-1">
            <PWAInstallButton lang={settings.uiLanguage} />
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline truncate">{t.startSettings}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="flex items-center gap-3 px-3 py-2 rounded-md text-xs text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline truncate">{t.switchLang}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center gap-3 px-3 py-2 rounded-md text-xs text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            <span className="hidden md:inline truncate">{settings.theme === 'dark' ? t.lightMode : t.darkMode}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto qalam-scroll p-6 md:p-8 lg:p-10">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--qalam-text)]">{t.goodMorning}</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <FolderOpen className="w-4 h-4" />
                <span>{t.importFile}</span>
              </button>
              {blankTpl && (
                <button
                  type="button"
                  onClick={() => onCreateFromTemplate(blankTpl)}
                  data-testid="btn-new-blank"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#185ABD] hover:bg-[#134A9E] text-white transition-colors whitespace-nowrap"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>{t.blankDocument}</span>
                </button>
              )}
            </div>
          </div>

          {/* Template Gallery Strip (Home) or Full Gallery (New) */}
          {(section === 'home' || section === 'new') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[var(--qalam-text)]">{t.startTemplates}</h2>
                {section === 'home' ? (
                  <button
                    type="button"
                    onClick={() => setSection('new')}
                    className="text-xs font-medium text-[#185ABD] dark:text-[#4A8FE7] hover:underline"
                  >
                    {t.moreTemplates}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--qalam-surface)] border border-[var(--qalam-border)] rounded-md">
                    {[
                      {id: 'all', label: t.allCategories},
                      {id: 'general', label: t.catGeneral},
                      {id: 'business', label: t.catBusiness},
                      {id: 'academic', label: t.catAcademic},
                      {id: 'personal', label: t.catPersonal},
                      {id: 'legal', label: t.catLegal},
                      {id: 'custom', label: t.catCustom},
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTplCategory(cat.id)}
                        className={`px-2.5 py-1 text-xs rounded transition-colors ${
                          tplCategory === cat.id
                            ? 'bg-[#185ABD] text-white font-medium'
                            : 'text-[var(--qalam-muted)] hover:text-[var(--qalam-text)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {(section === 'home' ? templates.slice(0, 5) : filteredTemplates).map((tpl) => {
                  const title = settings.uiLanguage === 'ar' ? tpl.titleAr : tpl.titleEn;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onCreateFromTemplate(tpl)}
                      className="group text-start flex flex-col gap-2 focus-visible:outline-[#185ABD]"
                    >
                      <div className="w-full aspect-[3/4] bg-white rounded-md border border-[var(--qalam-border)] group-hover:border-[#185ABD] group-hover:shadow-md shadow-sm overflow-hidden transition-all p-2.5 flex flex-col justify-between">
                        <TemplateThumbnail tpl={tpl} />
                        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-slate-100 text-[9px] text-slate-400 font-medium">
                          <span>{tpl.direction.toUpperCase()}</span>
                          <span>{tpl.pageSettings.orientation === 'landscape' ? 'Landscape' : tpl.pageSettings.size}</span>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[var(--qalam-text)] truncate">{title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Documents List Section */}
          {section !== 'new' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--qalam-border)]">
                <h2 className="text-sm font-semibold text-[var(--qalam-text)]">
                  {section === 'pinned'
                    ? t.pinnedDocuments
                    : section === 'trash'
                      ? t.trashDocuments
                      : t.recentDocuments}
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--qalam-muted)] absolute top-1/2 -translate-y-1/2 start-2.5" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t.searchDocsPlaceholder}
                      className="h-8 ps-8 pe-3 text-xs rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface)] text-[var(--qalam-text)] outline-none focus:border-[#185ABD] w-48"
                    />
                  </div>
                  <select
                    aria-label={t.sortBy}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'updated' | 'created' | 'name')}
                    className="h-8 ps-2.5 pe-6 text-xs rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface)] text-[var(--qalam-text)]"
                  >
                    <option value="updated">{t.sortUpdated}</option>
                    <option value="created">{t.sortCreated}</option>
                    <option value="name">{t.sortName}</option>
                  </select>
                  <div className="flex items-center border border-[var(--qalam-border)] rounded-md overflow-hidden bg-[var(--qalam-surface)]">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-label={t.viewGrid}
                      className={`p-1.5 ${viewMode === 'grid' ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]' : 'text-[var(--qalam-muted)]'}`}
                    >
                      <Grid2x2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-label={t.viewList}
                      className={`p-1.5 ${viewMode === 'list' ? 'bg-[var(--qalam-accent-soft)] text-[var(--qalam-accent)]' : 'text-[var(--qalam-muted)]'}`}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {section === 'trash' && (
                <p className="text-xs text-[var(--qalam-muted)]">{t.emptyTrashNote}</p>
              )}

              {displayedDocs.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-[var(--qalam-border)] rounded-md bg-[var(--qalam-surface)]">
                  <FileText className="w-8 h-8 text-[var(--qalam-muted)] mx-auto mb-2 opacity-60" />
                  <p className="text-sm text-[var(--qalam-muted)]">
                    {section === 'pinned'
                      ? t.noPinnedDocs
                      : section === 'trash'
                        ? t.noTrashDocs
                        : t.noDocumentsFound}
                  </p>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between p-4 rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface)] hover:border-[#185ABD] transition-colors"
                    >
                      {editingId === doc.id ? (
                        <form
                          className="space-y-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (renameDraft.trim()) onRenameDocument(doc.id, renameDraft.trim());
                            setEditingId(null);
                          }}
                        >
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => {
                              if (renameDraft.trim()) onRenameDocument(doc.id, renameDraft.trim());
                              setEditingId(null);
                            }}
                            autoFocus
                            className="w-full px-2 py-1 text-sm rounded border border-[#185ABD] bg-[var(--qalam-surface)]"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => !doc.deletedAt && onOpenDocument(doc.id)}
                          className="text-start space-y-1.5 flex-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--qalam-text)] line-clamp-1">
                              {doc.title}
                            </span>
                            {doc.pinned && !doc.deletedAt && <Pin className="w-3.5 h-3.5 text-[#185ABD] shrink-0" />}
                          </div>
                          <div className="text-[11px] text-[var(--qalam-muted)] tabular-nums">
                            {doc.wordCount.toLocaleString()} {t.words} · {doc.pageCount} {t.pages} · <span dir="ltr" className="inline-block">{formatFileSize(doc.sizeBytes)}</span>
                          </div>
                          <div className="text-[11px] text-[var(--qalam-muted)]">
                            {formatDate(doc.updatedAt)}
                          </div>
                        </button>
                      )}

                      <div className="flex items-center justify-end gap-1 mt-3 pt-2 border-t border-[var(--qalam-border)]">
                        {doc.deletedAt ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onRestoreDocument(doc.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#185ABD] hover:bg-[var(--qalam-accent-soft)] rounded"
                            >
                              <RotateCcw className="w-3 h-3" />
                              {t.restore}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteForever(doc.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                              {t.deleteForever}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onTogglePin(doc.id)}
                              title={doc.pinned ? t.unpin : t.pin}
                              aria-label={`${doc.pinned ? t.unpin : t.pin} ${doc.title}`}
                              className="p-1.5 text-[var(--qalam-muted)] hover:text-[#185ABD] rounded hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              {doc.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateDocument(doc.id)}
                              title={t.duplicate}
                              aria-label={`${t.duplicate} ${doc.title}`}
                              className="p-1.5 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenameDraft(doc.title);
                                setEditingId(doc.id);
                              }}
                              className="px-2 py-1 text-[11px] text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              {t.rename}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSoftDelete(doc.id)}
                              title={t.delete}
                              aria-label={`${t.delete} ${doc.title}`}
                              className="p-1.5 text-[var(--qalam-muted)] hover:text-red-600 rounded hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-[var(--qalam-border)] rounded-md bg-[var(--qalam-surface)] divide-y divide-[var(--qalam-border)] overflow-x-auto">
                  {displayedDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-4 px-4 py-2.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                      <button
                        type="button"
                        onClick={() => !doc.deletedAt && onOpenDocument(doc.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-start"
                      >
                        <FileText className="w-4 h-4 text-[#185ABD] shrink-0" />
                        <span className="text-sm font-medium truncate">{doc.title}</span>
                      </button>
                      <span className="hidden sm:inline text-xs text-[var(--qalam-muted)] tabular-nums whitespace-nowrap">
                        {doc.wordCount} {t.words}
                      </span>
                      <span className="hidden md:inline text-xs text-[var(--qalam-muted)] whitespace-nowrap">
                        {formatDate(doc.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {doc.deletedAt ? (
                          <button
                            type="button"
                            onClick={() => onRestoreDocument(doc.id)}
                            className="px-2 py-1 text-xs text-[#185ABD] hover:underline"
                          >
                            {t.restore}
                          </button>
                        ) : (
                          <>
                            <button type="button" onClick={() => onTogglePin(doc.id)} className="p-1 text-[var(--qalam-muted)] hover:text-[#185ABD]" aria-label={t.pin}>
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => onSoftDelete(doc.id)} className="p-1 text-[var(--qalam-muted)] hover:text-red-600" aria-label={t.delete}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
