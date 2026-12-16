import type {ReactNode} from 'react';
import {HubFrame} from '@/components/HubFrame';

export const dynamic = 'force-dynamic';

export default function HubLayout({children}:{children:ReactNode}) {
  return <HubFrame>{children}</HubFrame>;
}
