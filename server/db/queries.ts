import { createCipheriv, createDecipheriv, randomBytes, scryptSync, randomUUID } from 'crypto';
import { getDb } from './schema';

// ── Encryption ──────────────────────────────────────────────────────────────

let _encKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (_encKey) return _encKey;

  const db = getDb();
  let secret = process.env.ENCRYPTION_SECRET;

  if (!secret) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('encryption_secret') as
      | { value: string }
      | undefined;
    if (row) {
      secret = row.value;
    } else {
      secret = randomBytes(32).toString('hex');
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('encryption_secret', secret);
    }
  }

  _encKey = scryptSync(secret, 'universal-ai-chatcoder-salt', 32);
  return _encKey;
}

export function encrypt(text: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string): string {
  const key = getEncryptionKey();
  const colonIdx = text.indexOf(':');
  const ivHex = text.slice(0, colonIdx);
  const encHex = text.slice(colonIdx + 1);
  const iv = Buffer.from(ivHex, 'hex');
  const encrypted = Buffer.from(encHex, 'hex');
  const decipher = createDecipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface Conversation {
  id: string;
  title: string | null;
  provider: string;
  model: string;
  system_prompt: string | null;
  pinned: number;
  created_at: number;
  updated_at: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider: string | null;
  model: string | null;
  tokens_input: number | null;
  tokens_output: number | null;
  created_at: number;
}

export interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

export interface SystemPromptPreset {
  id: string;
  name: string;
  prompt: string;
  created_at: number;
}

// ── Conversations ─────────────────────────────────────────────────────────────

export function listConversations(): Conversation[] {
  return getDb()
    .prepare('SELECT * FROM conversations ORDER BY pinned DESC, updated_at DESC')
    .all() as Conversation[];
}

export function getConversation(id: string): ConversationWithMessages | undefined {
  const db = getDb();
  const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as Conversation | undefined;
  if (!conv) return undefined;
  const messages = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(id) as Message[];
  return { ...conv, messages };
}

export function createConversation(data: {
  id: string;
  provider: string;
  model: string;
  systemPrompt?: string;
}): Conversation {
  const db = getDb();
  const now = Date.now();
  db.prepare(
    'INSERT INTO conversations (id, provider, model, system_prompt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(data.id, data.provider, data.model, data.systemPrompt ?? null, now, now);
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(data.id) as Conversation;
}

export function updateConversation(
  id: string,
  data: Partial<{
    title: string;
    provider: string;
    model: string;
    systemPrompt: string | null;
    pinned: boolean;
  }>
): void {
  const db = getDb();
  const sets: string[] = ['updated_at = ?'];
  const values: unknown[] = [Date.now()];

  if (data.title !== undefined) { sets.push('title = ?'); values.push(data.title); }
  if (data.provider !== undefined) { sets.push('provider = ?'); values.push(data.provider); }
  if (data.model !== undefined) { sets.push('model = ?'); values.push(data.model); }
  if (data.systemPrompt !== undefined) { sets.push('system_prompt = ?'); values.push(data.systemPrompt); }
  if (data.pinned !== undefined) { sets.push('pinned = ?'); values.push(data.pinned ? 1 : 0); }

  values.push(id);
  db.prepare(`UPDATE conversations SET ${sets.join(', ')} WHERE id = ?`).run(...(values as Parameters<ReturnType<typeof db.prepare>['run']>));
}

export function deleteConversation(id: string): void {
  getDb().prepare('DELETE FROM conversations WHERE id = ?').run(id);
}

// ── Messages ──────────────────────────────────────────────────────────────────

export function saveMessage(data: {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: string;
  model?: string;
  tokensInput?: number;
  tokensOutput?: number;
}): void {
  getDb()
    .prepare(
      'INSERT INTO messages (id, conversation_id, role, content, provider, model, tokens_input, tokens_output, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      data.id,
      data.conversationId,
      data.role,
      data.content,
      data.provider ?? null,
      data.model ?? null,
      data.tokensInput ?? null,
      data.tokensOutput ?? null,
      Date.now()
    );
}

// ── Settings ──────────────────────────────────────────────────────────────────

export function getSetting(key: string): string | undefined {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value;
}

export function setSetting(key: string, value: string): void {
  getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

export function getAllSettings(): Record<string, string> {
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as {
    key: string;
    value: string;
  }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

const ENV_KEY_MAP: Record<string, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  gemini: 'GEMINI_API_KEY',
  grok: 'GROK_API_KEY',
};

export function getApiKey(provider: string): string | null {
  const value = getSetting(`api_key_${provider}`);
  if (value) {
    if (value === '') return null;
    try { return decrypt(value); } catch { return null; }
  }
  // Fall back to env var (seed it into DB for future requests)
  const envVal = process.env[ENV_KEY_MAP[provider] ?? ''];
  if (envVal) {
    setSetting(`api_key_${provider}`, encrypt(envVal));
    return envVal;
  }
  return null;
}

export function setApiKey(provider: string, key: string): void {
  setSetting(`api_key_${provider}`, encrypt(key));
}

// ── Presets ───────────────────────────────────────────────────────────────────

export function listPresets(): SystemPromptPreset[] {
  return getDb()
    .prepare('SELECT * FROM system_prompt_presets ORDER BY created_at DESC')
    .all() as SystemPromptPreset[];
}

export function savePreset(name: string, prompt: string): SystemPromptPreset {
  const id = randomUUID();
  const now = Date.now();
  getDb()
    .prepare('INSERT INTO system_prompt_presets (id, name, prompt, created_at) VALUES (?, ?, ?, ?)')
    .run(id, name, prompt, now);
  return { id, name, prompt, created_at: now };
}

export function deletePreset(id: string): void {
  getDb().prepare('DELETE FROM system_prompt_presets WHERE id = ?').run(id);
}
