import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  appendMessages,
  createConversation,
  createId,
  deleteConversation,
  deriveTitle,
  getConversation,
  isValidId,
  listConversations,
  renameConversation,
} from './server/db.ts';
import { MAX_DOC_BYTES, processUploadedFile } from './server/fileService.ts';
import { askQuantix, mapGeminiError } from './server/geminiService.ts';
import { LEVELS, MODES, SUBJECTS } from './src/types.ts';
import type { ChatMessage } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOC_BYTES,
    files: 1,
  },
});

const askSchema = z.object({
  conversationId: z.string().optional(),
  question: z.string().max(6000).optional().default(''),
  subject: z.enum(SUBJECTS as [string, ...string[]]),
  level: z.enum(LEVELS as [string, ...string[]]),
  mode: z.enum(MODES as [string, ...string[]]),
});

const renameSchema = z.object({
  title: z.string().trim().min(1).max(80),
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

app.get('/api/conversations', (_req, res) => {
  try {
    res.json({ conversations: listConversations() });
  } catch {
    res.status(500).json({ error: 'Could not load conversation history.' });
  }
});

app.get('/api/conversations/:id', (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const conv = getConversation(id);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ conversation: conv });
});

app.patch('/api/conversations/:id', (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const parsed = renameSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid title (1–80 characters).' });
    return;
  }
  const updated = renameConversation(id, parsed.data.title);
  if (!updated) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ conversation: updated });
});

app.delete('/api/conversations/:id', (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const ok = deleteConversation(id);
  if (!ok) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.post(
  '/api/ask',
  (req, res, next) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'File is too large. Max size is 8 MB for images and 10 MB for documents.' });
          return;
        }
        res.status(400).json({ error: 'Could not read the uploaded file. Please try again.' });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const parsed = askSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please check your subject, level, mode, and question fields.' });
        return;
      }

      const question = parsed.data.question.trim();
      const subject = parsed.data.subject as (typeof SUBJECTS)[number];
      const level = parsed.data.level as (typeof LEVELS)[number];
      const mode = parsed.data.mode as (typeof MODES)[number];
      const requestedId = parsed.data.conversationId?.trim();

      if (!question && !req.file) {
        res.status(400).json({ error: 'Type a doubt or attach an image/document to ask.' });
        return;
      }

      let processedAttachment = undefined;
      if (req.file) {
        try {
          processedAttachment = await processUploadedFile(req.file);
        } catch (fileErr) {
          res.status(400).json({
            error: fileErr instanceof Error ? fileErr.message : 'Invalid file uploaded.',
          });
          return;
        }
      }

      let conv = requestedId ? getConversation(requestedId) : null;
      if (requestedId && !conv) {
        res.status(404).json({ error: 'Conversation not found. Start a new chat and try again.' });
        return;
      }
      if (!conv) {
        conv = createConversation({
          title: deriveTitle(question, processedAttachment?.info.name),
          subject,
          level,
          mode,
        });
      }

      const result = await askQuantix({
        question,
        subject,
        level,
        mode,
        history: conv.messages,
        attachment: processedAttachment,
      });

      const now = new Date().toISOString();
      const userMessage: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: question,
        createdAt: now,
        subject,
        level,
        mode,
        attachment: processedAttachment?.info,
      };

      const assistantMessage: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: result.answer,
        createdAt: new Date().toISOString(),
        subject,
        level,
        mode,
        verification: result.verification,
        medicalNotice: result.medicalNotice,
      };

      const updatedConv = appendMessages(conv.id, [userMessage, assistantMessage], {
        subject,
        level,
        mode,
        titleIfEmpty: deriveTitle(question, processedAttachment?.info.name),
      });

      res.json({
        conversation: updatedConv,
        userMessage,
        assistantMessage,
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  }
);

// Mount Vite in dev, or serve static build in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QUANTIX server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QUANTIX server:', err);
  process.exit(1);
});
