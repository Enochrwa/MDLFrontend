import { expect, test } from "@playwright/test";
import { expectAccessible, newPerson, register, signIn, unique, verifyEmail } from "./people";
import { gotoReady } from "./ready";

const PASSWORD = "a-long-unusual-passphrase-2026"; // gitleaks:allow (throwaway test account)
const COURSE = "introduction-to-computers";

test("the colour theme is chosen, kept, and applied before the app starts", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await gotoReady(page, "/support");
  const html = page.locator("html");
  await page.getByRole("combobox", { name: "Colour theme" }).selectOption("dark");
  await expect(html).toHaveClass(/dark/);
  await expectAccessible(page);

  // With every script file blocked, only the inline <head> script can have set the class.
  await page.route(/\.(js|tsx?)(\?.*)?$/, (route) => route.abort());
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(html).toHaveClass(/dark/);
});

test("learner home and notices for a signed-in person", async ({ browser }) => {
  test.setTimeout(120_000);
  const learner = await newPerson(browser);
  const email = `${unique("s18")}@example.rw`;
  await register(learner, { email });
  await verifyEmail(learner, email);
  await signIn(learner, email, PASSWORD);

  await gotoReady(learner, `/courses/${COURSE}`);
  await learner.getByRole("button", { name: "Enrol for free" }).click();
  await expect(learner.getByRole("link", { name: "Start learning" })).toBeVisible();

  await learner.setViewportSize({ width: 360, height: 740 });
  await gotoReady(learner, "/learning");
  await expect(learner.getByRole("link", { name: "Resume lesson" })).toBeVisible();
  await expect(learner.getByText("Nothing is waiting on you.")).toBeVisible();
  await expectAccessible(learner);

  await learner.getByRole("link", { name: "Notices" }).click();
  await expect(learner.getByText(/No notices\./)).toBeVisible();
  await expectAccessible(learner);

  await gotoReady(learner, "/account?tab=privacy");
  await expect(learner.getByRole("switch", { name: "In the app" })).toBeChecked();
});
