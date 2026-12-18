import {
  ensureFreshSync,
  getSyncDataPayload,
  SERVERLESS_CACHE_TTL_MS,
} from '../../shared/sharepointSync.ts';

export default async function handler(): Promise<Response> {
  await ensureFreshSync(SERVERLESS_CACHE_TTL_MS);
  return Response.json(getSyncDataPayload(), {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
