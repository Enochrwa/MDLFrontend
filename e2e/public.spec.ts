import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/courses",
  "/internships",
  "/about",
  "/services",
  "/sectors",
  "/guides",
  "/guides/what-is-a-computer",
  "/impact",
  "/portfolio",
  "/privacy",
  "/login",
  "/register",
];

test.describe("public pages", () => {
  for (const path of PAGES) {
    test(`${path} loads and has no serious accessibility violations`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));

      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("main, [role=main]").first()).toBeVisible();
      // Measure the settled page: text caught half way through a fade-in has no meaningful contrast.
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(blocking.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)} node(s))`)).toEqual(
        [],
      );
      expect(errors).toEqual([]);
    });
  }

  test("security headers are present on the HTML document", async ({ request }) => {
    const res = await request.get("/");
    const headers = res.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(
      headers["content-security-policy"] ?? headers["content-security-policy-report-only"],
    ).toContain("frame-ancestors 'none'");
  });

  test("an unknown page shows a friendly not-found screen, not a stack trace", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/at .*\.(ts|tsx|js):\d+/)).toHaveCount(0);
  });
});

/** What a crawler or a link preview gets: the server's HTML, with no script run (docs/25, Sprint 12). */
test.describe("server-rendered public records", () => {
  const COURSE = "/courses/introduction-to-computers";

  test("a course carries its own title, description, heading and outline", async ({ request }) => {
    const res = await request.get(COURSE);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("<title>Introduction to Computers | Free course | MDL</title>");
    expect(html).toMatch(/<meta name="description" content="Learn what a computer is/);
    expect(html).toMatch(/<h1[^>]*>Introduction to Computers<\/h1>/);
    expect(html).toContain(">Lessons</h2>");
    expect(html).toContain(`rel="canonical" href="http://127.0.0.1:3000${COURSE}"`);
    expect(html).toContain('"@type":"Course"');
  });

  test("a course page has its audience, related links and guides in the HTML", async ({
    request,
  }) => {
    const html = await (await request.get(COURSE)).text();
    expect(html).toContain(">Who this course is for</h2>");
    expect(html).toContain(">More courses</h2>");
    expect(html).toContain('href="/guides/what-is-a-computer"');
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  test("a guide carries its own title, heading, Article data and course link", async ({
    request,
  }) => {
    const path = "/guides/create-email-account";
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<h1[^>]*>How to create an email account/);
    expect(html).toContain(
      "<title>Create an email account and write a professional email | MDL</title>",
    );
    expect(html).toContain(`rel="canonical" href="http://127.0.0.1:3000${path}"`);
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('href="/courses/internet-and-email"');
  });

  test("the sitemap lists the guides", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/guides/what-is-a-computer</loc>");
    expect(xml).toContain("/guides</loc>");
  });

  test("unknown records answer 404", async ({ request }) => {
    for (const path of [
      "/courses/no-such-course",
      "/internships/no-such-posting",
      "/guides/no-such-guide",
    ]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(404);
      expect(await res.text()).toMatch(/<meta name="robots" content="noindex, follow"/);
    }
  });

  test("the course links are there without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3000/courses");
    await expect(page.getByRole("link", { name: "Introduction to Computers" })).toBeVisible();
    await context.close();
  });

  test("the course page takes over without errors or a second read", async ({ page }) => {
    const errors: string[] = [];
    const reads: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (message) => {
      if (/hydrat|did not match/i.test(message.text())) errors.push(message.text());
    });
    page.on("request", (req) => {
      if (/\/api\/v1\/courses\/introduction-to-computers$/.test(req.url())) reads.push(req.url());
    });
    await page.goto(COURSE);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    expect(errors).toEqual([]);
    expect(reads).toEqual([]);
  });
});
