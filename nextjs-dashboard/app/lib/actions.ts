"use server";

import { auth, signIn } from "@/auth";
import { AuthError } from "next-auth";
import { z } from "zod";
import {
  getOAuthProviderCredentials,
  type OAuthProviderId,
} from "@/app/lib/auth-providers";
import { CUSTOMER_AVATARS, CustomerSchema, InvoiceSchema, OrderCustomerSchema } from "./schemas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
// import postgres from "postgres";
import { sql } from "./db";
import { billingDate } from "./billing";
import { invoiceItemsInput, scheduleInput } from "./billing-input";

export type State = {
  errors?: {
    customerId?: string[];
    customerName?: string[];
    customerEmail?: string[];
    amount?: string[];
    status?: string[];
  };
  message?: string | null;
};

async function snapshotInvoiceItems(
  transaction: import("postgres").TransactionSql,
  items: Extract<ReturnType<typeof invoiceItemsInput.safeParse>, { success: true }>["data"],
) {
  const products = items.length
    ? await transaction<{ id: string; name: string }[]>`
        SELECT id, name FROM products
        WHERE active AND id IN ${transaction(items.map((item) => item.productId))}
        FOR SHARE
      `
    : [];
  const names = new Map(products.map(({ id, name }) => [id, name]));
  if (items.some((item) => !names.has(item.productId))) return null;

  return items.map((item, index) => ({
    position: index + 1,
    product_id: item.productId,
    name: names.get(item.productId)!,
    quantity: item.quantity,
    unit_price: item.price,
  }));
}

export async function createInvoice(_prevState: State, formData: FormData): Promise<State> {
  if (!(await auth())?.user) redirect("/login");

  const parsedItems = invoiceItemsInput.safeParse(formData.get("items") ?? "[]");
  if (!parsedItems.success) return { message: "Check each item, quantity, and unit price." };
  const items = parsedItems.data;
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const recurring = formData.get("billingMode") === "recurring";
  const today = billingDate();
  const schedule = scheduleInput.safeParse({
    cadence: formData.get("cadence"),
    firstDate: formData.get("firstDate"),
  });
  if (recurring && (!schedule.success || schedule.data.firstDate < today || items.length === 0)) {
    return { message: "Select a cadence, a first invoice date from today onward, and at least one line item." };
  }

  const selectedCustomer = formData.get("customerId");
  const isNewCustomer = selectedCustomer === "new";
  const newCustomer = isNewCustomer ? OrderCustomerSchema.safeParse({
    name: formData.get("customerName"),
    email: formData.get("customerEmail") ?? "",
  }) : undefined;
  if (newCustomer && !newCustomer.success) {
    const { name, email } = newCustomer.error.flatten().fieldErrors;
    return {
      errors: { customerName: name, customerEmail: email },
      message: "Check the new customer's details.",
    };
  }
  if (!isNewCustomer && (typeof selectedCustomer !== "string" || !UUID_PATTERN_FOR_ACTION.test(selectedCustomer))) {
    return { errors: { customerId: ["Please select a customer."] } };
  }

  const validatedFields = InvoiceSchema.safeParse({
    customerId: selectedCustomer,
    amount: items.length ? total / 100 : formData.get("amount"),
    status: recurring ? "pending" : formData.get("status"),
  });
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Check the invoice details and try again.",
    };
  }
  const { amount, status } = validatedFields.data;
  const cents = items.length ? total : Math.round(amount * 100);
  if (cents < 1 || cents > 2147483647) return { message: "Enter a total between $0.01 and $21,474,836.47." };

  try {
    const saved = await sql.begin(async (transaction) => {
      const rows = await snapshotInvoiceItems(transaction, items);
      if (!rows) return false;

      let customerId = validatedFields.data.customerId;
      if (newCustomer?.success) {
        const { name, email } = newCustomer.data;
        const [customer] = await transaction<{ id: string }[]>`
          INSERT INTO customers (name, email, image_url)
          VALUES (${name}, ${email}, ${CUSTOMER_AVATARS[0]}) RETURNING id
        `;
        customerId = customer.id;
      }

      if (recurring && schedule.success) {
        const { cadence, firstDate } = schedule.data;
        const [bill] = await transaction<{ id: string }[]>`
          INSERT INTO recurring_bills (customer_id, cadence, first_date, next_date)
          VALUES (${customerId}, ${cadence}, ${firstDate}, ${firstDate}) RETURNING id
        `;
        await transaction`INSERT INTO recurring_bill_items ${transaction(rows.map((row) => ({ ...row, recurring_bill_id: bill.id })))}`;
      } else {
        const [invoice] = await transaction<{ id: string }[]>`
          INSERT INTO invoices (customer_id, amount, status, date)
          VALUES (${customerId}, ${cents}, ${status}, ${today}) RETURNING id
        `;
        if (rows.length) {
          await transaction`INSERT INTO invoice_items ${transaction(rows.map((row) => ({ ...row, invoice_id: invoice.id })))}`;
        }
      }
      return true;
    });
    if (!saved) return { message: "A selected item is no longer available. Reload the page and choose an active item." };
  } catch (error) {
    if (newCustomer?.success && newCustomer.data.email && isDuplicateEmail(error)) {
      return {
        errors: { customerEmail: ["This email belongs to an existing customer. Select them from the customer list."] },
        message: "Choose the existing customer or check the email address.",
      };
    }
    console.error(error);
    return { message: "The bill could not be saved. Try again." };
  }

  revalidatePath("/dashboard", "layout");
  if (recurring) redirect("/dashboard/products?notice=Recurring%20schedule%20created.");
  redirect("/dashboard/invoices");
}


