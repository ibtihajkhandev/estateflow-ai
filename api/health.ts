import type { IncomingMessage, ServerResponse } from 'http';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getConfiguredModel(): string {
  const fromEnv = process.env.GEMINI_MODEL?.trim();
  if (fromEnv && fromEnv.startsWith('gemini-')) {
    return fromEnv;
  }
  return 'gemini-3.8-flash';
}

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  sendJson(res, 200, {
    status: 'ok',
    service: 'EstateFlow AI',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: getConfiguredModel(),
  });
}
