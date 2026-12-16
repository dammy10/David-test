'use client';
import { useTranslations } from "@/app/ui/preferences-provider";

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { attachInvoiceItems } from '@/app/lib/actions';
import { useFormStatus } from 'react-dom';
import { Button } from '@/app/ui/button';
import type { CatalogProduct } from '@/app/lib/billing';
import { formatCurrency } from '@/app/lib/utils';

type Line = { key: number; productId: string; quantity: string; price: string };

export function CreateInvoiceButton({ recurring }: { recurring: boolean }) {
  const t = useTranslations();
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{recurring ? t("Create Schedule") : t("Create Invoice")}</Button>;
}

export default function LineItems({ products, lines, setLines }: {
  products: CatalogProduct[];
  lines: Line[];
  setLines: (lines: Line[]) => void;
}) {
  const t = useTranslations();
  const [nextKey, setNextKey] = useState(0);
  const groups = [
    { label: t("Products"), items: products.filter((item) => item.kind === 'product') },
    { label: t("Services"), items: products.filter((item) => item.kind === 'service') },
  ].filter((group) => group.items.length > 0);
  const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Math.round(Number(line.price) * 100), 0);
  function update(key: number, patch: Partial<Line>) {
    setLines(lines.map((line) => line.key === key ? { ...line, ...patch } : line));
  }

  return (
    <fieldset className="mb-5 space-y-3">
      <legend className="mb-2 text-sm font-medium">{t("Products and services")}</legend>
      <input type="hidden" name="items" value={JSON.stringify(lines.map(({ productId, quantity, price }) => ({ productId, quantity, price })))} />
      {lines.map((line, index) => {
        const selected = products.find((item) => item.id === line.productId);

        return (
          <div key={line.key} className="grid gap-3 rounded-lg border border-gray-200 bg-white p-3 sm:grid-cols-[minmax(0,2fr)_minmax(4rem,auto)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="min-w-0 text-sm">{t('Item {number}', { number: index + 1 })}
              <select required value={line.productId} onChange={(event) => {
                const item = products.find((product) => product.id === event.target.value);
                update(line.key, { productId: event.target.value, price: item ? (item.price_cents / 100).toFixed(2) : '' });
              }} className="mt-1 block w-full rounded-md border-gray-300 text-sm">
                <option value="">{t("Select a product or service")}</option>
                {groups.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="text-sm">
              <span>{t("Type")}</span>
              <p aria-live="polite" className="mt-1 flex min-h-9 items-center rounded-md bg-gray-50 px-2 text-gray-700">
                {selected && (selected.kind === 'product' ? t("Product") : t("Service"))}
              </p>
            </div>
            <label className="text-sm">{t("Quantity")}
              <input required type="number" min="1" max="100000" value={line.quantity} onChange={(event) => update(line.key, { quantity: event.target.value })} className="mt-1 block w-full rounded-md border-gray-300 text-sm" />
            </label>
            <label className="text-sm">{t("Unit price (USD)")}
              <input required type="number" min="0.01" max="21474836.47" step="0.01" value={line.price} onChange={(event) => update(line.key, { price: event.target.value })} className="mt-1 block w-full rounded-md border-gray-300 text-sm" />
            </label>
            <button type="button" aria-label={t('Remove item {number}', { number: index + 1 })} onClick={() => setLines(lines.filter((item) => item.key !== line.key))} className="rounded-md px-2 py-2 text-sm text-red-700 hover:bg-red-50">{t("Remove")}</button>
          </div>
        );
      })}
      {products.length === 0 && <p className="text-sm text-gray-600">{t("Add an active product or service on the Products page to itemize bills.")}</p>}
      <div className="flex items-center justify-between gap-3">
        {products.length > 0 && <button type="button" disabled={lines.length >= 50} className="rounded-md border bg-white px-3 py-2 text-sm font-medium text-blue-700 disabled:opacity-50" onClick={() => {
          setLines([...lines, { key: nextKey, productId: '', quantity: '1', price: '' }]);
          setNextKey(nextKey + 1);
        }}>{t("Add line item")}</button>}
        {lines.length > 0 && <p className="ml-auto text-sm font-semibold">{t('Total {amount}', { amount: formatCurrency(total) })}</p>}
      </div>
    </fieldset>
  );
}

export type { Line };

export function HistoricalInvoiceItems({ id, amount, products }: { id: string; amount: number; products: CatalogProduct[] }) {
  const t = useTranslations();
  const [lines, setLines] = useState<Line[]>([]);
  const [state, action] = useActionState(attachInvoiceItems.bind(null, id), {});
  return (
    <form action={action} className="mb-6 rounded-lg border p-4">
      <h2 className="mb-1 font-semibold">{t("Add items from the original invoice")}</h2>
      <p className="mb-4 text-sm text-gray-600">
        {t('Use the original quantities and prices. The items must add up to {total}.', { total: formatCurrency(amount) })}
      </p>
      <LineItems products={products} lines={lines} setLines={setLines} />
      {state.message && <p role="alert" className="mb-3 text-sm text-red-700">{t(state.message)}</p>}
      {products.length > 0
        ? <SaveHistoricalItems disabled={!lines.length} />
        : <Link href="/dashboard/products#add-entry" className="text-sm font-medium text-blue-700 hover:underline">{t("Add a product or service")}</Link>}
    </form>
  );
}

function SaveHistoricalItems({ disabled }: { disabled: boolean }) {
  const t = useTranslations();
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={disabled || pending} className="disabled:opacity-50">{t("Save invoice items")}</Button>;
}
