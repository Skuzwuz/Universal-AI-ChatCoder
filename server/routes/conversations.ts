import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import {
  listConversations,
  getConversation,
  createConversation,
  updateConversation,
  deleteConversation,
} from '../db/queries';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  res.json(listConversations());
});

router.get('/:id', (req: Request, res: Response) => {
  const conv = getConversation(req.params.id);
  if (!conv) return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
  res.json(conv);
});

router.post('/', (req: Request, res: Response) => {
  const { provider, model, systemPrompt } = req.body as {
    provider: string;
    model: string;
    systemPrompt?: string;
  };
  if (!provider || !model) {
    return res.status(400).json({ error: 'provider and model are required', code: 'BAD_REQUEST' });
  }
  const conv = createConversation({ id: randomUUID(), provider, model, systemPrompt });
  res.status(201).json(conv);
});

router.patch('/:id', (req: Request, res: Response) => {
  const { title, provider, model, systemPrompt, pinned } = req.body as {
    title?: string;
    provider?: string;
    model?: string;
    systemPrompt?: string | null;
    pinned?: boolean;
  };
  updateConversation(req.params.id, { title, provider, model, systemPrompt, pinned });
  res.json({ success: true });
});

router.delete('/:id', (req: Request, res: Response) => {
  deleteConversation(req.params.id);
  res.json({ success: true });
});

export default router;
