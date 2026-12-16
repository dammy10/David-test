import { getTranslations } from "@/app/lib/dashboard-display";
import Form from '@/app/ui/invoices/create-form';
import Breadcrumbs from '@/app/ui/invoices/breadcrumbs';
import { fetchCustomers } from '@/app/lib/data';
import { billingDate, fetchActiveProducts } from '@/app/lib/billing';
 import { Metadata } from "next";
 
 export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("Create Invoice") };
}
export default async function Page({ searchParams }: { searchParams: Promise<{ billing?: string; item?: string }> }) {
  const t = await getTranslations();
  const [customers, products, { billing, item }] = await Promise.all([fetchCustomers(), fetchActiveProducts(), searchParams]);
 
  return (
    <main>
      <Breadcrumbs
        breadcrumbs={[
          { label: t("Invoices"), href: '/dashboard/invoices' },
          {
            label: t("Create Invoice"),
            href: '/dashboard/invoices/create',
            active: true,
          },
        ]}
      />
      <Form customers={customers} products={products} today={billingDate()} initialRecurring={billing === "recurring"} initialProduct={products.find((product) => product.id === item)} />
    </main>
  );
}