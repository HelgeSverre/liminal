import { expect, test } from "@playwright/test";

// Home page: the intro. We assert STRUCTURE and BEHAVIOR (nav links resolve to
// the right routes, a live MiniDemo grid renders) rather than marketing prose,
// because the copy is changing in a parallel track.

test.describe("home (/)", () => {
  test("loads and exposes the primary navigation", async ({ page }) => {
    await page.goto("/");

    const nav = page.locator("nav").first();

    // The five section links, identified by their (lowercase) labels, each
    // pointing at the expected route.
    const links: Array<[string, string]> = [
      ["intro", "/"],
      ["playground", "/play"],
      ["puzzle", "/puzzle"],
      ["specification", "/spec"],
      ["examples", "/examples"],
    ];

    for (const [label, href] of links) {
      const link = nav.getByRole("link", { name: label, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
    }
  });

  test("renders a live MiniDemo grid with its source", async ({ page }) => {
    await page.goto("/");

    // MiniDemo shows the canonical program source verbatim.
    await expect(page.getByText("print x*y").first()).toBeVisible();

    // And it mounts a Svelte grid (the "falling" column). The grid is a
    // client:visible island, so give it a beat to hydrate and paint cells.
    await expect(page.getByText("falling", { exact: true }).first()).toBeVisible();
    await expect(page.locator(".grid-wrap").first()).toBeVisible({ timeout: 20_000 });
  });

  test("nav 'playground' link navigates to /play", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").first().getByRole("link", { name: "playground", exact: true }).click();
    await expect(page).toHaveURL(/\/play\/?$/);
  });

  // Regression: the MiniDemo effect once read+wrote the same `frames` state,
  // causing `effect_update_depth_exceeded` and freezing the tab once the
  // below-the-fold (client:visible) demos hydrated on scroll.
  test("does not throw an effect-update-depth loop when all demos hydrate", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") pageErrors.push(m.text());
    });

    await page.goto("/");
    // Scroll through the page so every client:visible MiniDemo hydrates.
    for (let y = 0; y <= 5000; y += 500) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(2000);

    // The main thread must still be responsive (a freeze would time this out),
    // and nothing should have thrown the update-depth error.
    await expect(page.evaluate(() => 1 + 1)).resolves.toBe(2);
    expect(pageErrors.join("\n")).not.toMatch(/effect_update_depth_exceeded|Maximum update depth/);
    expect(pageErrors).toEqual([]);
  });
});
