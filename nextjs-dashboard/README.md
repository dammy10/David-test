# Acme Dashboard

The dashboard tracks customers, invoices, and revenue. The overview shows paid
and pending totals. The invoices page supports search, pagination, and editing.
The customers page supports search, customer profiles, and customer management.

## Local setup

Install Node.js 24 and pnpm 11.5.1. From the repository root, run:

```sh
cd nextjs-dashboard
pnpm install --frozen-lockfile
```

With Docker and the Supabase CLI running, run `supabase start` and
`supabase db reset --local` from the repository root. The reset applies migrations
and provisions the disposable test account listed in `.env.test.example`.
Create `.env.local` in this app directory using the example for reference and
generate a local secret. Hosted PostgreSQL connections require TLS.

| Variable | Purpose |
| --- | --- |
| `DATABASE_SESSION_URL` | PostgreSQL session connection for dashboard data and credentials sign-in |
| `AUTH_SECRET` | Secret for Auth.js. Generate it with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | Optional GitHub sign-in |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Optional Google sign-in |

Run `pnpm dev`, open [localhost:3000](http://localhost:3000), and sign in with
the development account. Run `pnpm lint`, `pnpm typecheck`, and `pnpm test`
to check the code. Run `pnpm coverage` for the unit coverage summary.

## OAuth sign-in

Email and password sign-in remains available. GitHub and Google sign-in are
enabled when their OAuth client ID and secret are configured.
Social sign-in creates a dashboard account on the first sign-in using the
provider's verified email. GitHub and Google emails must be verified. A
random password is generated for OAuth-only accounts, which can still use
OAuth to sign in:

| Provider | Environment variables | Callback URL |
| --- | --- | --- |
| GitHub | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | `/api/auth/callback/github` |
| Google | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | `/api/auth/callback/google` |

Register each callback URL with the provider using both the local origin
(`http://localhost:3000`) and the deployed origin. Add the matching environment
variables to the local `.env` file and the Vercel project settings, then restart
or redeploy the app. The provider buttons remain disabled until both variables
for that provider are configured.

Google sign-in always requests account selection. To switch dashboard users,
sign out of the dashboard first. GitHub OAuth uses the account currently signed
in to GitHub in the browser; sign out of GitHub or use a separate browser
profile to choose a different GitHub account.

## Products and recurring bills

On an existing database, apply `supabase/migrations/20261202000000_product_billing.sql`
and `supabase/migrations/20261209000000_customer_email_optional.sql` before running
this version. Local Supabase resets apply both automatically.

1. Open **Products** and add a product or service with a USD price.
2. Select **Create invoice**, choose a customer, and add line items. Set the
   invoice to Paid for a recorded payment, or Pending for an outstanding bill.
3. For recurring billing, choose **New schedule** under **Recurring bills**.
   Add the items and choose a weekly, monthly, or yearly cadence and first date.
4. For an immediate demo, use today's date and select **Generate due invoices**
   after saving. Open **Invoices** to view the generated pending invoice.
   Run generation again to confirm there are no duplicate invoices.
5. Open **Purchase history** on a catalog entry to see billed and paid totals
   by customer. The customer profile shows items in its invoice history.

The Vercel cron configuration calls the billing endpoint daily at 06:00 UTC.
Set a random `CRON_SECRET` in the deployment so Vercel can authenticate the
request. The manual button uses the same generation logic and works locally.
Invoice dates follow Europe/Helsinki. Monthly and yearly schedules use the last
day of shorter months and return to the original day when it exists. Resuming a
paused schedule makes its missed dates eligible for generation again.

Each recurring invoice starts as pending. The dashboard records payments through
the invoice status. Existing amount-only invoices keep their original totals and
appear without catalog items in invoice history.
