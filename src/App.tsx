import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  Info,
  Menu,
  Upload,
  X,
} from 'lucide-react';
import { Composer } from './components/Composer.tsx';
import { MessageRenderer } from './components/MessageRenderer.tsx';
import { QuantixMark } from './components/QuantixMark.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { VerificationCard } from './components/VerificationCard.tsx';
import {
  askDoubtApi,
  deleteConversationApi,
  exportConversationMarkdown,
  fetchConversation,
  fetchConversations,
  formatBytes,
  renameConversationApi,
} from './lib/api.ts';
import { LEVEL_SHORT_LABEL, SUBJECT_EXAMPLES } from './lib/examples.ts';
import {
  SUBJECTS,
  type AcademicLevel,
  type AnswerMode,
  type ChatMessage,
  type Conversation,
  type ConversationSummary,
  type Subject,
} from './types.ts';

const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.docx', '.txt'];
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_DOC_SIZE = 10 * 1024 * 1024;

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('quantix-theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [subject, setSubject] = useState<Subject>('Maths');
  const [level, setLevel] = useState<AcademicLevel>('Higher Secondary');
  const [mode, setMode] = useState<AnswerMode>('Step-by-Step Solve');

  const [question, setQuestion] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreviewUrl, setAttachedPreviewUrl] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<ChatMessage | null>(null);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('quantix-theme', theme);
  }, [theme]);

  // Load saved conversation list on mount
  useEffect(() => {
    let active = true;
    fetchConversations()
      .then((list) => {
        if (active) setConversations(list);
      })
      .catch(() => {
        // Keep empty list silently on initial load failure
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Clean up object URL for local attachment preview
  useEffect(() => {
    return () => {
      if (attachedPreviewUrl) {
        URL.revokeObjectURL(attachedPreviewUrl);
      }
    };
  }, [attachedPreviewUrl]);

  // Smooth scroll when new messages arrive
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, pendingMessage, sending]);

  const validateAndAttachFile = (file: File) => {
    const lower = file.name.toLowerCase();
    const ext = ALLOWED_EXTS.find((e) => lower.endsWith(e));
    if (!ext) {
      setError('Unsupported file type. Choose JPG, PNG, WEBP, PDF, DOCX, or TXT.');
      return;
    }
    const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
    if (isImage && file.size > MAX_IMAGE_SIZE) {
      setError('Image is too large. Please upload an image under 8 MB.');
      return;
    }
    if (!isImage && file.size > MAX_DOC_SIZE) {
      setError('Document is too large. Please upload a file under 10 MB.');
      return;
    }

    setError(null);
    if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
    setAttachedFile(file);
    setAttachedPreviewUrl(isImage ? URL.createObjectURL(file) : null);
  };

  const clearAttachedFile = () => {
    if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
    setAttachedFile(null);
    setAttachedPreviewUrl(null);
  };

  const handleNewChat = () => {
    setActiveConversation(null);
    setQuestion('');
    setError(null);
    setPendingMessage(null);
    clearAttachedFile();
  };

  const handleSelectConversation = async (id: string) => {
    setError(null);
    setPendingMessage(null);
    try {
      const conv = await fetchConversation(id);
      setActiveConversation(conv);
      setSubject(conv.subject);
      setLevel(conv.level);
      setMode(conv.mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load conversation.');
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    try {
      const updated = await renameConversationApi(id, title);
      setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setActiveConversation((prev) => (prev && prev.id === id ? { ...prev, title: updated.title } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename conversation.');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversationApi(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversation?.id === id) {
        handleNewChat();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  };

  const handleExport = () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const md = exportConversationMarkdown(activeConversation);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quantix-notes';
    a.download = `${slug}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const submitDoubt = async (override?: {
    text: string;
    subject?: Subject;
    level?: AcademicLevel;
    mode?: AnswerMode;
  }) => {
    const q = (override?.text ?? question).trim();
    const s = override?.subject ?? subject;
    const l = override?.level ?? level;
    const m = override?.mode ?? mode;
    const fileToSend = override ? null : attachedFile;

    if (!q && !fileToSend) return;
    if (sending) return;

    setError(null);
    setSending(true);
    setSubject(s);
    setLevel(l);
    setMode(m);

    const optimisticPreview =
      fileToSend && fileToSend.type.startsWith('image/') && attachedPreviewUrl
        ? attachedPreviewUrl
        : undefined;

    setPendingMessage({
      id: 'pending_user',
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
      subject: s,
      level: l,
      mode: m,
      attachment: fileToSend
        ? {
            name: fileToSend.name,
            mimeType: fileToSend.type,
            sizeBytes: fileToSend.size,
            kind: fileToSend.type.startsWith('image/') ? 'image' : 'document',
            previewDataUrl: optimisticPreview,
          }
        : undefined,
    });

    if (!override) {
      setQuestion('');
    }

    try {
      const { conversation } = await askDoubtApi({
        conversationId: activeConversation?.id,
        question: q,
        subject: s,
        level: l,
        mode: m,
        file: fileToSend,
      });

      setActiveConversation(conversation);
      setPendingMessage(null);
      clearAttachedFile();

      const updatedList = await fetchConversations();
      setConversations(updatedList);
    } catch (err) {
      setPendingMessage(null);
      if (!override && q) {
        setQuestion(q);
      }
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleCopyAnswer = async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(msgId);
      window.setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const messages = activeConversation?.messages ?? [];
  const allDisplayMessages = pendingMessage ? [...messages, pendingMessage] : messages;
  const hasMessages = allDisplayMessages.length > 0;
  const examples = SUBJECT_EXAMPLES[subject];

  return (
    <div
      className="flex h-dvh w-full overflow-hidden bg-[#f8fafc] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) validateAndAttachFile(f);
      }}
    >
      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/35 dark:bg-sky-950/60 backdrop-blur-[2px] pointer-events-none">
          <div className="rounded-2xl border-2 border-dashed border-sky-500 bg-white dark:bg-slate-900 px-8 py-6 text-center shadow-lg">
            <Upload className="h-8 w-8 mx-auto text-sky-600 dark:text-sky-400 mb-2" />
            <p className="font-display font-semibold text-slate-900 dark:text-white">
              Drop image or document to attach
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              JPG, PNG, WEBP, PDF, DOCX, or TXT
            </p>
          </div>
        </div>
      )}

      {/* History sidebar */}
      <Sidebar
        conversations={conversations}
        activeId={activeConversation?.id ?? null}
        theme={theme}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {/* Main chat pane */}
      <div className="flex flex-1 flex-col min-w-0 h-full">
        {/* Clean top bar */}
        <header className="h-16 px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-4 shrink-0 bg-[#f8fafc] dark:bg-[#0b1120]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Open conversation history"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <QuantixMark className="h-6 w-6" />
              <span className="font-display font-bold tracking-tight text-base whitespace-nowrap">
                QUANTIX
              </span>
            </div>

            <div className="hidden lg:block min-w-0">
              <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeConversation ? activeConversation.title : 'Smart Doubt Solver'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeConversation && activeConversation.messages.length > 0 && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Export notes</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable conversation area */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 quantix-scroll">
          {!hasMessages ? (
            <div className="mx-auto max-w-3xl min-h-full flex flex-col justify-center py-10 sm:py-14">
              <div className="space-y-3 mb-8">
                <h2
                  className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.55rem)', textWrap: 'balance' }}
                >
                  Ask any doubt. Understand every step.
                </h2>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                  Type a question, snap a handwritten problem, or upload a PDF, DOCX, or TXT file. QUANTIX adapts explanations to your level and checks mathematical steps before showing a verified result.
                </p>
              </div>

              {/* Interactive subject switcher for quick starters */}
              <div
                className="flex flex-wrap items-center gap-1.5 mb-5"
                role="tablist"
                aria-label="Choose subject for sample doubts"
              >
                {SUBJECTS.map((s) => {
                  const active = s === subject;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSubject(s)}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-700 dark:bg-sky-600 text-white'
                          : 'bg-slate-200/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-300/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>

              {/* Example doubt cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {examples.map((ex) => (
                  <button
                    key={ex.title}
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      void submitDoubt({
                        text: ex.prompt,
                        subject,
                        level: ex.level,
                        mode: ex.mode,
                      })
                    }
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-4 hover:border-sky-600/60 dark:hover:border-sky-500/60 hover:bg-sky-50/30 dark:hover:bg-slate-900 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <div className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 group-hover:text-sky-800 dark:group-hover:text-sky-300 transition-colors">
                        {ex.title}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                        {ex.prompt}
                      </p>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-500 flex items-center gap-1.5">
                      <span>{LEVEL_SHORT_LABEL[ex.level]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.mode === 'Step-by-Step Solve' ? 'Step-by-Step' : ex.mode}</span>
                    </div>
                  </button>
                ))}
              </div>

              {loadingHistory && (
                <p className="mt-6 text-xs text-slate-400 dark:text-slate-500">
                  Loading saved study history…
                </p>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl py-6 sm:py-8 space-y-7">
              {allDisplayMessages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl rounded-tr-sm bg-sky-700 dark:bg-sky-600 text-white px-4 py-3 space-y-2.5">
                        {msg.attachment && (
                          <div className="rounded-lg bg-sky-800/60 dark:bg-sky-700/70 p-2">
                            {msg.attachment.previewDataUrl ? (
                              <div className="space-y-1.5">
                                <img
                                  src={msg.attachment.previewDataUrl}
                                  alt={msg.attachment.name}
                                  className="max-h-56 rounded object-contain bg-slate-950/20"
                                />
                                <div className="text-xs text-sky-100 truncate">
                                  {msg.attachment.name} · {formatBytes(msg.attachment.sizeBytes)}
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-xs text-sky-50">
                                <FileText className="h-4 w-4 shrink-0" />
                                <span className="truncate font-medium">{msg.attachment.name}</span>
                                <span className="opacity-80 shrink-0 tabular-nums">
                                  ({formatBytes(msg.attachment.sizeBytes)})
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        {msg.content && (
                          <p className="text-[0.98rem] leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        )}
                        <div className="text-[11px] text-sky-100/80 flex items-center justify-end gap-1.5">
                          <span>{msg.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>{LEVEL_SHORT_LABEL[msg.level]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.mode === 'Step-by-Step Solve' ? 'Step-by-Step' : msg.mode}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <article key={msg.id} className="flex items-start gap-3 sm:gap-3.5">
                    <QuantixMark className="h-7 w-7 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                            QUANTIX
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span className="hidden sm:inline">{LEVEL_SHORT_LABEL[msg.level]}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyAnswer(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          aria-label="Copy answer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <MessageRenderer content={msg.content} />

                      {msg.verification && <VerificationCard verification={msg.verification} />}

                      {msg.medicalNotice && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <Info className="h-4 w-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                          <span>
                            Educational information only. This response is not a medical diagnosis, prescription, or treatment plan — consult a qualified healthcare professional for personal health decisions.
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}

              {sending && (
                <div className="flex items-start gap-3 sm:gap-3.5">
                  <QuantixMark className="h-7 w-7 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2.5 pt-1">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Thinking through your {subject.toLowerCase()} doubt…
                    </div>
                    <div className="space-y-2 max-w-md">
                      <div className="h-3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse w-11/12" />
                      <div className="h-3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse w-3/4" />
                      <div className="h-3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse w-1/2" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}
        </main>

        {/* Friendly error banner */}
        {error && (
          <div className="px-4 sm:px-6 pb-2 shrink-0">
            <div
              role="alert"
              className="mx-auto max-w-3xl flex items-start justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-800 dark:text-red-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer shrink-0"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Integrated composer */}
        <Composer
          question={question}
          subject={subject}
          level={level}
          mode={mode}
          attachedFile={attachedFile}
          attachedPreviewUrl={attachedPreviewUrl}
          loading={sending}
          onQuestionChange={setQuestion}
          onSubjectChange={setSubject}
          onLevelChange={setLevel}
          onModeChange={setMode}
          onFileSelected={validateAndAttachFile}
          onClearFile={clearAttachedFile}
          onSubmit={() => void submitDoubt()}
        />
      </div>
    </div>
  );
}
