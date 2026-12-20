import type { GitHubResponse, GraphQLBody } from "./http.js";
// @ts-check

/**
 * Shared GraphQL response error handling for GitHub fetchers.
 */

import { CustomError } from "./error.js";
import { wrapTextMultiline } from "./fmt.js";
import { logger } from "./log.js";

/**
 * Throw a CustomError when a GitHub GraphQL response contains errors.
 *
 * @param {GitHubResponse} res GitHub response with `data.errors`.
 * @param {string} fallbackMessage Message used when no GraphQL error message exists.
 * @returns {void}
 */
const throwIfGraphQLErrors = (
  res: GitHubResponse<GraphQLBody<unknown>> | null | undefined,
  fallbackMessage?: string,
) => {
  if (!res?.data?.errors?.length) {
    return;
  }

  logger.error(res.data.errors);
  if (res.data.errors[0].type === "NOT_FOUND") {
    throw new CustomError(
      res.data.errors[0].message || "Could not fetch user.",
      CustomError.USER_NOT_FOUND,
    );
  }
  if (res.data.errors[0].message) {
    throw new CustomError(
      wrapTextMultiline(res.data.errors[0].message, 90, 1)[0],
      CustomError.GRAPHQL_ERROR,
    );
  }
  throw new CustomError(fallbackMessage, CustomError.GRAPHQL_ERROR);
};

export { throwIfGraphQLErrors };
