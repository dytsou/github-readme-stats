import { request as octokitRequest } from "@octokit/request";

// Cloudflare Workers supports `no-store` and `no-cache`, but rejects the
// default Fetch cache mode when a subrequest is made.
const cloudflareFetchOptions: RequestInit = { cache: "no-store" };

export interface GitHubResponse {
  status: number;
  url?: string;
  // Not set by Octokit; read only by the error-type fallback in graphql.ts.
  statusText?: string;
  headers: Record<string, string | number | string[] | undefined>;
  // biome-ignore lint/suspicious/noExplicitAny: GraphQL payload shape is modeled per fetcher; tightening it is the next step.
  data: any;
}

export type GithubRequestFn = (
  route: string,
  parameters?: Record<string, unknown>,
) => Promise<GitHubResponse>;

// Fetch with the Workers-safe cache mode. Octokit calls this for every request.
const cloudflareFetch = (
  url: string,
  options: RequestInit = {},
): Promise<Response> => fetch(url, { ...options, ...cloudflareFetchOptions });

// Official GitHub SDK. Throws on HTTP status >= 400 with `error.response` set,
// which is the shape retryer already inspects.
const githubRequest = octokitRequest.defaults({
  headers: { "user-agent": "github-readme-stats" },
  request: { fetch: cloudflareFetch },
}) as unknown as GithubRequestFn;

/**
 * Send GraphQL request to GitHub API.
 *
 * @param data GraphQL body (`query`, `variables`).
 * @param headers Request headers.
 * @returns Request response.
 */
const request = (
  data: Record<string, unknown>,
  headers: Record<string, string>,
): Promise<GitHubResponse> =>
  githubRequest("POST /graphql", { ...data, headers });

export { cloudflareFetchOptions, githubRequest, request };
