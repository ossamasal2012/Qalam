import {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FileDown,
  FileText,
  History,
  Info,
  Lock,
  Printer,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {AppSettings, DocumentRecord, VersionSnapshot} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {formatFileSize} from '../utils/metrics';

type BackstageSection = 'info' | 'save' | 'export' | 'print' | 'versions' | 'protect';

interface BackstageViewProps {
  doc: DocumentRecord;
  settings: AppSettings;
  versions: VersionSnapshot[];
  onClose: () => void;
  onGoHome: () => void;
  onSaveNow: () => void;
  onDuplicate: () => void;
  onSaveAsTemplate: () => void;
  onImportFile: (file: File) => void;
  onExport: (format: 'docx' | 'odt' | 'pdf' | 'html' | 'rtf' | 'md' | 'txt' | 'json') => void;
  onUpdateMetadata: (patch: Partial<DocumentRecord['metadata']>) => void;
  onCreateSnapshot: () => void;
  onRestoreSnapshot: (snap: VersionSnapshot) => void;
  onOpenSettings: () => void;
  onExportEncrypted: (password: string) => Promise<void>;
  onOpenPrintStudio: () => void;
}

export function BackstageView({
  doc,
  settings,
  versions,
  onClose,
  onGoHome,
  onSaveNow,
  onDuplicate,
  onSaveAsTemplate,
  onImportFile,
  onExport,
  onUpdateMetadata,
  onCreateSnapshot,
  onRestoreSnapshot,
  onOpenSettings,
  onExportEncrypted,
  onOpenPrintStudio,
}: BackstageViewProps) {
  const t = getTranslations(settings.uiLanguage);
  const [section, setSection] = useState<BackstageSection>('info');
  const [encPassword, setEncPassword] = useState('');
  const [encConfirm, setEncConfirm] = useState('');
  const [encError, setEncError] = useState('');
  const [encBusy, setEncBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const BackIcon = settings.uiLanguage === 'ar' ? ArrowRight : ArrowLeft;

  const nav: Array<{id: BackstageSection; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'info', label: t.fileInfo, icon: Info},
    {id: 'save', label: t.fileSave, icon: Save},
    {id: 'export', label: t.fileExport, icon: Download},
    {id: 'print', label: t.filePrint, icon: Printer},
    {id: 'versions', label: t.fileVersions, icon: History},
    {id: 'protect', label: t.fileProtect, icon: ShieldCheck},
  ];

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(settings.uiLanguage === 'ar' ? 'ar-SA' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex flex-col sm:flex-row bg-[var(--qalam-surface)] text-[var(--qalam-text)] overflow-hidden">
      <input
        ref={fileRef}
        type="file"
        accept=".docx,.odt,.html,.htm,.md,.txt,.rtf,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportFile(f);
            onClose();
          }
          e.target.value = '';
        }}
      />

      {/* Sapphire Backstage Rail */}
      <aside className="w-full sm:w-56 bg-[#185ABD] dark:bg-[#132238] text-white flex flex-row sm:flex-col items-center sm:items-stretch py-2 sm:py-4 px-2 sm:px-0 shrink-0 select-none overflow-x-auto sm:overflow-y-auto qalam-scroll">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-medium text-white/90 hover:bg-white/15 sm:mb-3 shrink-0 rounded sm:rounded-none"
        >
          <BackIcon className="w-4 h-4 shrink-0" />
          <span>{t.close}</span>
        </button>

        <nav className="flex-1 flex flex-row sm:flex-col gap-1 sm:gap-0.5 sm:px-2 shrink-0">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded text-xs sm:text-sm whitespace-nowrap transition-colors shrink-0 ${
                  section === item.id ? 'bg-white/20 font-semibold' : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="hidden sm:block my-2 border-t border-white/20" />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded text-xs sm:text-sm whitespace-nowrap text-white/85 hover:bg-white/10 shrink-0"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>{t.fileImport}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded text-xs sm:text-sm whitespace-nowrap text-white/85 hover:bg-white/10 shrink-0"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{t.fileSettings}</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded text-xs sm:text-sm whitespace-nowrap text-white/85 hover:bg-white/10 shrink-0"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>{t.fileClose}</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-y-auto qalam-scroll p-4 sm:p-10">
        <div className="max-w-3xl space-y-6">
          {section === 'info' && (
            <>
              <h1 className="text-2xl font-bold">{doc.title}</h1>
              <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-[var(--qalam-border)]">
                <div className="space-y-3 text-sm">
                  <h2 className="font-semibold text-[var(--qalam-text)]">{t.docProperties}</h2>
                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--qalam-muted)]">{t.authorLabel}</span>
                    <input
                      type="text"
                      value={doc.metadata.author}
                      onChange={(e) => onUpdateMetadata({author: e.target.value})}
                      className="w-full h-9 px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--qalam-muted)]">{t.subjectLabel}</span>
                    <input
                      type="text"
                      value={doc.metadata.subject}
                      onChange={(e) => onUpdateMetadata({subject: e.target.value})}
                      className="w-full h-9 px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[var(--qalam-muted)]">{t.keywordsLabel}</span>
                    <input
                      type="text"
                      value={doc.metadata.keywords}
                      onChange={(e) => onUpdateMetadata({keywords: e.target.value})}
                      className="w-full h-9 px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]"
                    />
                  </label>
                </div>

                <div className="space-y-2.5 text-xs bg-[var(--qalam-surface-subtle)] p-5 rounded-md border border-[var(--qalam-border)]">
                  <div className="flex justify-between">
                    <span className="text-[var(--qalam-muted)]">{t.sizeLabel}</span>
                    <span className="font-medium tabular-nums inline-block" dir="ltr">{formatFileSize(doc.sizeBytes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--qalam-muted)]">{t.pages}</span>
                    <span className="font-medium tabular-nums">{doc.pageCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--qalam-muted)]">{t.words}</span>
                    <span className="font-medium tabular-nums">{doc.wordCount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--qalam-muted)]">{t.docDirection}</span>
                    <span className="font-medium uppercase inline-block" dir="ltr">{doc.direction}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[var(--qalam-border)]">
                    <span className="text-[var(--qalam-muted)]">{t.createdLabel}</span>
                    <span>{formatDate(doc.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--qalam-muted)]">{t.modifiedLabel}</span>
                    <span>{formatDate(doc.updatedAt)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'save' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">{t.fileSave}</h1>
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSaveNow();
                    onClose();
                  }}
                  className="flex items-center gap-3 p-4 rounded-md border border-[var(--qalam-border)] hover:border-[#185ABD] text-start"
                >
                  <Save className="w-5 h-5 text-[#185ABD]" />
                  <div>
                    <div className="text-sm font-semibold">{t.save}</div>
                    <div className="text-xs text-[var(--qalam-muted)]">{t.saved}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDuplicate();
                    onClose();
                  }}
                  className="flex items-center gap-3 p-4 rounded-md border border-[var(--qalam-border)] hover:border-[#185ABD] text-start"
                >
                  <Copy className="w-5 h-5 text-[#185ABD]" />
                  <div>
                    <div className="text-sm font-semibold">{t.fileSaveCopy}</div>
                    <div className="text-xs text-[var(--qalam-muted)]">{t.duplicate}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveAsTemplate();
                    onClose();
                  }}
                  className="flex items-center gap-3 p-4 rounded-md border border-[var(--qalam-border)] hover:border-[#185ABD] text-start"
                >
                  <FileDown className="w-5 h-5 text-[#185ABD]" />
                  <div>
                    <div className="text-sm font-semibold">{t.fileSaveTemplate}</div>
                    <div className="text-xs text-[var(--qalam-muted)]">{t.catCustom}</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {section === 'export' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">{t.fileExport}</h1>
              <div className="grid sm:grid-cols-2 gap-3">
                {(
                  [
                    {id: 'docx', title: t.exportDocx, desc: 'OOXML standard · RTL, tables, images, headers'},
                    {id: 'pdf', title: t.exportPdf, desc: 'Vector print-to-PDF with sharp Arabic shaping'},
                    {id: 'odt', title: t.exportOdt, desc: 'OpenDocument XML archive (LibreOffice)'},
                    {id: 'html', title: t.exportHtml, desc: 'Self-contained printable HTML document'},
                    {id: 'rtf', title: t.exportRtf, desc: 'Rich Text Format with Unicode Arabic'},
                    {id: 'md', title: t.exportMd, desc: 'Clean Markdown text export'},
                    {id: 'txt', title: t.exportTxt, desc: 'Plain UTF-8 text'},
                    {id: 'json', title: t.exportJson, desc: 'Lossless Qalam structured JSON backup'},
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`export-${item.id}`}
                    onClick={() => onExport(item.id)}
                    className="flex items-start gap-3 p-4 rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] hover:border-[#185ABD] text-start transition-colors"
                  >
                    <Download className="w-5 h-5 text-[#185ABD] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold">{item.title}</div>
                      <div className="text-xs text-[var(--qalam-muted)] mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === 'print' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">{t.filePrint}</h1>
              <p className="text-sm text-[var(--qalam-muted)]">
                {settings.uiLanguage === 'ar'
                  ? 'مطبعة قلم تمنحك استوديو طباعة احترافي داخل الموقع نفسه: معاينة حية للألواح، توليد PDF جاهز للمطبعة بدون نافذة المتصفح، فرض الكتيبات (Booklet RTL/LTR)، تخطيط N-Up وPoster، هوامش النزيف (Bleed)، علامات القص والتطابق وأشرطة CMYK، العلامة المائية والأختام، والقلب الأفقي للطباعة الحرارية.'
                  : 'Qalam Print Studio gives you full in-app prepress controls: live sheet preview, direct print-ready PDF export, RTL/LTR booklet imposition, N-Up & poster tiling, bleed, crop/registration/CMYK marks, watermarks, stamps, and mirror flip.'}
              </p>
              <div className="p-4 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-xs grid grid-cols-2 gap-3 tabular-nums">
                <div><strong>{t.pageSize}:</strong> {doc.pageSettings.size}</div>
                <div><strong>{t.orientation}:</strong> {doc.pageSettings.orientation}</div>
                <div><strong>{t.pages}:</strong> {doc.pageCount}</div>
                <div><strong>{t.margins}:</strong> {doc.pageSettings.margins.top}mm / {doc.pageSettings.margins.left}mm</div>
              </div>
              <button
                type="button"
                data-testid="backstage-open-print-studio"
                onClick={() => {
                  onClose();
                  onOpenPrintStudio();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#185ABD] text-white font-semibold text-sm hover:bg-[#134A9E]"
              >
                <Printer className="w-4 h-4" />
                {settings.uiLanguage === 'ar' ? 'فتح مطبعة قلم (استوديو الطباعة الكامل)' : 'Open Qalam Print Studio'}
              </button>
            </div>
          )}

          {section === 'versions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">{t.fileVersions}</h1>
                <button
                  type="button"
                  onClick={onCreateSnapshot}
                  className="px-3.5 py-2 text-xs font-semibold rounded bg-[#185ABD] text-white hover:bg-[#134A9E]"
                >
                  {t.createSnapshot}
                </button>
              </div>
              {versions.length === 0 ? (
                <p className="text-sm text-[var(--qalam-muted)]">
                  {settings.uiLanguage === 'ar' ? 'لا توجد إصدارات محفوظة بعد.' : 'No snapshots saved yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[var(--qalam-border)] border border-[var(--qalam-border)] rounded-md">
                  {versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-4 p-3.5">
                      <div>
                        <div className="text-sm font-medium">{v.label}</div>
                        <div className="text-xs text-[var(--qalam-muted)] tabular-nums">
                          {formatDate(v.createdAt)} · {v.wordCount} {t.words}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreSnapshot(v);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[var(--qalam-border)] hover:border-[#185ABD]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.restoreVersion}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'protect' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold">{t.fileProtect}</h1>
              <label className="flex items-center justify-between p-4 rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] cursor-pointer">
                <div className="flex items-center gap-3">
                  <Lock className="w-5 h-5 text-[#185ABD]" />
                  <div>
                    <div className="text-sm font-semibold">{t.lockDocument}</div>
                    <div className="text-xs text-[var(--qalam-muted)]">
                      {settings.uiLanguage === 'ar'
                        ? 'يمنع التعديل العرضي داخل المحرر حتى تعيد فتح التحرير.'
                        : 'Prevents accidental editing inside the editor until unlocked.'}
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={doc.metadata.readOnly}
                  onChange={(e) => onUpdateMetadata({readOnly: e.target.checked})}
                  className="accent-[#185ABD] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-4 rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] cursor-pointer">
                <div>
                  <div className="text-sm font-semibold">{t.stripMetadata}</div>
                  <div className="text-xs text-[var(--qalam-muted)]">
                    {settings.uiLanguage === 'ar'
                      ? 'يحذف اسم المؤلف والكلمات المفتاحية عند تصدير ملفات DOCX/HTML/ODT.'
                      : 'Removes author name and keywords when exporting DOCX/HTML/ODT files.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(doc.metadata.stripMetadataOnExport)}
                  onChange={(e) => onUpdateMetadata({stripMetadataOnExport: e.target.checked})}
                  className="accent-[#185ABD] w-4 h-4"
                />
              </label>

              <form
                className="p-4 rounded-md border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setEncError('');
                  if (encPassword.length < 4) {
                    setEncError(
                      settings.uiLanguage === 'ar'
                        ? 'كلمة المرور يجب أن تتكون من 4 أحرف على الأقل.'
                        : 'Password must be at least 4 characters.'
                    );
                    return;
                  }
                  if (encPassword !== encConfirm) {
                    setEncError(
                      settings.uiLanguage === 'ar'
                        ? 'كلمتا المرور غير متطابقتين.'
                        : 'Passwords do not match.'
                    );
                    return;
                  }
                  try {
                    setEncBusy(true);
                    await onExportEncrypted(encPassword);
                    setEncPassword('');
                    setEncConfirm('');
                  } catch (err) {
                    setEncError(err instanceof Error ? err.message : 'Encryption failed');
                  } finally {
                    setEncBusy(false);
                  }
                }}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {settings.uiLanguage === 'ar' ? 'نسخة احتياطية مشفّرة (AES-256-GCM)' : 'Encrypted Backup (AES-256-GCM)'}
                    </div>
                    <div className="text-xs text-[var(--qalam-muted)]">
                      {settings.uiLanguage === 'ar'
                        ? 'يشفّر المستند بالكامل داخل المتصفح عبر Web Crypto API مع اشتقاق PBKDF2 قبل تنزيل الملف.'
                        : 'Encrypts the entire document locally in your browser using Web Crypto AES-256-GCM and PBKDF2 before download.'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    value={encPassword}
                    onChange={(e) => setEncPassword(e.target.value)}
                    placeholder={settings.uiLanguage === 'ar' ? 'كلمة المرور' : 'Password'}
                    aria-label={settings.uiLanguage === 'ar' ? 'كلمة المرور' : 'Password'}
                    className="h-9 w-full min-w-0 px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                  />
                  <input
                    type="password"
                    value={encConfirm}
                    onChange={(e) => setEncConfirm(e.target.value)}
                    placeholder={settings.uiLanguage === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm password'}
                    aria-label={settings.uiLanguage === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm password'}
                    className="h-9 w-full min-w-0 px-3 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
                  />
                </div>
                {encError && <p className="text-xs text-red-600 dark:text-red-400">{encError}</p>}
                <button
                  type="submit"
                  disabled={encBusy}
                  data-testid="btn-export-encrypted"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#185ABD] hover:bg-[#134A9E] text-white disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {encBusy
                    ? settings.uiLanguage === 'ar' ? 'جارٍ التشفير...' : 'Encrypting...'
                    : settings.uiLanguage === 'ar' ? 'تصدير نسخة مشفّرة' : 'Export Encrypted Backup'}
                </button>
              </form>

              <p className="text-xs text-[var(--qalam-muted)] leading-relaxed">
                {settings.uiLanguage === 'ar'
                  ? 'ملاحظة أمنية شفافة: قفل القراءة فقط داخل المتصفح لا يشفّر ملف .docx بكلمة مرور OOXML. للمشاركة المشفّرة استخدم "نسخة احتياطية مشفّرة" أعلاه (يمكن استيرادها مجدداً من قائمة الملفات).'
                  : 'Security note: local read-only mode does not add OOXML password encryption to .docx files. Use Encrypted Backup above for cryptographically protected storage and sharing.'}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
