import { z } from 'zod';

const item = z.object({
  productId: z.string().uuid(),
  quantity: z.string().regex(/^\d{1,6}$/).transform(Number).pipe(z.number().int().min(1).max(100000)),
  price: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/)
    .transform((value) => Math.round(Number(value) * 100))
    .pipe(z.number().int().min(1).max(2147483647)),
});

export const invoiceItemsInput = z.string().max(12000).transform((value, context): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    context.addIssue({ code: 'custom', message: 'Enter valid line items.' });
    return z.NEVER;
  }
}).pipe(z.array(item).max(50));

export const scheduleInput = z.object({
  cadence: z.enum(['weekly', 'monthly', 'yearly']),
  firstDate: z.string().date(),
});
