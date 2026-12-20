import type { GitHubResponse, GraphQLErrorItem } from "./http.js";
// @ts-check

import { CustomError } from "./error.js";
import { getGitHubPatKeys, getGitHubPatToken } from "./github-pats.js";
import { logger } from "./log.js";

// Script variables.

// Resolve at request time so Cloudflare Workers env is populated first.
const getRetries = () =>
  process.env.NODE_ENV === "test" ? 7 : getGitHubPatKeys().length;

// Exported for tests (NODE_ENV=test → stable value of 7 at import time).
const RETRIES = getRetries();

/**
 * @typedef {import("./http.js").GitHubResponse} GitHubResponse GitHub response.
 */

/**
 * Try to execute the fetcher function until it succeeds or the max number of retries is reached.
 *
 * @param {FetcherFunction} fetcher The fetcher function.
 * @param variables Object with arguments to pass to the fetcher function.
 * @param {number} retries How many times to retry.
 * @returns {Promise<GitHubResponse>} The response from the fetcher function.
 */
const retryer = async <T = unknown>(
  fetcher: (
    variables: Record<string, unknown>,
    token: string,
    retries?: number,
  ) => Promise<GitHubResponse<T>>,
  variables: Record<string, unknown>,
  retries = 0,
): Promise<GitHubResponse<T>> => {
  const maxRetries = getRetries();

  if (!maxRetries) {
    throw new CustomError("No GitHub API tokens found", CustomError.NO_TOKENS);
  }

  if (retries > maxRetries) {
    throw new CustomError(
      "Downtime due to GitHub API rate limiting",
      CustomError.MAX_RETRY,
    );
  }

  try {
    // try to fetch with the first token since RETRIES is 0 index i'm adding +1
    const response = await fetcher(
      variables,
      // @ts-ignore
      getGitHubPatToken(retries),
      // used in tests for faking rate limit
      retries,
    );

    // react on both type and message-based rate-limit signals.
    // https://github.com/anuraghazra/github-readme-stats/issues/4425
    // REST bodies have no `errors` field, so this reads undefined for them.
    const errors = (
      response?.data as { errors?: GraphQLErrorItem[] } | undefined
    )?.errors;
    const errorType = errors?.[0]?.type;
    const errorMsg = errors?.[0]?.message || "";
    const isRateLimited =
      (errors && errorType === "RATE_LIMITED") || /rate limit/i.test(errorMsg);

    // if rate limit is hit increase the RETRIES and recursively call the retryer
    // with username, and current RETRIES
    if (isRateLimited) {
      logger.log(`${getGitHubPatKeys()[retries]} Failed`);
      retries++;
      // directly return from the function
      return retryer(fetcher, variables, retries);
    }

    // finally return the response
    return response;
  } catch (err) {
    const e = err;

    // network/unexpected error → let caller treat as failure
    if (!e?.response) {
      throw e;
    }

    // prettier-ignore
    // also checking for bad credentials if any tokens gets invalidated
    const isBadCredential =
      e?.response?.data?.message === "Bad credentials";
    const isAccountSuspended =
      e?.response?.data?.message === "Sorry. Your account was suspended.";

    if (isBadCredential || isAccountSuspended) {
      logger.log(`${getGitHubPatKeys()[retries]} Failed`);
      retries++;
      // directly return from the function
      return retryer(fetcher, variables, retries);
    }

    // HTTP error with a response → return it for caller-side handling
    return e.response;
  }
};

export { retryer, RETRIES };
export default retryer;
