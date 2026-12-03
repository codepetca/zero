import Link from 'next/link';
import {Icon} from './Icon';
import styles from '@/app/hub/hub.module.css';

export type HubSection = 'game'|'library'|'jams';
type MenuItem = [label:string,href:string,current:boolean,visible?:boolean];

export function HubNavigation({active,path='/hub',view='',showListings=false,showJams=false,canCreateJam=false}:{
  active:HubSection;path?:string;view?:string;showListings?:boolean;showJams?:boolean;canCreateJam?:boolean;
}) {
  const projectListings=path==='/hub/listings';
  const sharing=path==='/hub/share';
  const groups:{id:HubSection;label:string;icon:'gamepad'|'boxes'|'trophy';href:string;visible?:boolean;items:MenuItem[]}[] = [
    {id:'game',label:'Projects',icon:'gamepad',href:'/hub?kind=game',items:[
      ['Browse projects','/hub?kind=game',!sharing&&!projectListings&&view!=='publish'],
      ['My Projects','/hub/listings',projectListings,showListings],
      ['Publish an app','/hub?kind=game&view=publish',!sharing&&!projectListings&&view==='publish']
    ]},
    {id:'library',label:'Libraries',icon:'boxes',href:'/hub?kind=library',items:[
      ['Browse libraries','/hub?kind=library',!sharing&&!['use','practice','mine'].includes(view)],
      ['My Libraries','/hub?kind=library&view=mine',!sharing&&view==='mine'],
      ['Add a library','/hub?kind=library&view=use',!sharing&&view==='use'],
      ['Share a library','/hub/share?view=library',sharing&&view==='library'],
      ['Requests and results','/hub/share?view=requests',sharing&&view==='requests']
    ]},
    {id:'jams',label:'Jams',icon:'trophy',href:'/hub/jams',visible:showJams,items:[
      ['Browse jams','/hub/jams',path==='/hub/jams'],
      ['Create a jam','/hub/jams/create',path==='/hub/jams/create',canCreateJam],
      ['How jams work','/hub/jams/rules',path==='/hub/jams/rules']
    ]}
  ];

  const visibleGroups=groups.filter(group=>group.visible!==false);
  const activeGroup=visibleGroups.find(group=>group.id===active);
  const items=activeGroup?.items.filter(([, , ,visible])=>visible!==false)??[];
  const options=activeGroup&&<ul className={styles.subnavigation} aria-label={`${activeGroup.label} options`}>
    {items.map(([label,href,current])=><li key={href}>
      <Link href={href} prefetch={href==='/hub?kind=game'?false:undefined} aria-current={current?'page':undefined}>{label}</Link>
    </li>)}
  </ul>;

  return <nav aria-label="ZeroHub catalog">
    <ul className={styles.navigation} data-with-jams={showJams||undefined}>{visibleGroups.map(group=>{
      const expanded=active===group.id;
      const hasCurrentChild=expanded&&items.some(([, ,current])=>current);
      return <li key={group.id}>
        <Link href={group.href} prefetch={group.id==='game'?false:undefined} data-active={expanded||undefined}
          aria-current={expanded&&!hasCurrentChild?'location':undefined}>
          <Icon name={group.icon} className={styles.sectionIcon}/>{group.label}
        </Link>
        {expanded&&options}
      </li>;
    })}</ul>
    {options&&<div className={styles.mobileOptions}>{options}</div>}
  </nav>;
}
