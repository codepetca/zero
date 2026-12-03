import Link from 'next/link';
import { Icon } from './Icon';
export function Brand({ hero = false }: { hero?: boolean }) {
  const mark = <><img className="brand-mark-light brand-wordmark" src="/generated/brand/zero-wordmark.svg" alt="" width="150" height="36" /><img className="brand-mark-dark brand-wordmark" src="/generated/brand/zero-wordmark-dark.svg" alt="" width="150" height="36" /></>;
  if (hero) return <h1 className="hero-brand" aria-label="Zero">{mark}</h1>;
  return <Link className="brand hub-brand" href="/" aria-label="ZeroHub home">
    <img className="brand-mark-light" src="/generated/brand/favicon-light.svg" alt="" width="30" height="30" />
    <img className="brand-mark-dark" src="/generated/brand/favicon-dark.svg" alt="" width="30" height="30" />
    <span>zerohub</span>
  </Link>;
}
export function DownloadIcon() { return <Icon name="download" className="download-icon" />; }
