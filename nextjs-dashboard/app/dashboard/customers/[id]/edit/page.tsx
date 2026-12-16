import { getTranslations } from "@/app/lib/dashboard-display";
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/app/ui/invoices/breadcrumbs';
import CustomerForm from '@/app/ui/customers/customer-form';
import { fetchCustomerById } from '@/app/lib/data';

export async function generateMetadata(props: { params: Promise<{ id: string }> }) {
  const t = await getTranslations();
  const { id } = await props.params;
  const customer = await fetchCustomerById(id);
  return { title: customer ? t('Edit {name}', { name: customer.name }) : t('Customer not found') };
}

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const t = await getTranslations();
  const { id } = await props.params;
  const customer = await fetchCustomerById(id);
  if (!customer) notFound();
  return (
    <main>
      <Breadcrumbs breadcrumbs={[
        { label: t("Customers"), href: '/dashboard/customers' },
        { label: customer.name, href: `/dashboard/customers/${id}` },
        { label: t("Edit Customer"), href: `/dashboard/customers/${id}/edit`, active: true },
      ]} />
      <CustomerForm customer={customer} />
    </main>
  );
}
