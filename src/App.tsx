import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useEditor} from '@tiptap/react';
import type {
  AppSettings,
  CitationSource,
  CitationStyle,
  CustomFontAsset,
  DocumentComment,
  DocumentRecord,
  DocumentTemplate,
  ImportReport,
  PageViewLayout,
  RibbonTabId,
  VersionSnapshot,
  ViewMode,
} from './document-model/types';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_MAIL_MERGE,
  DEFAULT_PAGE_SETTINGS,
} from './document-model/types';
import {
  clearAllDocuments,
  deleteCustomFont,
  deleteDocumentPermanently,
  generateId,
  listCustomFonts,
  listCustomTemplates,
  listDocuments,
  listVersions,
  loadPersonalDictionary,
  loadSettings,
  saveCustomFont,
  saveCustomTemplate,
  saveDocument,
  savePersonalDictionary,
  saveSettings,
  saveVersion,
} from './storage/db';
import {BUILT_IN_TEMPLATES, createSampleWelcomeDoc} from './templates/builtInTemplates';
import {buildEditorExtensions} from './editor/extensions';
import {DocumentEditor} from './editor/DocumentEditor';
import {StartScreen} from './components/StartScreen';
import {TitleBar} from './components/TitleBar';
import {Ribbon} from './components/Ribbon';
import {StatusBar} from './components/StatusBar';
import {BackstageView} from './components/BackstageView';
import {NavigationPane} from './components/NavigationPane';
import {ReviewPanel} from './components/ReviewPanel';
import {MailingsBar} from './components/MailingsBar';
import {DialogHost} from './components/Dialogs';
import {ContextMenu} from './components/ContextMenu';
import {ToastStack, type ToastItem} from './components/Toast';
import {OfflineIndicator} from './components/PWAInstallButton';
import {getTranslations} from './localization/i18n';
import {
  computeTextStats,
  estimateDocumentBytes,
  extractPlainTextFromJson,
} from './utils/metrics';
import {registerCustomFontInBrowser} from './utils/fonts';
import {sortBibliography} from './utils/citations';
import {downloadDocx, triggerBlobDownload} from './export/docxExport';
import {downloadOdt} from './export/odtExport';
import {
  downloadHtml,
  downloadJsonBackup,
  downloadMarkdown,
  downloadRtf,
  downloadTxt,
} from './export/textExporters';
import {importDocumentFile} from './import/fileImport';
import {resolveMergeTemplate} from './utils/csv';
import {getPageDimensionsPx} from './utils/pagination';
import {MiniToolbar} from './components/MiniToolbar';
import {
  convertDigitsToHindi,
  convertDigitsToLatin,
  stripArabicTashkeel,
} from './utils/arabicTools';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  type EncryptedBackupEnvelope,
} from './utils/cryptoBackup';
import {sanitizeFileName} from './utils/sanitize';
import {PrintStudioModal} from './components/PrintStudioModal';

