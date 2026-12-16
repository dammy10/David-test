CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  kind text NOT NULL CHECK (kind IN ('product', 'service')),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'monthly', 'yearly')),
  first_date date NOT NULL,
  next_date date NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.recurring_bill_items (
  recurring_bill_id uuid NOT NULL REFERENCES public.recurring_bills(id) ON DELETE CASCADE,
  position integer NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id),
  name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  PRIMARY KEY (recurring_bill_id, position)
);

ALTER TABLE public.invoices ADD COLUMN recurring_bill_id uuid REFERENCES public.recurring_bills(id);
ALTER TABLE public.invoices ADD UNIQUE (recurring_bill_id, date);

CREATE TABLE public.invoice_items (
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  position integer NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id),
  name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  PRIMARY KEY (invoice_id, position)
);

CREATE INDEX invoice_items_product_idx ON public.invoice_items (product_id);
CREATE INDEX recurring_bills_due_idx ON public.recurring_bills (next_date) WHERE active;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bill_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.generate_due_invoices(billing_date date)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  bill public.recurring_bills%ROWTYPE;
  invoice_id uuid;
  following_month date;
  generated integer := 0;
BEGIN
  FOR bill IN
    SELECT * FROM public.recurring_bills
    WHERE active AND next_date <= billing_date
    ORDER BY next_date, id
    LIMIT 100
    FOR UPDATE SKIP LOCKED
  LOOP
    WHILE bill.next_date <= billing_date AND generated < 200 LOOP
      INSERT INTO public.invoices (customer_id, amount, status, date, recurring_bill_id)
      SELECT bill.customer_id, sum(quantity::bigint * unit_price), 'pending', bill.next_date, bill.id
      FROM public.recurring_bill_items WHERE recurring_bill_id = bill.id
      RETURNING id INTO invoice_id;

      INSERT INTO public.invoice_items
        SELECT invoice_id, position, product_id, name, quantity, unit_price
        FROM public.recurring_bill_items WHERE recurring_bill_id = bill.id;

      IF bill.cadence = 'weekly' THEN
        bill.next_date := bill.next_date + 7;
      ELSE
        following_month := (date_trunc('month', bill.next_date::timestamp)
          + CASE WHEN bill.cadence = 'monthly' THEN interval '1 month' ELSE interval '1 year' END)::date;
        bill.next_date := LEAST(
          following_month + (extract(day FROM bill.first_date)::integer - 1),
          (following_month + interval '1 month' - interval '1 day')::date
        );
      END IF;

      generated := generated + 1;
    END LOOP;

    UPDATE public.recurring_bills SET next_date = bill.next_date WHERE id = bill.id;
    EXIT WHEN generated >= 200;
  END LOOP;
  RETURN generated;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.generate_due_invoices(date) FROM PUBLIC;
