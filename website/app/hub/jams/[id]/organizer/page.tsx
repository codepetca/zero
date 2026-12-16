import {notFound} from 'next/navigation';
import {JamOrganizer} from '@/components/JamClient';
import {JamShell} from '@/components/JamShell';

export const metadata={title:'Game Jam organizer tools'};

export default async function OrganizerPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})$/.test(id))notFound();
  return <JamShell><JamOrganizer id={id}/></JamShell>;
}
