import OpenAI from 'openai';
import type { ProviderAdapter, ChatParams, StreamChunk } from '../types';

const MODELS = [
  { id: 'deepseek-chat', name: 'DeepSeek Chat' },
  { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
];

export const deepseekAdapter: ProviderAdapter = {
  id: 'deepseek',
  name: 'DeepSeek',
  models: MODELS,

  async *chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk> {
    const client = new OpenAI({
      apiKey,
      baseURL: 'https://api.deepseek.com/v1',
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

    let inThinking = false;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta as OpenAI.ChatCompletionChunk.Choice.Delta & {
        reasoning_content?: string;
      };

      if (delta?.reasoning_content) {
        if (!inThinking) {
          yield { type: 'delta', content: '<thinking>' };
          inThinking = true;
        }
        yield { type: 'delta', content: delta.reasoning_content };
      }

      if (delta?.content) {
        if (inThinking) {
          yield { type: 'delta', content: '</thinking>\n' };
          inThinking = false;
        }
        yield { type: 'delta', content: delta.content };
      }
    }

    if (inThinking) {
      yield { type: 'delta', content: '</thinking>\n' };
    }

    yield { type: 'done', content: '' };
  },

  async validateKey(apiKey: string): Promise<boolean> {
    try {
      const client = new OpenAI({
        apiKey,
        baseURL: 'https://api.deepseek.com/v1',
      });
      await client.models.list();
      return true;
    } catch {
      return false;
    }
  },
};
