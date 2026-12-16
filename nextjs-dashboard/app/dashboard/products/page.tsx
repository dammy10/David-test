import { getTranslations, formatDashboardDate } from "@/app/lib/dashboard-display";
import { readPreferences } from "@/app/lib/preferences";
import { translator } from "@/app/lib/translations";
import type { Metadata } from 'next';
import Link from 'next/link';
import { sql } from '@/app/lib/db';
import { billingDate, type CatalogProduct } from '@/app/lib/billing';
import { runBilling, saveProduct, setBillActive, setProductActive } from '@/app/lib/catalog-actions';
import { formatCurrency } from '@/app/lib/utils';
import { Button } from '@/app/ui/button';
import { lusitana } from '@/app/ui/fonts';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("Products & Services") };
}

const input = 'mt-1 block w-full rounded-md border-gray-300 text-sm';
const cadenceLabels: Record<string, string> = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };
const action = 'rounded-md border bg-white px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50';

async function ProductFields({ product }: { product?: CatalogProduct }) {
  const t = await getTranslations();
  return (
    <>
      <label className="text-sm">{t("Name")}
        <input required name="name" placeholder={t("e.g. Monthly maintenance")} maxLength={120} defaultValue={product?.name} className={input} />
      </label>
      <label className="text-sm">{t("Type")}
        <select name="kind" defaultValue={product?.kind ?? 'service'} className={input}>
          <option value="service">{t("Service")}</option>
          <option value="product">{t("Product")}</option>
        </select>
      </label>
      <label className="text-sm">{t("Default price (USD)")}
        <input required name="price" type="number" step="0.01" min="0.01" max="21474836.47"
          defaultValue={product ? (product.price_cents / 100).toFixed(2) : undefined} className={input} />
      </label>
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const preferences = await readPreferences();
  const t = translator(preferences.language);
  const { notice } = await searchParams;
  const generated = notice?.match(/^(\d+) pending invoices generated\.$/);
  const [products, bills, purchases, unitemized] = await Promise.all([
    sql<CatalogProduct[]>`SELECT * FROM products ORDER BY active DESC, name, id`,
    sql<{ id: string; customer_id: string; customer: string; cadence: string; next_date: string; active: boolean; items: string; amount: string }[]>`
      SELECT b.id, b.customer_id, c.name AS customer, b.cadence, b.next_date::text, b.active,
        string_agg(concat(i.quantity, ' × ', i.name), ', ' ORDER BY i.position) AS items,
        sum(i.quantity::bigint * i.unit_price) AS amount
      FROM recurring_bills b JOIN customers c ON c.id = b.customer_id
      JOIN recurring_bill_items i ON i.recurring_bill_id = b.id
      GROUP BY b.id, c.name ORDER BY b.active DESC, b.next_date, b.id
    `,
    sql<{ product_id: string; customer_id: string; customer: string; quantity: string; billed: string; paid: string }[]>`
      SELECT item.product_id, c.id AS customer_id, c.name AS customer, sum(item.quantity) AS quantity,
        sum(item.quantity::bigint * item.unit_price) AS billed,
        coalesce(sum(item.quantity::bigint * item.unit_price) FILTER (WHERE i.status = 'paid'), 0) AS paid
      FROM invoice_items item JOIN invoices i ON i.id = item.invoice_id
      JOIN customers c ON c.id = i.customer_id
      GROUP BY item.product_id, c.id ORDER BY c.name, c.id
    `,
    sql<{ id: string; customer: string; date: string; amount: number; status: string; total: number }[]>`
      SELECT i.id, c.name AS customer, i.date::text, i.amount, i.status, count(*) OVER ()::int AS total
      FROM invoices i JOIN customers c ON c.id = i.customer_id
      WHERE NOT EXISTS (SELECT 1 FROM invoice_items WHERE invoice_id = i.id)
        AND i.recurring_bill_id IS NULL
      ORDER BY (i.status = 'paid') DESC, i.date DESC, i.id DESC LIMIT 8
    `,
  ]);
  const purchasesByProduct = Map.groupBy(purchases, (purchase) => purchase.product_id);
  const due = bills.filter((bill) => bill.active && bill.next_date <= billingDate()).length;

  return (
    <main className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={`${lusitana.className} text-2xl md:text-3xl`}>{t("Products & Services")}</h1>
        <Link href="/dashboard/invoices/create" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500">{t("Create invoice")}</Link>
      </header>
      {notice && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{generated ? t('{count} pending invoices generated.', { count: generated[1] }) : t(notice)}</p>}
      <section id="add-entry" className="rounded-xl bg-gray-50 p-4 md:p-6">
        <h2 className={`${lusitana.className} mb-4 text-xl`}>{t("Add a catalog entry")}</h2>
        <form action={saveProduct.bind(null, null)} className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
          <ProductFields />
          <Button type="submit">{t("Add entry")}</Button>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className={`${lusitana.className} text-xl`}>{t("Catalog")}</h2>
        {products.length === 0 && <p className="text-sm text-gray-600">{t("Add your first product or service to start tracking purchases.")}</p>}
        {products.map((product) => {
          const customers = purchasesByProduct.get(product.id) ?? [];
          return (
            <article key={product.id} className="rounded-xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{product.name}</h3>
                  <p className="text-sm capitalize text-gray-600">{t(product.kind === 'product' ? "Product" : "Service")} · {formatCurrency(product.price_cents)}{product.active ? '' : ` · ${t('Archived')}`}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-gray-700">{t('{amount} paid', { amount: formatCurrency(customers.reduce((sum, row) => sum + Number(row.paid), 0)) })}</p>
                  {product.active && (
                    <Link href={`/dashboard/invoices/create?item=${product.id}`} aria-label={t('Add {name} to invoice', { name: product.name })} className={action}>
                      {t("Add to invoice")}
                    </Link>
                  )}
                </div>
              </div>
              <details className="mt-3">
                <summary className="w-fit cursor-pointer text-sm font-medium text-blue-700">{customers.length === 1 ? t('Purchase history (1 customer)') : t('Purchase history ({count} customers)', { count: customers.length })}</summary>
                {customers.length === 0 ? <p className="mt-2 text-sm text-gray-600">{t("No purchases recorded.")}</p> : (
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full whitespace-nowrap text-left text-sm">
                      <thead><tr className="border-b"><th className="py-2 pr-3">{t("Customer")}</th><th className="pr-3">{t("Quantity")}</th><th className="pr-3">{t("Billed")}</th><th>{t("Paid")}</th></tr></thead>
                      <tbody>{customers.map((row) => (
                        <tr key={row.customer_id} className="border-b">
                          <td className="py-2 pr-3"><Link href={`/dashboard/customers/${row.customer_id}`} className="text-blue-700 hover:underline">{row.customer}</Link></td>
                          <td className="pr-3">{row.quantity}</td><td className="pr-3">{formatCurrency(Number(row.billed))}</td><td>{formatCurrency(Number(row.paid))}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </details>
              <details className="mt-3">
                <summary className="w-fit cursor-pointer text-sm font-medium text-blue-700">{t('Edit {name}', { name: product.name })}</summary>
                <form action={saveProduct.bind(null, product.id)} className="my-3 grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
                  <ProductFields product={product} />
                  <Button type="submit">{t("Save changes")}</Button>
                </form>
                <form action={setProductActive.bind(null, product.id, !product.active)}>
                  <button type="submit" className={action}>{product.active ? t("Archive entry") : t("Restore entry")}</button>
                </form>
              </details>
            </article>
          );
        })}
      </section>
      {unitemized.length > 0 && (
        <section className="space-y-3 rounded-xl bg-gray-50 p-4 md:p-6">
          <h2 className={`${lusitana.className} text-xl`}>{t("Invoices to itemize")}</h2>
          <p className="text-sm text-gray-600">
            {t('{count} invoices have a total but no item details. Add the products or services from the original invoice to include them in purchase history.', { count: unitemized[0].total })}
          </p>
          <ul className="divide-y rounded-lg border bg-white text-sm">
            {unitemized.map((invoice) => (
              <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  <p className="font-medium">{invoice.customer}</p>
                  <p className="text-gray-600">{formatDashboardDate(invoice.date, preferences)} · {formatCurrency(invoice.amount)} · {invoice.status === 'paid' ? t("Paid") : t("Pending")}</p>
                </div>
                <Link href={`/dashboard/invoices/${invoice.id}/edit#invoice-items`} className={action}>{t("Add invoice items")}</Link>
              </li>
            ))}
          </ul>
          <Link href="/dashboard/invoices" className="inline-block text-sm font-medium text-blue-700 hover:underline">{t("View all invoices")}</Link>
        </section>
      )}
      <section id="recurring-bills" className="space-y-3 rounded-xl bg-gray-50 p-4 md:p-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className={`${lusitana.className} text-xl`}>{t("Recurring bills")}</h2>
            <p className="mt-1 text-sm text-gray-600">{due === 1 ? t('1 schedule due. Generated invoices start as pending.') : t('{count} schedules due. Generated invoices start as pending.', { count: due })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/invoices/create?billing=recurring" className={action}>{t("New schedule")}</Link>
            <form action={runBilling}><Button type="submit">{t("Generate due invoices")}</Button></form>
          </div>
        </header>
        {bills.length === 0 && <p className="text-sm text-gray-600">{t("Create a schedule for a customer who pays on a regular basis.")}</p>}
        {bills.map((bill) => (
          <article key={bill.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
            <div>
              <Link href={`/dashboard/customers/${bill.customer_id}`} className="font-semibold text-blue-700 hover:underline">{bill.customer}</Link>
              <p>{bill.items} · {formatCurrency(Number(bill.amount))}</p>
              <p className="text-gray-600"><span className="capitalize">{t(cadenceLabels[bill.cadence] ?? bill.cadence)}</span> · {t(bill.active ? "Next invoice {date}" : "Paused since next bill date {date}", { date: formatDashboardDate(bill.next_date, preferences) })}</p>
            </div>
            <form action={setBillActive.bind(null, bill.id, !bill.active)}>
              <button type="submit" className={action}>{bill.active ? t("Pause") : t("Resume")}</button>
            </form>
          </article>
        ))}
      </section>
    </main>
  );
}
