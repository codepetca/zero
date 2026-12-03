import {after} from 'next/server';
import {recordOpen} from '@/lib/hub-opens.mjs';
import {hubPlayNavigationResponse} from '@/lib/hub-play-navigation.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return hubPlayNavigationResponse(request, {
    onOpen: (countRequest: Request) => after(async () => { await recordOpen(countRequest); })
  });
}
