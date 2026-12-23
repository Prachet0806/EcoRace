import { expect, test, type Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };
const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("search finds cities and ignores accents", async ({ page }) => {
  await page.goto("/");
  const rows = page.getByRole("list", { name: "Available tracks" }).getByRole("button");
  for (const [query, circuit] of [["melbourne", "Albert Park"], ["sao paulo", "Carlos Pace"], ["imola", "Enzo e Dino"], ["autodromo hermanos", "Hermanos"]]) {
    await page.getByRole("searchbox").fill(query);
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(circuit);
  }
});

test("keyboard focus moves to the next circuit, and Escape closes the dialog", async ({ page }) => {
  await page.goto("/");
  const add = page.getByRole("button", { name: /^Select / });
  const second = (await add.nth(1).getAttribute("aria-label"))!;
  await add.first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Selected (1)")).toBeVisible();
  await expect(page.getByRole("button", { name: second })).toBeFocused();

  const official = page.getByRole("button", { name: /Official season/ });
  await official.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(official).toBeFocused();
  await expect(page.getByText("Selected (1)")).toBeVisible();
});

test("a phone starts on the circuits, keeps the run button in view and shows dates", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Run optimization" })).toBeInViewport();
  await page.getByRole("button", { name: /^Select / }).first().click();
  // Still on the same tab, so the next circuit can be added at once.
  await expect(page.getByRole("tab", { name: "Your calendar (1)" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Select / }).first()).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await page.getByRole("tab", { name: "Your calendar (1)" }).click();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: /See a finished example/ }).click();
  await expect(page).toHaveTitle("Optimized calendar · EcoRace Planner");
  const calendar = page.getByRole("region", { name: "Optimized calendar" });
  await expect(calendar.getByText("6–8 Mar")).toBeVisible();
  await expect(page.getByText("Proven shortest route").first()).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});

test("an unreachable server is explained, and the settings are kept", async ({ page }) => {
  await page.route("**/api/v1/optimization/runs", (route) => route.abort());
  await page.goto("/");
  for (let i = 0; i < 20; i++) await page.getByRole("button", { name: /^Select / }).first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Run optimization" }).click();
  await expect(page.getByText(/couldn't reach the EcoRace server/)).toBeInViewport();
  await expect(page.getByText("Selected (20)")).toBeVisible();
});
