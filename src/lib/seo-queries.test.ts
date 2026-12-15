import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { analyse, parseQueries, splitCsvLine } from "../../scripts/seo-queries.mjs";

const CSV = `Top queries,Clicks,Impressions,CTR,Position
"learn computers, free",0,120,0%,11.2
how to write an email,3,80,3.7%,4.1
spreadsheet formulas,0,5,0%,14
web basics,1,40,2.5%,19.5
`;

describe("Search Console queries script", () => {
  it("reads quoted commas", () => {
    expect(splitCsvLine('"a, b",1')).toEqual(["a, b", "1"]);
  });
  it("parses an export and finds the queries worth acting on", () => {
    const rows = parseQueries(CSV);
    expect(rows).toHaveLength(4);
    const r = analyse(rows);
    expect(r.almost.map((x: { query: string }) => x.query)).toEqual([
      "learn computers, free",
      "web basics",
    ]);
    expect(r.unclicked.map((x: { query: string }) => x.query)).toEqual(["learn computers, free"]);
  });
  it("refuses a file that is not a Queries export", () => {
    expect(() => parseQueries("a,b\n1,2")).toThrow();
  });
});
