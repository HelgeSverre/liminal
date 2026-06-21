import { expect, test } from "@playwright/test";

// Puzzle mode (/puzzle): the first puzzle ("stack the tower") ships in an
// intentionally UNSOLVED state (S/E/Y -> "stack: SEY"). Dropping it should
// FAIL; rearranging the stack to Y/E/S so it reads bottom-up as "YES" should
// PASS and print "stack: YES".
//
// The verdict element carries a .pass / .fail class and the words PASS / FAIL,
// which is the stable behavioral signal we assert (not the surrounding prose).

const SOLUTION = 'Y\nE\nS\n####\nprint "stack: " + @[2,0] + @[1,0] + @[0,0]\n';

test.describe("puzzle (/puzzle)", () => {
  test("first puzzle starts unsolved and dropping it FAILS", async ({ page }) => {
    await page.goto("/puzzle");

    const textarea = page.getByRole("textbox");
    await expect(textarea).toBeVisible({ timeout: 20_000 });

    // No verdict before the first Drop.
    await expect(page.locator(".verdict")).toHaveCount(0);

    await page.getByRole("button", { name: "Drop" }).click();

    const verdict = page.locator(".verdict");
    await expect(verdict).toBeVisible();
    await expect(verdict).toHaveClass(/fail/);
    await expect(verdict).toContainText("FAIL");
  });

  test("fixing the source to Y/E/S then dropping PASSES with 'stack: YES'", async ({ page }) => {
    await page.goto("/puzzle");

    const textarea = page.getByRole("textbox");
    await expect(textarea).toBeVisible({ timeout: 20_000 });

    // Replace the grid with the known solution (the stack reordered to spell
    // YES bottom-up).
    await textarea.fill(SOLUTION);

    await page.getByRole("button", { name: "Drop" }).click();

    const verdict = page.locator(".verdict");
    await expect(verdict).toBeVisible();
    await expect(verdict).toHaveClass(/pass/);
    await expect(verdict).toContainText("PASS");

    // The output column shows the expected printed line.
    await expect(page.locator("pre.out")).toContainText("stack: YES");
  });
});
