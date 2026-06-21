import { expect, test } from "@playwright/test";

// Playground (/play): the interactive surface. We drive the real controls
// (settle, the example dropdown, the frame scrubber) and assert OUTPUTS, which
// are ground truth and must not change with copy edits.
//
//   collide (the default example) -> "merged: code"
//   tower                         -> "tower: Liminal"

test.describe("playground (/play)", () => {
  test("settling the default example prints 'merged: code'", async ({ page }) => {
    await page.goto("/play");

    // The Playground is client:only — wait for the source textarea to hydrate.
    const textarea = page.getByRole("textbox");
    await expect(textarea.first()).toBeVisible({ timeout: 20_000 });

    const output = page.locator(".output");
    // Before settling, the output is the empty placeholder.
    await expect(output).toContainText("settle the program", { timeout: 20_000 });

    // The frame scrubber starts disabled (no frames computed yet).
    const scrubber = page.getByRole("slider", { name: "scrub frames" });
    await expect(scrubber).toBeDisabled();

    // Settle to the final frame.
    await page.getByRole("button", { name: "settle" }).click();

    // collide is the default example.
    await expect(output.locator(".stdout")).toHaveText("merged: code");

    // After settling there are frames, so the scrubber becomes enabled.
    await expect(scrubber).toBeEnabled();
  });

  test("switching to the 'tower' example and settling prints 'tower: Liminal'", async ({ page }) => {
    await page.goto("/play");
    await expect(page.getByRole("textbox").first()).toBeVisible({ timeout: 20_000 });

    // Open the examples dropdown and pick "tower". Each example is a button
    // whose accessible name folds in the blurb + source, so match the card by
    // its name label rather than an exact button name.
    await page.getByRole("button", { name: "examples" }).click();
    const panel = page.getByRole("listbox");
    await expect(panel).toBeVisible();
    await panel
      .locator(".ex-card")
      .filter({ has: page.locator(".ex-card-name", { hasText: /^tower$/ }) })
      .click();

    await page.getByRole("button", { name: "settle" }).click();

    await expect(page.locator(".output").locator(".stdout")).toHaveText("tower: Liminal");
  });
});