export async function attachInvoiceItems(id: string, _state: State, formData: FormData): Promise<State> {
  if (!(await auth())?.user) redirect("/login");
  const parsed = invoiceItemsInput.safeParse(formData.get("items"));
  if (!parsed.success || !parsed.data.length) return { message: "Add at least one valid line item." };
  const total = parsed.data.reduce((sum, item) => sum + item.quantity * item.price, 0);

  try {
    const message = await sql.begin(async (transaction) => {
      const [invoice] = await transaction<{ amount: number; recurring_bill_id: string | null }[]>`
        SELECT amount, recurring_bill_id FROM invoices WHERE id = ${id} FOR UPDATE
      `;
      if (!invoice) return "This invoice is no longer available.";
      const [existing] = await transaction`SELECT 1 FROM invoice_items WHERE invoice_id = ${id} LIMIT 1`;
      if (existing || invoice.recurring_bill_id) return "This invoice already has billing details. Reload to view them.";
      if (invoice.amount !== total) return "The line items must add up to the saved invoice total.";
      const rows = await snapshotInvoiceItems(transaction, parsed.data);
      if (!rows) return "A selected item is no longer available. Reload and select an active item.";
      await transaction`INSERT INTO invoice_items ${transaction(rows.map((row) => ({ ...row, invoice_id: id })))}`;
      return null;
    });
    if (message) return { message };
  } catch (error) {
    console.error(error);
    return { message: "The line items could not be saved. Try again." };
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/products?notice=Invoice%20items%20saved.");
}

export async function updateInvoice(
  id: string,
  prevState: State,
  formData: FormData,
): Promise<State> {
  if (!(await auth())?.user) redirect("/login");
  const validatedFields = InvoiceSchema.safeParse({
    customerId: formData.get("customerId"),
    amount: formData.get("amount"),
    status: formData.get("status"),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Missing Fields. Failed to Update Invoice.",
    };
  }

  const { customerId, amount, status } = validatedFields.data;
  const amountInCents = Math.round(amount * 100);

  try {
    await sql.begin(async (transaction) => {
      await transaction`SELECT id FROM invoices WHERE id = ${id} FOR UPDATE`;
      await transaction`
        UPDATE invoices
        SET customer_id = CASE WHEN recurring_bill_id IS NULL THEN ${customerId}::uuid ELSE customer_id END,
            amount = CASE WHEN EXISTS (SELECT 1 FROM invoice_items WHERE invoice_id = invoices.id)
              THEN amount ELSE ${amountInCents}::integer END,
            status = ${status}
        WHERE id = ${id}
      `;
    });
  } catch (error) {
    // We'll also log the error to the console for now
    console.error(error);
    return { message: "Database Error: Failed to Update Invoice." };
  }
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
  redirect("/dashboard/invoices");
}

export async function deleteInvoice(
  id: string,
  _prevState: State,
  _formData: FormData,
): Promise<State> {
  if (!(await auth())?.user) redirect("/login");
  let invoiceDeleted: boolean;
  try {
    const deletedInvoices =
      await sql`DELETE FROM invoices WHERE id = ${id} RETURNING id`;
    invoiceDeleted = deletedInvoices.length > 0;
  } catch (error) {
    console.error("Database Error:", error);
    return { message: "Database Error: Failed to Delete Invoice." };
  }

  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");

  if (!invoiceDeleted) {
    return { message: "Invoice was already deleted. The list was refreshed." };
  }

  return { message: null };
}

export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    await signIn("credentials", formData);
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "Invalid credentials.";
        default:
          return "Something went wrong.";
      }
    }

    throw error;
  }
}

export async function authenticateWithOAuth(formData: FormData) {
  const provider = formData.get("provider");
  if (provider !== "github" && provider !== "google") {
    throw new Error("Unsupported sign-in provider.");
  }

  const oauthProvider: OAuthProviderId = provider;
  if (!getOAuthProviderCredentials(oauthProvider)) {
    throw new Error(
      `OAuth credentials are not configured for ${oauthProvider}.`,
    );
  }

  const callbackUrl = formData.get("redirectTo");
  const redirectTo =
    typeof callbackUrl === "string" &&
    callbackUrl.startsWith("/") &&
    !callbackUrl.startsWith("//") &&
    !callbackUrl.includes("\\")
      ? callbackUrl
      : "/dashboard";

  const authorizationParams =
    oauthProvider === "google" ? { prompt: "select_account" } : undefined;

  await signIn(oauthProvider, { redirectTo }, authorizationParams);
}


