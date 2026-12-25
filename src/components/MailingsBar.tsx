import {useRef} from 'react';
import {ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, Play, Upload, X} from 'lucide-react';
import type {AppSettings, DocumentRecord} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {parseCsv, serializeToCsv} from '../utils/csv';
import {parseXlsxBuffer} from '../utils/xlsxParser';

interface MailingsBarProps {
  doc: DocumentRecord;
  settings: AppSettings;
  onClose: () => void;
  onUpdateMailMerge: (patch: Partial<DocumentRecord['mailMerge']>) => void;
  onInsertMergeField: (field: string) => void;
  onGenerateMergedDoc: () => void;
}

export function MailingsBar({
  doc,
  settings,
  onClose,
  onUpdateMailMerge,
  onInsertMergeField,
  onGenerateMergedDoc,
}: MailingsBarProps) {
  const t = getTranslations(settings.uiLanguage);
  const fileRef = useRef<HTMLInputElement>(null);
  const mm = doc.mailMerge;
  const activeRecord = mm.records[mm.activeRecordIndex] || {};

  const handleSpreadsheetUpload = async (file: File) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let parsed: {headers: string[]; rows: Record<string, string>[]};
    if (ext === 'xlsx') {
      const buf = await file.arrayBuffer();
      parsed = await parseXlsxBuffer(buf);
    } else {
      const text = await file.text();
      parsed = parseCsv(text);
    }
    if (parsed.headers.length > 0 && parsed.rows.length > 0) {
      onUpdateMailMerge({
        enabled: true,
        fields: parsed.headers,
        records: parsed.rows,
        activeRecordIndex: 0,
      });
    }
  };

  const downloadCsvTemplate = () => {
    const csv = serializeToCsv(mm.fields, mm.records);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recipients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="no-print w-72 sm:w-80 bg-[var(--qalam-surface)] border-s border-[var(--qalam-border)] flex flex-col shrink-0 h-full overflow-hidden">
      <input
        ref={fileRef}
        type="file"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleSpreadsheetUpload(f);
          e.target.value = '';
        }}
      />
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--qalam-border)]">
        <span className="text-xs font-bold text-[var(--qalam-text)] flex items-center gap-1.5">
          <FileSpreadsheet className="w-4 h-4 text-[#185ABD]" />
          {t.tabMailings}
        </span>
        <button type="button" onClick={onClose} aria-label={t.close} className="p-1 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto qalam-scroll p-3 space-y-4 text-xs">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10 font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            {settings.uiLanguage === 'ar' ? 'استيراد CSV / Excel' : 'Import CSV / Excel'}
          </button>
          <button
            type="button"
            onClick={downloadCsvTemplate}
            title={t.download}
            aria-label={t.download}
            className="px-2.5 py-2 rounded border border-[var(--qalam-border)] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Merge Mode */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded bg-[var(--qalam-surface-subtle)] border border-[var(--qalam-border)]">
          {(
            [
              {id: 'letters', label: t.mailLetters},
              {id: 'envelopes', label: t.mailEnvelopes},
              {id: 'labels', label: t.mailLabels},
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onUpdateMailMerge({mode: mode.id})}
              className={`py-1 rounded text-[11px] font-medium ${
                mm.mode === mode.id ? 'bg-[var(--qalam-surface)] text-[#185ABD] shadow-sm' : 'text-[var(--qalam-muted)]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Insertable Fields */}
        <div className="space-y-1.5">
          <div className="font-semibold text-[var(--qalam-muted)]">{t.insertMergeField}</div>
          <div className="flex flex-wrap gap-1.5">
            {mm.fields.map((field) => (
              <button
                key={field}
                type="button"
                onClick={() => onInsertMergeField(field)}
                className="px-2 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-[#185ABD] dark:text-[#64A1EE] hover:bg-blue-100"
              >
                + «{field}»
              </button>
            ))}
          </div>
        </div>

        {/* Live Record Navigator */}
        <div className="p-3 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] space-y-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => onUpdateMailMerge({previewMode: !mm.previewMode})}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${
                mm.previewMode
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[var(--qalam-surface)] border-[var(--qalam-border)]'
              }`}
            >
              <Eye className="w-3 h-3" />
              {t.previewResults}
            </button>
            <div className="flex items-center gap-1 tabular-nums">
              <button
                type="button"
                aria-label={t.prevRecord}
                onClick={() =>
                  onUpdateMailMerge({
                    activeRecordIndex: Math.max(0, mm.activeRecordIndex - 1),
                  })
                }
                className="p-1 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="px-1.5 text-[11px]">
                {mm.records.length ? mm.activeRecordIndex + 1 : 0} / {mm.records.length}
              </span>
              <button
                type="button"
                aria-label={t.nextRecord}
                onClick={() =>
                  onUpdateMailMerge({
                    activeRecordIndex: Math.min(mm.records.length - 1, mm.activeRecordIndex + 1),
                  })
                }
                className="p-1 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)]"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="space-y-1 text-[11px] divide-y divide-[var(--qalam-border)]">
            {mm.fields.map((f) => (
              <div key={f} className="pt-1 flex justify-between gap-2">
                <span className="text-[var(--qalam-muted)]">{f}</span>
                <span className="font-medium truncate">{activeRecord[f] || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onGenerateMergedDoc}
          disabled={mm.records.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded bg-[#185ABD] text-white font-semibold hover:bg-[#134A9E] disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5" />
          {t.mergeAll}
        </button>
      </div>
    </aside>
  );
}
