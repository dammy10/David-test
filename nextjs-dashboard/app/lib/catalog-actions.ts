'use server';

import { auth } from '@/auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { generateDueInvoices } from './billing';
import { sql } from './db';

const product = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(['product', 'service']),
  price: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).transform((value) => Math.round(Number(value) * 100))
    .pipe(z.number().int().positive().max(2147483647)),
});

function refresh(message: string) {
  revalidatePath('/dashboard', 'layout');
  redirect(`/dashboard/products?notice=${encodeURIComponent(message)}`);
}

export async function saveProduct(id: string | null, form: FormData) {
  if (!(await auth())?.user) redirect('/login');
  const result = product.safeParse(Object.fromEntries(form));
  if (!result.success) refresh('Enter a name, type, and valid positive price.');
  if (!result.success) return;

  const { name, kind, price } = result.data;
  if (id) {
    await sql`UPDATE products SET name = ${name}, kind = ${kind}, price_cents = ${price} WHERE id = ${id}`;
  } else {
    await sql`INSERT INTO products (name, kind, price_cents) VALUES (${name}, ${kind}, ${price})`;
  }
  refresh(id ? 'Catalog entry updated.' : 'Catalog entry added.');
}

export async function setProductActive(id: string, active: boolean) {
  if (!(await auth())?.user) redirect('/login');
  await sql`UPDATE products SET active = ${active} WHERE id = ${id}`;
  refresh(active ? 'Catalog entry restored.' : 'Catalog entry archived. Existing bills keep their saved items.');
}

export async function setBillActive(id: string, active: boolean) {
  if (!(await auth())?.user) redirect('/login');
  await sql`UPDATE recurring_bills SET active = ${active} WHERE id = ${id}`;
  refresh(active ? 'Schedule resumed. All dates due will be billed on the next run.' : 'Schedule paused.');
}

export async function runBilling() {
  if (!(await auth())?.user) redirect('/login');
  const count = await generateDueInvoices();
  refresh(count === 1 ? '1 pending invoice generated.' : `${count} pending invoices generated.`);
}