export type CustomerActionState = {
  errors?: { name?: string[]; email?: string[]; image_url?: string[] };
  message?: string | null;
  values?: { name?: string; email?: string; image_url?: string };
};

function customerValues(formData: FormData) {
  return {
    name: formData.get('name'),
    email: formData.get('email'),
    image_url: formData.get('image_url'),
  };
}

function isDuplicateEmail(error: unknown) {
  return typeof error === 'object' && error !== null &&
    'code' in error && (error as { code?: string }).code === '23505';
}

export async function createCustomer(
  _prevState: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  if (!(await auth())?.user) redirect("/login");
  const values = customerValues(formData);
  const validated = CustomerSchema.safeParse(values);
  if (!validated.success) {
    return {
      errors: validated.error.flatten().fieldErrors,
      message: 'Please correct the highlighted fields.',
      values: {
        name: typeof values.name === 'string' ? values.name : '',
        email: typeof values.email === 'string' ? values.email : '',
        image_url: typeof values.image_url === 'string' ? values.image_url : CUSTOMER_AVATARS[0],
      },
    };
  }
  try {
    await sql`
      INSERT INTO customers (name, email, image_url)
      VALUES (${validated.data.name}, ${validated.data.email}, ${validated.data.image_url})
    `;
  } catch (error) {
    if (isDuplicateEmail(error)) {
      return {
        errors: { email: ['A customer with this email already exists.'] },
        message: 'Please use a different email address.',
        values: { name: validated.data.name, email: validated.data.email, image_url: validated.data.image_url },
      };
    }
    console.error('Database Error:', error);
    return { message: 'Unable to create the customer right now.', values: { name: validated.data.name, email: validated.data.email, image_url: validated.data.image_url } };
  }
  revalidatePath('/dashboard/customers');
  revalidatePath('/dashboard/invoices/create');
  revalidatePath('/dashboard');
  redirect('/dashboard/customers');
}

export async function updateCustomer(
  id: string,
  _prevState: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  if (!(await auth())?.user) redirect("/login");
  if (!UUID_PATTERN_FOR_ACTION.test(id)) return { message: 'Invalid customer ID.' };
  const values = customerValues(formData);
  const editSchema = CustomerSchema.extend({ email: CustomerSchema.shape.email.or(z.literal('')) });
  const validated = editSchema.safeParse(values);
  if (!validated.success) {
    return {
      errors: validated.error.flatten().fieldErrors,
      message: 'Please correct the highlighted fields.',
      values: {
        name: typeof values.name === 'string' ? values.name : '',
        email: typeof values.email === 'string' ? values.email : '',
        image_url: typeof values.image_url === 'string' ? values.image_url : CUSTOMER_AVATARS[0],
      },
    };
  }
  try {
    const result = await sql`
      UPDATE customers SET name = ${validated.data.name}, email = COALESCE(NULLIF(${validated.data.email}, ''), email), image_url = ${validated.data.image_url}
      WHERE id = ${id} RETURNING id
    `;
    if (result.length === 0) return { message: 'This customer no longer exists.' };
  } catch (error) {
    if (isDuplicateEmail(error)) {
      return {
        errors: { email: ['A customer with this email already exists.'] },
        message: 'Please use a different email address.',
        values: { name: validated.data.name, email: validated.data.email, image_url: validated.data.image_url },
      };
    }
    console.error('Database Error:', error);
    return { message: 'Unable to update the customer right now.', values: { name: validated.data.name, email: validated.data.email, image_url: validated.data.image_url } };
  }
  revalidatePath('/dashboard/customers');
  revalidatePath(`/dashboard/customers/${id}`);
  revalidatePath(`/dashboard/customers/${id}/edit`);
  revalidatePath('/dashboard/invoices');
  revalidatePath('/dashboard');
  redirect(`/dashboard/customers/${id}`);
}

const UUID_PATTERN_FOR_ACTION = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function deleteCustomer(
  id: string,
  query: string,
  _prevState: { message?: string | null },
  _formData: FormData,
): Promise<{ message: string | null }> {
  if (!(await auth())?.user) redirect("/login");
  if (!UUID_PATTERN_FOR_ACTION.test(id)) return { message: 'Invalid customer ID.' };
  try {
    const invoices = await sql<{ count: string }[]>`
      SELECT COUNT(*) FROM invoices WHERE customer_id = ${id}
    `;
    if (Number(invoices[0]?.count ?? 0) > 0) {
      return { message: 'This customer has invoices and cannot be deleted. Remove or reassign their invoices first.' };
    }
    const deleted = await sql`DELETE FROM customers WHERE id = ${id} RETURNING id`;
    if (deleted.length === 0) return { message: 'This customer was already deleted.' };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error &&
        (error as { code?: string }).code === '23503') {
      return { message: 'This customer has invoices and cannot be deleted. Remove or reassign their invoices first.' };
    }
    console.error('Database Error:', error);
    return { message: 'Unable to delete this customer right now.' };
  }
  revalidatePath('/dashboard/customers');
  revalidatePath('/dashboard/invoices');
  revalidatePath('/dashboard');
  const search = query ? `?query=${encodeURIComponent(query)}` : '';
  redirect(`/dashboard/customers${search}`);
}
