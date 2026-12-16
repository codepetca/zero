import {getJamRepoLightResponse,postJamRepoLightResponse} from '@/lib/jams-http.mjs';
import {hiddenJamsResponse} from '@/lib/jams-visibility.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = {params:Promise<{id:string}>};

export async function GET(request:Request,context:Context) {
  const hidden=hiddenJamsResponse();
  return hidden || getJamRepoLightResponse(request,(await context.params).id);
}

export async function POST(request:Request,context:Context) {
  const hidden=hiddenJamsResponse();
  return hidden || postJamRepoLightResponse(request,(await context.params).id);
}
