import { getTranslations } from "@/app/lib/dashboard-display";
import Breadcrumbs from '@/app/ui/invoices/breadcrumbs';
import CustomerForm from '@/app/ui/customers/customer-form';

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("Create Customer") };
}

export default async function Page() {
  const t = await getTranslations();
  return (
    <main>
      <Breadcrumbs breadcrumbs={[
        { label: t("Customers"), href: '/dashboard/customers' },
        { label: t("Create Customer"), href: '/dashboard/customers/create', active: true },
      ]} />
      <CustomerForm />
    </main>
  );
}
