import { Router, Request, Response } from 'express';
import {
  getSetting,
  setSetting,
  getApiKey,
  setApiKey,
  listPresets,
  savePreset,
  deletePreset,
} from '../db/queries';
import { adapters, allProviders } from '../adapters/index';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  const providers = allProviders.map((p) => p.id);
  const apiKeyStatus: Record<string, boolean> = {};
  for (const id of providers) {
    apiKeyStatus[id] = !!getApiKey(id);
  }

  res.json({
    workspaceRoot: getSetting('workspace_root') || process.env.WORKSPACE_ROOT || '',
    defaultSystemPrompt: getSetting('default_system_prompt') || '',
    theme: getSetting('theme') || 'dark',
    accentColor: getSetting('accent_color') || '#3b82f6',
    apiKeyStatus,
    providers: allProviders.map((p) => ({ id: p.id, name: p.name, models: p.models })),
  });
});

router.put('/', (req: Request, res: Response) => {
  const { workspaceRoot, defaultSystemPrompt, theme, accentColor } = req.body as Record<string, string>;
  if (workspaceRoot !== undefined) setSetting('workspace_root', workspaceRoot);
  if (defaultSystemPrompt !== undefined) setSetting('default_system_prompt', defaultSystemPrompt);
  if (theme !== undefined) setSetting('theme', theme);
  if (accentColor !== undefined) setSetting('accent_color', accentColor);
  res.json({ success: true });
});

router.put('/keys/:provider', (req: Request, res: Response) => {
  const { provider } = req.params;
  const { key } = req.body as { key: string };
  if (!key) return res.status(400).json({ error: 'key required', code: 'BAD_REQUEST' });
  setApiKey(provider, key);
  res.json({ success: true });
});

router.delete('/keys/:provider', (req: Request, res: Response) => {
  const { provider } = req.params;
  setSetting(`api_key_${provider}`, '');
  res.json({ success: true });
});

router.post('/test/:provider', async (req: Request, res: Response) => {
  const { provider } = req.params;
  const adapter = adapters[provider];
  if (!adapter) return res.status(400).json({ error: 'Unknown provider', code: 'UNKNOWN_PROVIDER' });

  const apiKey = getApiKey(provider);
  if (!apiKey) return res.status(400).json({ error: 'No API key set', code: 'NO_API_KEY' });

  try {
    const valid = await adapter.validateKey(apiKey);
    res.json({ valid });
  } catch {
    res.json({ valid: false });
  }
});

router.get('/presets', (_req: Request, res: Response) => {
  res.json(listPresets());
});

router.post('/presets', (req: Request, res: Response) => {
  const { name, prompt } = req.body as { name: string; prompt: string };
  if (!name || !prompt) return res.status(400).json({ error: 'name and prompt required', code: 'BAD_REQUEST' });
  res.status(201).json(savePreset(name, prompt));
});

router.delete('/presets/:id', (req: Request, res: Response) => {
  deletePreset(req.params.id);
  res.json({ success: true });
});

export default router;
