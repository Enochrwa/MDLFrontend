import { describe, expect, it } from "vitest";
import {
  CHANNELS,
  X_LIMIT,
  courseShareLink,
  linkedInCertificationUrl,
  messageFor,
  shareHref,
  xLength,
} from "./share";

const URL_ = globalThis.URL;
const URL = "https://mdl.example/r/ABCD2345";

describe("share messages", () => {
  it.each(CHANNELS.map((c) => c.id))("%s carries the link and no pressure wording", (id) => {
    const text = messageFor(id, URL);
    expect(text).toContain(URL);
    expect(text.toLowerCase()).not.toMatch(
      /hurry|last chance|limited|only \d+ left|don't miss|expires/,
    );
  });

  it("is honest that the link helps the sender, on every channel", () => {
    for (const id of CHANNELS.map((c) => c.id))
      expect(messageFor(id, URL)).toContain("helps me unlock");
  });

  it("fits in an X post even with a long address", () => {
    const long = `https://a-very-long-domain-name.example/r/ABCD2345?${"x".repeat(100)}`;
    expect(xLength(messageFor("x", long), long)).toBeLessThanOrEqual(X_LIMIT);
  });
});

describe("shareHref", () => {
  it("builds plain links that carry the text and the address, encoded", () => {
    const text = messageFor("whatsapp", URL);
    expect(shareHref("whatsapp", text, URL)).toBe(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
    );
    expect(shareHref("linkedin", text, URL)).toContain(encodeURIComponent(URL));
    expect(shareHref("email", text, URL)).toMatch(/^mailto:\?subject=/);
    const tg = shareHref("telegram", text, URL) ?? "";
    expect(tg).toContain(`url=${encodeURIComponent(URL)}`);
    expect(decodeURIComponent(tg.split("&text=")[1] ?? "")).not.toContain(URL);
  });

  it("has no web link where the site cannot post for the person", () => {
    expect(shareHref("instagram", "x", URL)).toBeNull();
  });

  it("never puts raw user text into a link unencoded", () => {
    const evil = `hello & <script>"'`;
    for (const id of ["whatsapp", "x", "email", "telegram"] as const) {
      const href = shareHref(id, evil, URL) ?? "";
      expect(href).not.toContain("<script>");
      expect(href).not.toContain(" ");
    }
  });
});

describe("sharing a course or a certificate", () => {
  const title = "Office and productivity";

  it("says the link helps the sender only when it is their invite link", () => {
    const own = courseShareLink("https://mdl.example", "a", {
      enabled: true,
      unlocked: false,
      code: "ABCD2345",
    });
    expect(own).toEqual({ url: "https://mdl.example/r/ABCD2345?course=a", referral: true });
    expect(messageFor("whatsapp", own.url, { kind: "course", title, referral: true })).toContain(
      "helps me unlock",
    );
    for (const status of [
      null,
      { enabled: false, unlocked: false, code: "ABCD2345" },
      { enabled: true, unlocked: true, code: "ABCD2345" },
    ]) {
      const plain = courseShareLink("https://mdl.example", "a", status);
      expect(plain).toEqual({ url: "https://mdl.example/courses/a", referral: false });
      expect(
        messageFor("whatsapp", plain.url, { kind: "course", title, referral: false }),
      ).not.toContain("unlock");
    }
  });

  it("claims completion only after finishing", () => {
    expect(messageFor("x", URL, { kind: "course", title, referral: false })).not.toMatch(
      /I finished|I earned/,
    );
    expect(messageFor("x", URL, { kind: "finished", title, referral: false })).toContain(
      "I finished",
    );
  });

  it.each(["course", "finished"] as const)("a %s message fits in an X post", (kind) => {
    const long = "A".repeat(80);
    expect(
      xLength(messageFor("x", URL, { kind, title: long, referral: true }), URL),
    ).toBeLessThanOrEqual(X_LIMIT);
  });

  it("fills in LinkedIn's certification form, encoded", () => {
    const url = new URL_(
      linkedInCertificationUrl({
        name: "Internet & Email",
        organisation: "Minds Digital Legacy (MDL)",
        issuedOn: "2026-03-09",
        url: "https://mdl.example/certificate/abc",
        id: "abc",
      }),
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: "CERTIFICATION_NAME",
      name: "Internet & Email",
      organizationName: "Minds Digital Legacy (MDL)",
      issueYear: "2026",
      issueMonth: "3",
      certUrl: "https://mdl.example/certificate/abc",
      certId: "abc",
    });
  });
});