function makeDocFromTemplate(tpl: DocumentTemplate, settings: AppSettings): DocumentRecord {
  const now = new Date().toISOString();
  const title = settings.uiLanguage === 'ar' ? tpl.titleAr : tpl.titleEn;
  const plain = extractPlainTextFromJson(tpl.content);
  const stats = computeTextStats(plain, tpl.content);
  return {
    id: generateId('doc'),
    title: tpl.id === 'tpl-blank' ? (settings.uiLanguage === 'ar' ? 'مستند جديد' : 'New Document') : title,
    content: structuredClone(tpl.content),
    direction: tpl.direction || settings.defaultDirection,
    pageSettings: structuredClone(tpl.pageSettings || DEFAULT_PAGE_SETTINGS),
    metadata: {
      author: settings.authorName,
      subject: '',
      keywords: '',
      category: tpl.category,
      readOnly: false,
      trackChangesEnabled: false,
      proofingLang: settings.defaultProofingLang,
    },
    comments: [],
    citations: [],
    citationStyle: 'APA',
    footnotes: [],
    customStyles: [],
    mailMerge: structuredClone(DEFAULT_MAIL_MERGE),
    pinned: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    wordCount: stats.words,
    pageCount: 1,
    sizeBytes: estimateDocumentBytes(tpl.content),
  };
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [customTemplates, setCustomTemplates] = useState<DocumentTemplate[]>([]);
  const [customFonts, setCustomFonts] = useState<CustomFontAsset[]>([]);
  const [personalDict, setPersonalDict] = useState<string[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [versions, setVersions] = useState<VersionSnapshot[]>([]);
  const [initialized, setInitialized] = useState(false);

  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [activeTab, setActiveTab] = useState<RibbonTabId>('home');
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  const [showBackstage, setShowBackstage] = useState(false);
  const [activeDialog, setActiveDialog] = useState<string | null>(null);
  const [showNavPane, setShowNavPane] = useState(false);
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [showMailingsPanel, setShowMailingsPanel] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('print');
  const [pageLayout, setPageLayout] = useState<PageViewLayout>('single');
  const [zoom, setZoom] = useState(100);
  const [focusMode, setFocusMode] = useState(false);
  const [formatPainterActive, setFormatPainterActive] = useState(false);
  const [contextMenu, setContextMenu] = useState<{x: number; y: number} | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingEncryptedFile, setPendingEncryptedFile] = useState<{
    fileName: string;
    envelope: EncryptedBackupEnvelope;
    sizeBytes: number;
  } | null>(null);
  const [decryptPwd, setDecryptPwd] = useState('');
  const [decryptError, setDecryptError] = useState('');
  const [decryptBusy, setDecryptBusy] = useState(false);
  const [showPrintStudio, setShowPrintStudio] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const containerScrollRef = useRef<HTMLDivElement | null>(null);
  const trackChangesRef = useRef(false);
  const authorRef = useRef(settings.authorName);

  const t = getTranslations(settings.uiLanguage);

  const pushToast = useCallback((message: string, kind: ToastItem['kind'] = 'info') => {
    const id = generateId('tst');
    setToasts((prev) => [...prev.slice(-3), {id, message, kind}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  // Sync HTML dir/lang/dark class with UI settings
  useEffect(() => {
    document.documentElement.lang = settings.uiLanguage;
    document.documentElement.dir = settings.uiLanguage === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    authorRef.current = settings.authorName;
  }, [settings.uiLanguage, settings.theme, settings.authorName]);

  // Initial load from IndexedDB + deterministic welcome sample doc
  useEffect(() => {
    let alive = true;
    (async () => {
      const [loadedSettings, loadedDocs, loadedTpls, loadedFonts, loadedDict] = await Promise.all([
        loadSettings(),
        listDocuments(),
        listCustomTemplates(),
        listCustomFonts(),
        loadPersonalDictionary(),
      ]);
      if (!alive) return;
      setSettings(loadedSettings);
      setShowNavPane(loadedSettings.showNavigationPane);
      setCustomTemplates(loadedTpls);
      setCustomFonts(loadedFonts);
      setPersonalDict(loadedDict);

      // Load user-uploaded fonts into document.fonts
      loadedFonts.forEach((f) => {
        void registerCustomFontInBrowser(f);
      });

      let docsList = loadedDocs;
      if (docsList.length === 0) {
        const welcomeContent = createSampleWelcomeDoc();
        const plain = extractPlainTextFromJson(welcomeContent);
        const stats = computeTextStats(plain, welcomeContent);
        const now = new Date().toISOString();
        const welcomeDoc: DocumentRecord = {
          id: 'doc-welcome',
          title: loadedSettings.uiLanguage === 'ar' ? 'دليل البدء السريع — قلم' : 'Welcome to Qalam',
          content: welcomeContent,
          direction: 'rtl',
          pageSettings: {
            ...DEFAULT_PAGE_SETTINGS,
            headerText: 'قلم — Qalam Document Studio',
            footerText: 'معالج المستندات الاحترافي',
            showPageNumbers: true,
          },
          metadata: {
            author: loadedSettings.authorName,
            subject: 'Welcome guide',
            keywords: 'Qalam, RTL, DOCX',
            category: 'general',
            readOnly: false,
            trackChangesEnabled: false,
            proofingLang: 'ar-SA',
          },
          comments: [],
          citations: [],
          citationStyle: 'APA',
          footnotes: [],
          customStyles: [],
          mailMerge: structuredClone(DEFAULT_MAIL_MERGE),
          pinned: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          wordCount: stats.words,
          pageCount: 1,
          sizeBytes: estimateDocumentBytes(welcomeContent),
        };
        await saveDocument(welcomeDoc);
        docsList = [welcomeDoc];
      }
      setDocuments(docsList);

      // Honor ?autostart=1 to jump straight into the editor for quick workflows/verification
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const firstActive = docsList.find((d) => !d.deletedAt);
        if (firstActive) setActiveDocId(firstActive.id);
      }

      setInitialized(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) || null,
    [documents, activeDocId]
  );

  useEffect(() => {
    trackChangesRef.current = Boolean(activeDoc?.metadata.trackChangesEnabled);
  }, [activeDoc?.metadata.trackChangesEnabled]);

  useEffect(() => {
    if (!activeDocId) {
      setVersions([]);
      return;
    }
    void listVersions(activeDocId).then(setVersions);
  }, [activeDocId]);

  const allTemplates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const extensions = useMemo(() => buildEditorExtensions(t.editorPlaceholder), [t.editorPlaceholder]);

  const persistDocument = useCallback(
    async (doc: DocumentRecord) => {
      try {
        setSaveState('saving');
        await saveDocument(doc);
        setSaveState('saved');
      } catch {
        setSaveState('unsaved');
        pushToast(`${t.errorPrefix} Storage quota or write error`, 'error');
      }
    },
    [pushToast, t.errorPrefix]
  );

  const scheduleSave = useCallback(
    (doc: DocumentRecord) => {
      if (!settings.autoSaveEnabled) {
        setSaveState('unsaved');
        return;
      }
      setSaveState('unsaved');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void persistDocument(doc);
      }, settings.autoSaveIntervalMs);
    },
    [persistDocument, settings.autoSaveEnabled, settings.autoSaveIntervalMs]
  );

  const updateActiveDoc = useCallback(
    (updater: (prev: DocumentRecord) => DocumentRecord) => {
      if (!activeDocId) return;
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDocId) return d;
          const updated = updater(d);
          scheduleSave(updated);
          return updated;
        })
      );
    },
    [activeDocId, scheduleSave]
  );

  const editor = useEditor({
    extensions,
    content: activeDoc?.content || {type: 'doc', content: [{type: 'paragraph'}]},
    editable: activeDoc ? !activeDoc.metadata.readOnly : true,
    onUpdate: ({editor: ed, transaction}) => {
      if (!activeDocId) return;
      const json = ed.getJSON() as Record<string, unknown>;
      const plain = ed.getText();
      const stats = computeTextStats(plain, json);
      const sizeBytes = estimateDocumentBytes(json);
      const now = new Date().toISOString();

      // Track Changes: softly wrap newly inserted text when Track Changes is enabled
      if (trackChangesRef.current && transaction.docChanged && !transaction.getMeta('qalam-tc')) {
        const markType = ed.schema.marks.trackInsert;
        if (markType) {
          transaction.steps.forEach((step) => {
            const s = step as unknown as {from?: number; to?: number; slice?: {size?: number}};
            if (typeof s.from === 'number' && s.slice && s.slice.size && s.slice.size > 0) {
              const from = s.from;
              const to = Math.min(ed.state.doc.content.size, from + s.slice.size);
              if (to > from) {
                const tr = ed.state.tr
                  .addMark(
                    from,
                    to,
                    markType.create({
                      changeId: generateId('tc'),
                      author: authorRef.current,
                      createdAt: now,
                    })
                  )
                  .setMeta('qalam-tc', true);
                setTimeout(() => {
                  if (!ed.isDestroyed) ed.view.dispatch(tr);
                }, 0);
              }
            }
          });
        }
      }

      updateActiveDoc((prev) => ({
        ...prev,
        content: json,
        wordCount: stats.words,
        sizeBytes,
        updatedAt: now,
      }));
    },
    onSelectionUpdate: ({editor: ed}) => {
      if (ed.isActive('table')) {
        if (activeTab !== 'table') setActiveTab('table');
      } else if (ed.isActive('image')) {
        if (activeTab !== 'picture') setActiveTab('picture');
      } else if (ed.isActive('shape')) {
        if (activeTab !== 'shape') setActiveTab('shape');
      } else if (activeTab === 'table' || activeTab === 'picture' || activeTab === 'shape') {
        setActiveTab('home');
      }
    },
  });

  // Sync editor content only when switching active document
  const loadedDocIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editor || !activeDoc) return;
    if (loadedDocIdRef.current !== activeDoc.id) {
      loadedDocIdRef.current = activeDoc.id;
      editor.commands.setContent(activeDoc.content, {emitUpdate: false});
      setSaveState('saved');
    }
    editor.setEditable(!activeDoc.metadata.readOnly);
  }, [editor, activeDoc?.id, activeDoc?.metadata.readOnly]);

  // Update Mail Merge preview chips live
  useEffect(() => {
    if (!editor || !activeDoc) return;
    const mm = activeDoc.mailMerge;
    const record = mm.previewMode ? mm.records[mm.activeRecordIndex] || {} : null;
    let changed = false;
    const tr = editor.state.tr;
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'mergeField') {
        const field = String(node.attrs.field || '');
        const desired = record ? record[field] ?? '' : undefined;
        if (node.attrs.previewValue !== desired) {
          tr.setNodeMarkup(pos, undefined, {...node.attrs, previewValue: desired});
          changed = true;
        }
      }
    });
    if (changed) {
      tr.setMeta('addToHistory', false);
      editor.view.dispatch(tr);
    }
  }, [editor, activeDoc?.mailMerge.previewMode, activeDoc?.mailMerge.activeRecordIndex, activeDoc?.mailMerge.records]);

  // Warn user on closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === 'unsaved' || saveState === 'saving') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = {...prev, ...patch};
      void saveSettings(next);
      return next;
    });
  }, []);

  const handleCreateFromTemplate = useCallback(
    async (tpl: DocumentTemplate) => {
      const doc = makeDocFromTemplate(tpl, settings);
      await saveDocument(doc);
      setDocuments((prev) => [doc, ...prev]);
      loadedDocIdRef.current = null;
      setActiveDocId(doc.id);
      setShowBackstage(false);
    },
    [settings]
  );

  const handleSaveNow = useCallback(async () => {
    if (!activeDoc) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    await persistDocument(activeDoc);
    pushToast(t.savedSuccess, 'success');
  }, [activeDoc, persistDocument, pushToast, t.savedSuccess]);

  const handleDuplicateDoc = useCallback(
    async (id: string) => {
      const target = documents.find((d) => d.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const copy: DocumentRecord = {
        ...structuredClone(target),
        id: generateId('doc'),
        title: `${target.title} (${settings.uiLanguage === 'ar' ? 'نسخة' : 'Copy'})`,
        createdAt: now,
        updatedAt: now,
        pinned: false,
        deletedAt: null,
      };
      await saveDocument(copy);
      setDocuments((prev) => [copy, ...prev]);
      pushToast(t.savedSuccess, 'success');
    },
    [documents, pushToast, settings.uiLanguage, t.savedSuccess]
  );

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const res = await importDocumentFile(file);
        if (res.encryptedEnvelope) {
          setPendingEncryptedFile({
            fileName: file.name,
            envelope: res.encryptedEnvelope,
            sizeBytes: file.size,
          });
          setDecryptPwd('');
          setDecryptError('');
          return;
        }
        const now = new Date().toISOString();
        const doc: DocumentRecord = {
          id: generateId('doc'),
          title: res.title,
          content: res.jsonDoc || {type: 'doc', content: [{type: 'paragraph'}]},
          direction: res.direction || settings.defaultDirection,
          pageSettings: {
            ...DEFAULT_PAGE_SETTINGS,
            headerText: res.headerText || DEFAULT_PAGE_SETTINGS.headerText,
            footerText: res.footerText || DEFAULT_PAGE_SETTINGS.footerText,
          },
          metadata: {
            author: settings.authorName,
            subject: '',
            keywords: '',
            category: 'general',
            readOnly: false,
            trackChangesEnabled: false,
            proofingLang: settings.defaultProofingLang,
          },
          comments: res.comments ? res.comments : [],
          citations: [],
          citationStyle: 'APA',
          footnotes: res.footnotes ? res.footnotes : [],
          customStyles: [],
          mailMerge: structuredClone(DEFAULT_MAIL_MERGE),
          pinned: false,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          wordCount: 0,
          pageCount: 1,
          sizeBytes: file.size,
        };
        await saveDocument(doc);
        setDocuments((prev) => [doc, ...prev]);
        loadedDocIdRef.current = null;
        setActiveDocId(doc.id);
        if (res.html && editor) {
          setTimeout(() => {
            editor.commands.setContent(res.html || '<p></p>');
          }, 50);
        }
        setImportReport(res.report);
        setActiveDialog('importReport');
        pushToast(t.importedSuccess, 'success');
      } catch (err) {
        pushToast(`${t.errorPrefix} ${err instanceof Error ? err.message : 'Import failed'}`, 'error');
      }
    },
    [editor, pushToast, settings, t.errorPrefix, t.importedSuccess]
  );

  const handleUnlockEncryptedFile = useCallback(async () => {
    if (!pendingEncryptedFile) return;
    if (!decryptPwd) {
      setDecryptError(settings.uiLanguage === 'ar' ? 'يرجى إدخال كلمة المرور.' : 'Please enter the password.');
      return;
    }
    setDecryptBusy(true);
    setDecryptError('');
    try {
      const plaintext = await decryptBackupPayload(pendingEncryptedFile.envelope, decryptPwd);
      const parsed = JSON.parse(plaintext) as Partial<DocumentRecord>;
      const now = new Date().toISOString();
      const restored: DocumentRecord = {
        ...makeDocFromTemplate(BUILT_IN_TEMPLATES[0], settings),
        ...parsed,
        id: generateId('doc'),
        title: parsed.title || pendingEncryptedFile.fileName.replace(/\.qalam\.enc\.json$/i, ''),
        content: parsed.content && typeof parsed.content === 'object' ? parsed.content : {type: 'doc', content: [{type: 'paragraph'}]},
        pageSettings: {...DEFAULT_PAGE_SETTINGS, ...(parsed.pageSettings || {})},
        metadata: {
          author: settings.authorName,
          subject: '',
          keywords: '',
          category: 'general',
          readOnly: false,
          trackChangesEnabled: false,
          proofingLang: settings.defaultProofingLang,
          ...(parsed.metadata || {}),
        },
        comments: Array.isArray(parsed.comments) ? parsed.comments : [],
        citations: Array.isArray(parsed.citations) ? parsed.citations : [],
        footnotes: Array.isArray(parsed.footnotes) ? parsed.footnotes : [],
        customStyles: Array.isArray(parsed.customStyles) ? parsed.customStyles : [],
        mailMerge: parsed.mailMerge || structuredClone(DEFAULT_MAIL_MERGE),
        pinned: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
        sizeBytes: pendingEncryptedFile.sizeBytes,
      };
      await saveDocument(restored);
      setDocuments((prev) => [restored, ...prev]);
      loadedDocIdRef.current = null;
      setActiveDocId(restored.id);
      setPendingEncryptedFile(null);
      setDecryptPwd('');
      pushToast(
        settings.uiLanguage === 'ar' ? 'تم فك التشفير واستيراد المستند بنجاح' : 'Encrypted backup decrypted & imported',
        'success'
      );
    } catch {
      setDecryptError(
        settings.uiLanguage === 'ar'
          ? 'كلمة المرور غير صحيحة أو الملف تالف.'
          : 'Wrong password or corrupted encrypted file.'
      );
    } finally {
      setDecryptBusy(false);
    }
  }, [decryptPwd, pendingEncryptedFile, pushToast, settings]);

  const handleExportEncrypted = useCallback(
    async (password: string) => {
      if (!activeDoc) return;
      const envelope = await encryptBackupPayload(JSON.stringify(activeDoc, null, 2), password);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {type: 'application/json;charset=utf-8'});
      triggerBlobDownload(blob, `${sanitizeFileName(activeDoc.title)}.qalam.enc.json`);
      pushToast(
        settings.uiLanguage === 'ar' ? 'تم تصدير النسخة الاحتياطية المشفّرة (AES-256)' : 'Encrypted backup exported (AES-256)',
        'success'
      );
    },
    [activeDoc, pushToast, settings.uiLanguage]
  );

  const handleArabicTransform = useCallback(
    (mode: 'stripTashkeel' | 'toHindi' | 'toLatin', selectionOnly = false) => {
      if (!editor || !activeDoc || activeDoc.metadata.readOnly) return;
      const {from, to} = editor.state.selection;
      const useSelection = selectionOnly || from !== to;
      const rangeFrom = useSelection && from !== to ? from : 0;
      const rangeTo = useSelection && from !== to ? to : editor.state.doc.content.size;
      const fn =
        mode === 'stripTashkeel'
          ? stripArabicTashkeel
          : mode === 'toHindi'
            ? convertDigitsToHindi
            : convertDigitsToLatin;
      const replacements: Array<{
        from: number;
        to: number;
        next: string;
        marks: Parameters<typeof editor.state.schema.text>[1];
      }> = [];
      editor.state.doc.nodesBetween(rangeFrom, rangeTo, (node, pos) => {
        if (!node.isText || !node.text) return;
        const startOffset = Math.max(0, rangeFrom - pos);
        const endOffset = Math.min(node.text.length, rangeTo - pos);
        if (startOffset >= endOffset) return;
        const slice = node.text.slice(startOffset, endOffset);
        const converted = fn(slice);
        if (converted !== slice) {
          replacements.push({
            from: pos + startOffset,
            to: pos + endOffset,
            next: converted,
            marks: node.marks,
          });
        }
      });
      if (replacements.length === 0) {
        pushToast(
          settings.uiLanguage === 'ar' ? 'لا يوجد نص يتطلب التحويل' : 'No matching text to transform',
          'info'
        );
        return;
      }
      const tr = editor.state.tr;
      for (let i = replacements.length - 1; i >= 0; i--) {
        const r = replacements[i];
        tr.replaceWith(r.from, r.to, editor.state.schema.text(r.next, r.marks));
      }
      editor.view.dispatch(tr);
      editor.commands.focus();
      const label =
        mode === 'stripTashkeel'
          ? settings.uiLanguage === 'ar'
            ? 'تمت إزالة التشكيل'
            : 'Tashkeel stripped'
          : mode === 'toHindi'
            ? settings.uiLanguage === 'ar'
              ? 'تم التحويل إلى الأرقام الهندية (١٢٣)'
              : 'Converted to Arabic-Indic digits'
            : settings.uiLanguage === 'ar'
              ? 'تم التحويل إلى الأرقام اللاتينية (123)'
              : 'Converted to Latin digits';
      pushToast(label, 'success');
    },
    [activeDoc, editor, pushToast, settings.uiLanguage]
  );

  const handleExport = useCallback(
    async (format: 'docx' | 'odt' | 'pdf' | 'html' | 'rtf' | 'md' | 'txt' | 'json') => {
      if (!activeDoc) return;
      try {
        if (format === 'docx') {
          await downloadDocx(activeDoc, settings.defaultFontFamily);
        } else if (format === 'odt') {
          await downloadOdt(activeDoc);
        } else if (format === 'pdf') {
          setShowBackstage(false);
          setShowPrintStudio(true);
          return;
        } else if (format === 'html') {
          downloadHtml(activeDoc, editor?.getHTML() || '');
        } else if (format === 'rtf') {
          downloadRtf(activeDoc);
        } else if (format === 'md') {
          downloadMarkdown(activeDoc);
        } else if (format === 'txt') {
          downloadTxt(activeDoc);
        } else if (format === 'json') {
          downloadJsonBackup(activeDoc);
        }
        pushToast(t.exportedSuccess, 'success');
      } catch (err) {
        pushToast(`${t.errorPrefix} ${err instanceof Error ? err.message : 'Export failed'}`, 'error');
      }
    },
    [activeDoc, editor, pushToast, settings.defaultFontFamily, t.errorPrefix, t.exportedSuccess]
  );

  // Global keyboard shortcuts matching Office ergonomics
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void handleSaveNow();
      } else if (key === 'p' && activeDoc) {
        e.preventDefault();
        setShowBackstage(false);
        setShowPrintStudio(true);
      } else if (key === 'f' && activeDoc) {
        e.preventDefault();
        setShowNavPane(true);
      } else if (key === 'h' && activeDoc) {
        e.preventDefault();
        setShowNavPane(true);
      } else if (key === 'k' && activeDoc) {
        e.preventDefault();
        setActiveDialog('link');
      } else if (key === 'n') {
        e.preventDefault();
        void handleCreateFromTemplate(BUILT_IN_TEMPLATES[0]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc, handleCreateFromTemplate, handleSaveNow]);

  const handleAddComment = useCallback(
    (content: string) => {
      if (!activeDoc || !editor) return;
      const {from, to} = editor.state.selection;
      const quotedText = from !== to ? editor.state.doc.textBetween(from, to, ' ').slice(0, 120) : '';
      const id = generateId('cmt');
      const newComment: DocumentComment = {
        id,
        author: settings.authorName,
        content,
        quotedText,
        createdAt: new Date().toISOString(),
        resolved: false,
        replies: [],
      };
      if (from !== to) {
        editor.chain().focus().setMark('comment', {commentId: id}).run();
      }
      updateActiveDoc((prev) => ({
        ...prev,
        comments: [newComment, ...prev.comments],
      }));
      setActiveCommentId(id);
      setShowReviewPanel(true);
    },
    [activeDoc, editor, settings.authorName, updateActiveDoc]
  );

  const acceptAllChanges = useCallback(() => {
    if (!editor) return;
    const tr = editor.state.tr;
    const insType = editor.schema.marks.trackInsert;
    const delType = editor.schema.marks.trackDelete;
    const deletions: Array<{from: number; to: number}> = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.isText) {
        if (delType && node.marks.some((m) => m.type === delType)) {
          deletions.push({from: pos, to: pos + node.nodeSize});
        } else if (insType && node.marks.some((m) => m.type === insType)) {
          tr.removeMark(pos, pos + node.nodeSize, insType);
        }
      }
    });
    for (let i = deletions.length - 1; i >= 0; i--) {
      tr.delete(deletions[i].from, deletions[i].to);
    }
    tr.setMeta('qalam-tc', true);
    editor.view.dispatch(tr);
  }, [editor]);

  const rejectAllChanges = useCallback(() => {
    if (!editor) return;
    const tr = editor.state.tr;
    const insType = editor.schema.marks.trackInsert;
    const delType = editor.schema.marks.trackDelete;
    const insertions: Array<{from: number; to: number}> = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.isText) {
        if (insType && node.marks.some((m) => m.type === insType)) {
          insertions.push({from: pos, to: pos + node.nodeSize});
        } else if (delType && node.marks.some((m) => m.type === delType)) {
          tr.removeMark(pos, pos + node.nodeSize, delType);
        }
      }
    });
    for (let i = insertions.length - 1; i >= 0; i--) {
      tr.delete(insertions[i].from, insertions[i].to);
    }
    tr.setMeta('qalam-tc', true);
    editor.view.dispatch(tr);
  }, [editor]);

  const handleGenerateMergedDoc = useCallback(async () => {
    if (!activeDoc) return;
    const mm = activeDoc.mailMerge;
    if (mm.records.length === 0) return;
    const baseText = extractPlainTextFromJson(activeDoc.content);
    const mergedBlocks: Array<Record<string, unknown>> = [];
    mm.records.forEach((rec, idx) => {
      const resolved = resolveMergeTemplate(baseText, rec);
      resolved.split(/\n+/).forEach((line) => {
        mergedBlocks.push({
          type: 'paragraph',
          attrs: {dir: activeDoc.direction},
          content: line ? [{type: 'text', text: line}] : [],
        });
      });
      if (idx < mm.records.length - 1) {
        mergedBlocks.push({type: 'pageBreak', attrs: {kind: 'page'}});
      }
    });
    const now = new Date().toISOString();
    const mergedDoc: DocumentRecord = {
      ...structuredClone(activeDoc),
      id: generateId('doc'),
      title: `${activeDoc.title} — ${settings.uiLanguage === 'ar' ? 'مدمج' : 'Merged'}`,
      content: {type: 'doc', content: mergedBlocks},
      createdAt: now,
      updatedAt: now,
      wordCount: computeTextStats(mergedBlocks.map((b) => extractPlainTextFromJson(b)).join('\n')).words,
    };
    await saveDocument(mergedDoc);
    setDocuments((prev) => [mergedDoc, ...prev]);
    loadedDocIdRef.current = null;
    setActiveDocId(mergedDoc.id);
    pushToast(t.savedSuccess, 'success');
  }, [activeDoc, pushToast, settings.uiLanguage, t.savedSuccess]);

  if (!initialized) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[var(--qalam-surface-subtle)] text-[var(--qalam-muted)] text-sm">
        {t.appName}...
      </div>
    );
  }

  const decryptModal = pendingEncryptedFile ? (
    <div
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={settings.uiLanguage === 'ar' ? 'فك تشفير النسخة الاحتياطية' : 'Decrypt Encrypted Backup'}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--qalam-border)] bg-[var(--qalam-surface)] p-5 shadow-2xl">
        <h2 className="text-base font-bold text-[var(--qalam-text)] mb-1">
          {settings.uiLanguage === 'ar' ? 'فتح نسخة احتياطية مشفّرة (AES-256)' : 'Unlock Encrypted Backup (AES-256)'}
        </h2>
        <p className="text-xs text-[var(--qalam-muted)] mb-3 break-all">{pendingEncryptedFile.fileName}</p>
        <input
          type="password"
          autoFocus
          value={decryptPwd}
          onChange={(e) => {
            setDecryptPwd(e.target.value);
            setDecryptError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleUnlockEncryptedFile();
          }}
          placeholder={settings.uiLanguage === 'ar' ? 'أدخل كلمة المرور...' : 'Enter backup password...'}
          className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-[var(--qalam-text)] mb-2"
        />
        {decryptError && <p className="text-xs text-red-600 dark:text-red-400 mb-2">{decryptError}</p>}
        <div className="flex items-center justify-end gap-2 mt-3">
          <button
            type="button"
            onClick={() => {
              setPendingEncryptedFile(null);
              setDecryptPwd('');
              setDecryptError('');
            }}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={decryptBusy}
            onClick={() => void handleUnlockEncryptedFile()}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#185ABD] text-white hover:bg-[#134A9E] disabled:opacity-50"
          >
            {decryptBusy
              ? settings.uiLanguage === 'ar'
                ? 'جارٍ فك التشفير...'
                : 'Decrypting...'
              : settings.uiLanguage === 'ar'
                ? 'فك التشفير والاستيراد'
                : 'Unlock & Import'}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Start Screen when no active document open
  if (!activeDoc) {
    return (
      <>
        <StartScreen
          documents={documents}
          templates={allTemplates}
          settings={settings}
          onCreateFromTemplate={handleCreateFromTemplate}
          onOpenDocument={(id) => {
            loadedDocIdRef.current = null;
            setActiveDocId(id);
          }}
          onImportFile={handleImportFile}
          onRenameDocument={(id, title) => {
            setDocuments((prev) =>
              prev.map((d) => {
                if (d.id !== id) return d;
                const up = {...d, title, updatedAt: new Date().toISOString()};
                void saveDocument(up);
                return up;
              })
            );
          }}
          onDuplicateDocument={handleDuplicateDoc}
          onTogglePin={(id) => {
            setDocuments((prev) =>
              prev.map((d) => {
                if (d.id !== id) return d;
                const up = {...d, pinned: !d.pinned};
                void saveDocument(up);
                return up;
              })
            );
          }}
          onSoftDelete={(id) => {
            setDocuments((prev) =>
              prev.map((d) => {
                if (d.id !== id) return d;
                const up = {...d, deletedAt: new Date().toISOString()};
                void saveDocument(up);
                return up;
              })
            );
          }}
          onRestoreDocument={(id) => {
            setDocuments((prev) =>
              prev.map((d) => {
                if (d.id !== id) return d;
                const up = {...d, deletedAt: null};
                void saveDocument(up);
                return up;
              })
            );
          }}
          onDeleteForever={(id) => {
            void deleteDocumentPermanently(id);
            setDocuments((prev) => prev.filter((d) => d.id !== id));
          }}
          onOpenSettings={() => setActiveDialog('settings')}
          onToggleLanguage={() =>
            handleUpdateSettings({uiLanguage: settings.uiLanguage === 'ar' ? 'en' : 'ar'})
          }
          onToggleTheme={() =>
            handleUpdateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
          }
        />
        <DialogHost
          activeDialog={activeDialog}
          editor={editor}
          doc={documents[0] || makeDocFromTemplate(BUILT_IN_TEMPLATES[0], settings)}
          allDocs={documents}
          settings={settings}
          customFonts={customFonts}
          importReport={importReport}
          onClose={() => setActiveDialog(null)}
          onUpdatePageSettings={() => {}}
          onUpdateSettings={handleUpdateSettings}
          onAddCitation={() => {}}
          onSetCitationStyle={() => {}}
          onUploadCustomFont={async (file) => {
            const reader = new FileReader();
            reader.onload = async () => {
              if (typeof reader.result !== 'string') return;
              const ext = (file.name.split('.').pop() || 'ttf').toLowerCase() as 'ttf' | 'otf' | 'woff2';
              const asset: CustomFontAsset = {
                id: generateId('fnt'),
                family: file.name.replace(/\.[^.]+$/, ''),
                format: ext,
                dataUrl: reader.result,
                addedAt: new Date().toISOString(),
              };
              await saveCustomFont(asset);
              await registerCustomFontInBrowser(asset);
              setCustomFonts((prev) => [asset, ...prev]);
              pushToast(t.savedSuccess, 'success');
            };
            reader.readAsDataURL(file);
          }}
          onDeleteCustomFont={async (id) => {
            await deleteCustomFont(id);
            setCustomFonts((prev) => prev.filter((f) => f.id !== id));
          }}
          onClearAllDocs={async () => {
            await clearAllDocuments();
            setDocuments([]);
          }}
        />
        {decryptModal}
        <OfflineIndicator lang={settings.uiLanguage} />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </>
    );
  }

  return (
    <div className="h-dvh w-full max-w-full flex flex-col bg-[var(--qalam-canvas)] overflow-hidden">
      {!focusMode && (
        <>
          <TitleBar
            doc={activeDoc}
            settings={settings}
            saveState={saveState}
            canUndo={Boolean(editor?.can().undo())}
            canRedo={Boolean(editor?.can().redo())}
            onHome={() => {
              void saveDocument(activeDoc);
              setActiveDocId(null);
            }}
            onRename={(title) => updateActiveDoc((prev) => ({...prev, title, updatedAt: new Date().toISOString()}))}
            onSave={() => void handleSaveNow()}
            onUndo={() => editor?.chain().focus().undo().run()}
            onRedo={() => editor?.chain().focus().redo().run()}
            onToggleLanguage={() =>
              handleUpdateSettings({uiLanguage: settings.uiLanguage === 'ar' ? 'en' : 'ar'})
            }
            onToggleTheme={() =>
              handleUpdateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
            }
            onOpenSearch={() => setShowNavPane(true)}
            onOpenPrintStudio={() => setShowPrintStudio(true)}
          />

          <Ribbon
            editor={editor}
            doc={activeDoc}
            settings={settings}
            customFonts={customFonts}
            activeTab={activeTab}
            collapsed={ribbonCollapsed}
            viewMode={viewMode}
            pageLayout={pageLayout}
            formatPainterActive={formatPainterActive}
            onSelectTab={setActiveTab}
            onToggleCollapse={() => setRibbonCollapsed((c) => !c)}
            onOpenFileBackstage={() => setShowBackstage(true)}
            onUpdatePageSettings={(patch) =>
              updateActiveDoc((prev) => ({
                ...prev,
                pageSettings: {...prev.pageSettings, ...patch},
                updatedAt: new Date().toISOString(),
              }))
            }
            onUpdateDocDirection={(dir) =>
              updateActiveDoc((prev) => ({...prev, direction: dir, updatedAt: new Date().toISOString()}))
            }
            onUpdateDocMetadata={(patch) =>
              updateActiveDoc((prev) => ({
                ...prev,
                metadata: {...prev.metadata, ...patch},
                updatedAt: new Date().toISOString(),
              }))
            }
            onUpdateSettings={(patch) => {
              handleUpdateSettings(patch);
              if (typeof patch.showNavigationPane === 'boolean') setShowNavPane(patch.showNavigationPane);
            }}
            onChangeView={setViewMode}
            onChangePageLayout={setPageLayout}
            onChangeZoom={setZoom}
            onToggleFormatPainter={() => {
              setFormatPainterActive((v) => !v);
              pushToast(settings.uiLanguage === 'ar' ? 'تم تفعيل نسخ التنسيق' : 'Format Painter toggled', 'info');
            }}
            onOpenDialog={setActiveDialog}
            onTogglePanel={(panel) => {
              if (panel === 'nav') setShowNavPane((v) => !v);
              else if (panel === 'review') setShowReviewPanel((v) => !v);
              else if (panel === 'mailings') setShowMailingsPanel((v) => !v);
            }}
            onToggleFocus={() => setFocusMode((v) => !v)}
            onToggleFullscreen={() => {
              if (!document.fullscreenElement) {
                void document.documentElement.requestFullscreen?.();
              } else {
                void document.exitFullscreen?.();
              }
            }}
            onAddComment={() => {
              setShowReviewPanel(true);
            }}
            onAcceptAllChanges={acceptAllChanges}
            onRejectAllChanges={rejectAllChanges}
            onInsertDate={() => {
              const formatted = new Intl.DateTimeFormat(activeDoc.direction === 'rtl' ? 'ar-SA' : 'en-US', {
                dateStyle: 'long',
              }).format(new Date());
              editor?.chain().focus().insertContent(formatted).run();
            }}
            onInsertSignature={() => {
              editor
                ?.chain()
                .focus()
                .insertContent([
                  {type: 'paragraph', attrs: {dir: activeDoc.direction}, content: [{type: 'text', text: '__________________________'}]},
                  {type: 'paragraph', attrs: {dir: activeDoc.direction}, content: [{type: 'text', text: activeDoc.metadata.author || t.authorLabel}]},
                ])
                .run();
            }}
            onInsertCoverPage={() => {
              editor
                ?.chain()
                .focus()
                .insertContentAt(0, [
                  {type: 'heading', attrs: {level: 1, textAlign: 'center'}, content: [{type: 'text', text: activeDoc.title}]},
                  {type: 'paragraph', attrs: {textAlign: 'center'}, content: [{type: 'text', text: activeDoc.metadata.author}]},
                  {type: 'pageBreak', attrs: {kind: 'page'}},
                ])
                .run();
            }}
            onInsertPageBreak={(kind) =>
              editor?.chain().focus().insertContent({type: 'pageBreak', attrs: {kind}}).run()
            }
            onInsertToc={() =>
              editor?.chain().focus().insertContent({type: 'toc', attrs: {title: t.insertToc}}).run()
            }
            onInsertBibliography={() => {
              const entries = sortBibliography(activeDoc.citations, activeDoc.citationStyle);
              if (entries.length === 0) {
                pushToast(
                  settings.uiLanguage === 'ar'
                    ? 'أضف مصدراً عبر "إدراج اقتباس" أولاً.'
                    : 'Add a source via Insert Citation first.',
                  'info'
                );
                return;
              }
              editor
                ?.chain()
                .focus()
                .insertContent([
                  {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: t.bibliography}]},
                  ...entries.map((entry) => ({
                    type: 'paragraph',
                    content: [{type: 'text', text: entry}],
                  })),
                ])
                .run();
            }}
            onInsertCaption={(kind) => {
              const label =
                kind === 'figure'
                  ? activeDoc.direction === 'rtl'
                    ? 'شكل 1: وصف الشكل التوضيحي'
                    : 'Figure 1: Description'
                  : activeDoc.direction === 'rtl'
                    ? 'جدول 1: وصف الجدول'
                    : 'Table 1: Description';
              editor?.chain().focus().insertContent({type: 'paragraph', attrs: {textAlign: 'center'}, content: [{type: 'text', text: label}]}).run();
            }}
            onInsertFootnote={(kind) => {
              const nextNum = activeDoc.footnotes.length + 1;
              const entryText =
                activeDoc.direction === 'rtl' ? `ملاحظة توضيحية رقم ${nextNum}` : `Explanatory note #${nextNum}`;
              editor
                ?.chain()
                .focus()
                .insertContent({type: 'footnoteMarker', attrs: {number: nextNum, text: entryText, kind}})
                .run();
              updateActiveDoc((prev) => ({
                ...prev,
                footnotes: [...prev.footnotes, {id: generateId('fn'), number: nextNum, text: entryText, kind}],
              }));
            }}
            onInsertMergeField={(field) =>
              editor?.chain().focus().insertContent({type: 'mergeField', attrs: {field}}).run()
            }
            onPastePlain={async () => {
              try {
                const txt = await navigator.clipboard.readText();
                if (txt) editor?.chain().focus().insertContent(txt).run();
              } catch {
                pushToast('Clipboard access unavailable', 'info');
              }
            }}
            onChangeCase={(mode) => {
              if (!editor) return;
              const {from, to} = editor.state.selection;
              if (from === to) return;
              const selected = editor.state.doc.textBetween(from, to, ' ');
              const next =
                mode === 'upper'
                  ? selected.toUpperCase()
                  : mode === 'lower'
                    ? selected.toLowerCase()
                    : selected.replace(/\b\w/g, (ch) => ch.toUpperCase());
              editor.chain().focus().insertContentAt({from, to}, next).run();
            }}
            onArabicTransform={(mode) => handleArabicTransform(mode, false)}
          />
        </>
      )}

      {focusMode && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="no-print fixed top-3 end-4 z-50 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--qalam-surface)] border border-[var(--qalam-border)] shadow-md hover:border-[#185ABD]"
        >
          {t.close} {t.focusMode}
        </button>
      )}

      {/* Workspace Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {showNavPane && !focusMode && (
          <NavigationPane
            editor={editor}
            doc={activeDoc}
            settings={settings}
            onClose={() => setShowNavPane(false)}
            onJumpToPage={(pageNum) => {
              const sc = containerScrollRef.current;
              if (!sc) return;
              const dims = getPageDimensionsPx(activeDoc.pageSettings);
              sc.scrollTo({top: (pageNum - 1) * dims.heightPx * (zoom / 100), behavior: 'smooth'});
            }}
          />
        )}

        <DocumentEditor
          editor={editor}
          doc={activeDoc}
          settings={settings}
          viewMode={viewMode}
          pageLayout={pageLayout}
          zoom={zoom}
          containerScrollRef={containerScrollRef}
          onUpdatePageCount={(count) => {
            if (activeDoc.pageCount !== count) {
              setDocuments((prev) => prev.map((d) => (d.id === activeDoc.id ? {...d, pageCount: count} : d)));
            }
          }}
          onUpdateHeaderFooter={(headerText, footerText) =>
            updateActiveDoc((prev) => ({
              ...prev,
              pageSettings: {...prev.pageSettings, headerText, footerText},
              updatedAt: new Date().toISOString(),
            }))
          }
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({x: e.clientX, y: e.clientY});
          }}
          onActiveCommentClick={(cid) => {
            setActiveCommentId(cid);
            setShowReviewPanel(true);
          }}
        />

        {showReviewPanel && !focusMode && (
          <ReviewPanel
            editor={editor}
            doc={activeDoc}
            settings={settings}
            personalDict={personalDict}
            activeCommentId={activeCommentId}
            onClose={() => setShowReviewPanel(false)}
            onAddComment={handleAddComment}
            onReplyComment={(cid, content) =>
              updateActiveDoc((prev) => ({
                ...prev,
                comments: prev.comments.map((c) =>
                  c.id === cid
                    ? {
                        ...c,
                        replies: [
                          ...c.replies,
                          {id: generateId('rep'), author: settings.authorName, content, createdAt: new Date().toISOString()},
                        ],
                      }
                    : c
                ),
              }))
            }
            onToggleResolveComment={(cid) =>
              updateActiveDoc((prev) => ({
                ...prev,
                comments: prev.comments.map((c) => (c.id === cid ? {...c, resolved: !c.resolved} : c)),
              }))
            }
            onDeleteComment={(cid) =>
              updateActiveDoc((prev) => ({
                ...prev,
                comments: prev.comments.filter((c) => c.id !== cid),
              }))
            }
            onAddDictWord={(word) => {
              const next = Array.from(new Set([...personalDict, word]));
              setPersonalDict(next);
              void savePersonalDictionary(next);
            }}
            onAcceptAllChanges={acceptAllChanges}
            onRejectAllChanges={rejectAllChanges}
            onToggleTrackChanges={() =>
              updateActiveDoc((prev) => ({
                ...prev,
                metadata: {...prev.metadata, trackChangesEnabled: !prev.metadata.trackChangesEnabled},
              }))
            }
          />
        )}

        {showMailingsPanel && !focusMode && (
          <MailingsBar
            doc={activeDoc}
            settings={settings}
            onClose={() => setShowMailingsPanel(false)}
            onUpdateMailMerge={(patch) =>
              updateActiveDoc((prev) => ({
                ...prev,
                mailMerge: {...prev.mailMerge, ...patch},
              }))
            }
            onInsertMergeField={(field) =>
              editor?.chain().focus().insertContent({type: 'mergeField', attrs: {field}}).run()
            }
            onGenerateMergedDoc={() => void handleGenerateMergedDoc()}
          />
        )}
      </div>

      {!focusMode && (
        <StatusBar
          doc={activeDoc}
          settings={settings}
          viewMode={viewMode}
          zoom={zoom}
          wordCount={activeDoc.wordCount}
          pageCount={activeDoc.pageCount}
          onChangeView={setViewMode}
          onChangeZoom={setZoom}
          onToggleDirection={() =>
            updateActiveDoc((prev) => ({
              ...prev,
              direction: prev.direction === 'rtl' ? 'ltr' : 'rtl',
              updatedAt: new Date().toISOString(),
            }))
          }
          onOpenWordCount={() => setActiveDialog('wordCount')}
        />
      )}

      {showBackstage && (
        <BackstageView
          doc={activeDoc}
          settings={settings}
          versions={versions}
          onClose={() => setShowBackstage(false)}
          onGoHome={() => {
            setShowBackstage(false);
            void saveDocument(activeDoc);
            setActiveDocId(null);
          }}
          onSaveNow={() => void handleSaveNow()}
          onDuplicate={() => void handleDuplicateDoc(activeDoc.id)}
          onSaveAsTemplate={async () => {
            const tpl: DocumentTemplate = {
              id: generateId('tpl'),
              titleAr: activeDoc.title,
              titleEn: activeDoc.title,
              category: 'custom',
              descriptionAr: 'قالب مخصص',
              descriptionEn: 'Custom template',
              direction: activeDoc.direction,
              accentColor: '#185ABD',
              pageSettings: structuredClone(activeDoc.pageSettings),
              content: structuredClone(activeDoc.content),
              isCustom: true,
            };
            await saveCustomTemplate(tpl);
            setCustomTemplates((prev) => [tpl, ...prev]);
            pushToast(t.templateSaved, 'success');
          }}
          onImportFile={handleImportFile}
          onExport={(fmt) => void handleExport(fmt)}
          onUpdateMetadata={(patch) =>
            updateActiveDoc((prev) => ({
              ...prev,
              metadata: {...prev.metadata, ...patch},
              updatedAt: new Date().toISOString(),
            }))
          }
          onCreateSnapshot={async () => {
            const snap: VersionSnapshot = {
              id: generateId('ver'),
              documentId: activeDoc.id,
              label: `${settings.uiLanguage === 'ar' ? 'إصدار' : 'Version'} ${versions.length + 1}`,
              createdAt: new Date().toISOString(),
              wordCount: activeDoc.wordCount,
              content: structuredClone(activeDoc.content),
              pageSettings: structuredClone(activeDoc.pageSettings),
            };
            await saveVersion(snap, settings.maxVersionsPerDoc);
            setVersions((prev) => [snap, ...prev]);
            pushToast(t.snapshotSaved, 'success');
          }}
          onRestoreSnapshot={(snap) => {
            editor?.commands.setContent(snap.content);
            updateActiveDoc((prev) => ({
              ...prev,
              content: structuredClone(snap.content),
              pageSettings: structuredClone(snap.pageSettings),
              updatedAt: new Date().toISOString(),
            }));
            pushToast(t.versionRestored, 'success');
          }}
          onOpenSettings={() => setActiveDialog('settings')}
          onExportEncrypted={handleExportEncrypted}
          onOpenPrintStudio={() => setShowPrintStudio(true)}
        />
      )}

      {contextMenu && editor && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          editor={editor}
          lang={settings.uiLanguage}
          onClose={() => setContextMenu(null)}
          onOpenLink={() => setActiveDialog('link')}
          onAddComment={() => setShowReviewPanel(true)}
        />
      )}

      <DialogHost
        activeDialog={activeDialog}
        editor={editor}
        doc={activeDoc}
        allDocs={documents}
        settings={settings}
        customFonts={customFonts}
        importReport={importReport}
        onClose={() => setActiveDialog(null)}
        onUpdatePageSettings={(patch) =>
          updateActiveDoc((prev) => ({
            ...prev,
            pageSettings: {...prev.pageSettings, ...patch},
            updatedAt: new Date().toISOString(),
          }))
        }
        onUpdateSettings={handleUpdateSettings}
        onAddCitation={(src: CitationSource) =>
          updateActiveDoc((prev) => ({...prev, citations: [...prev.citations, src]}))
        }
        onSetCitationStyle={(style: CitationStyle) =>
          updateActiveDoc((prev) => ({...prev, citationStyle: style}))
        }
        onUploadCustomFont={async (file) => {
          const reader = new FileReader();
          reader.onload = async () => {
            if (typeof reader.result !== 'string') return;
            const ext = (file.name.split('.').pop() || 'ttf').toLowerCase() as 'ttf' | 'otf' | 'woff2';
            const asset: CustomFontAsset = {
              id: generateId('fnt'),
              family: file.name.replace(/\.[^.]+$/, ''),
              format: ext,
              dataUrl: reader.result,
              addedAt: new Date().toISOString(),
            };
            await saveCustomFont(asset);
            await registerCustomFontInBrowser(asset);
            setCustomFonts((prev) => [asset, ...prev]);
            pushToast(t.savedSuccess, 'success');
          };
          reader.readAsDataURL(file);
        }}
        onDeleteCustomFont={async (id) => {
          await deleteCustomFont(id);
          setCustomFonts((prev) => prev.filter((f) => f.id !== id));
        }}
        onClearAllDocs={async () => {
          await clearAllDocuments();
          setDocuments([]);
          setActiveDocId(null);
        }}
      />

      <MiniToolbar
        editor={editor}
        settings={settings}
        readOnly={activeDoc.metadata.readOnly}
        onOpenLink={() => setActiveDialog('link')}
        onAddComment={() => setShowReviewPanel(true)}
        onTransformSelection={(mode) => handleArabicTransform(mode, true)}
      />

      {showPrintStudio && (
        <PrintStudioModal
          doc={activeDoc}
          htmlBody={editor?.getHTML() || ''}
          settings={settings}
          onClose={() => setShowPrintStudio(false)}
          onNotify={pushToast}
        />
      )}

      {decryptModal}
      <OfflineIndicator lang={settings.uiLanguage} />
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
    </div>
  );
}
