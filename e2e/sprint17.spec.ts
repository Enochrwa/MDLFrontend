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

const PASSWORD = "a-long-unusual-passphrase-2026";
const COURSE = "introduction-to-computers";

test("continue from My learning, and a locked quiz is reopened by staff", async ({ browser }) => {
  test.setTimeout(150_000);
  const learner = await newPerson(browser);
  const email = `${unique("s17")}@example.rw`;
  await register(learner, { email });
  await verifyEmail(learner, email);
  await signIn(learner, email, PASSWORD);

  await gotoReady(learner, `/courses/${COURSE}`);
  await learner.getByRole("button", { name: "Enrol for free" }).click();
  await expect(learner.getByRole("link", { name: "Start learning" })).toBeVisible();

  await gotoReady(learner, "/learning");
  await learner.getByRole("link", { name: /^Continue: / }).click();
  await expect(learner).toHaveURL(/\/learn\//);

  // Settings offer only the switch that does something.
  await gotoReady(learner, "/account?tab=privacy");
  await expect(learner.getByRole("switch", { name: "Email", exact: true })).toBeVisible();
  await expect(learner.getByRole("switch", { name: "Push" })).toHaveCount(0);

  // Answer every question with its last option until no attempt is left.
  await gotoReady(learner, `/courses/${COURSE}/learn/computers-quiz`);
  const submit = learner.getByRole("button", { name: "Submit answers" });
  const help = learner.getByText(/Your instructor can give you one/);
  for (let i = 0; i < 5 && !(await help.isVisible()); i += 1) {
    await expect(submit).toBeVisible();
    for (const group of await learner.locator("fieldset").all())
      await group.locator("input").last().check();
    const saved = learner.waitForResponse((r) => r.url().endsWith("/quiz-attempts"));
    await submit.click();
    await saved;
    await learner.waitForTimeout(500);
  }
  await expect(help).toBeVisible();

  const admin = await newPerson(browser);
  await adminSignIn(admin);
  await gotoReady(admin, "/admin/assignments");
  await expect(admin.getByRole("heading", { name: /Out of quiz attempts/ })).toBeVisible();
  await expectAccessible(admin);
  await admin.screenshot({ path: "test-results/s17-lockouts.png", fullPage: true });
  await admin
    .getByLabel(/another try\?/)
    .first()
    .fill("Went through the lessons again");
  await admin.getByRole("button", { name: "Give one more attempt" }).first().click();
  await expect(admin.getByText(/It opens in 24 hours/)).toBeVisible();

  await gotoReady(learner, `/courses/${COURSE}/learn/computers-quiz`);
  await expect(learner.getByText(/You have one more attempt/)).toBeVisible();
  await expect(submit).toHaveCount(0);
  await expectAccessible(learner);
  await learner.screenshot({ path: "test-results/s17-waiting.png" });
  await learner.setViewportSize({ width: 360, height: 740 });
  await gotoReady(learner, "/learning");
  await expect(learner.getByRole("link", { name: /^Continue: / })).toBeVisible();
  await learner.screenshot({ path: "test-results/s17-learning.png", fullPage: true });
});
