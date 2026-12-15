import { describe, expect, it } from "vitest";
import { Route } from "../routes/internships.$slug";

type Head = (input: unknown) => { meta: Record<string, string>[] };
const head = Route.options.head as unknown as Head;

const headFor = (title: string, closesAt?: string) =>
  head({
    params: { slug: "a" },
    loaderData: {
      posting: {
        state: "ok",
        data: { posting: { title, summary: "S", closesAt, mode: "onsite", location: "Kigali" } },
      },
    },
  }).meta;

const robots = (meta: Record<string, string>[]) => meta.find((m) => m["name"] === "robots");

describe("internship page head", () => {
  it("gives each posting its own title and lists the open ones", () => {
    expect(headFor("Web intern")).toContainEqual({ title: "Web intern | Internship | MDL" });
    expect(headFor("Data intern")).toContainEqual({ title: "Data intern | Internship | MDL" });
    expect(robots(headFor("Web intern"))).toBeUndefined();
  });

  it("keeps a closed posting and an unknown one out of search results", () => {
    expect(robots(headFor("Old", "2020-01-01T00:00:00.000Z"))?.["content"]).toBe("noindex, follow");
    expect(robots(head({ params: { slug: "a" } }).meta)?.["content"]).toBe("noindex, follow");
  });
});
