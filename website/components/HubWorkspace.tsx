'use client';

import {useEffect,type ReactNode} from 'react';
import Link from 'next/link';
import {hubWelcomeCookie} from '@/lib/hub-welcome';
import {usePathname,useSearchParams} from 'next/navigation';
import {LearnTheme} from '@/app/learn/LearnTheme';
import styles from '@/app/hub/hub.module.css';
import {SidebarLayout} from './SidebarLayout';
import {HubNavigation,type HubSection} from './HubNavigation';
import {JamDirectoryProvider,useJamDirectory} from './JamClient';

function Workspace({active,path,view,showListings,showJams,children}:{
  active:HubSection;path:string;view:string;showListings:boolean;showJams:boolean;children:ReactNode;
}) {
  const {canCreate}=useJamDirectory();
  const sidebar = <HubNavigation active={active} path={path} view={view} showListings={showListings}
    showJams={showJams||active==='jams'} canCreateJam={canCreate}/>;
  return <SidebarLayout className={`reading ${styles.discovery}`} sidebarClassName={styles.sidebar}
    sidebarLabel="ZeroHub discovery" sidebar={sidebar} skipToPane>
    <div className={styles.catalog}>{children}</div>
  </SidebarLayout>;
}

function HubHeadline({firstVisit,home}:{firstVisit:boolean;home:boolean}) {
  useEffect(() => {
    if (!firstVisit) return;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${hubWelcomeCookie}=1; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }, [firstVisit]);

  const Heading=home?'h1':'p';
  return <section className={styles.landing} aria-labelledby="hub-headline" data-first-visit={firstVisit||undefined}>
    <Heading className={styles.landingTitle} id="hub-headline">
      Learn to build from{" "}
      <Link href="/downloads" className={styles.headlineDownload} aria-describedby="hub-download-hint">zero</Link>
    </Heading>
    <span className="sr-only" id="hub-download-hint">Opens the downloads page</span>
  </section>;
}

export function HubWorkspace({children,showListings,showJams,jamRoutesAvailable,firstVisit}:{
  children:ReactNode;showListings:boolean;showJams:boolean;jamRoutesAvailable:boolean;firstVisit:boolean;
}) {
  const path=usePathname(), query=useSearchParams();
  const home=path==='/';
  const exact=(home||path==='/hub')&&(query.has('id')||query.has('version'));
  const kind=query.get('kind')||(exact?'library':'game');
  const sharePage=path==='/hub/share';
  const requestedView=sharePage&&query.getAll('view').length>1?'':query.get('view')||'';
  const inJams=jamRoutesAvailable&&(path==='/hub/jams'||path.startsWith('/hub/jams/'));
  let active:HubSection=kind==='game'?'game':'library';
  if(inJams)active='jams';
  else if(sharePage)active=requestedView==='game'?'game':'library';
  else if(path==='/hub/listings')active='game';
  const view=(home||path==='/hub')&&kind==='practice'?'practice':exact||requestedView==='practice'?'':requestedView;
  const searchParams=query.toString();
  const returnTo=searchParams?`${path}?${searchParams}`:path;
  return <LearnTheme active="ZeroHub" hubReturnTo={returnTo}>
    <HubHeadline home={home} firstVisit={home&&firstVisit}/>
    <JamDirectoryProvider enabled={active==='jams'}>
      <Workspace active={active} path={path} view={view}
        showListings={showListings} showJams={showJams}>{children}</Workspace>
    </JamDirectoryProvider>
  </LearnTheme>;
}
