import { sql } from './db';

export type CatalogProduct = {
  id: string;
  name: string;
  kind: 'product' | 'service';
  price_cents: number;
  active: boolean;
};

export function billingDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)?.value).join('-');
}

export function fetchActiveProducts() {
  return sql<CatalogProduct[]>`SELECT * FROM products WHERE active ORDER BY name, id`;
}

export function fetchInvoiceItems(id: string) {
  return sql<{ position: number; name: string; quantity: number; unit_price: number }[]>`
    SELECT position, name, quantity, unit_price FROM invoice_items WHERE invoice_id = ${id} ORDER BY position
  `;
}

export async function generateDueInvoices() {
  const [result] = await sql<{ count: number }[]>`
    SELECT public.generate_due_invoices(${billingDate()}::date) AS count
  `;
  return result.count;
}
