import {
  getSyncDataPayload,
  syncFromSharePoint,
} from '../../shared/sharepointSync.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Method not allowed' },
      { status: 405, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const result = await syncFromSharePoint();
  const ok = result.syncError === null;
  return Response.json(
    {
      ok,
      ...getSyncDataPayload(),
    },
    {
      status: ok ? 200 : 502,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    },
  );
}
