import type {
  AcademicLevel,
  AnswerMode,
  Conversation,
  ConversationSummary,
  Subject,
} from '../types.ts';

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // ignore JSON parse errors
  }
  return fallback;
}

export async function fetchConversations(): Promise<ConversationSummary[]> {
  const res = await fetch('/api/conversations');
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not load history.'));
  }
  const data = (await res.json()) as { conversations: ConversationSummary[] };
  return data.conversations;
}

export async function fetchConversation(id: string): Promise<Conversation> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not open this conversation.'));
  }
  const data = (await res.json()) as { conversation: Conversation };
  return data.conversation;
}

export async function renameConversationApi(
  id: string,
  title: string
): Promise<ConversationSummary> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not rename this conversation.'));
  }
  const data = (await res.json()) as { conversation: ConversationSummary };
  return data.conversation;
}

export async function deleteConversationApi(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not delete this conversation.'));
  }
}

export async function askDoubtApi(params: {
  conversationId?: string;
  question: string;
  subject: Subject;
  level: AcademicLevel;
  mode: AnswerMode;
  file?: File | null;
}): Promise<{ conversation: Conversation }> {
  const formData = new FormData();
  if (params.conversationId) {
    formData.append('conversationId', params.conversationId);
  }
  formData.append('question', params.question);
  formData.append('subject', params.subject);
  formData.append('level', params.level);
  formData.append('mode', params.mode);
  if (params.file) {
    formData.append('file', params.file);
  }

  let res: Response;
  try {
    res = await fetch('/api/ask', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error('Network error. Please check your connection and try again.');
  }

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not get an answer right now.'));
  }
  const data = (await res.json()) as { conversation: Conversation };
  return data;
}

export function exportConversationMarkdown(conv: Conversation): string {
  const lines: string[] = [
    `# ${conv.title}`,
    '',
    `Subject: ${conv.subject} · Level: ${conv.level} · Mode: ${conv.mode}`,
    `Saved: ${new Date(conv.updatedAt).toLocaleString()}`,
    '',
    '---',
    '',
  ];

  for (const msg of conv.messages) {
    const roleLabel = msg.role === 'user' ? 'Student' : 'QUANTIX';
    lines.push(`### ${roleLabel}`);
    if (msg.attachment) {
      lines.push(`*Attachment: ${msg.attachment.name}*`);
    }
    lines.push(msg.content || '(Attached file question)');
    if (msg.verification) {
      lines.push('');
      lines.push(`**Math Check (${msg.verification.status}):** ${msg.verification.summary}`);
    }
    if (msg.medicalNotice) {
      lines.push('');
      lines.push('> Educational information only — not medical diagnosis or treatment.');
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
