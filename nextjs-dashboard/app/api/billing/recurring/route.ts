import { timingSafeEqual } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { generateDueInvoices } from '@/app/lib/billing';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || header.length !== expected.length || !timingSafeEqual(header, expected)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const generated = await generateDueInvoices();
  revalidatePath('/dashboard', 'layout');
  return Response.json({ generated });
}
