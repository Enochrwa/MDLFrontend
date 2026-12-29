import { expect, test } from "@playwright/test";
import { API, LEARNER, adminSignIn, expectAccessible, newPerson, signIn, unique } from "./people";
import { gotoReady } from "./ready";

/** Sprint 20: the applications manager, from a saved draft to an interview the applicant can see. */
test("an application goes from draft to interview", async ({ browser }) => {
  test.setTimeout(180_000);
  const admin = await newPerson(browser);
  const learner = await newPerson(browser);
  await adminSignIn(admin);
  await signIn(learner, LEARNER);

  const origin = { Origin: "http://127.0.0.1:3000", "X-Requested-With": "mdl-web" };
  const staff = async (path: string, data?: object) => {
    const url = `${API}/api/v1/admin/internships/${path}`;
    const res = data
      ? await admin.request.post(url, { headers: origin, data })
      : await admin.request.get(url);
    expect(res.ok(), `${path} ${await res.text()}`).toBe(true);
    return res.json() as Promise<{
      items: { id: string }[];
      posting: { id: string; slug: string };
    }>;
  };
  const title = `Intern role ${unique("r")}`;
  const room = `https://meet.example.rw/${unique("m")}`;
  const supervisor = (await staff("supervisors")).items[0]?.id;
  const { posting } = await staff("postings", {
    title,
    department: "software_web",
    summary: "Build real features with our engineers.",
    description: "Work on the platform with a supervisor and learn code review in a team.",
    requirements: ["Basic HTML"],
    learningGoals: ["Ship a feature"],
    mode: "hybrid",
    location: "Kigali",
    durationWeeks: 8,
    hoursPerWeek: 20,
    compensation: "unpaid",
    compensationNote: "",
    minAge: 16,
    slots: 1,
    supervisorIds: [supervisor],
    closesAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  });
  await staff(`postings/${posting.id}/publish`, {});

  const mine = `${API}/api/v1/internships/${posting.slug}`;
  await learner.request.put(`${mine}/draft`, {
    headers: origin,
    data: { statement: "Half written", links: [], answers: [] },
  });
  await learner.setViewportSize({ width: 360, height: 740 });
  await gotoReady(learner, "/account/internships");
  await expect(learner.getByRole("link", { name: `Continue: ${title}` })).toBeVisible();
  await expectAccessible(learner);

  const applied = await learner.request.post(`${mine}/apply`, {
    headers: origin,
    data: {
      statement: "I have built two small web apps and want supervised practice with a team.",
      links: [],
      under18: false,
      consent: true,
      privacyNoticeVersion: "2026-11",
    },
  });
  expect(applied.ok(), await applied.text()).toBe(true);

  await gotoReady(admin, `/admin/internships/applications?postingId=${posting.id}`);
  const search = admin.getByLabel("Applicant starts with");
  await search.fill("(.*");
  await search.press("Enter");
  await expect(admin.getByText("No applications match")).toBeVisible();
  await search.fill("");
  await search.press("Enter");

  await admin.getByRole("checkbox", { name: /^Select / }).check();
  await admin.getByLabel("1 selected").selectOption("shortlisted");
  await admin.getByRole("button", { name: "Apply", exact: true }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Move" }).click();
  await expect(admin.getByText("1 moved.")).toBeVisible();

  await admin.getByRole("button", { name: "Review" }).click();
  const dialog = admin.getByRole("dialog");
  const interview = dialog.getByRole("region", { name: "Interview" });
  await interview.getByLabel("Date and time").fill("2030-05-02T10:00");
  await admin.keyboard.press("Escape");
  const discard = admin.getByRole("alertdialog", { name: "Discard what you typed?" });
  await expect(discard).toBeVisible();
  await discard.getByRole("button", { name: "Cancel" }).click();
  await interview.getByLabel("Link, address or number").fill(`${room} `);
  await expectAccessible(admin);
  await admin.setViewportSize({ width: 360, height: 740 });
  await expectAccessible(admin);
  await admin.screenshot({ path: "test-results/review-360.png" });
  await interview.getByRole("button", { name: "Invite with these details" }).click();
  await expect(interview.getByRole("button", { name: "Save interview" })).toBeVisible();
  // Saved and trimmed, so closing asks nothing.
  await admin.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await admin.screenshot({ path: "test-results/list-360.png" });

  await gotoReady(learner, "/account/internships");
  await expect(learner.getByText(room)).toBeVisible();
  await expect(learner.getByRole("link", { name: `Continue: ${title}` })).toBeHidden();
  await expectAccessible(learner);
  await learner.screenshot({ path: "test-results/mine-360.png", fullPage: true });

  // Sprint 21: a CV and a conversation, across the web and API origins as in production.
  const card = learner.getByRole("article").filter({ hasText: title });
  const scope = (await card.count()) ? card : learner.locator("main");
  await scope.getByText("Messages and CV").first().click();
  await scope.locator('input[type="file"]').setInputFiles({
    name: "my cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\n%test\n"),
  });
  await expect(scope.getByRole("link", { name: /Download CV/ })).toBeVisible();
  const download = learner.waitForEvent("download");
  await scope.getByRole("link", { name: /Download CV/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^cv-.+\.pdf$/);
  await scope.getByLabel("Your message").fill("Can I bring my laptop?");
  await scope.getByRole("button", { name: "Send message" }).click();
  await expect(scope.getByText("Can I bring my laptop?")).toBeVisible();
  await expectAccessible(learner);
  await learner.screenshot({ path: "test-results/thread-360.png", fullPage: true });

  await gotoReady(admin, `/admin/internships/applications?postingId=${posting.id}&awaiting=true`);
  await expect(admin.getByText("new message")).toBeVisible();
  await admin.getByRole("button", { name: "Review" }).click();
  await expect(dialog.getByRole("link", { name: /Download CV/ })).toBeVisible();
  await dialog.getByLabel("Your message").fill("Yes, please do.");
  await admin.keyboard.press("Escape");
  await expect(discard).toBeVisible();
  await discard.getByRole("button", { name: "Cancel" }).click();
  await dialog.getByRole("button", { name: "Send message" }).click();
  await expect(dialog.getByText("Yes, please do.")).toBeVisible();
  await expectAccessible(admin);
  await admin.screenshot({ path: "test-results/staff-thread-360.png" });
  await admin.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  for (const page of [learner, admin]) await page.emulateMedia({ colorScheme: "dark" });
  await expectAccessible(learner);
  await admin.setViewportSize({ width: 1280, height: 800 });
  await gotoReady(admin, `/admin/internships/applications?postingId=${posting.id}`);
  await admin.getByRole("checkbox", { name: /^Select / }).check();
  await expectAccessible(admin);
  await admin.screenshot({ path: "test-results/list-dark.png" });
  await admin.getByRole("button", { name: "Review" }).click();
  await expect(dialog.getByLabel("Date and time")).toHaveValue("2030-05-02T10:00");
  await expectAccessible(admin);
  await admin.screenshot({ path: "test-results/review-dark.png" });
});
