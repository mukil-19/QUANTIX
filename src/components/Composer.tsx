import { useEffect, useRef } from 'react';
import { ArrowUp, FileText, Image as ImageIcon, Loader2, Paperclip, X } from 'lucide-react';
import {
  LEVELS,
  MODES,
  SUBJECTS,
  type AcademicLevel,
  type AnswerMode,
  type Subject,
} from '../types.ts';
import { LEVEL_SHORT_LABEL } from '../lib/examples.ts';
import { formatBytes } from '../lib/api.ts';

interface ComposerProps {
  question: string;
  subject: Subject;
  level: AcademicLevel;
  mode: AnswerMode;
  attachedFile: File | null;
  attachedPreviewUrl: string | null;
  loading: boolean;
  onQuestionChange: (val: string) => void;
  onSubjectChange: (val: Subject) => void;
  onLevelChange: (val: AcademicLevel) => void;
  onModeChange: (val: AnswerMode) => void;
  onFileSelected: (file: File) => void;
  onClearFile: () => void;
  onSubmit: () => void;
}

const ACCEPTED_EXTENSIONS = '.jpg,.jpeg,.png,.webp,.pdf,.docx,.txt';

export function Composer({
  question,
  subject,
  level,
  mode,
  attachedFile,
  attachedPreviewUrl,
  loading,
  onQuestionChange,
  onSubjectChange,
  onLevelChange,
  onModeChange,
  onFileSelected,
  onClearFile,
  onSubmit,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [question]);

  const canSend = !loading && (question.trim().length > 0 || Boolean(attachedFile));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };

  return (
    <div className="border-t border-slate-200/80 dark:border-slate-800/80 bg-[#f8fafc]/95 dark:bg-[#0b1120]/95 backdrop-blur-sm px-3 sm:px-6 pt-3 pb-4 shrink-0">
      <div className="mx-auto max-w-3xl space-y-2.5">
        {/* Subject, Level & Mode interactive controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="quantix-subject">
            Subject
          </label>
          <select
            id="quantix-subject"
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value as Subject)}
            disabled={loading}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 cursor-pointer"
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="quantix-level">
            Academic level
          </label>
          <select
            id="quantix-level"
            value={level}
            onChange={(e) => onLevelChange(e.target.value as AcademicLevel)}
            disabled={loading}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 cursor-pointer"
          >
            {LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {LEVEL_SHORT_LABEL[lvl]}
              </option>
            ))}
          </select>

          <div
            className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5 overflow-x-auto"
            role="group"
            aria-label="Answer mode"
          >
            {MODES.map((m) => {
              const active = m === mode;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={loading}
                  onClick={() => onModeChange(m)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {m === 'Step-by-Step Solve' ? 'Step-by-Step' : m}
                </button>
              );
            })}
          </div>
        </div>

        {/* Input box */}
        <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs focus-within:border-sky-600 dark:focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-600/20 transition-all">
          {attachedFile && (
            <div className="px-3.5 pt-3 flex items-center gap-2.5">
              <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 max-w-full">
                {attachedPreviewUrl ? (
                  <img
                    src={attachedPreviewUrl}
                    alt={attachedFile.name}
                    className="h-9 w-9 rounded object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                ) : attachedFile.type.startsWith('image/') ? (
                  <ImageIcon className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                ) : (
                  <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px] sm:max-w-[320px]">
                    {attachedFile.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatBytes(attachedFile.size)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearFile}
                  className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  aria-label="Remove attached file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-end gap-2 px-3 py-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFileSelected(f);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              title="Attach image (JPG, PNG, WEBP) or document (PDF, DOCX, TXT)"
              aria-label="Attach image or document"
            >
              <Paperclip className="h-5 w-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={question}
              onChange={(e) => onQuestionChange(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              placeholder={`Ask a ${subject.toLowerCase()} doubt, paste a problem, or attach a photo / PDF…`}
              aria-label="Ask your doubt"
              className="flex-1 resize-none bg-transparent py-1.5 text-[0.98rem] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-[180px]"
            />

            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSend}
              className="h-10 w-10 rounded-xl bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Send doubt"
            >
              {loading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <ArrowUp className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <p className="text-[11px] sm:text-xs text-center text-slate-500 dark:text-slate-400">
          JPG, PNG, WEBP (up to 8 MB) · PDF, DOCX, TXT (up to 10 MB) · Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
