// @ts-check

/**
 * @file Contains a simple cloud function that can be used to check which PATs are no
 * longer working. It returns a list of valid PATs, expired PATs and PATs with errors.
 *
 * @description This function is currently rate limited to 1 request per 5 minutes.
 */

import { getGitHubPatKeys } from "../../src/common/github-pats.js";
import { request } from "../../src/common/http.js";
import { logger } from "../../src/common/log.js";
import { dateDiff } from "../../src/common/ops.js";
import { encodeHTML } from "../../src/common/html.js";
import { setJsonContentType } from "../../src/common/api-utils.js";

export const RATE_LIMIT_SECONDS = 60 * 5; // 1 request per 5 minutes

/**
 * Simple uptime check fetcher for the PATs.
 *
 * @param {Record<string, unknown>} variables Fetcher variables.
 * @param {string} token GitHub token.
 * @returns {Promise<import('../../src/common/http.js').GitHubResponse>} The response.
 */
const uptimeFetcher = (variables, token) => {
  return request(
    {
      query: `
        query {
          rateLimit {
            remaining
            resetAt
          },
        }`,
      variables,
    },
    {
      Authorization: `bearer ${token}`,
    },
  );
};

/**
 * Retrieves all PAT environment variable keys.
 *
 * @returns {string[]} Array of PAT environment variable names.
 */
const getAllPATs = () => getGitHubPatKeys();

/**
 * @typedef {(variables: Record<string, unknown>, token: string) => Promise<import('../../src/common/http.js').GitHubResponse>} Fetcher
 */

/**
 * @typedef {Record<string, any>} PATDetails
 * @property {string} status - The PAT status.
 * @property {number} [remaining] - Remaining API calls.
 * @property {string} [resetIn] - Time until rate limit reset.
 * @property {{ type: string, message: string }} [error] - Error details.
 */

/**
 * @typedef {Record<string, any>} PATInfo
 * @property {string[]} validPATs - List of valid PATs.
 * @property {string[]} expiredPATs - List of expired PATs.
 * @property {string[]} exhaustedPATs - List of rate-limited PATs.
 * @property {string[]} suspendedPATs - List of suspended PATs.
 * @property {string[]} errorPATs - List of PATs with errors.
 * @property {Record<string, PATDetails>} details - Detailed status of each PAT.
 */

/**
 * Check whether any of the PATs is expired.
 *
 * @param {Fetcher} fetcher The fetcher function.
 * @param {Record<string, unknown>} variables Fetcher variables.
 * @returns {Promise<PATInfo>} The response.
 */

/**
 * Records the status for a successful PAT GraphQL response.
 *
 * @param {Record<string, PATDetails>} details - Accumulated PAT details.
 * @param {string} pat - PAT environment variable name.
 * @param {{ data: { errors?: Array<{type: string, message: string}>, data?: { rateLimit?: { remaining: number, resetAt: string } } } }} response - GraphQL response.
 * @returns {void}
 */
const recordPatResponse = (details, pat, response) => {
  const errors = response.data.errors;
  const hasErrors = Boolean(errors);
  const errorType = errors?.[0]?.type;
  const isRateLimited =
    (hasErrors && errorType === "RATE_LIMITED") ||
    response.data.data?.rateLimit?.remaining === 0;

  if (hasErrors && errorType !== "RATE_LIMITED") {
    details[pat] = {
      status: "error",
      error: {
        type: errors[0].type,
        message: errors[0].message,
      },
    };
    return;
  }

  if (isRateLimited) {
    const now = new Date();
    const resetAt = new Date(response.data?.data?.rateLimit?.resetAt);
    details[pat] = {
      status: "exhausted",
      remaining: 0,
      resetIn: dateDiff(resetAt, now) + " minutes",
    };
    return;
  }

  details[pat] = {
    status: "valid",
    remaining: response.data.data.rateLimit.remaining,
  };
};

/**
 * Records known PAT authentication failures, or rethrows unknown errors.
 *
 * @param {Record<string, PATDetails>} details - Accumulated PAT details.
 * @param {string} pat - PAT environment variable name.
 * @param {any} err - Caught error.
 * @returns {void}
 */
const recordPatFailure = (details, pat, err) => {
  const errorMessage = err?.response?.data?.message?.toLowerCase();
  if (errorMessage === "bad credentials") {
    details[pat] = { status: "expired" };
    return;
  }
  if (errorMessage === "sorry. your account was suspended.") {
    details[pat] = { status: "suspended" };
    return;
  }
  throw err;
};

const getPATInfo = async (fetcher, variables) => {
  /** @type {Record<string, PATDetails>} */
  const details: Record<string, any> = {};
  const PATs = getAllPATs();

  for (const pat of PATs) {
    try {
      const token = process.env[pat];
      if (!token) {
        continue;
      }

      const response = await fetcher(variables, token);
      recordPatResponse(details, pat, response);
    } catch (err) {
      recordPatFailure(details, pat, err);
    }
  }

  /**
   * Filters PATs by status.
   * @param {string} status - The status to filter by.
   * @returns {string[]} PATs with the specified status.
   */
  const filterPATsByStatus = (status) => {
    return Object.keys(details).filter((pat) => details[pat].status === status);
  };

  // Sort details by key for consistent output
  const sortedDetails = Object.keys(details)
    .sort((a, b) => a.localeCompare(b))
    .reduce(
      (obj, key) => {
        obj[key] = details[key];
        return obj;
      },
      /** @type {Record<string, PATDetails>} */ {},
    );

  return {
    validPATs: filterPATsByStatus("valid"),
    expiredPATs: filterPATsByStatus("expired"),
    exhaustedPATs: filterPATsByStatus("exhausted"),
    suspendedPATs: filterPATsByStatus("suspended"),
    errorPATs: filterPATsByStatus("error"),
    details: sortedDetails,
  };
};

/**
 * Cloud function that returns information about the used PATs.
 *
 * @param {unknown} _req The request (unused).
 * @param {import('express').Response} res The response.
 * @returns {Promise<void>} The response.
 */
/**
 * Vercel/Express request handler.
 *
 * @param {any} req Request object.
 * @param {any} res Response object.
 * @returns {Promise<any>} Handler result.
 */
export default async function patInfoHandler(_req, res) {
  setJsonContentType(res);

  try {
    const PATsInfo = await getPATInfo(uptimeFetcher, {});
    if (PATsInfo) {
      res.setHeader(
        "Cache-Control",
        `max-age=0, s-maxage=${RATE_LIMIT_SECONDS}`,
      );
    }
    res.send(JSON.stringify(PATsInfo, null, 2));
  } catch (err) {
    logger.error(err);
    res.setHeader("Cache-Control", "no-store");
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    const safeMessage = encodeHTML(errorMessage);
    res.send("Something went wrong: " + safeMessage);
  }
}
