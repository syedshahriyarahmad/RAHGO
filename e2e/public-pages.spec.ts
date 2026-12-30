import { expect, test } from "@playwright/test";

test("homepage renders without a browser error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test("Explore page is reachable", async ({ page }) => {
  const response = await page.goto("/explore");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("student registration route is reachable", async ({ page }) => {
  const response = await page.goto("/register");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("student login route is reachable", async ({ page }) => {
  const response = await page.goto("/login");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("homepage footer pricing link opens the styled pricing experience", async ({ page }) => {
  await page.goto("/");

  const pricingLink = page.getByRole("link", { name: "Plans & pricing" });
  await expect(pricingLink).toHaveAttribute("href", "/pricing");
  await pricingLink.click();
  await expect(page).toHaveURL(/\\/pricing$/);

  const planGrid = page.locator(".pricing-plan-grid");
  await expect(planGrid).toHaveCSS("display", "grid");

  const planCard = page.locator(".pricing-plan-card").first();
  await expect(planCard).toHaveCSS("border-radius", "20px");
  await expect(planCard).toHaveCSS("background-color", "rgb(255, 255, 255)");

  const serviceTable = page.locator(".pricing-service-table");
  await expect(serviceTable).toHaveCSS("border-radius", "16px");
  await expect(serviceTable).toHaveCSS("border-top-width", "1px");

  const organizationGrid = page.locator(".pricing-org-grid");
  await expect(organizationGrid).toHaveCSS("display", "grid");

  const heroAction = page.locator(".pricing-hero-actions .pricing-action").first();
  await expect(heroAction).toHaveCSS("display", "inline-flex");
  await expect(heroAction).toHaveCSS("border-radius", "11px");
});
