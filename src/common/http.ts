import type { ResponseHeaders } from "./http-types.js";
import { request as octokitRequest } from "@octokit/request";

// Cloudflare Workers supports `no-store` and `no-cache`, but rejects the
// default Fetch cache mode when a subrequest is made.
const cloudflareFetchOptions: RequestInit = { cache: "no-store" };

export interface GraphQLErrorItem {
  message: string;
  type?: string;
}

/** A GraphQL response body: `data` holds the caller's payload, `errors` any failures. */
export interface GraphQLBody<T> {
  data?: T;
  errors?: GraphQLErrorItem[];
}

/** Response from GitHub. `T` is the body shape, which each caller names. */
export interface GitHubResponse<T = unknown> {
  status: number;
  url?: string;
  headers: ResponseHeaders;
  data: T;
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
 * Send a GraphQL request to the GitHub API.
 *
 * The response body is GitHub's GraphQL result. GitHub's schema defines its
 * shape, so each caller names the payload type `T` and the cast happens here,
 * once, at this boundary.
 *
 * @param data GraphQL body (`query`, `variables`).
 * @param headers Request headers.
 * @returns Request response with the GraphQL body typed as `T`.
 */
const request = <T = unknown>(
  data: Record<string, unknown>,
  headers: Record<string, string>,
): Promise<GitHubResponse<GraphQLBody<T>>> =>
  githubRequest("POST /graphql", { ...data, headers }) as Promise<
    GitHubResponse<GraphQLBody<T>>
  >;

export { cloudflareFetchOptions, githubRequest, request };

/**
 * Send a REST request to the GitHub API. Same boundary as `request`: the caller
 * names the response body type `T`, and the cast happens once, here.
 *
 * @param route Octokit route, such as "GET /search/commits".
 * @param parameters Route parameters, including `headers`.
 * @returns Response with the body typed as `T`.
 */
const githubRest = <T>(
  route: string,
  parameters: Record<string, unknown>,
): Promise<GitHubResponse<T>> =>
  githubRequest(route, parameters) as Promise<GitHubResponse<T>>;

export { githubRest };
