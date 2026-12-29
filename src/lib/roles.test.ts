import { describe, expect, it } from "vitest";
import { consoleLabel } from "./roles";

describe("console link (Sprint 17, N2)", () => {
  it("offers the console to every staff role, including instructors", () => {
    for (const role of ["admin", "editor", "support"])
      expect(consoleLabel(["learner", role])).toBe("Admin console");
    expect(consoleLabel(["learner", "instructor"])).toBe("Teaching console");
    expect(consoleLabel(["instructor", "admin"])).toBe("Admin console");
  });

  it("offers nothing to learners and supervisors", () => {
    expect(consoleLabel(["learner"])).toBeNull();
    expect(consoleLabel(["supervisor"])).toBeNull();
  });
});
