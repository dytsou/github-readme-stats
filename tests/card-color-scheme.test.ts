import { describe, expect, it } from "vitest";
import { Card } from "../src/common/Card.js";
import { getCardColors } from "../src/common/color.js";
import { renderStatsCard } from "../src/cards/stats.js";

const stats = {
  name: "Test",
  totalStars: 1,
  totalCommits: 2,
  totalIssues: 3,
  totalPRs: 4,
  contributedTo: 5,
  rank: { level: "A+", percentile: 10 },
};

describe("card color scheme", () => {
  it("adds a dark palette only when no theme and no color is given", () => {
    expect(getCardColors({}).darkColors).toMatchObject({
      titleColor: "#fff",
      textColor: "#9f9f9f",
      bgColor: "#151515",
      borderColor: "#30363d",
    });
    expect(getCardColors({ theme: "default" }).darkColors).toBeUndefined();
    expect(getCardColors({ title_color: "f00" }).darkColors).toBeUndefined();
  });

  it("writes the dark palette into a prefers-color-scheme media query", () => {
    const card = new Card({ colors: getCardColors({}) });
    const html = card.render("");
    expect(html).toContain(
      "@media (prefers-color-scheme: dark) { :root { --card-title: #fff;",
    );
    expect(html).toContain("--card-bg: #fffefe;");
  });

  it("keeps a fixed palette when a theme is given", () => {
    const html = renderStatsCard(stats, { theme: "default" });
    expect(html).not.toContain("prefers-color-scheme");
  });

  it("renders the stats card with the dark palette in the default mode", () => {
    const html = renderStatsCard(stats, {});
    expect(html).toContain("@media (prefers-color-scheme: dark)");
    expect(html).toContain("--card-text: #9f9f9f;");
  });
});
