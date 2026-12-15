import { expect, test } from "@playwright/test";
import { LEARNER, expectAccessible, signIn } from "./people";
import { gotoReady } from "./ready";

/** Self-advertising loops (docs/25, Sprint 14). */
const COURSE = "/courses/introduction-to-computers";

test.describe("sharing a course", () => {
  test("a visitor shares the course's own address, with no claim about unlocking", async ({
    page,
  }) => {
    await gotoReady(page, COURSE);
    await page.getByRole("button", { name: "Share this course" }).click();
    const message = page.getByLabel(/Your message/);
    await expect(message).toHaveValue(/\/courses\/introduction-to-computers/);
    await expect(message).not.toHaveValue(/unlock/);
    await expectAccessible(page);
  });

  test("a learner shares their invite link and says that it helps them", async ({ page }) => {
    await signIn(page, LEARNER);
    await gotoReady(page, COURSE);
    await page.getByRole("button", { name: "Share this course" }).click();
    const message = page.getByLabel(/Your message/);
    await expect(message).toHaveValue(/\/r\/[A-Z0-9]{8}\?course=introduction-to-computers/);
    await expect(message).toHaveValue(/helps me unlock/);

    const url = /https?:\/\/\S+\/r\/\S+/.exec(await message.inputValue())?.[0] ?? "";
    const landing = await (await page.request.get(url)).text();
    expect(landing).toContain("/og/course-introduction-to-computers.png");
    expect(landing).toContain("noindex");
    await page.goto(url);
    await expect(
      page.getByRole("link", { name: "See the course your friend shared" }),
    ).toHaveAttribute("href", COURSE);
  });
});

test.describe("sharing a certificate", () => {
  test("the owner can add it to LinkedIn or share the verification link", async ({ page }) => {
    const id = "abcdefgh12345678";
    const certificate = {
      name: "E2E Person",
      course: "Introduction to Computers",
      competencies: [],
      issuedOn: "2026-12-01",
    };
    await signIn(page, LEARNER);
    // Earning a certificate means passing every quiz; the API has its own tests, so its answers are stood in.
    await page.route(`**/api/v1/certificates/${id}`, (route) =>
      route.fulfill({ json: { certificate } }),
    );
    await page.route("**/api/v1/certificates", (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: "c1",
              publicId: id,
              hidden: false,
              revoked: false,
              issuedOn: certificate.issuedOn,
              course: { slug: "introduction-to-computers", title: certificate.course },
            },
          ],
        },
      }),
    );
    await gotoReady(page, `/certificate/${id}`);
    const add = page.getByRole("link", { name: "Add to LinkedIn profile" });
    await expect(add).toHaveAttribute(
      "href",
      /linkedin\.com\/profile\/add\?startTask=CERTIFICATION_NAME/,
    );
    await expect(add).toHaveAttribute("href", new RegExp(`certId=${id}`));
    await expect(page.getByLabel(/Your message/)).toHaveValue(new RegExp(`/certificate/${id}`));
    await expectAccessible(page);
  });
});

test.describe("proof pages", () => {
  test("the impact figures are in the first HTML and never invented", async ({ request }) => {
    const res = await request.get("/impact");
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("Clients with a delivered project");
    expect(html).toContain("No data yet");
    expect(html).not.toContain("Hours saved");
  });

  test("an unknown case study is a real 404", async ({ request }) => {
    expect((await request.get("/portfolio/no-such-study")).status()).toBe(404);
  });

  test("the IndexNow key file answers 404 until a key is configured", async ({ request }) => {
    expect((await request.get("/indexnow-key.txt")).status()).toBe(404);
  });
});
