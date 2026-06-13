import { Router, Request, Response } from 'express';
import { readdir, readFile, writeFile } from 'fs/promises';
import { join, relative, extname, basename, resolve } from 'path';
import { randomUUID } from 'crypto';
import { getSetting } from '../db/queries';

const router = Router();

const ALLOWED_EXTENSIONS = new Set([
  '.py', '.js', '.ts', '.jsx', '.tsx', '.json', '.md', '.txt',
  '.yaml', '.yml', '.toml', '.css', '.html', '.sh', '.env',
]);

const pendingWrites = new Map<string, { path: string; content: string; expiresAt: number }>();

function getWorkspaceRoot(): string | null {
  return getSetting('workspace_root') || process.env.WORKSPACE_ROOT || null;
}

function safePath(workspaceRoot: string, requestedPath: string): string | null {
  const resolved = resolve(join(workspaceRoot, requestedPath));
  const base = resolve(workspaceRoot);
  if (!resolved.startsWith(base + '/') && resolved !== base) return null;
  return resolved;
}

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileNode[];
}

async function buildTree(dir: string, root: string, depth = 0): Promise<FileNode[]> {
  if (depth > 6) return [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const nodes: FileNode[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.') || ['node_modules', '__pycache__', '.git', 'dist', '.venv'].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    const rel = relative(root, full);
    if (entry.isDirectory()) {
      nodes.push({ name: entry.name, path: rel, type: 'directory', children: await buildTree(full, root, depth + 1) });
    } else {
      const ext = extname(entry.name).toLowerCase();
      if (ALLOWED_EXTENSIONS.has(ext) || entry.name === '.env.example') {
        nodes.push({ name: entry.name, path: rel, type: 'file' });
      }
    }
  }
  return nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

router.get('/tree', async (_req: Request, res: Response) => {
  const root = getWorkspaceRoot();
  if (!root) return res.json({ tree: [], root: null });
  const tree = await buildTree(root, root);
  res.json({ tree, root });
});

router.get('/read', async (req: Request, res: Response) => {
  const root = getWorkspaceRoot();
  if (!root) return res.status(400).json({ error: 'No workspace configured', code: 'NO_WORKSPACE' });

  const filePath = req.query.path as string;
  if (!filePath) return res.status(400).json({ error: 'path required', code: 'BAD_REQUEST' });

  const resolved = safePath(root, filePath);
  if (!resolved) return res.status(403).json({ error: 'Path not allowed', code: 'FORBIDDEN' });

  try {
    const content = await readFile(resolved, 'utf-8');
    res.json({ content, path: filePath, name: basename(resolved) });
  } catch {
    res.status(404).json({ error: 'File not found', code: 'NOT_FOUND' });
  }
});

router.post('/write', (req: Request, res: Response) => {
  const root = getWorkspaceRoot();
  if (!root) return res.status(400).json({ error: 'No workspace configured', code: 'NO_WORKSPACE' });

  const { path: filePath, content } = req.body as { path: string; content: string };
  if (!filePath || content === undefined) {
    return res.status(400).json({ error: 'path and content required', code: 'BAD_REQUEST' });
  }

  const resolved = safePath(root, filePath);
  if (!resolved) return res.status(403).json({ error: 'Path not allowed', code: 'FORBIDDEN' });

  const token = randomUUID();
  pendingWrites.set(token, { path: resolved, content, expiresAt: Date.now() + 5 * 60 * 1000 });
  res.json({ token, path: filePath, size: content.length });
});

router.post('/confirm-write', async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  if (!token) return res.status(400).json({ error: 'token required', code: 'BAD_REQUEST' });

  const pending = pendingWrites.get(token);
  if (!pending) return res.status(404).json({ error: 'Invalid or expired token', code: 'INVALID_TOKEN' });
  if (Date.now() > pending.expiresAt) {
    pendingWrites.delete(token);
    return res.status(400).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
  }

  try {
    await writeFile(pending.path, pending.content, 'utf-8');
    pendingWrites.delete(token);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Write failed', code: 'FS_ERROR' });
  }
});

export default router;
