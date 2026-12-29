import { afterEach, describe, expect, it } from "vitest";
import { criteriaFrom, loadViews, saveView } from "./selection";

afterEach(() => localStorage.clear());

describe("saved views", () => {
  it("never stores the search text, and replaces a view of the same name", () => {
    const first = saveView([], "Mine", { reviewer: "me", q: "aline@example.rw" });
    saveView(first, "Mine", { reviewer: "none" });
    expect(loadViews()).toHaveLength(1);
    expect(JSON.stringify(loadViews())).not.toContain("aline");
    expect(loadViews()[0]?.filters["reviewer"]).toBe("none");
  });

  it("survives rubbish in storage", () => {
    localStorage.setItem("mdl.application-views", "{not json");
    expect(loadViews()).toEqual([]);
  });
});

describe("criteria", () => {
  it("keeps the id of an unchanged line and drops blanks and repeats", () => {
    const out = criteriaFrom("Skills\n\nSkills\nTeamwork", [{ id: "skills", label: "Skills" }]);
    expect(out.map((c) => c.label)).toEqual(["Skills", "Teamwork"]);
    expect(out[0]?.id).toBe("skills");
    expect(out[1]?.id).toMatch(/^[a-z0-9_]{1,30}$/);
  });
});
