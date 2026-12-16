import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { InvoicesPage } from "../pages/InvoicesPage";
import { LoginPage } from "../pages/LoginPage";

test("logs in with fixture credentials", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
});

test("logs out", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("reports a wrong password", async ({ page }) => {
  await new LoginPage(page).signIn("wrong-password");
  await expect(page.getByText("Invalid credentials.")).toBeVisible();
});

test("redirects an unauthenticated visitor", async ({ page }) => {
  await page.goto("/dashboard/invoices");
  await expect(page).toHaveURL(/\/login/);
});

test("creates, edits, and deletes an invoice", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  const invoices = new InvoicesPage(page);
  await invoices.open();
  await page.getByRole("link", { name: "Create Invoice" }).click();
  await page.getByLabel(/customer/i).selectOption({ label: "Ada Example" });
  await page.getByRole("radio", { name: "Pending" }).check();
  await invoices.submitAmount("901.23", "Create Invoice");

  const invoice = page.getByRole("row").filter({ hasText: "$901.23" });
  await invoice.getByRole("link", { name: /edit/i }).click();
  await invoices.submitAmount("904.56", "Edit Invoice");

  const edited = page.getByRole("row").filter({ hasText: "$904.56" });
  await edited.getByRole("button", { name: "Delete invoice" }).click();
  await expect(edited).toHaveCount(0);
});

test("searches invoices by customer", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  const invoices = new InvoicesPage(page);
  await invoices.open();
  await invoices.search("ada@example.test");
  await expect(page.getByRole("table").getByText("ada@example.test").first()).toBeVisible();
});

test("opens the second invoice page", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  await new InvoicesPage(page).open();
  await page.getByRole("link", { name: "2", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("row")).toHaveCount(3);
});

