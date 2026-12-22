import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AcademicLevel,
  AnswerMode,
  ChatMessage,
  Conversation,
  ConversationSummary,
  Subject,
} from '../src/types.ts';

interface StoreData {
  conversations: Conversation[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'quantix-store.json');
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

function ensureStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = { conversations: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

function readStore(): StoreData {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed || !Array.isArray(parsed.conversations)) {
      return { conversations: [] };
    }
    return parsed;
  } catch {
    return { conversations: [] };
  }
}

function writeStore(data: StoreData): void {
  ensureStore();
  const tmpPath = path.resolve(DATA_DIR, `.quantix-${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function isValidId(id: string): boolean {
  return VALID_ID_REGEX.test(id);
}

export function createId(prefix = 'q'): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function toSummary(conv: Conversation): ConversationSummary {
  return {
    id: conv.id,
    title: conv.title,
    subject: conv.subject,
    level: conv.level,
    mode: conv.mode,
    messageCount: conv.messages.length,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
  };
}

export function deriveTitle(text: string, fallbackName?: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 0) {
    return cleaned.length > 56 ? `${cleaned.slice(0, 56).trim()}…` : cleaned;
  }
  if (fallbackName) {
    const safeName = fallbackName.replace(/[^\w.\- ]+/g, '').trim();
    return safeName.length > 0 ? `File: ${safeName.slice(0, 46)}` : 'New doubt';
  }
  return 'New doubt';
}

export function listConversations(): ConversationSummary[] {
  const store = readStore();
  return store.conversations
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(toSummary);
}

export function getConversation(id: string): Conversation | null {
  if (!isValidId(id)) return null;
  const store = readStore();
  return store.conversations.find((c) => c.id === id) ?? null;
}

export function createConversation(params: {
  title: string;
  subject: Subject;
  level: AcademicLevel;
  mode: AnswerMode;
}): Conversation {
  const store = readStore();
  const now = new Date().toISOString();
  const conv: Conversation = {
    id: createId('conv'),
    title: params.title,
    subject: params.subject,
    level: params.level,
    mode: params.mode,
    messageCount: 0,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  store.conversations.unshift(conv);
  // Keep store bounded to 150 most recent conversations
  if (store.conversations.length > 150) {
    store.conversations = store.conversations.slice(0, 150);
  }
  writeStore(store);
  return conv;
}

export function appendMessages(
  id: string,
  newMessages: ChatMessage[],
  meta: { subject: Subject; level: AcademicLevel; mode: AnswerMode; titleIfEmpty?: string }
): Conversation | null {
  if (!isValidId(id)) return null;
  const store = readStore();
  const idx = store.conversations.findIndex((c) => c.id === id);
  if (idx === -1) return null;

  const conv = store.conversations[idx];
  const now = new Date().toISOString();
  if (conv.messages.length === 0 && meta.titleIfEmpty) {
    conv.title = meta.titleIfEmpty;
  }
  conv.subject = meta.subject;
  conv.level = meta.level;
  conv.mode = meta.mode;
  conv.messages.push(...newMessages);
  conv.messageCount = conv.messages.length;
  conv.updatedAt = now;

  writeStore(store);
  return conv;
}

export function renameConversation(id: string, title: string): ConversationSummary | null {
  if (!isValidId(id)) return null;
  const cleaned = title.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleaned) return null;

  const store = readStore();
  const conv = store.conversations.find((c) => c.id === id);
  if (!conv) return null;

  conv.title = cleaned;
  conv.updatedAt = new Date().toISOString();
  writeStore(store);
  return toSummary(conv);
}

export function deleteConversation(id: string): boolean {
  if (!isValidId(id)) return false;
  const store = readStore();
  const before = store.conversations.length;
  store.conversations = store.conversations.filter((c) => c.id !== id);
  if (store.conversations.length === before) return false;
  writeStore(store);
  return true;
}
