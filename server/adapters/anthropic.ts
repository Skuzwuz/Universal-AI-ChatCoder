import Anthropic from '@anthropic-ai/sdk';
import type { ProviderAdapter, ChatParams, StreamChunk } from '../types';

const MODELS = [
  { id: 'claude-opus-4-6', name: 'Claude Opus 4.6' },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6' },
  { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
];

export const anthropicAdapter: ProviderAdapter = {
  id: 'anthropic',
  name: 'Anthropic (Claude)',
  models: MODELS,

  async *chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk> {
    const client = new Anthropic({ apiKey });

    const messages = params.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    let inputTokens = 0;
    let outputTokens = 0;

    const stream = client.messages.stream({
      model: params.model,
      max_tokens: 16000,
      system: params.systemPrompt,
      messages,
    });

    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield { type: 'delta', content: event.delta.text };
      } else if (event.type === 'message_start' && event.message.usage) {
        inputTokens = event.message.usage.input_tokens;
      } else if (event.type === 'message_delta' && event.usage) {
        outputTokens = event.usage.output_tokens;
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
      const client = new Anthropic({ apiKey });
      await client.models.list();
      return true;
    } catch {
      return false;
    }
  },
};
