'use client'
import { useTranslations } from "@/app/ui/preferences-provider";
import { CustomerField } from '@/app/lib/definitions';
import Link from 'next/link';
import {
  CheckIcon,
  ClockIcon,
  CurrencyDollarIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import LineItems, { CreateInvoiceButton, type Line } from './line-items';
import type { CatalogProduct } from '@/app/lib/billing';
import { useActionState, useState } from 'react';
import { createInvoice, State } from '@/app/lib/actions';


export default function Form({ customers, products, today, initialRecurring, initialProduct }: {
  customers: CustomerField[];
  products: CatalogProduct[];
  today: string;
  initialRecurring: boolean;
  initialProduct?: CatalogProduct;
}) {
  const t = useTranslations();
  const [recurring, setRecurring] = useState(initialRecurring);
  const [lines, setLines] = useState<Line[]>(() => initialProduct ? [{
    key: -1, productId: initialProduct.id, quantity: '1', price: (initialProduct.price_cents / 100).toFixed(2),
  }] : []);
  const [cadence, setCadence] = useState('monthly');
  const [firstDate, setFirstDate] = useState(today);
  const initialState: State = { message: null, errors: {} };
  const [state, formAction] = useActionState(createInvoice, initialState);
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('');

  return (
    <form action={formAction}>
      <div className="rounded-md bg-gray-50 p-4 md:p-6">
        {/* Customer Name */}
        <div className="mb-4">
          <label htmlFor="customer" className="mb-2 block text-sm font-medium">
            {t("Choose customer")}
          </label>
          <div className="relative">
            <select
              id="customer"
              name="customerId"
              required
              className="peer block w-full cursor-pointer rounded-md border border-gray-200 py-2 pl-10 text-sm outline-2 placeholder:text-gray-500"
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
              aria-describedby="customer-error"
              aria-invalid={Boolean(state.errors?.customerId?.length)}
            >
              <option value="" disabled>
                {t("Select a customer")}
              </option>
              <option value="new">{t("Add a new customer…")}</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
            <UserCircleIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500" />
          </div>
          <div id="customer-error" aria-live="polite">
            {state.errors?.customerId?.map((error) => (
              <p className="mt-2 text-sm text-red-600" key={error}>{t(error)}</p>
            ))}
          </div>
          {customerId === 'new' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                {t("Customer name")}
                <input
                  required name="customerName" autoComplete="section-order name" maxLength={120}
                  value={customerName} onChange={(event) => setCustomerName(event.target.value)}
                  aria-describedby="new-customer-name-error" aria-invalid={Boolean(state.errors?.customerName?.length)}
                  className="mt-1 block w-full rounded-md border-gray-200 text-sm"
                />
                <span id="new-customer-name-error" aria-live="polite" className="mt-1 block text-red-600">
                  {state.errors?.customerName?.map((error) => t(error)).join(' ')}
                </span>
              </label>
              <label className="text-sm font-medium">
                {t("Email address (optional)")}
                <input
                  type="email" name="customerEmail" autoComplete="section-order email" maxLength={254}
                  value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)}
                  aria-describedby="new-customer-email-error" aria-invalid={Boolean(state.errors?.customerEmail?.length)}
                  className="mt-1 block w-full rounded-md border-gray-200 text-sm"
                />
                <span id="new-customer-email-error" aria-live="polite" className="mt-1 block text-red-600">
                  {state.errors?.customerEmail?.map((error) => t(error)).join(' ')}
                </span>
              </label>
            </div>
          )}
        </div>

        <label className="mb-4 block text-sm font-medium">{t("Billing type")}
          <select name="billingMode" value={recurring ? 'recurring' : 'once'} onChange={(event) => setRecurring(event.target.value === 'recurring')} className="mt-2 block w-full rounded-md border-gray-200 text-sm">
            <option value="once">{t("One-off invoice")}</option>
            <option value="recurring">{t("Recurring bill")}</option>
          </select>
        </label>
        <LineItems products={products} lines={lines} setLines={setLines} />
        {recurring && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">{t("Repeat")}
              <select name="cadence" value={cadence} onChange={(event) => setCadence(event.target.value)} className="mt-2 block w-full rounded-md border-gray-200 text-sm">
                <option value="weekly">{t("Weekly")}</option>
                <option value="monthly">{t("Monthly")}</option>
                <option value="yearly">{t("Yearly")}</option>
              </select>
            </label>
            <label className="text-sm font-medium">{t("First invoice date")}
              <input required type="date" name="firstDate" min={today} value={firstDate} onChange={(event) => setFirstDate(event.target.value)} className="mt-2 block w-full rounded-md border-gray-200 text-sm" />
            </label>
            <p className="text-sm text-gray-600 sm:col-span-2">{t("Add at least one line item. Each scheduled invoice is created as pending.")}</p>
          </div>
        )}
        {!recurring && lines.length === 0 && (
          <div className="mb-4">
            <label htmlFor="amount" className="mb-2 block text-sm font-medium">
              {t("Choose an amount")}
            </label>
            <div className="relative mt-2 rounded-md">
              <div className="relative">
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder={t("Enter USD amount")}
                  className="peer block w-full rounded-md border border-gray-200 py-2 pl-10 text-sm outline-2 placeholder:text-gray-500"
                  aria-describedby="amount-error"
                  aria-invalid={Boolean(state.errors?.amount?.length)}
                />
                <CurrencyDollarIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 peer-focus:text-gray-900" />
              </div>
            </div>
            <div id="amount-error" aria-live="polite" aria-atomic="true">
              {state.errors?.amount?.map((error) => (
                <p className="mt-2 text-sm text-red-500" key={error}>
                  {error}
                </p>
              ))}
            </div>
          </div>
        )}
        {!recurring && (
          <fieldset aria-describedby="status-error">
            <legend className="mb-2 block text-sm font-medium">
              {t("Set the invoice status")}
            </legend>
            <div className="rounded-md border border-gray-200 bg-white px-[14px] py-3">
              <div className="flex gap-4">
                <div className="flex items-center">
                  <input
                    id="pending"
                    name="status"
                    type="radio"
                    value="pending"
                    checked={status === 'pending'}
                    onChange={(event) => setStatus(event.target.value)}
                    required
                    aria-describedby="status-error"
                    className="h-4 w-4 cursor-pointer border-gray-300 bg-gray-100 text-gray-600 focus:ring-2"
                  />
                  <label
                    htmlFor="pending"
                    className="ml-2 flex cursor-pointer items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600"
                  >
                    {t("Pending")} <ClockIcon className="h-4 w-4" />
                  </label>
                </div>
                <div className="flex items-center">
                  <input
                    id="paid"
                    name="status"
                    type="radio"
                    value="paid"
                    checked={status === 'paid'}
                    onChange={(event) => setStatus(event.target.value)}
                    aria-describedby="status-error"
                    className="h-4 w-4 cursor-pointer border-gray-300 bg-gray-100 text-gray-600 focus:ring-2"
                  />
                  <label
                    htmlFor="paid"
                    className="ml-2 flex cursor-pointer items-center gap-1.5 rounded-full bg-green-500 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {t("Paid")} <CheckIcon className="h-4 w-4" />
                  </label>
                </div>
              </div>
            </div>
            <div id="status-error" aria-live="polite" aria-atomic="true">
              {state.errors?.status?.map((error) => (
                <p className="mt-2 text-sm text-red-500" key={error}>
                  {error}
                </p>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      {state.message && (
        <p className="mt-2 text-sm text-red-500" role="alert">
          {t(state.message)}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-4">
        <Link
          href="/dashboard/invoices"
          className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
        >
          {t("Cancel")}
        </Link>
        <CreateInvoiceButton recurring={recurring} />
      </div>
    </form>
  );
}
