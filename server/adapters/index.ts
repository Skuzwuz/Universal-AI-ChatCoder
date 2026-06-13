import { anthropicAdapter } from './anthropic';
import { openaiAdapter } from './openai';
import { deepseekAdapter } from './deepseek';
import { geminiAdapter } from './gemini';
import { grokAdapter } from './grok';
import type { ProviderAdapter } from '../types';

export const adapters: Record<string, ProviderAdapter> = {
  anthropic: anthropicAdapter,
  openai: openaiAdapter,
  deepseek: deepseekAdapter,
  gemini: geminiAdapter,
  grok: grokAdapter,
};

export const allProviders: ProviderAdapter[] = [
  anthropicAdapter,
  openaiAdapter,
  deepseekAdapter,
  geminiAdapter,
  grokAdapter,
];
