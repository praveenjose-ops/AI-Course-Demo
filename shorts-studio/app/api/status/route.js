import { aiAccess, json } from '../../../lib/server.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const access = await aiAccess(request);
  return json({ ai: access.ok, reason: access.reason || null });
}
