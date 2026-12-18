import {
  ensureFreshSync,
  getSyncStatusPayload,
  SERVERLESS_CACHE_TTL_MS,
} from '../../shared/sharepointSync.ts';

export default async function handler(): Promise<Response> {
  await ensureFreshSync(SERVERLESS_CACHE_TTL_MS);
  return Response.json(getSyncStatusPayload(), {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
