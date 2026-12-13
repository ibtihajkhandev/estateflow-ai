import type { IncomingMessage, ServerResponse } from 'http';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => VercelResponse;
}

function getConfiguredModel(): string {
  const fromEnv = process.env.GEMINI_MODEL?.trim();
  if (fromEnv && fromEnv.startsWith('gemini-')) {
    return fromEnv;
  }
  return 'gemini-3.8-flash';
}

export default function handler(_req: IncomingMessage, res: VercelResponse): void {
  res.status(200).json({
    status: 'ok',
    service: 'EstateFlow AI',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: getConfiguredModel(),
  });
}
