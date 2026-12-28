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
