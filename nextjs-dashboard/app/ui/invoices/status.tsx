import { getTranslations } from "@/app/lib/dashboard-display";
import { CheckIcon, ClockIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';

export default async function InvoiceStatus({ status }: { status: string }) {
  const t = await getTranslations();
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-1 text-xs',
        {
          'bg-gray-100 text-gray-700': status === 'pending',
          'bg-green-700 text-white': status === 'paid',
        },
      )}
    >
      {status === 'pending' ? (
        <>
          {t("Pending")}
          <ClockIcon className="ml-1 w-4" />
        </>
      ) : null}
      {status === 'paid' ? (
        <>
          {t("Paid")}
          <CheckIcon className="ml-1 w-4 text-white" />
        </>
      ) : null}
    </span>
  );
}
