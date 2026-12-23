import { expect, test } from "@playwright/test";

const RUNS = "**/api/v1/optimization/runs";

test("the official result opens without the API", async ({ page }) => {
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("link", { name: /See a finished example/ }).click();
  await expect(page.getByText(/Travel legs \(23\)/)).toBeVisible();
  const officialUrl = page.url();

  // Its link works on a fresh load, and running the same scenario opens it too.
  await page.reload();
  await expect(page.getByRole("heading", { name: /Optimized 2026 calendar/ })).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: /Official season/ }).click();
  await page.getByRole("button", { name: "Run optimization" }).click();
  await expect(page).toHaveURL(officialUrl);
});

test("a scenario link restores the setup, and a repeat run is not sent", async ({ browser }) => {
  const sender = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const page = await sender.newPage();
  let requests = 0;
  await page.route(RUNS, (route) => { requests += 1; return route.continue(); });
  await page.goto("/");
  for (let i = 0; i < 20; i++) await page.getByRole("button", { name: /^Select / }).nth(i).click();
  await page.getByRole("button", { name: "Fewer consecutive races" }).click();
  await page.getByRole("button", { name: "On", exact: true }).click();
  await page.getByRole("button", { name: "Copy scenario link" }).click();
  await expect(page.getByText(/Link copied/)).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  await page.getByRole("button", { name: "Run optimization" }).click();
  await expect(page).toHaveURL(/\/results\/run_/, { timeout: 60_000 });
  const first = page.url();
  await page.getByRole("button", { name: "Copy scenario link" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await page.getByRole("button", { name: /Back to scenario builder/ }).click();
  await page.getByRole("button", { name: "Run optimization" }).click();
  await expect(page).toHaveURL(first);
  expect(requests).toBe(1);

  // A new visitor gets the same scenario and a clean address; nothing runs.
  const visitor = await browser.newContext();
  const other = await visitor.newPage();
  await other.goto(link);
  await expect(other.getByText("Selected (20)")).toBeVisible();
  await expect(other.getByRole("group", { name: "Maximum consecutive races" })).toContainText("2");
  await expect(other.getByRole("button", { name: "Off", exact: true })).toBeVisible();
  await expect(other).toHaveURL(/localhost:3100\/$/);

  // An existing draft is replaced only after a click.
  await other.getByRole("button", { name: /^Deselect / }).first().click();
  await other.goto(link);
  await expect(other.getByRole("region", { name: "Shared scenario" })).toBeVisible();
  await expect(other.getByText("Selected (19)")).toBeVisible();
  await other.getByRole("button", { name: "Open shared scenario" }).click();
  await expect(other.getByText("Selected (20)")).toBeVisible();

  await other.goto("/?circuits=nowhere");
  await expect(other.getByText(/link is incomplete or out of date/)).toBeVisible();
  await expect(other.getByText("Selected (20)")).toBeVisible();
  await sender.close();
  await visitor.close();
});
