import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/createApiApp';

const app = createApiApp();

export default function handler(req: IncomingMessage & { url?: string }, res: ServerResponse) {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath) {
      parsed.searchParams.delete('__path');
      const remaining = parsed.searchParams.toString();
      req.url = remaining ? `${rewrittenPath}?${remaining}` : rewrittenPath;
    }
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
