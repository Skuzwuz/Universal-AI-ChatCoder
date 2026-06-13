import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { adapters } from '../adapters/index';
import { getConversation, saveMessage, updateConversation, getApiKey } from '../db/queries';
import type { ProviderAdapter } from '../types';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const { conversationId, message, provider, model, systemPrompt } = req.body as {
    conversationId: string;
    message: string;
    provider: string;
    model: string;
    systemPrompt?: string;
  };

  if (!conversationId || !message || !provider || !model) {
    return res.status(400).json({ error: 'Missing required fields', code: 'BAD_REQUEST' });
  }

  const adapter = adapters[provider];
  if (!adapter) {
    return res.status(400).json({ error: `Unknown provider: ${provider}`, code: 'UNKNOWN_PROVIDER' });
  }

  const apiKey = getApiKey(provider);
  if (!apiKey) {
    return res
      .status(400)
      .json({ error: `No API key configured for ${provider}`, code: 'NO_API_KEY' });
  }

  const conversation = getConversation(conversationId);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found', code: 'NOT_FOUND' });
  }

  saveMessage({
    id: randomUUID(),
    conversationId,
    role: 'user',
    content: message,
    provider,
    model,
  });

  const history = conversation.messages.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));
  const messages = [...history, { role: 'user' as const, content: message }];

  const effectiveSystemPrompt = systemPrompt ?? conversation.system_prompt ?? undefined;
  const isFirstExchange = conversation.messages.length === 0;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data: object) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  let fullContent = '';

  try {
    const stream = adapter.chat({ messages, model, systemPrompt: effectiveSystemPrompt }, apiKey);

    for await (const chunk of stream) {
      if (chunk.type === 'delta') {
        fullContent += chunk.content;
        send(chunk);
      } else if (chunk.type === 'done') {
        const assistantId = randomUUID();
        saveMessage({
          id: assistantId,
          conversationId,
          role: 'assistant',
          content: fullContent,
          provider,
          model,
          tokensInput: chunk.usage?.input,
          tokensOutput: chunk.usage?.output,
        });

        updateConversation(conversationId, { provider, model });

        if (isFirstExchange) {
          generateTitle(conversationId, message, adapter, model, apiKey).catch(() => {});
        }

        send({ type: 'done', content: '', messageId: assistantId, usage: chunk.usage });
        res.end();
        return;
      } else if (chunk.type === 'error') {
        send(chunk);
        res.end();
        return;
      }
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Stream error';
    send({ type: 'error', content: errMsg });
    res.end();
  }
});

async function generateTitle(
  conversationId: string,
  firstMessage: string,
  adapter: ProviderAdapter,
  model: string,
  apiKey: string
): Promise<void> {
  const stream = adapter.chat(
    {
      messages: [
        {
          role: 'user',
          content: `Create a short title (5 words max, no quotes) for a conversation that starts with: "${firstMessage.slice(0, 300)}"`,
        },
      ],
      model,
    },
    apiKey
  );

  let title = '';
  for await (const chunk of stream) {
    if (chunk.type === 'delta') title += chunk.content;
    if (chunk.type === 'done') break;
  }

  title = title.trim().replace(/^["']|["']$/g, '').trim();
  if (title) {
    updateConversation(conversationId, { title });
  }
}

export default router;
