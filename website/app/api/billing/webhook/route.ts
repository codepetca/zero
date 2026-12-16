import {webhookResponse} from '@/lib/zero-stripe-billing.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function POST(request: Request) { return webhookResponse(request); }
