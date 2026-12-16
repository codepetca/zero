'use client';
import {type ReactNode, useState} from 'react';
import {HubProjectInfo} from './HubProjectInfo';
import {Icon} from './Icon';
import {recordListingPlayOpen,recordPlayOpen} from '@/lib/hub-metrics-client.mjs';
import {projectPattern, projectPatternSeed, projectPatternFromKey} from '@/lib/project-pattern.mjs';
import styles from '@/app/hub/hub.module.css';

type Props = {
  projectId?: string; title: string; description: string; author: string; version?: string;
  repositoryHref?: string; repositoryName?:string; image?: string; playHref?: string; fallbackPlayHref?: string; playRef?: string; playInSameTab?: boolean; compact?: boolean; siteUnavailable?: boolean; retryableUnavailable?: boolean;
  coverPattern?: number; details?: (identity: ReactNode) => ReactNode; feedback?: ReactNode; metric?: ReactNode; children?: ReactNode;
};

// Default card art for projects without a valid image.
export function ProjectPattern({seed,coverPattern}: {seed: string;coverPattern?: number}) {
  const {size, cells, foreground, background} = projectPatternFromKey(coverPattern) ?? projectPattern(seed);
  return <svg className={styles.pattern} viewBox={`-1 -1 ${size + 2} ${size + 2}`} aria-hidden="true" focusable="false"
    shapeRendering="crispEdges" style={{background}} data-pattern-seed={seed}>
    {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={foreground} />)}
  </svg>;
}

export function HubProjectCard({projectId, title, description, author, version, repositoryHref, repositoryName, image, playHref, fallbackPlayHref, playRef, playInSameTab, compact, siteUnavailable, retryableUnavailable, coverPattern, details, feedback, metric, children}: Props) {
  const [failedImage, setFailedImage] = useState<string>();
  const pattern = <ProjectPattern coverPattern={coverPattern} seed={projectPatternSeed(author, repositoryName || repositoryHref?.split('/').filter(Boolean).at(-1) || title)} />;
  const destination = siteUnavailable ? undefined : playHref || fallbackPlayHref;
  const playTarget = playInSameTab ? undefined : '_blank';
  const playLabel = `${retryableUnavailable ? 'Retry opening' : playHref ? 'Play' : 'Check availability and play'} ${title}${playTarget ? ' (opens in a new tab)' : ''}`;
  const recordOpen = (event: {button: number}) => {
    if (!playHref || (event.button !== 0 && event.button !== 1)) return;
    if (projectId) recordPlayOpen(projectId);
    else if (playRef) recordListingPlayOpen(playRef);
  };
  const identity = repositoryHref ? <p className={styles.metadata}><a href={version ? `https://github.com/${author}` : repositoryHref}>@{author}</a>{version && <> · <a href={repositoryHref} aria-label={`${title} v${version} on GitHub`}>v{version}</a></>}</p> : <p className={styles.metadata}>@{author}</p>;
  const preview = <>
    {image && failedImage !== image ? <img className={styles.thumbnail} src={image} alt={`${title} screenshot`} loading="lazy" onError={() => setFailedImage(image)}
      // An image can fail before hydration attaches onError.
      ref={node => { if (node?.complete && !node.naturalWidth) setFailedImage(image); }} /> : pattern}
    {destination && <span className={styles.playOverlay} aria-hidden="true"><span><Icon name="play" className={styles.playIcon} /></span></span>}
  </>;
  if (compact) return <article className={styles.projectCard} data-hub-project-id={projectId} data-hub-play-ref={playRef}>
    {destination ? <a className={styles.playImage} data-muted={retryableUnavailable||undefined} href={destination} onClick={recordOpen} onAuxClick={event=>{if(event.button===1)recordOpen(event);}} target={playTarget} rel="noopener noreferrer" aria-label={playLabel}>
      {preview}
    </a> : <div className={styles.playImage} data-muted>{preview}</div>}
    <div className={styles.projectHeading}>
      <HubProjectInfo title={title}>{details ? details(identity) : <><p>{description}</p>{identity}</>}{children}</HubProjectInfo>
      {metric}
    </div>
  </article>;
  return <article className={styles.card} data-hub-project-id={projectId} data-hub-play-ref={playRef}>
    {destination ? <a className={styles.playImage} data-muted={retryableUnavailable||undefined} href={destination} onClick={recordOpen} onAuxClick={event=>{if(event.button===1)recordOpen(event);}} target={playTarget} rel="noopener noreferrer" aria-label={playLabel}>{preview}</a> : image && <img className={styles.thumbnail} src={image} alt={`${title} screenshot`} loading="lazy" />}
    <div className={styles.cardContent}>
      <h3>{title}</h3><p className={styles.description}>{description}</p>
      {identity}{feedback}
      {children}
    </div>
  </article>;
}
