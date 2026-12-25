import {useMemo, useState} from 'react';
import type {Editor} from '@tiptap/react';
import {Check, MessageSquare, RotateCcw, Send, SpellCheck, Trash2, X} from 'lucide-react';
import type {AppSettings, DocumentComment, DocumentRecord} from '../document-model/types';
import {getTranslations} from '../localization/i18n';
import {extractPlainTextFromJson} from '../utils/metrics';
import {runLocalSpellCheck} from '../utils/spellcheck';

interface ReviewPanelProps {
  editor: Editor | null;
  doc: DocumentRecord;
  settings: AppSettings;
  personalDict: string[];
  activeCommentId: string | null;
  onClose: () => void;
  onAddComment: (content: string) => void;
  onReplyComment: (commentId: string, text: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onAddDictWord: (word: string) => void;
  onAcceptAllChanges: () => void;
  onRejectAllChanges: () => void;
  onToggleTrackChanges: () => void;
}

export function ReviewPanel({
  editor,
  doc,
  settings,
  personalDict,
  activeCommentId,
  onClose,
  onAddComment,
  onReplyComment,
  onToggleResolveComment,
  onDeleteComment,
  onAddDictWord,
  onAcceptAllChanges,
  onRejectAllChanges,
  onToggleTrackChanges,
}: ReviewPanelProps) {
  const t = getTranslations(settings.uiLanguage);
  const [tab, setTab] = useState<'comments' | 'changes' | 'spell'>('comments');
  const [newCommentText, setNewCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [ignoredWords, setIgnoredWords] = useState<string[]>([]);

  const spellIssues = useMemo(() => {
    const plain = extractPlainTextFromJson(doc.content);
    return runLocalSpellCheck(plain, personalDict, ignoredWords);
  }, [doc.content, personalDict, ignoredWords]);

  // Extract live tracked insertions/deletions from ProseMirror doc
  const trackedMarks = useMemo(() => {
    if (!editor) return [];
    const list: Array<{id: string; type: 'insert' | 'delete'; author: string; text: string; from: number; to: number}> = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text) {
        for (const mark of node.marks) {
          if (mark.type.name === 'trackInsert' || mark.type.name === 'trackDelete') {
            list.push({
              id: String(mark.attrs.changeId || pos),
              type: mark.type.name === 'trackInsert' ? 'insert' : 'delete',
              author: String(mark.attrs.author || settings.authorName),
              text: node.text,
              from: pos,
              to: pos + node.nodeSize,
            });
          }
        }
      }
    });
    return list;
  }, [editor, doc.content, settings.authorName]);

  const applySingleChange = (from: number, to: number, type: 'insert' | 'delete', accept: boolean) => {
    if (!editor) return;
    const markName = type === 'insert' ? 'trackInsert' : 'trackDelete';
    const markType = editor.schema.marks[markName];
    const tr = editor.state.tr;
    if ((type === 'insert' && accept) || (type === 'delete' && !accept)) {
      if (markType) tr.removeMark(from, to, markType);
    } else {
      tr.delete(from, to);
    }
    editor.view.dispatch(tr);
  };

  const applySpellFix = (word: string, suggestion: string) => {
    if (!editor) return;
    let done = false;
    editor.state.doc.descendants((node, pos) => {
      if (done) return false;
      if (node.isText && node.text) {
        const idx = node.text.indexOf(word);
        if (idx >= 0) {
          editor.chain().focus().insertContentAt({from: pos + idx, to: pos + idx + word.length}, suggestion).run();
          done = true;
          return false;
        }
      }
      return true;
    });
  };

  return (
    <aside className="no-print w-72 sm:w-80 bg-[var(--qalam-surface)] border-s border-[var(--qalam-border)] flex flex-col shrink-0 h-full overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--qalam-border)]">
        <span className="text-xs font-bold text-[var(--qalam-text)]">{t.tabReview}</span>
        <button type="button" onClick={onClose} aria-label={t.close} className="p-1 text-[var(--qalam-muted)] hover:text-[var(--qalam-text)] rounded">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 border-b border-[var(--qalam-border)] text-[11px]">
        <button
          type="button"
          onClick={() => setTab('comments')}
          className={`py-2 font-medium border-b-2 ${tab === 'comments' ? 'border-[#185ABD] text-[#185ABD] dark:text-[#4A8FE7]' : 'border-transparent text-[var(--qalam-muted)]'}`}
        >
          {t.grpComments} ({doc.comments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('changes')}
          className={`py-2 font-medium border-b-2 ${tab === 'changes' ? 'border-[#185ABD] text-[#185ABD] dark:text-[#4A8FE7]' : 'border-transparent text-[var(--qalam-muted)]'}`}
        >
          {t.grpChanges} ({trackedMarks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('spell')}
          className={`py-2 font-medium border-b-2 ${tab === 'spell' ? 'border-[#185ABD] text-[#185ABD] dark:text-[#4A8FE7]' : 'border-transparent text-[var(--qalam-muted)]'}`}
        >
          {t.spellCheck} ({spellIssues.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto qalam-scroll p-3 space-y-3">
        {tab === 'comments' && (
          <>
            <div className="space-y-2 pb-3 border-b border-[var(--qalam-border)]">
              <textarea
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                rows={2}
                placeholder={t.newComment}
                className="w-full p-2 text-xs rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] outline-none focus:border-[#185ABD]"
              />
              <button
                type="button"
                disabled={!newCommentText.trim()}
                onClick={() => {
                  onAddComment(newCommentText.trim());
                  setNewCommentText('');
                }}
                className="w-full py-1.5 text-xs font-medium rounded bg-[#185ABD] text-white hover:bg-[#134A9E] disabled:opacity-40"
              >
                {t.add} {t.newComment}
              </button>
            </div>

            {doc.comments.length === 0 ? (
              <div className="text-center py-8 text-xs text-[var(--qalam-muted)]">
                <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-50" />
                {settings.uiLanguage === 'ar' ? 'لا توجد تعليقات حتى الآن.' : 'No comments yet.'}
              </div>
            ) : (
              doc.comments.map((c: DocumentComment) => (
                <div
                  key={c.id}
                  className={`p-3 rounded-md border text-xs space-y-2 ${
                    activeCommentId === c.id
                      ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/25'
                      : 'border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)]'
                  } ${c.resolved ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--qalam-text)]">{c.author}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleResolveComment(c.id)}
                        title={c.resolved ? t.reopen : t.resolve}
                        className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-emerald-700 dark:text-emerald-400"
                      >
                        {c.resolved ? <RotateCcw className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteComment(c.id)}
                        title={t.delete}
                        className="p-1 rounded hover:bg-red-50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {c.quotedText && (
                    <div className="text-[11px] italic text-[var(--qalam-muted)] border-s-2 border-amber-400 ps-2 truncate">
                      “{c.quotedText}”
                    </div>
                  )}
                  <p className="text-[var(--qalam-text)] leading-relaxed">{c.content}</p>
                  {c.replies.map((rep) => (
                    <div key={rep.id} className="ms-3 ps-2 border-s border-[var(--qalam-border)] space-y-0.5">
                      <div className="font-medium text-[11px]">{rep.author}</div>
                      <p className="text-[11px] text-[var(--qalam-muted)]">{rep.content}</p>
                    </div>
                  ))}
                  <div className="flex gap-1 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[c.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({...prev, [c.id]: e.target.value}))}
                      placeholder={t.reply}
                      className="flex-1 h-7 px-2 text-[11px] rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface)] outline-none"
                    />
                    <button
                      type="button"
                      aria-label={t.reply}
                      onClick={() => {
                        const val = (replyDrafts[c.id] || '').trim();
                        if (val) {
                          onReplyComment(c.id, val);
                          setReplyDrafts((prev) => ({...prev, [c.id]: ''}));
                        }
                      }}
                      className="p-1.5 rounded bg-[var(--qalam-surface)] border border-[var(--qalam-border)] hover:border-[#185ABD]"
                    >
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === 'changes' && (
          <div className="space-y-3">
            <label className="flex items-center justify-between p-2.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-xs font-medium cursor-pointer">
              <span>{t.trackChanges}</span>
              <input
                type="checkbox"
                checked={doc.metadata.trackChangesEnabled}
                onChange={onToggleTrackChanges}
                className="accent-[#185ABD]"
              />
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={trackedMarks.length === 0}
                onClick={onAcceptAllChanges}
                className="flex-1 py-1.5 text-xs rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                {t.acceptAll}
              </button>
              <button
                type="button"
                disabled={trackedMarks.length === 0}
                onClick={onRejectAllChanges}
                className="flex-1 py-1.5 text-xs rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-40"
              >
                {t.rejectAll}
              </button>
            </div>
            {trackedMarks.length === 0 ? (
              <p className="text-xs text-center text-[var(--qalam-muted)] py-6">
                {settings.uiLanguage === 'ar'
                  ? 'فعّل تعقب التغييرات ثم اكتب في المستند لتسجيل التعديلات.'
                  : 'Enable Track Changes and edit the document to record insertions/deletions.'}
              </p>
            ) : (
              trackedMarks.map((ch, i) => (
                <div key={`${ch.id}-${i}`} className="p-2.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`font-semibold ${ch.type === 'insert' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                      {ch.type === 'insert' ? '+ ' : '− '}
                      {ch.author}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => applySingleChange(ch.from, ch.to, ch.type, true)}
                        className="px-2 py-0.5 text-[10px] rounded bg-emerald-600 text-white"
                      >
                        {t.acceptChange}
                      </button>
                      <button
                        type="button"
                        onClick={() => applySingleChange(ch.from, ch.to, ch.type, false)}
                        className="px-2 py-0.5 text-[10px] rounded bg-red-600 text-white"
                      >
                        {t.rejectChange}
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] truncate text-[var(--qalam-text)]">{ch.text}</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'spell' && (
          <div className="space-y-2.5">
            {spellIssues.length === 0 ? (
              <div className="text-center py-8 text-xs text-[var(--qalam-muted)]">
                <SpellCheck className="w-6 h-6 mx-auto mb-2 text-emerald-600 opacity-80" />
                {settings.uiLanguage === 'ar' ? 'لم يُعثر على أخطاء شائعة.' : 'No common spelling issues found.'}
              </div>
            ) : (
              spellIssues.map((iss, idx) => (
                <div key={`${iss.word}-${idx}`} className="p-2.5 rounded border border-[var(--qalam-border)] bg-[var(--qalam-surface-subtle)] text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="line-through text-red-600">{iss.word}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">→ {iss.suggestion}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => applySpellFix(iss.word, iss.suggestion)}
                      className="px-2 py-0.5 text-[10px] rounded bg-[#185ABD] text-white"
                    >
                      {t.apply}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIgnoredWords((prev) => [...prev, iss.word])}
                      className="px-2 py-0.5 text-[10px] rounded border border-[var(--qalam-border)]"
                    >
                      {settings.uiLanguage === 'ar' ? 'تجاهل' : 'Ignore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddDictWord(iss.word)}
                      className="px-2 py-0.5 text-[10px] rounded border border-[var(--qalam-border)]"
                    >
                      + {t.personalDict}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
