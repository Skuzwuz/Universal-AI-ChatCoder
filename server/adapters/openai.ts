import OpenAI from 'openai';
import type { ProviderAdapter, ChatParams, StreamChunk } from '../types';

const MODELS = [
  { id: 'gpt-4o', name: 'GPT-4o' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
  { id: 'o3', name: 'o3' },
  { id: 'o4-mini', name: 'o4-mini' },
];

export const openaiAdapter: ProviderAdapter = {
  id: 'openai',
  name: 'OpenAI (GPT)',
  models: MODELS,

  async *chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk> {
    const client = new OpenAI({ apiKey });

    const messages: OpenAI.ChatCompletionMessageParam[] = [];
    if (params.systemPrompt) {
      messages.push({ role: 'system', content: params.systemPrompt });
    }
    for (const m of params.messages) {
      if (m.role !== 'system') {
        messages.push({ role: m.role as 'user' | 'assistant', content: m.content });
      }
    }

    let inputTokens: number | undefined;
    let outputTokens: number | undefined;

    const stream = await client.chat.completions.create({
      model: params.model,
      messages,
      stream: true,
      stream_options: { include_usage: true },
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield { type: 'delta', content: delta };
      }
      if (chunk.usage) {
        inputTokens = chunk.usage.prompt_tokens;
        outputTokens = chunk.usage.completion_tokens;
      }
    }

    yield {
      type: 'done',
      content: '',
      usage: { input: inputTokens, output: outputTokens },
    };
  },

  async validateKey(apiKey: string): Promise<boolean> {
    try {
      const client = new OpenAI({ apiKey });
      await client.models.list();
      return true;
    } catch {
      return false;
    }
  },
};
