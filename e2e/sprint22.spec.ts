import { expect, test } from "@playwright/test";
import { API, LEARNER, adminSignIn, expectAccessible, newPerson, signIn, unique } from "./people";
import { gotoReady } from "./ready";

/** Sprint 22: running a selection round. */
test("staff tag, score and track an application", async ({ browser }) => {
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
    criteria: [{ id: "skills", label: "Skills" }],
    closesAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  });
  await staff(`postings/${posting.id}/publish`, {});

  const applied = await learner.request.post(`${API}/api/v1/internships/${posting.slug}/apply`, {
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

  await admin.setViewportSize({ width: 360, height: 740 });
  await gotoReady(admin, `/admin/internships/applications?postingId=${posting.id}`);
  const funnel = admin.getByRole("region", { name: "Funnel" });
  await expect(funnel).toContainText("No decisions yet.");
  await admin.getByRole("button", { name: "Review" }).click();
  const panel = admin.getByRole("dialog").getByRole("region", { name: "Selection" });
  await panel.getByLabel("New tag").fill("Strong Fit");
  await panel.getByRole("button", { name: "Add tag" }).click();
  await expect(panel.getByText("strong fit")).toBeVisible();
  await panel.getByLabel("Add a reviewer").selectOption({ index: 1 });
  await expect(panel.getByRole("button", { name: /^Remove reviewer/ })).toBeVisible();
  await panel.getByLabel("Skills").selectOption("4");
  await panel.getByRole("button", { name: "Save my scores" }).click();
  await expect(panel.getByText("Average 4 / 5 from 1 reviewer(s)")).toBeVisible();
  await expectAccessible(admin);
  await admin.emulateMedia({ colorScheme: "dark" });
  await expectAccessible(admin);
  await admin.keyboard.press("Escape");

  await admin.getByLabel("Name for this view").fill("This round");
  await admin.getByRole("button", { name: "Save view" }).click();
  await expect(admin.getByLabel("Saved views")).toHaveValue("This round");
  await expectAccessible(admin);

  const tabs = admin.getByRole("navigation", { name: "Internships sections" });
  await tabs.getByRole("link", { name: "Careers" }).click();
  await expect(admin).toHaveURL(/kind=career_application/);
  // The link has to filter the list, not only change the address.
  await expect(admin.getByLabel("Type")).toHaveValue("career_application");
});
