import {jamThumbnailResponse} from '@/lib/jam-thumbnail.mjs';
import {hiddenJamsResponse} from '@/lib/jams-visibility.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const hidden = hiddenJamsResponse(); if (hidden) return hidden;
  return jamThumbnailResponse(request);
}
