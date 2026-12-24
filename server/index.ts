import 'dotenv/config';
import express from 'express';
import { OpenRouter } from '@openrouter/sdk';
import { isModelId } from '../shared/models.js';

const app = express();
const port = Number(process.env.PORT ?? 3001);
app.use(express.json({ limit: '32kb' }));

type PanelId = 'left' | 'right';
type ComparisonRequest = { prompt?: unknown; leftModel?: unknown; rightModel?: unknown };

app.get('/api/health', (_request, response) => {
  response.json({ ready: Boolean(process.env.OPENROUTER_API_KEY) });
});

app.post('/api/compare', async (request, response) => {
  const { prompt, leftModel, rightModel } = request.body as ComparisonRequest;
  if (typeof prompt !== 'string' || prompt.trim().length === 0 || prompt.length > 20_000) {
    response.status(400).json({ error: 'Enter a prompt of up to 20,000 characters.' });
    return;
  }
  if (!isModelId(leftModel) || !isModelId(rightModel)) {
    response.status(400).json({ error: 'Choose two supported models.' });
    return;
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    response.status(503).json({ error: 'OpenRouter API key is missing. Add it to the .env file and restart the server.' });
    return;
  }

  const client = new OpenRouter({ apiKey });
  response.status(200);
  response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  response.setHeader('Cache-Control', 'no-cache, no-transform');
  response.setHeader('X-Accel-Buffering', 'no');
  response.flushHeaders();

  const emit = (event: Record<string, unknown>) => {
    if (!response.destroyed) response.write(`${JSON.stringify(event)}\n`);
  };
  const runPanel = async (panel: PanelId, model: string) => {
    const startedAt = Date.now();
    try {
      const stream = await client.chat.send({
        chatRequest: {
          model,
          messages: [{ role: 'user', content: prompt.trim() }],
          stream: true,
        },
      });
      let tokens: number | null = null;
      for await (const chunk of stream) {
        const content = chunk.choices?.[0]?.delta?.content;
        if (typeof content === 'string' && content) emit({ panel, type: 'delta', content });
        const usage = chunk.usage as { total_tokens?: number } | undefined;
        if (typeof usage?.total_tokens === 'number') tokens = usage.total_tokens;
      }
      emit({ panel, type: 'done', elapsedMs: Date.now() - startedAt, tokens });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The model request failed.';
      emit({ panel, type: 'error', elapsedMs: Date.now() - startedAt, message });
    }
  };

  await Promise.all([runPanel('left', leftModel), runPanel('right', rightModel)]);
  if (!response.destroyed) response.end();
});

app.listen(port, '127.0.0.1', () => {
  console.log(`Model Bench server listening on http://127.0.0.1:${port}`);
});
