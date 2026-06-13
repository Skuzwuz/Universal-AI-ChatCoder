import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import { join } from 'path';
import { initDatabase } from './db/schema';
import chatRouter from './routes/chat';
import conversationsRouter from './routes/conversations';
import filesRouter from './routes/files';
import settingsRouter from './routes/settings';

config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(
  cors({
    origin: isProd ? false : ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

initDatabase();

app.use('/api/chat', chatRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/files', filesRouter);
app.use('/api/settings', settingsRouter);

if (isProd) {
  const clientDist = join(__dirname, '../../dist/client');
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  if (!isProd) console.log(`UI dev server at http://localhost:5173`);
});