for (const path of ["/dashboard", "/dashboard/invoices"]) {
  test(`checks accessibility on ${path}`, async ({ page }) => {
    await new LoginPage(page).signInSuccessfully();
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("tracks one-off purchases and generates each recurring invoice once", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  const itemName = `Support plan ${Date.now()}`;
  await page.goto("/dashboard/products");
  await page.locator("#add-entry").getByLabel("Name", { exact: true }).fill(itemName);
  await page.locator("#add-entry").getByLabel("Default price (USD)").fill("37.21");
  await page.getByRole("button", { name: "Add entry" }).click();
  await expect(page.getByRole("status")).toHaveText("Catalog entry added.");

  async function addItem(quantity: string) {
    await page.getByLabel("Choose customer").selectOption({ label: "Ada Example" });
    await page.getByRole("button", { name: "Add line item" }).click();
    await page.getByRole("combobox", { name: "Item 1", exact: true }).selectOption({ label: itemName });
    await expect(page.getByRole("group", { name: "Products and services" }).getByText("Service", { exact: true })).toBeVisible();
    await expect(page.getByRole("spinbutton", { name: "Unit price (USD)" })).toHaveValue("37.21");
    await page.getByLabel("Quantity").fill(quantity);
  }

  await page.getByRole("link", { name: "Create invoice", exact: true }).click();
  await addItem("2");
  await page.getByRole("radio", { name: "Paid" }).check();
  await page.getByRole("button", { name: "Create Invoice" }).click();
  await expect(page).toHaveURL(/\/dashboard\/invoices$/);
  const paidInvoice = page.getByRole("row").filter({ hasText: "$74.42" });
  await paidInvoice.getByRole("link", { name: /edit/i }).click();
  await expect(page.getByRole("list").filter({ hasText: itemName })).toContainText("$74.42");

  await page.goto("/dashboard/products");
  const entry = page.getByRole("article").filter({ has: page.getByRole("heading", { name: itemName }) });
  await entry.getByText("Purchase history (1 customer)").click();
  await expect(entry.getByRole("row").filter({ hasText: "Ada Example" })).toContainText("$74.42");

  await page.getByRole("link", { name: "New schedule" }).click();
  await addItem("1");
  await page.getByRole("button", { name: "Create Schedule" }).click();
  await expect(page.getByRole("status")).toHaveText("Recurring schedule created.");
  await page.getByRole("button", { name: "Generate due invoices" }).click();
  await expect(page.getByRole("status")).toHaveText("1 pending invoice generated.");
  await page.getByRole("button", { name: "Generate due invoices" }).click();
  await expect(page.getByRole("status")).toHaveText("0 pending invoices generated.");
  await page.goto("/dashboard/invoices");
  const pendingInvoice = page.getByRole("row").filter({ hasText: "$37.21" });
  await expect(pendingInvoice).toHaveCount(1);
  await expect(pendingInvoice).toContainText("Pending");
});

test("adds known items to a paid invoice and preserves the original total", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  await page.goto("/dashboard/products");
  await page.locator("#add-entry").getByLabel("Name", { exact: true }).fill("Historical consultation");
  await page.locator("#add-entry").getByLabel("Default price (USD)").fill("25.00");
  await page.getByRole("button", { name: "Add entry" }).click();
  await expect(page.getByRole("status")).toHaveText("Catalog entry added.");

  await page.getByRole("link", { name: "Create invoice", exact: true }).click();
  await page.getByLabel("Choose customer").selectOption({ label: "Ada Example" });
  await page.getByLabel("Choose an amount").fill("51.23");
  await page.getByRole("radio", { name: "Paid" }).check();
  await page.getByRole("button", { name: "Create Invoice" }).click();
  await expect(page).toHaveURL(/\/dashboard\/invoices$/);

  await page.goto("/dashboard/products");
  await page.getByRole("listitem").filter({ hasText: "$51.23" }).getByRole("link", { name: "Add invoice items" }).click();
  await page.getByRole("button", { name: "Add line item" }).click();
  await page.getByRole("combobox", { name: "Item 1", exact: true }).selectOption({ label: "Historical consultation" });
  await page.getByRole("button", { name: "Save invoice items" }).click();
  await expect(page.getByText("The line items must add up to the saved invoice total.")).toBeVisible();
  await page.getByRole("spinbutton", { name: "Unit price (USD)" }).fill("51.23");
  await page.getByRole("button", { name: "Save invoice items" }).click();
  await expect(page.getByRole("status")).toHaveText("Invoice items saved.");
  const entry = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Historical consultation" }) });
  await entry.getByText("Purchase history (1 customer)").click();
  await expect(entry.getByRole("row").filter({ hasText: "Ada Example" }).getByRole("cell").last()).toHaveText("$51.23");
});

test("starts an invoice from a catalog product and saves a name-only new customer", async ({ page }) => {
  await new LoginPage(page).signInSuccessfully();
  const product = "Heavy duty packing strap";
  const customer = "Mila Hayes";
  await page.goto("/dashboard/products");
  const addEntry = page.locator("#add-entry");
  await addEntry.getByLabel("Name", { exact: true }).fill(product);
  await addEntry.getByRole("combobox", { name: "Type", exact: true }).selectOption("product");
  await addEntry.getByLabel("Default price (USD)").fill("8.50");
  await addEntry.getByRole("button", { name: "Add entry" }).click();
  await expect(page.getByRole("status")).toHaveText("Catalog entry added.");

  await page.getByRole("link", { name: `Add ${product} to invoice` }).click();
  const items = page.getByRole("group", { name: "Products and services" });
  await expect(items.getByRole("combobox", { name: "Item 1", exact: true })).toContainText(product);
  await expect(items.getByText("Product", { exact: true })).toBeVisible();
  await expect(items.getByRole("spinbutton", { name: "Unit price (USD)" })).toHaveValue("8.50");
  await items.getByRole("spinbutton", { name: "Quantity" }).fill("2");

  await page.getByLabel("Choose customer").selectOption("new");
  await page.getByLabel("Customer name").fill(customer);
  await page.getByLabel("Email address (optional)").fill("ada@example.test");
  await page.getByRole("radio", { name: "Pending" }).check();
  await page.getByRole("button", { name: "Create Invoice" }).click();
  await expect(page.getByText("This email belongs to an existing customer.", { exact: false })).toBeVisible();
  await page.getByLabel("Email address (optional)").clear();
  await page.getByRole("button", { name: "Create Invoice" }).click();
  await expect(page).toHaveURL(/\/dashboard\/invoices$/);
  await expect(page.getByRole("row").filter({ hasText: customer })).toContainText("$17.00");

  await page.goto("/dashboard/invoices/create");
  await expect(page.getByLabel("Choose customer").getByRole("option", { name: customer })).toHaveCount(1);
});

test("saves language, theme, and date preferences and applies them through the dashboard", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await new LoginPage(page).signInSuccessfully();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "system");
  const darkBackground = await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor)).not.toBe(darkBackground);

  await page.getByLabel("Language", { exact: true }).selectOption("fi");
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await page.getByLabel("Date format", { exact: true }).selectOption("iso");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Asetukset tallennettu.");
  await expect(root).toHaveAttribute("lang", "fi");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", darkBackground);

  await page.getByRole("link", { name: "Tietoa yrityksestä" }).click();
  await expect(page.getByRole("heading", { name: "Tietoa Acme Logisticsista" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Henkilöstö" })).toBeVisible();
  await page.getByRole("link", { name: "Laskut", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Laskut" })).toBeVisible();
  await expect(page.getByRole("cell", { name: /^\d{4}-\d{2}-\d{2}$/ }).first()).toBeVisible();

  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("lang", "fi");
  await page.getByRole("link", { name: "Asetukset", exact: true }).click();
  await expect(page.getByLabel("Päivämäärän muoto")).toHaveValue("iso");
  await page.getByRole("button", { name: "Palauta oletukset" }).click();
  await expect(page.getByRole("status")).toHaveText("Default settings restored.");
  await expect(root).toHaveAttribute("lang", "en");
  await expect(root).toHaveAttribute("data-theme", "system");
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByRole("heading", { name: "About Acme Logistics" })).toBeVisible();
});
