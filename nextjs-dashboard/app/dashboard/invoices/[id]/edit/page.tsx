import { getTranslations } from "@/app/lib/dashboard-display";
import Form from "@/app/ui/invoices/edit-form";
import Breadcrumbs from "@/app/ui/invoices/breadcrumbs";
import { fetchInvoiceById, fetchCustomers } from "@/app/lib/data";
import { notFound } from 'next/navigation';
import { Metadata } from "next";
import { HistoricalInvoiceItems } from "@/app/ui/invoices/line-items";
import { fetchActiveProducts, fetchInvoiceItems } from "@/app/lib/billing";
import { formatCurrency } from "@/app/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("Edit Invoice") };
}

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const t = await getTranslations();
  const params = await props.params;
  const id = params.id;

  const [invoice, customers] = await Promise.all([
    fetchInvoiceById(id),
    fetchCustomers(),
  ]);
  if (!invoice) notFound();
  const items = await fetchInvoiceItems(id);
  const canAttachItems = !items.length && !invoice.recurring_bill_id;
  const products = canAttachItems ? await fetchActiveProducts() : [];
  return (
    <main>
      <Breadcrumbs
        breadcrumbs={[
          { label: t("Invoices"), href: "/dashboard/invoices" },
          {
            label: t("Edit Invoice"),
            href: `/dashboard/invoices/${id}/edit`,
            active: true,
          },
        ]}
      />
      {items.length > 0 && (
        <section className="mb-4 rounded-lg border p-4">
          <h2 className="mb-3 font-semibold">{t("Invoice items")}</h2>
          <ul className="divide-y text-sm">
            {items.map((item) => (
              <li key={item.position} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{item.name} · {item.quantity} × {formatCurrency(item.unit_price)}</span>
                <span>{formatCurrency(item.quantity * item.unit_price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {canAttachItems && (
        <section id="invoice-items">
          <HistoricalInvoiceItems id={id} amount={Math.round(invoice.amount * 100)} products={products} />
        </section>
      )}
      <Form invoice={invoice} customers={customers} itemized={items.length > 0} />
    </main>
  );
}