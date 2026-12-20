import type { RepositoryData, StatsData } from "../fetchers/types.js";
type RankIcon = "default" | "github" | "percentile";

export type CommonOptions = {
  title_color: string;
  icon_color: string;
  text_color: string;
  bg_color: string;
  theme: string;
  border_radius: number | string;
  border_color: string;
  locale: string;
  hide_border: boolean;
};

export type StatCardOptions = CommonOptions & {
  hide: string[];
  show_icons: boolean;
  hide_title: boolean;
  card_width: number;
  hide_rank: boolean;
  include_all_commits: boolean;
  commits_year: number;
  line_height: number | string;
  custom_title: string;
  disable_animations: boolean;
  number_format: string;
  number_precision: number;
  ring_color: string;
  text_bold: boolean;
  rank_icon: RankIcon | (string & {}); // unknown values fall back to the default icon
  show: string[];
};

export type RepoCardOptions = CommonOptions & {
  show_owner: boolean;
  description_lines_count: number | string;
};

export type TopLangOptions = CommonOptions & {
  hide_title: boolean;
  card_width: number;
  hide: string[];
  layout: "compact" | "normal" | "donut" | "donut-vertical" | "pie";
  custom_title: string;
  langs_count: number | string;
  disable_animations: boolean;
  hide_progress: boolean;
  stats_format: "percentages" | "bytes";
};

export type WakaTimeOptions = CommonOptions & {
  hide_title: boolean;
  hide: string[];
  card_width: number;
  line_height: string;
  hide_progress: boolean;
  custom_title: string;
  layout: "compact" | "normal";
  langs_count: number | string;
  display_format: "time" | "percent";
  disable_animations: boolean;
};

export type GistCardOptions = CommonOptions & {
  show_owner: boolean;
};

export type StreakStats = { total: number; current: number; longest: number };

export type StreakCardOptions = CommonOptions & {
  hide_title: boolean;
  custom_title: string;
  hide_total: boolean;
  hide_current: boolean;
  hide_longest: boolean;
  mode: "daily" | "weekly";
  card_width: number | string;
};

export type SparklineCardOptions = CommonOptions & {
  days: number | string;
  card_width: number | string;
  card_height: number | string;
  custom_title: string;
  hide_title: boolean;
  disable_animations: boolean;
};

/** Fields the stats card reads. The optional ones render only when `show` asks for them. */
export type StatsInput = Pick<
  StatsData,
  | "name"
  | "rank"
  | "totalPRs"
  | "totalCommits"
  | "totalIssues"
  | "totalStars"
  | "contributedTo"
> &
  Partial<
    Pick<
      StatsData,
      | "totalPRsMerged"
      | "mergedPRsPercentage"
      | "totalReviews"
      | "totalDiscussionsStarted"
      | "totalDiscussionsAnswered"
    >
  >;

/** Fields the repo card reads. Missing description, language, and badge flags fall back to defaults. */
export type RepoCardInput = Pick<
  RepositoryData,
  "name" | "nameWithOwner" | "starCount" | "forkCount"
> &
  Partial<
    Pick<
      RepositoryData,
      "description" | "primaryLanguage" | "isArchived" | "isTemplate"
    >
  >;
