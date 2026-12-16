import {desktopJamProjectChangeResponse} from '@/lib/jams-http.mjs';
import {hiddenJamsResponse} from '@/lib/jams-visibility.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: {params: Promise<{id:string}>}) {
  const hidden = hiddenJamsResponse(); if (hidden) return hidden;
  return desktopJamProjectChangeResponse(request,(await context.params).id);
}

export async function PATCH(request: Request, context: {params: Promise<{id:string}>}) {
  const hidden = hiddenJamsResponse(); if (hidden) return hidden;
  return desktopJamProjectChangeResponse(request,(await context.params).id);
}

export async function DELETE(request: Request, context: {params: Promise<{id:string}>}) {
  const hidden = hiddenJamsResponse(); if (hidden) return hidden;
  return desktopJamProjectChangeResponse(request,(await context.params).id);
}
