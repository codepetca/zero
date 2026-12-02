import {HubPlayLaunch} from '@/components/HubPlayLaunch';
import {parseProjectPlayRef} from '@/lib/hub-play-selector.mjs';

export const metadata = {title:'Play a project',referrer:'no-referrer' as const};
export const dynamic = 'force-dynamic';

export default async function Play({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const query = await searchParams;
  const action = query.action === 'source' || query.action === 'demo' ? query.action : undefined;
  const validKeys = Object.keys(query).every(key => key === 'ref' || key === 'action');
  const parsed = typeof query.ref === 'string' ? parseProjectPlayRef(query.ref) : null;
  const ref = validKeys && parsed && (query.action === undefined || action && parsed.lane === 'jam')
    ? query.ref : null;
  return <HubPlayLaunch reference={ref as string|null} action={action}/>;
}
