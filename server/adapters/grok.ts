import OpenAI from 'openai';
import type { ProviderAdapter, ChatParams, StreamChunk } from '../types';

const MODELS = [
  { id: 'grok-3', name: 'Grok 3' },
  { id: 'grok-3-mini', name: 'Grok 3 Mini' },
];

export const grokAdapter: ProviderAdapter = {
  id: 'grok',
  name: 'xAI (Grok)',
  models: MODELS,

  async *chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk> {
    const client = new OpenAI({
      apiKey,
      baseURL: 'https://api.x.ai/v1',
    });

    const messages: OpenAI.ChatCompletionMessageParam[] = [];
    if (params.systemPrompt) {
      messages.push({ role: 'system', content: params.systemPrompt });
    }
    for (const m of params.messages) {
      if (m.role !== 'system') {
        messages.push({ role: m.role as 'user' | 'assistant', content: m.content });
      }
    }

    const stream = await client.chat.completions.create({
      model: params.model,
      messages,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield { type: 'delta', content: delta };
      }
    }

    yield { type: 'done', content: '' };
  },

  async validateKey(apiKey: string): Promise<boolean> {
    try {
      const client = new OpenAI({
        apiKey,
        baseURL: 'https://api.x.ai/v1',
      });
      await client.models.list();
      return true;
    } catch {
      return false;
    }
  },
};
