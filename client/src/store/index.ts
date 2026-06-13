import { create } from 'zustand';
import type {
  Conversation,
  ConversationWithMessages,
  Message,
  FileNode,
  AttachedFile,
  Settings,
  SystemPromptPreset,
  ProviderInfo,
} from '../types';
import { DEFAULT_PROVIDERS } from '../types';

interface PendingWrite {
  token: string;
  path: string;
  size: number;
}

interface AppState {
  conversations: Conversation[];
  activeConversation: ConversationWithMessages | null;
  streamingContent: string;
  isStreaming: boolean;

  settings: Settings | null;
  providers: ProviderInfo[];
  presets: SystemPromptPreset[];

  fileTree: FileNode[];
  attachedFiles: AttachedFile[];
  pendingWrite: PendingWrite | null;

  sidebarOpen: boolean;
  filePanelOpen: boolean;
  settingsOpen: boolean;
  searchQuery: string;

  currentProvider: string;
  currentModel: string;
  systemPrompt: string;

  error: string | null;

  loadConversations: () => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  createConversation: () => Promise<string | null>;
  deleteConversation: (id: string) => Promise<void>;
  pinConversation: (id: string, pinned: boolean) => Promise<void>;
  updateTitle: (id: string, title: string) => Promise<void>;

  sendMessage: (content: string) => Promise<void>;

  loadSettings: () => Promise<void>;
  saveSettings: (data: Partial<Settings>) => Promise<void>;
  saveApiKey: (provider: string, key: string) => Promise<void>;
  testApiKey: (provider: string) => Promise<boolean>;

  loadFileTree: () => Promise<void>;
  attachFile: (path: string) => Promise<void>;
  detachFile: (path: string) => void;
  requestWrite: (path: string, content: string) => Promise<void>;
  confirmWrite: () => Promise<void>;
  cancelWrite: () => void;

  loadPresets: () => Promise<void>;
  savePreset: (name: string, prompt: string) => Promise<void>;
  deletePreset: (id: string) => Promise<void>;
  applyPreset: (preset: SystemPromptPreset) => void;

