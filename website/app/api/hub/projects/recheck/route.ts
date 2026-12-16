import {recheckPlayHealthResponse} from '@/lib/play-health-recheck.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 25;
export async function POST(request: Request) { return recheckPlayHealthResponse(request); }
