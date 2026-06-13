import { GoogleGenerativeAI, type Content } from '@google/generative-ai';
import type { ProviderAdapter, ChatParams, StreamChunk } from '../types';

const MODELS = [
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
];

export const geminiAdapter: ProviderAdapter = {
  id: 'gemini',
  name: 'Google (Gemini)',
  models: MODELS,

  async *chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk> {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: params.model,
      systemInstruction: params.systemPrompt,
    });

    const nonSystemMessages = params.messages.filter((m) => m.role !== 'system');
    const lastMessage = nonSystemMessages[nonSystemMessages.length - 1];

    const history: Content[] = nonSystemMessages.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const chat = model.startChat({ history });
    const result = await chat.sendMessageStream(lastMessage?.content ?? '');

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield { type: 'delta', content: text };
      }
    }

    const finalResponse = await result.response;
    const usageMeta = finalResponse.usageMetadata;

    yield {
      type: 'done',
      content: '',
      usage: {
        input: usageMeta?.promptTokenCount,
        output: usageMeta?.candidatesTokenCount,
      },
    };
  },

  async validateKey(apiKey: string): Promise<boolean> {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
      await model.generateContent('hi');
      return true;
    } catch {
      return false;
    }
  },
};
