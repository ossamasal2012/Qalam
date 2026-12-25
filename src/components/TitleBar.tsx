import {useState} from 'react';
import {
  Check,
  Globe,
  Home,
  Loader2,
  Moon,
  Printer,
  Redo2,
  Save,
  Search,
  Sun,
  Undo2,
  Lock,
} from 'lucide-react';
import type {AppSettings, DocumentRecord} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {PWAInstallButton} from './PWAInstallButton';

interface TitleBarProps {
  doc: DocumentRecord;
  settings: AppSettings;
  saveState: 'saved' | 'saving' | 'unsaved';
  canUndo: boolean;
  canRedo: boolean;
  onHome: () => void;
  onRename: (newTitle: string) => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenPrintStudio: () => void;
}

export function TitleBar({
  doc,
  settings,
  saveState,
  canUndo,
  canRedo,
  onHome,
  onRename,
  onSave,
  onUndo,
  onRedo,
  onToggleLanguage,
  onToggleTheme,
  onOpenSearch,
  onOpenPrintStudio,
}: TitleBarProps) {
  const t = getTranslations(settings.uiLanguage);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(doc.title);

  const commitTitle = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== doc.title) {
      onRename(trimmed);
    } else {
      setDraft(doc.title);
    }
  };

  return (
    <header className="no-print h-10 bg-[#185ABD] dark:bg-[#15253E] text-white flex items-center justify-between gap-2 px-2 sm:px-3 select-none shrink-0 border-b border-black/15">
      {/* Zone 1: Brand + Quick Access Toolbar */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onHome}
          title={t.backToHome}
          aria-label={t.backToHome}
          className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
        >
          <Home className="w-4 h-4" />
          <span className="text-sm font-bold tracking-tight hidden sm:inline">{t.appName}</span>
        </button>

        <div className="hidden sm:flex items-center gap-0.5 ps-1 border-s border-white/20">
          <button
            type="button"
            onClick={onSave}
            title={`${t.save} (Ctrl+S)`}
            aria-label={t.save}
            className="p-1.5 rounded hover:bg-white/15 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={`${t.undo} (Ctrl+Z)`}
            aria-label={t.undo}
            className="p-1.5 rounded hover:bg-white/15 transition-colors disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={`${t.redo} (Ctrl+Y)`}
            aria-label={t.redo}
            className="p-1.5 rounded hover:bg-white/15 transition-colors disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Zone 2: Editable Document Title + Save State */}
      <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
        {editing ? (
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraft(doc.title);
                setEditing(false);
              }
            }}
            aria-label={t.rename}
            autoFocus
            className="w-56 sm:w-72 px-2 py-0.5 text-xs font-medium bg-white text-slate-900 rounded outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(doc.title);
              setEditing(true);
            }}
            className="text-xs sm:text-sm font-medium truncate max-w-[160px] sm:max-w-[320px] px-2 py-0.5 rounded hover:bg-white/15 transition-colors"
            title={t.rename}
          >
            {doc.title}
          </button>
        )}

        {doc.metadata.readOnly && (
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-amber-200 whitespace-nowrap shrink-0">
            <Lock className="w-3 h-3" />
            {t.readOnlyBadge}
          </span>
        )}

        <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-white/80 whitespace-nowrap shrink-0">
          {saveState === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>{t.saving}</span>
            </>
          ) : saveState === 'saved' ? (
            <>
              <Check className="w-3 h-3" />
              <span>{t.saved}</span>
            </>
          ) : (
            <span>{t.unsaved}</span>
          )}
        </span>
      </div>

      {/* Zone 3: Print Studio, Search, Language Toggle, Theme Toggle, PWA */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenPrintStudio}
          data-testid="titlebar-btn-print-studio"
          title={settings.uiLanguage === 'ar' ? 'مطبعة قلم — استوديو الطباعة (Ctrl+P)' : 'Qalam Print Studio (Ctrl+P)'}
          aria-label={settings.uiLanguage === 'ar' ? 'استوديو الطباعة' : 'Print Studio'}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white/12 hover:bg-white/25 rounded text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{settings.uiLanguage === 'ar' ? 'طباعة' : 'Print'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          title={t.searchCommands}
          aria-label={t.find}
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white/12 hover:bg-white/20 rounded text-white/95 transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t.find}</span>
        </button>

        <PWAInstallButton lang={settings.uiLanguage} />

        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label={t.languageLabel}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{t.switchLang}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={settings.theme === 'dark' ? t.lightMode : t.darkMode}
          aria-label={settings.theme === 'dark' ? t.lightMode : t.darkMode}
          className="p-1.5 rounded hover:bg-white/15 transition-colors shrink-0"
        >
          {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
