import { expect, test } from "@playwright/test";
import {
  adminSignIn,
  expectAccessible,
  newPerson,
  register,
  signIn,
  unique,
  verifyEmail,
} from "./people";
import { gotoReady } from "./ready";

/** Sprint 23: site search, offline reading and lesson feedback. */
const PASSWORD = "a-long-unusual-passphrase-2026"; // gitleaks:allow (throwaway test account)
const COURSE = "introduction-to-computers";

test("search finds courses and guides from the mobile menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoReady(page, "/");
  await page.getByRole("button", { name: "Toggle menu" }).click();
  await page
    .getByRole("navigation", { name: "Menu" })
    .getByRole("link", { name: "Search" })
    .click();
  await page.getByRole("searchbox", { name: "Search the site" }).fill("computer");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/q=computer/);
  await expect(
    page.getByRole("region", { name: "Courses" }).getByRole("link").first(),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Guides" })).toBeVisible();
  await expectAccessible(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectAccessible(page);

  await gotoReady(page, "/search?q=zzzzqqq");
  await expect(page.getByText(/Nothing matches/)).toBeVisible();
});

test("a saved lesson opens offline, its mark is sent later, and sign-out removes it", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const learner = await newPerson(browser);
  const context = learner.context();
  const email = `${unique("s23")}@example.rw`;
  await register(learner, { email });
  await verifyEmail(learner, email);
  await signIn(learner, email, PASSWORD);
  await gotoReady(learner, `/courses/${COURSE}`);
  await learner.getByRole("button", { name: "Enrol for free" }).click();
  await learner.getByRole("link", { name: "Start learning" }).click();
  await learner.setViewportSize({ width: 360, height: 740 });

  // Walk forward to the first lesson that can be kept (a video with text, or a reading lesson).
  const save = learner.getByRole("button", { name: "Save for offline" });
  for (let i = 0; i < 6 && !(await save.isVisible()); i += 1) {
    await learner.waitForTimeout(1500);
    if (!(await save.isVisible())) await learner.getByRole("link", { name: /^Skip/ }).click();
  }
  const lessonUrl = learner.url();
  const title = await learner.getByRole("heading", { level: 1 }).innerText();
  await save.click();
  await expect(learner.getByRole("button", { name: "Remove offline copy" })).toBeVisible();

  const helpful = learner.getByRole("region", { name: "Was this lesson helpful?" });
  await helpful.getByRole("button", { name: "I'm stuck" }).click();
  await helpful.getByLabel(/What was unclear/).fill("The second step is unclear.");
  await helpful.getByRole("button", { name: "Send note" }).click();
  await expect(helpful.getByRole("status")).toContainText("without your name");
  await expectAccessible(learner);
  await learner.emulateMedia({ colorScheme: "dark" });
  await expectAccessible(learner);

  await learner.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await learner.goto(lessonUrl);
  await expect(learner.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expectAccessible(learner);
  await learner.emulateMedia({ colorScheme: "light" });
  await expectAccessible(learner);
  await learner.getByRole("button", { name: "Mark as complete" }).click();
  await expect(learner.getByRole("status")).toContainText("Marked");
  await learner.getByRole("button", { name: "All saved lessons" }).click();
  await expect(learner.getByRole("button", { name: title })).toBeVisible();

  await context.setOffline(false);
  await gotoReady(learner, lessonUrl);
  await expect(learner.getByRole("button", { name: /Completed \(undo\)/ })).toBeVisible();

  await learner.setViewportSize({ width: 1280, height: 800 });
  await gotoReady(learner, "/account");
  await learner.getByRole("button", { name: "Sign out" }).first().click();
  await expect(learner).toHaveURL(/\/$/);
  await learner.goto("/offline.html");
  await expect(learner.getByText(/Nothing is saved on this device/)).toBeVisible();
  const left = await learner.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  const cached = await learner.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys())
      for (const r of await (await caches.open(name)).keys()) out.push(new URL(r.url).pathname);
    return out.sort();
  });
  expect(cached).toEqual(["/favicon.png", "/offline.css", "/offline.html", "/offline.js"]);
  // The reader may have re-created an empty database just now; nothing may be in it.
  expect(left.filter((n) => n !== "mdl-offline")).toEqual([]);
});

test("staff see what learners said, without names", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await newPerson(browser);
  await adminSignIn(admin);
  await gotoReady(admin, "/admin/courses");
  await admin
    .getByRole("link", { name: /Introduction to computers/i })
    .first()
    .click();
  await admin.getByRole("tab", { name: "Learner feedback" }).click();
  await expect(admin.getByText("The second step is unclear.")).toBeVisible();
  await expectAccessible(admin);
});

test("unsaved course details and lead notes are not thrown away", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await newPerson(browser);
  const origin = { Origin: "http://127.0.0.1:3000", "X-Requested-With": "mdl-web" };
  const name = `Lead ${unique("l")}`;
  const sent = await admin.request.post("http://127.0.0.1:4000/api/v1/leads", {
    headers: origin,
    data: {
      kind: "contact",
      fullName: name,
      email: "lead@example.rw",
      message: "Please tell me about your training.",
      consent: true,
      privacyNoticeVersion: "2026-11",
    },
  });
  expect(sent.ok(), await sent.text()).toBe(true);
  await adminSignIn(admin);

  await gotoReady(admin, "/admin/courses");
  await admin
    .getByRole("link", { name: /Introduction to computers/i })
    .first()
    .click();
  await admin.getByRole("tab", { name: "Details and access" }).click();
  const title = admin.getByLabel("Title", { exact: true });
  await title.fill("An unsaved title");
  await admin.getByRole("tab", { name: "Curriculum" }).click();
  await admin.getByRole("tab", { name: "Details and access" }).click();
  await expect(title).toHaveValue("An unsaved title");
  await admin.getByRole("link", { name: "All courses" }).click();
  await expect(admin.getByRole("alertdialog")).toBeVisible();

  // A full load drops the edit on purpose; the browser's own warning is accepted.
  admin.on("dialog", (d) => void d.accept());
  await gotoReady(admin, "/admin/leads");
  await admin.getByRole("button", { name: new RegExp(name) }).click();
  const note = admin.getByRole("dialog").locator("textarea").last();
  await note.fill("Call on Monday");
  await admin.keyboard.press("Escape");
  await expect(admin.getByRole("alertdialog")).toContainText("Discard your changes?");
  await admin.getByRole("button", { name: "Cancel" }).click();
  await expect(note).toHaveValue("Call on Monday");
});
