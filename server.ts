import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function getErrorStatus(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: number; message?: string };
  const rawMessage = err?.message || 'Unexpected AI service error.';
  if (rawMessage.includes('API_KEY_INVALID') || err?.status === 400) {
    return {
      status: 400,
      message: rawMessage.includes('API_KEY')
        ? 'The Gemini API key appears invalid. Please check your key in Settings > Secrets.'
        : rawMessage,
    };
  }
  if (err?.status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Permission denied by the Gemini API. Please check your key in Settings > Secrets.',
    };
  }
  if (err?.status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI usage limit reached right now. Please try again in a moment.',
    };
  }
  return { status: 500, message: rawMessage };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/breakdown', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const title = sanitizeString(req.body?.title, 140);
    const notes = sanitizeString(req.body?.notes, 1000);
    const kind = req.body?.kind === 'goal' ? 'goal' : req.body?.kind === 'activity' ? 'activity' : 'assignment';
    const courseName = sanitizeString(req.body?.courseName, 80);
    const estimatedMinutesRaw = Number(req.body?.estimatedMinutes);
    const estimatedMinutes = Number.isFinite(estimatedMinutesRaw) && estimatedMinutesRaw > 0
      ? Math.min(Math.round(estimatedMinutesRaw), 1440)
      : undefined;

    if (!title) {
      res.status(400).json({ error: 'Please provide a title to break down.' });
      return;
    }

    const promptLines = [
      `Item type: ${kind}`,
      courseName ? `Course: ${courseName}` : null,
      `Title: ${title}`,
      notes ? `Context/Notes: ${notes}` : null,
      estimatedMinutes ? `Target total time: ${estimatedMinutes} minutes` : null,
      'Break this into 4 to 6 concrete, ordered, actionable steps a student can check off one by one.',
    ].filter(Boolean);

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: promptLines.join('\n'),
        system_instruction:
          'You are a practical academic coach helping a student break assignments, activities, or personal goals into clear, realistic steps. Keep every step concise (under 75 characters), start with an action verb, and estimate realistic minutes between 10 and 120.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string', description: 'Short action-oriented step under 75 characters.' },
                    estimatedMinutes: { type: 'integer', description: 'Estimated duration in minutes (10-120).' },
                  },
                  required: ['title', 'estimatedMinutes'],
                },
              },
              tip: { type: 'string', description: 'One concise practical study tip (under 140 characters).' },
            },
            required: ['steps', 'tip'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The AI did not return any steps. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw) as {
        steps?: Array<{ title?: unknown; estimatedMinutes?: unknown }>;
        tip?: unknown;
      };

      const steps = Array.isArray(parsed.steps)
        ? parsed.steps
            .slice(0, 8)
            .map((step) => ({
              title: sanitizeString(step?.title, 100),
              estimatedMinutes: Math.min(Math.max(Math.round(Number(step?.estimatedMinutes) || 25), 5), 180),
            }))
            .filter((step) => step.title.length > 0)
        : [];

      if (steps.length === 0) {
        res.status(502).json({ error: 'No usable steps were generated. Try adding more detail to your title.' });
        return;
      }

      res.json({
        steps,
        tip: sanitizeString(parsed.tip, 180),
      });
    } catch (error) {
      const mapped = getErrorStatus(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/plan-day', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const rawTasks = Array.isArray(req.body?.tasks) ? req.body.tasks : [];
    const availableMinutesRaw = Number(req.body?.availableMinutes);
    const availableMinutes = Number.isFinite(availableMinutesRaw)
      ? Math.min(Math.max(Math.round(availableMinutesRaw), 30), 720)
      : 180;
    const todayDate = sanitizeString(req.body?.todayDate, 10) || new Date().toISOString().slice(0, 10);

    const tasks = rawTasks
      .slice(0, 20)
      .map((t: Record<string, unknown>) => ({
        id: sanitizeString(t?.id, 128),
        title: sanitizeString(t?.title, 140),
        kind: t?.kind === 'assignment' ? 'assignment' : 'activity',
        priority: t?.priority === 'high' ? 'high' : t?.priority === 'low' ? 'low' : 'medium',
        dueDate: t?.dueDate ? sanitizeString(t.dueDate, 10) : null,
        estimatedMinutes: Math.min(Math.max(Math.round(Number(t?.estimatedMinutes) || 30), 10), 240),
        courseCode: sanitizeString(t?.courseCode, 20),
      }))
      .filter((t: { id: string; title: string }) => t.id.length > 0 && t.title.length > 0);

    if (tasks.length === 0) {
      res.status(400).json({ error: 'Add at least one open task to generate a daily study plan.' });
      return;
    }

    const validIds = new Set(tasks.map((t: { id: string }) => t.id));

    const prompt = [
      `Today's date: ${todayDate}`,
      `Available focus time today: ${availableMinutes} minutes`,
      'Open tasks:',
      JSON.stringify(tasks, null, 2),
      'Build a realistic, focused sequence of study/action blocks fitting within the available time. Prioritize overdue items, items due today, and high-priority assignments. Include brief reasons why each block is placed where it is.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are a calm academic study planner. Select only task IDs from the provided list. Sequence tasks thoughtfully so deep work comes first and total duration stays realistic relative to availableMinutes. Keep reasons concise and encouraging (under 90 characters).',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string', description: 'One or two calm sentences summarizing the day plan.' },
              blocks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    taskId: { type: 'string', description: 'Exact ID of a provided task.' },
                    timeLabel: { type: 'string', description: 'Suggested slot e.g. "Block 1 · Deep Work" or "9:00 AM - 9:45 AM".' },
                    durationMinutes: { type: 'integer', description: 'Suggested focus block length in minutes.' },
                    reason: { type: 'string', description: 'Short explanation for prioritizing this task now.' },
                  },
                  required: ['taskId', 'timeLabel', 'durationMinutes', 'reason'],
                },
              },
              deferredNote: { type: 'string', description: 'Optional brief note about lower-priority tasks to leave for tomorrow.' },
            },
            required: ['summary', 'blocks', 'deferredNote'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The AI did not return a plan. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw) as {
        summary?: unknown;
        blocks?: Array<{
          taskId?: unknown;
          timeLabel?: unknown;
          durationMinutes?: unknown;
          reason?: unknown;
        }>;
        deferredNote?: unknown;
      };

      const blocks = Array.isArray(parsed.blocks)
        ? parsed.blocks
            .map((block) => ({
              taskId: sanitizeString(block?.taskId, 128),
              timeLabel: sanitizeString(block?.timeLabel, 48),
              durationMinutes: Math.min(Math.max(Math.round(Number(block?.durationMinutes) || 30), 10), 180),
              reason: sanitizeString(block?.reason, 120),
            }))
            .filter((block) => validIds.has(block.taskId) && block.timeLabel.length > 0)
        : [];

      if (blocks.length === 0) {
        res.status(502).json({ error: 'Could not match suggested blocks to your tasks. Please try again.' });
        return;
      }

      res.json({
        summary: sanitizeString(parsed.summary, 280),
        blocks,
        deferredNote: sanitizeString(parsed.deferredNote, 200),
      });
    } catch (error) {
      const mapped = getErrorStatus(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaskFlow server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start TaskFlow server:', err);
  process.exit(1);
});
