import { serve } from '@hono/node-server';
import { app } from './app.js';
import { ensureDbReady } from './db.js';

const port = Number(process.env.PORT || 8000);

await ensureDbReady();
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Adhyay TypeScript API listening on http://127.0.0.1:${info.port}`);
});
