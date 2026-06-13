export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatParams {
  messages: ChatMessage[];
  model: string;
  systemPrompt?: string;
}

export interface StreamChunk {
  type: 'delta' | 'done' | 'error';
  content: string;
  usage?: {
    input?: number;
    output?: number;
  };
  messageId?: string;
}

export interface ModelDefinition {
  id: string;
  name: string;
}

export interface ProviderAdapter {
  id: string;
  name: string;
  models: ModelDefinition[];
  chat(params: ChatParams, apiKey: string): AsyncIterable<StreamChunk>;
  validateKey(apiKey: string): Promise<boolean>;
}
