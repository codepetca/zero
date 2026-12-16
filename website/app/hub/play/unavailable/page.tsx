import {parseHubPlayQuery} from '@/lib/hub-play-selector.mjs';
import styles from '@/app/hub/hub.module.css';

export const metadata = {title:'Project unavailable',referrer:'no-referrer' as const};

export default async function PlayUnavailable({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {ref,action,offline} = await searchParams;
  const retry = new URLSearchParams();
  if (typeof ref === 'string') retry.set('ref',ref);
  if (typeof action === 'string') retry.set('action',action);
  const selection = parseHubPlayQuery(retry);
  const message = selection
    ? offline === '1' ? 'This game is temporarily unavailable.' : 'This project could not be opened.'
    : 'This Play link is invalid.';
  return <section>
    <h1>Project unavailable</h1>
    <p>{message}</p>
    {selection && <p><a className={styles.retry} href={'/hub/play?' + retry}>Try again</a></p>}
    <p>{selection?.lane === 'jam'
      ? <a href={'/hub/jams/' + selection.id}>Back to Jam gallery</a>
      : <a href="/hub?kind=game">Back to Projects</a>}</p>
  </section>;
}
