// Consumer fixture: type-checked against the packed package by scripts/check-consumer-types.ts.
import {
  I18n,
  measureText,
  renderRepoCard,
  renderStatsCard,
  renderTopLanguages,
  renderWakatimeCard,
  retryer,
  type RepoCardInput,
  type StatsInput,
} from "@dytsou/github-readme-stats";
import worker from "@dytsou/github-readme-stats/worker";

const stats: StatsInput = {
  name: "Anurag Hazra",
  rank: { level: "A+", percentile: 40 },
  totalPRs: 400,
  totalCommits: 200,
  totalIssues: 300,
  totalStars: 100,
  contributedTo: 500,
};
const statsSvg: string = renderStatsCard(stats, {
  theme: "dark",
  show_icons: true,
  hide: ["issues"],
});

const repo: RepoCardInput = {
  name: "github-readme-stats",
  nameWithOwner: "anuraghazra/github-readme-stats",
  starCount: 1200,
  forkCount: 300,
};
const repoSvg: string = renderRepoCard(repo);

const langsSvg: string = renderTopLanguages(
  { JavaScript: { name: "JavaScript", color: "#f1e05a", size: 900 } },
  { layout: "compact" },
);
const wakaSvg: string = renderWakatimeCard({}, { layout: "compact" });
const width: number = measureText("abc", 12);
const i18n = new I18n({ locale: "en", translations: {} });
const fetcher: unknown = retryer;
const handler: { fetch: unknown } = worker;

console.log(
  statsSvg,
  repoSvg,
  langsSvg,
  wakaSvg,
  width,
  i18n,
  fetcher,
  handler,
);

// Negative cases: each call must be rejected by the published types.
// @ts-expect-error name and rank are required
renderStatsCard({ name: "only a name" });
// @ts-expect-error nameWithOwner, starCount, and forkCount are required
renderRepoCard({ name: "only a name" });
// @ts-expect-error show_icons must be a boolean
renderStatsCard(stats, { show_icons: "yes" });
// @ts-expect-error layout is a closed union
renderTopLanguages({}, { layout: "grid" });
// @ts-expect-error str must be a string
measureText(1, 12);
// @ts-expect-error the worker context argument is required
worker.fetch(new Request("https://example.com/"), {});
