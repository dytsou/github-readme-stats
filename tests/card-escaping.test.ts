import { describe, expect, it } from "vitest";
import { renderGistCard } from "../src/cards/gist.js";
import { renderHeatmapCard } from "../src/cards/heatmap.js";
import { renderRepoCard } from "../src/cards/repo.js";
import { renderSparklineCard } from "../src/cards/sparkline.js";
import { renderStatsCard } from "../src/cards/stats.js";
import { renderStreakCard } from "../src/cards/streak.js";
import { renderTopLanguages } from "../src/cards/top-languages.js";
import { renderWakatimeCard } from "../src/cards/wakatime.js";
import { renderError } from "../src/common/render.js";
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

/** Replaces every string leaf with the payload and keeps the object shape. */
const withPayload = (value: unknown): unknown => {
  if (typeof value === "string") {
    return P;
  }
  if (Array.isArray(value)) {
    return value.map(withPayload);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, withPayload(child)]),
    );
  }
  return value;
};

type Case = {
  name: string;
  data: unknown;
  options: Record<string, unknown>;
  render: (data: unknown, options: Record<string, unknown>) => string;
};

const COLORS = {
  title_color: "fff",
  text_color: "fff",
  bg_color: "fff",
  border_color: "fff",
  border_radius: 4,
  theme: "default",
};

const cases: Case[] = [
  {
    name: "stats",
    data: {
      name: "n",
      totalStars: 1,
      totalCommits: 1,
      totalIssues: 1,
      totalPRs: 1,
      totalPRsMerged: 1,
      mergedPRsPercentage: 1,
      totalReviews: 1,
      totalDiscussionsStarted: 1,
      totalDiscussionsAnswered: 1,
      contributedTo: 1,
      rank: { level: "A+", percentile: 10 },
    },
    options: {
      ...COLORS,
      ring_color: "fff",
      icon_color: "fff",
      show_icons: true,
      hide_title: false,
      hide_border: false,
      card_width: 400,
      hide_rank: false,
      hide: [],
      show: [],
      include_all_commits: true,
      commits_year: 2024,
      line_height: 25,
      text_bold: true,
      custom_title: "t",
      number_format: "short",
      number_precision: 2,
      locale: "en",
      disable_animations: false,
      rank_icon: "default",
    },
    render: (d, o) => renderStatsCard(d as never, o as never),
  },
  {
    name: "repo",
    data: {
      name: "n",
      nameWithOwner: "o/n",
      description: "d",
      primaryLanguage: { name: "TypeScript", color: "#3178c6" },
      starCount: 1,
      forkCount: 1,
      isArchived: false,
      isTemplate: false,
    },
    options: {
      ...COLORS,
      icon_color: "fff",
      hide_border: false,
      show_owner: false,
      locale: "en",
      description_lines_count: 2,
    },
    render: (d, o) => renderRepoCard(d as never, o as never),
  },
  {
    name: "gist",
    data: {
      name: "n",
      nameWithOwner: "o/n",
      description: "d",
      language: "Python",
      starsCount: 1,
      forksCount: 1,
    },
    options: {
      ...COLORS,
      icon_color: "fff",
      show_owner: false,
      hide_border: false,
    },
    render: (d, o) => renderGistCard(d as never, o as never),
  },
  {
    name: "streak",
    data: { total: 1, current: 1, longest: 1 },
    options: {
      ...COLORS,
      hide_border: false,
      hide_title: false,
      custom_title: "t",
      locale: "en",
      hide_total: false,
      hide_current: false,
      hide_longest: false,
      mode: "daily",
      card_width: 300,
    },
    render: (d, o) => renderStreakCard(d as never, o as never),
  },
  {
    name: "heatmap",
    data: {
      calendar: {
        weeks: [
          { contributionDays: [{ contributionCount: 5, date: "2026-01-01" }] },
        ],
      },
    },
    options: {
      ...COLORS,
      hide_border: false,
      hide_title: false,
      custom_title: "t",
      heatmap_colors: ["#9be9a8", "#40c463", "#30a14e", "#216e39", "#0e4429"],
    },
    render: (d, o) => renderHeatmapCard(d as never, o as never),
  },
  {
    name: "sparkline",
    data: {
      name: "n",
      totalCommits: 5,
      days: [
        { date: "2026-08-05", count: 2 },
        { date: "2026-08-06", count: 3 },
      ],
    },
    options: {
      ...COLORS,
      days: 30,
      card_width: 400,
      card_height: 150,
      custom_title: "t",
      hide_title: false,
      hide_border: false,
      disable_animations: false,
    },
    render: (d, o) => renderSparklineCard(d as never, o as never),
  },
  {
    name: "error",
    data: { message: "m", secondaryMessage: "s" },
    options: { ...COLORS, show_repo_link: true },
    render: (d, o) =>
      renderError({ ...(d as object), renderOptions: o } as never),
  },
  ...["normal", "compact", "donut", "donut-vertical", "pie"].map(
    (layout): Case => ({
      name: `top-languages:${layout}`,
      data: {
        Python: { name: "Python", color: "#3572A5", size: 200 },
        Go: { name: "Go", color: "#00ADD8", size: 100 },
      },
      options: {
        ...COLORS,
        hide_title: false,
        hide_border: false,
        card_width: 400,
        hide: [],
        hide_progress: false,
        layout,
        custom_title: "t",
        locale: "en",
        langs_count: 5,
        disable_animations: false,
        stats_format: "percentages",
      },
      render: (d, o) => renderTopLanguages(d as never, o as never),
    }),
  ),
  ...["default", "compact"].map((layout): Case => ({
    name: `wakatime:${layout}`,
    data: wakaTimeData.data,
    options: {
      ...COLORS,
      icon_color: "fff",
      layout,
      langs_count: 3,
      display_format: "time",
      card_width: 400,
      hide: [],
      hide_title: false,
      hide_border: false,
      hide_progress: false,
      custom_title: "t",
      locale: "en",
      line_height: 25,
      disable_animations: false,
    },
    render: (d, o) => renderWakatimeCard(d as never, o as never),
  })),
  // Empty states take different render paths: no languages, no days, no weeks.
  ...["normal", "compact", "donut", "donut-vertical", "pie"].map(
    (layout): Case => ({
      name: `top-languages:${layout}:empty`,
      data: {},
      options: {
        ...COLORS,
        hide_title: false,
        hide_border: false,
        card_width: 400,
        hide: [],
        hide_progress: false,
        layout,
        custom_title: "t",
        locale: "en",
        langs_count: 5,
        disable_animations: false,
        stats_format: "percentages",
      },
      render: (d, o) => renderTopLanguages(d as never, o as never),
    }),
  ),
  ...["default", "compact"].map((layout): Case => ({
    name: `wakatime:${layout}:empty`,
    data: {},
    options: {
      ...COLORS,
      icon_color: "fff",
      layout,
      langs_count: 3,
      display_format: "time",
      card_width: 400,
      hide: [],
      hide_title: false,
      hide_border: false,
      hide_progress: false,
      custom_title: "t",
      locale: "en",
      line_height: 25,
      disable_animations: false,
    },
    render: (d, o) => renderWakatimeCard(d as never, o as never),
  })),
  {
    name: "sparkline:empty",
    data: { name: "n", totalCommits: 0, days: [] },
    options: {
      ...COLORS,
      days: 30,
      card_width: 400,
      card_height: 150,
      custom_title: "t",
      hide_title: false,
      hide_border: false,
      disable_animations: false,
    },
    render: (d, o) => renderSparklineCard(d as never, o as never),
  },
  {
    name: "heatmap:empty",
    data: { calendar: { weeks: [] } },
    options: {
      ...COLORS,
      hide_border: false,
      hide_title: false,
      custom_title: "t",
      heatmap_colors: ["#9be9a8", "#40c463", "#30a14e", "#216e39", "#0e4429"],
    },
    render: (d, o) => renderHeatmapCard(d as never, o as never),
  },
];

