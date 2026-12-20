import { describe, expect, it } from "vitest";
import { renderGistCard } from "../src/cards/gist.js";
import { renderHeatmapCard } from "../src/cards/heatmap.js";
import { renderRepoCard } from "../src/cards/repo.js";
import { renderSparklineCard } from "../src/cards/sparkline.js";
import { renderStatsCard } from "../src/cards/stats.js";
import { renderStreakCard } from "../src/cards/streak.js";
import { renderTopLanguages } from "../src/cards/top-languages.js";
import { renderWakatimeCard } from "../src/cards/wakatime.js";
import { wakaTimeData } from "./fixtures/wakatime-data.js";

// Unescaped, this would become an <img> and a <script> element, or break the XML.
const P = `"'><img src=x onerror=alert(1)></text></style><script>alert(1)</script>&`;

/** Parses the SVG as XML and counts parse errors and executable elements or on* attributes. */
const findInjections = (svg: string) => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const dangerous = [...doc.querySelectorAll("*")].filter(
    (el) =>
      ["img", "script", "iframe"].includes(el.localName) ||
      [...el.attributes].some((a) => a.name.toLowerCase().startsWith("on")),
  );
  return {
    parseErrors: doc.getElementsByTagName("parsererror").length,
    dangerous: dangerous.length,
  };
};

describe("card renderers escape user-supplied strings", () => {
  const cases: [string, () => string][] = [
    [
      "stats",
      () =>
        renderStatsCard(
          {
            name: P,
            totalStars: 1,
            totalCommits: 1,
            totalIssues: 1,
            totalPRs: 1,
            contributedTo: 1,
            rank: { level: "A+", percentile: 10 },
          } as never,
          { custom_title: P, title_color: P } as never,
        ),
    ],
    [
      "repo",
      () =>
        renderRepoCard(
          {
            name: P,
            nameWithOwner: `o/${P}`,
            description: P,
            primaryLanguage: { name: P, color: P },
            starCount: 1,
            forkCount: 1,
            isArchived: false,
            isTemplate: false,
          } as never,
          { show_owner: true, title_color: P } as never,
        ),
    ],
    [
      "gist",
      () =>
        renderGistCard(
          {
            name: P,
            nameWithOwner: `o/${P}`,
            description: P,
            language: P,
            starsCount: 1,
            forksCount: 1,
          } as never,
          { show_owner: true } as never,
        ),
    ],
    [
      "streak",
      () =>
        renderStreakCard({ total: 1, current: 1, longest: 1 }, {
          custom_title: P,
        } as never),
    ],
    [
      "heatmap",
      () =>
        renderHeatmapCard(
          { calendar: { weeks: [] } } as never,
          { custom_title: P } as never,
        ),
    ],
    [
      "sparkline",
      () =>
        renderSparklineCard(
          {
            name: P,
            totalCommits: 5,
            days: [
              { date: "2026-08-05", count: 2 },
              { date: "2026-08-06", count: 3 },
            ],
          } as never,
          { custom_title: P } as never,
        ),
    ],
    ...["normal", "compact", "donut", "donut-vertical", "pie"].map(
      (layout): [string, () => string] => [
        `top-languages:${layout}`,
        () =>
          renderTopLanguages(
            { [P]: { name: P, color: P, size: 200 } } as never,
            { layout } as never,
          ),
      ],
    ),
    ...["default", "compact"].map((layout): [string, () => string] => [
      `wakatime:${layout}`,
      () => {
        const data = structuredClone(wakaTimeData.data);
        data.languages = data.languages.map((l) => ({
          ...l,
          name: P,
          text: P,
        }));
        return renderWakatimeCard(data, { layout } as never);
      },
    ]),
  ];

  it.each(cases)("%s keeps user strings as text", (_name, render) => {
    expect(findInjections(render())).toEqual({ parseErrors: 0, dangerous: 0 });
  });
});
