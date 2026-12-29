import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { API, adminSignIn, expectAccessible, newPerson, unique } from "./people";
import { gotoReady } from "./ready";

/** Sprint 19: grouped navigation, list search kept in the address, and warnings before edits are lost. */

test("the grouped header works by keyboard at both desktop widths, and fits", async ({ page }) => {
  for (const width of [1024, 1536]) {
    await page.setViewportSize({ width, height: 800 });
    await gotoReady(page, "/");
    const main = page.getByRole("navigation", { name: "Main" });
    const learn = main.getByRole("button", { name: "Learn" });
    await expect(learn).toHaveAttribute("aria-expanded", "false");
    await learn.focus();
    await page.keyboard.press("Enter");
    await expect(learn).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(main.getByRole("link", { name: "Academy" })).toBeFocused();
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await expect(learn).toBeFocused();
    await expect(main.getByRole("link", { name: "Academy" })).toBeHidden();

    await main.getByRole("button", { name: "Work with us" }).click();
    await main.getByRole("link", { name: "Sectors" }).click();
    await expect(page).toHaveURL(/\/sectors$/);
    await expect(main.getByRole("link", { name: "Sectors" })).toBeHidden();

    await expect(page.getByRole("banner").getByRole("link", { name: "Contact us" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Toggle menu" })).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoReady(page, "/");
  await page.getByRole("button", { name: "Toggle menu" }).click();
  const menu = page.getByRole("navigation", { name: "Menu" });
  await expect(menu.getByRole("list", { name: "Work with us" })).toBeVisible();
  await expectAccessible(page);
});

const leaving = (page: Page) => page.getByRole("alertdialog", { name: "Leave without saving?" });

/** Client-side navigation from script, as the back button does it. */
const back = (page: Page) => page.evaluate(() => window.history.back());

test("staff search stays in the address, and unsaved edits are not lost silently", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const admin = await newPerson(browser);
  const client = unique("Client");
  const sent = await admin.request.post(`${API}/api/v1/leads`, {
    headers: { Origin: "http://127.0.0.1:3000" },
    data: {
      kind: "service_request",
      fullName: client,
      email: `${client.toLowerCase()}@example.rw`,
      service: "Websites",
      message: "We need a website for our shop.",
      consent: true,
      privacyNoticeVersion: "2026-11",
    },
  });
  expect(sent.status()).toBe(201);
  await adminSignIn(admin);

  await test.step("search and filters", async () => {
    for (const [path, label] of [
      ["enrolments", "Learner or course starts with"],
      ["certificates", "Learner or course starts with"],
      ["assignments", "Learner starts with"],
      ["feedback", "Sender or /page starts with"],
    ] as const) {
      await gotoReady(admin, `/admin/${path}`);
      const box = admin.getByLabel(label);
      await box.fill("(.*");
      await box.press("Enter");
      await expect(admin).toHaveURL(/[?&]q=/);
      await expect(admin.getByText(/match/)).toBeVisible();
      await expectAccessible(admin);
      await admin.reload();
      await expect(admin.getByLabel(label)).toHaveValue("(.*");
      await admin.getByRole("button", { name: "Reset filters" }).click();
      await expect(admin).not.toHaveURL(/[?&]q=/);
      await expect(admin.getByLabel(label)).toHaveValue("");
    }
    await gotoReady(admin, "/admin/leads?waiting=true");
    await expect(admin.getByText(/waiting over 2 working days/)).toBeVisible();
  });

  await test.step("lesson dialog and quiz editor", async () => {
    await gotoReady(admin, "/admin/courses");
    await admin.getByRole("table").getByRole("link").first().click();
    const add = admin.getByRole("button", { name: "Lesson", exact: true }).first();
    const dialog = admin.getByRole("dialog", { name: "New lesson" });
    const discard = admin.getByRole("alertdialog", { name: "Discard your changes?" });

    // Every existing lesson, opened and left alone, closes without a question.
    const edits = admin.getByRole("button", { name: "Edit", exact: true });
    await expect(edits.first()).toBeVisible();
    for (let i = 0; i < (await edits.count()); i += 1) {
      await edits.nth(i).click();
      const open = admin.getByRole("dialog");
      await expect(open.getByLabel("Title", { exact: true })).toBeVisible();
      await admin.waitForTimeout(300);
      await admin.keyboard.press("Escape");
      await expect(open).toBeHidden();
    }

    // Untouched: closes straight away.
    await add.click();
    await admin.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await add.click();
    await dialog.getByLabel("Type").selectOption("quiz");
    await admin.keyboard.press("Escape");
    await expect(discard).toBeVisible();
    await expectAccessible(admin);
    await discard.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog.getByLabel("Type")).toHaveValue("quiz");

    await back(admin);
    await expect(leaving(admin)).toBeVisible();
    await leaving(admin).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await discard.getByRole("button", { name: "Discard" }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step("project panels", async () => {
    await gotoReady(admin, "/admin/leads");
    await admin.getByRole("button", { name: new RegExp(client) }).click();
    await admin.getByRole("button", { name: "Convert to project" }).click();
    await expect(admin).toHaveURL(/\/admin\/projects\/.+/);
    const hours = admin.getByLabel("Estimated hours");
    const included = admin.getByLabel("Included", { exact: true });
    await hours.fill("12");
    await included.fill("A five page website");

    // Saving one panel keeps the unsaved edit in another.
    await admin.getByRole("button", { name: "Save scope" }).click();
    await expect(admin.getByText("Scope saved.")).toBeVisible();
    await expect(hours).toHaveValue("12");

    const overview = admin
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link", { name: "Overview" });
    await overview.click();
    await expect(leaving(admin)).toBeVisible();
    await leaving(admin).getByRole("button", { name: "Cancel" }).click();
    await expect(hours).toHaveValue("12");

    // Closing the tab: the browser's own warning.
    const warning = admin.waitForEvent("dialog");
    void admin.close({ runBeforeUnload: true });
    const native = await warning;
    expect(native.type()).toBe("beforeunload");
    await native.dismiss();

    await overview.click();
    await leaving(admin).getByRole("button", { name: "Leave" }).click();
    await expect(admin.getByText("Waiting over 2 working days")).toBeVisible();
  });
});