type Path = (string | number)[];

/** Paths to every scalar leaf of the data object. */
const leafPaths = (value: unknown, path: Path = []): Path[] =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) =>
        leafPaths(child, [...path, Array.isArray(value) ? Number(key) : key]),
      )
    : [path];

/** Copy of the data with only the leaf at `path` set to the payload. */
const setLeaf = (data: unknown, path: Path) => {
  const copy = structuredClone(data) as Record<string | number, unknown>;
  let node = copy;
  for (const key of path.slice(0, -1)) {
    node = node[key] as Record<string | number, unknown>;
  }
  node[path[path.length - 1]] = P;
  return copy;
};

// One row per data leaf and per option, so a failure names the exact field.
const matrix = cases.flatMap((c) => [
  [
    `${c.name}: every data string`,
    () => c.render(withPayload(c.data), c.options),
  ] as const,
  ...leafPaths(c.data).map(
    (path) =>
      [
        `${c.name}: data ${path.join(".")}`,
        () => c.render(setLeaf(c.data, path), c.options),
      ] as const,
  ),
  ...Object.keys(c.options).map(
    (key) =>
      [
        `${c.name}: option ${key}`,
        () => c.render(c.data, { ...c.options, [key]: P }),
      ] as const,
  ),
  // Gradients: the first entry is the angle, the rest are stop colors.
  ...[
    [P, "ff0000"],
    ["45", P],
  ].map(
    (bg) =>
      [
        `${c.name}: gradient bg_color ${bg.join("|").slice(0, 8)}`,
        () => c.render(c.data, { ...c.options, bg_color: bg }),
      ] as const,
  ),
]);

describe("card renderers never turn user input into markup", () => {
  it.each(matrix)("%s", (_name, run) => {
    let svg: string;
    try {
      svg = run();
    } catch {
      // A crash on a wrong-typed value is not markup injection.
      return;
    }
    expect(findInjections(svg)).toEqual({ parseErrors: 0, dangerous: 0 });
  });
});