  setProvider: (provider: string) => void;
  setModel: (model: string) => void;
  setSystemPrompt: (prompt: string) => void;
  setSidebarOpen: (open: boolean) => void;
  setFilePanelOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setSearchQuery: (q: string) => void;
  clearError: () => void;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const useStore = create<AppState>((set, get) => ({
  conversations: [],
  activeConversation: null,
  streamingContent: '',
  isStreaming: false,

  settings: null,
  providers: DEFAULT_PROVIDERS,
  presets: [],

  fileTree: [],
  attachedFiles: [],
  pendingWrite: null,

  sidebarOpen: true,
  filePanelOpen: false,
  settingsOpen: false,
  searchQuery: '',

  currentProvider: 'anthropic',
  currentModel: 'claude-sonnet-4-6',
  systemPrompt: '',

  error: null,

  // ── Conversations ──────────────────────────────────────────────────────────

  loadConversations: async () => {
    try {
      const convs = await api<Conversation[]>('/conversations');
      set({ conversations: convs });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  selectConversation: async (id: string) => {
    try {
      const conv = await api<ConversationWithMessages>(`/conversations/${id}`);
      set({
        activeConversation: conv,
        currentProvider: conv.provider,
        currentModel: conv.model,
        systemPrompt: conv.system_prompt ?? '',
        streamingContent: '',
        attachedFiles: [],
      });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  createConversation: async () => {
    const { currentProvider, currentModel, systemPrompt } = get();
    try {
      const conv = await api<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({
          provider: currentProvider,
          model: currentModel,
          systemPrompt: systemPrompt || undefined,
        }),
      });
      set((s) => ({
        conversations: [conv, ...s.conversations],
        activeConversation: { ...conv, messages: [] },
        streamingContent: '',
        attachedFiles: [],
      }));
      return conv.id;
    } catch (err) {
      set({ error: (err as Error).message });
      return null;
    }
  },

  deleteConversation: async (id: string) => {
    try {
      await api(`/conversations/${id}`, { method: 'DELETE' });
      set((s) => ({
        conversations: s.conversations.filter((c) => c.id !== id),
        activeConversation: s.activeConversation?.id === id ? null : s.activeConversation,
      }));
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  pinConversation: async (id: string, pinned: boolean) => {
    try {
      await api(`/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ pinned }),
      });
      await get().loadConversations();
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  updateTitle: async (id: string, title: string) => {
    try {
      await api(`/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      });
      set((s) => ({
        conversations: s.conversations.map((c) => (c.id === id ? { ...c, title } : c)),
        activeConversation:
          s.activeConversation?.id === id
            ? { ...s.activeConversation, title }
            : s.activeConversation,
      }));
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  // ── Messaging ──────────────────────────────────────────────────────────────

  sendMessage: async (content: string) => {
    const { activeConversation, currentProvider, currentModel, systemPrompt, attachedFiles } = get();
    if (!activeConversation || get().isStreaming) return;

    let messageContent = content;
    if (attachedFiles.length > 0) {
      const fileContext = attachedFiles
        .map((f) => `<file path="${f.path}">\n${f.content}\n</file>`)
        .join('\n\n');
      messageContent = `${fileContext}\n\n${content}`;
    }

    const userMessage: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: activeConversation.id,
      role: 'user',
      content,
      provider: currentProvider,
      model: currentModel,
      tokens_input: null,
      tokens_output: null,
      created_at: Date.now(),
    };

    set((s) => ({
      activeConversation: s.activeConversation
        ? { ...s.activeConversation, messages: [...s.activeConversation.messages, userMessage] }
        : null,
      streamingContent: '',
      isStreaming: true,
      attachedFiles: [],
    }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConversation.id,
          message: messageContent,
          provider: currentProvider,
          model: currentModel,
          systemPrompt: systemPrompt || undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || res.statusText);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const chunk = JSON.parse(line.slice(6)) as {
              type: 'delta' | 'done' | 'error';
              content: string;
              messageId?: string;
              usage?: { input?: number; output?: number };
            };

            if (chunk.type === 'delta') {
              set((s) => ({ streamingContent: s.streamingContent + chunk.content }));
            } else if (chunk.type === 'done') {
              const finalContent = get().streamingContent;
              const assistantMessage: Message = {
                id: chunk.messageId ?? `asst-${Date.now()}`,
                conversation_id: activeConversation.id,
                role: 'assistant',
                content: finalContent,
                provider: currentProvider,
                model: currentModel,
                tokens_input: chunk.usage?.input ?? null,
                tokens_output: chunk.usage?.output ?? null,
                created_at: Date.now(),
              };
              set((s) => ({
                activeConversation: s.activeConversation
                  ? { ...s.activeConversation, messages: [...s.activeConversation.messages, assistantMessage] }
                  : null,
                streamingContent: '',
                isStreaming: false,
              }));
              get().loadConversations();
            } else if (chunk.type === 'error') {
              throw new Error(chunk.content);
            }
          } catch (e) {
            if ((e as Error).message !== 'Unexpected end of JSON input') {
              throw e;
            }
          }
        }
      }
    } catch (err) {
      set({
        isStreaming: false,
        streamingContent: '',
        error: (err as Error).message,
      });
    }
  },

  // ── Settings ───────────────────────────────────────────────────────────────

  loadSettings: async () => {
    try {
      const s = await api<Settings & { providers: ProviderInfo[] }>('/settings');
      set({
        settings: s,
        providers: s.providers ?? DEFAULT_PROVIDERS,
        systemPrompt: s.defaultSystemPrompt || '',
      });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  saveSettings: async (data: Partial<Settings>) => {
    try {
      await api('/settings', { method: 'PUT', body: JSON.stringify(data) });
      await get().loadSettings();
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  saveApiKey: async (provider: string, key: string) => {
    try {
      await api(`/settings/keys/${provider}`, {
        method: 'PUT',
        body: JSON.stringify({ key }),
      });
      await get().loadSettings();
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  testApiKey: async (provider: string) => {
    try {
      const { valid } = await api<{ valid: boolean }>(`/settings/test/${provider}`, { method: 'POST' });
      return valid;
    } catch {
      return false;
    }
  },

  // ── Files ──────────────────────────────────────────────────────────────────

  loadFileTree: async () => {
    try {
      const { tree } = await api<{ tree: FileNode[]; root: string | null }>('/files/tree');
      set({ fileTree: tree });
    } catch {
      set({ fileTree: [] });
    }
  },

  attachFile: async (path: string) => {
    try {
      const { content, name } = await api<{ content: string; name: string; path: string }>(
        `/files/read?path=${encodeURIComponent(path)}`
      );
      set((s) => ({
        attachedFiles: s.attachedFiles.some((f) => f.path === path)
          ? s.attachedFiles
          : [...s.attachedFiles, { path, name, content }],
      }));
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  detachFile: (path: string) => {
    set((s) => ({ attachedFiles: s.attachedFiles.filter((f) => f.path !== path) }));
  },

  requestWrite: async (path: string, content: string) => {
    try {
      const result = await api<PendingWrite>('/files/write', {
        method: 'POST',
        body: JSON.stringify({ path, content }),
      });
      set({ pendingWrite: result });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  confirmWrite: async () => {
    const { pendingWrite } = get();
    if (!pendingWrite) return;
    try {
      await api('/files/confirm-write', {
        method: 'POST',
        body: JSON.stringify({ token: pendingWrite.token }),
      });
      set({ pendingWrite: null });
      await get().loadFileTree();
    } catch (err) {
      set({ error: (err as Error).message, pendingWrite: null });
    }
  },

  cancelWrite: () => set({ pendingWrite: null }),

  // ── Presets ────────────────────────────────────────────────────────────────

  loadPresets: async () => {
    try {
      const presets = await api<SystemPromptPreset[]>('/settings/presets');
      set({ presets });
    } catch {
      set({ presets: [] });
    }
  },

  savePreset: async (name: string, prompt: string) => {
    try {
      await api('/settings/presets', { method: 'POST', body: JSON.stringify({ name, prompt }) });
      await get().loadPresets();
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  deletePreset: async (id: string) => {
    try {
      await api(`/settings/presets/${id}`, { method: 'DELETE' });
      set((s) => ({ presets: s.presets.filter((p) => p.id !== id) }));
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  applyPreset: (preset: SystemPromptPreset) => set({ systemPrompt: preset.prompt }),

  // ── UI helpers ─────────────────────────────────────────────────────────────

  setProvider: (provider: string) => {
    const { providers } = get();
    const p = providers.find((x) => x.id === provider);
    const model = p?.models[0]?.id ?? '';
    set({ currentProvider: provider, currentModel: model });
  },

  setModel: (model: string) => set({ currentModel: model }),
  setSystemPrompt: (systemPrompt: string) => set({ systemPrompt }),
  setSidebarOpen: (sidebarOpen: boolean) => set({ sidebarOpen }),
  setFilePanelOpen: (filePanelOpen: boolean) => set({ filePanelOpen }),
  setSettingsOpen: (settingsOpen: boolean) => set({ settingsOpen }),
  setSearchQuery: (searchQuery: string) => set({ searchQuery }),
  clearError: () => set({ error: null }),
}));
