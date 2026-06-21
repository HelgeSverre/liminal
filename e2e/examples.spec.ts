import { expect, test } from "@playwright/test";

// Examples gallery (/examples): a list of ExampleCard articles, each with a
// title, source/settled grids, and an "open in playground" link. We assert the
// gallery renders MANY cards and that they carry working playground links,
// without depending on specific blurb prose.

test.describe("examples (/examples)", () => {
  test("renders multiple example cards", async ({ page }) => {
    await page.goto("/examples");

    const cards = page.locator("article.example");
    await expect(cards.first()).toBeVisible({ timeout: 20_000 });

    // The gallery is intentionally large; just assert there are several.
    expect(await cards.count()).toBeGreaterThan(5);

    // A couple of known example titles are present.
    await expect(page.locator(".title", { hasText: /^tower$/ })).toBeVisible();
    await expect(page.locator(".title", { hasText: /^collide$/ })).toBeVisible();
  });

  test("each card links into the playground", async ({ page }) => {
    await page.goto("/examples");
    await expect(page.locator("article.example").first()).toBeVisible({ timeout: 20_000 });

    const openLinks = page.getByRole("link", { name: /open in playground/i });
    expect(await openLinks.count()).toBeGreaterThan(5);

    // The links target /play with an ?example= query.
    await expect(openLinks.first()).toHaveAttribute("href", /\/play\?example=/);
  });
});
