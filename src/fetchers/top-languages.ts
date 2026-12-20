// @ts-check

interface LanguageEdge {
  size: number;
  node: { name: string; color: string | null };
}

interface RepoNode {
  name: string;
  size: number;
  languages: { edges: LanguageEdge[] };
}

interface LangEntry {
  name: string;
  color: string | null;
  size: number;
  count: number;
}

import { retryer } from "../common/retryer.js";
import { logger } from "../common/log.js";
import { excludeRepositories } from "../common/envs.js";
import { CustomError, MissingParamError } from "../common/error.js";
import { throwIfGraphQLErrors } from "../common/graphql.js";
import { request } from "../common/http.js";

/**
 * Top languages fetcher object.
 *
 * @param variables Fetcher variables.
 * @param {string} token GitHub token.
 * @returns {Promise<import('../common/http.js').GitHubResponse>} Languages fetcher response.
 */
type TopLanguagesPayload = {
  user: { repositories: { nodes: RepoNode[] } } | null;
};

const fetcher = (variables: Record<string, unknown>, token: string) => {
  return request<TopLanguagesPayload>(
    {
      query: `
      query userInfo($login: String!) {
        user(login: $login) {
          # fetch only owner repos & not forks
          repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
            nodes {
              name
              languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
                edges {
                  size
                  node {
                    color
                    name
                  }
                }
              }
            }
          }
        }
      }
      `,
      variables,
    },
    {
      Authorization: `token ${token}`,
    },
  );
};

/**
 * @typedef {import("./types").TopLangData} TopLangData Top languages data.
 */

/**
 * Fetch top languages for a given username.
 *
 * @param {string} username GitHub username.
 * @param {string[]} exclude_repo List of repositories to exclude.
 * @param {number} size_weight Weightage to be given to size.
 * @param {number} count_weight Weightage to be given to count.
 * @returns {Promise<TopLangData>} Top languages data.
 */
const fetchTopLanguages = async (
  username: string,
  exclude_repo: string[] = [],
  size_weight = 1,
  count_weight = 0,
) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  const res = await retryer(fetcher, { login: username });

  // Check if response has expected structure
  if (!res?.data) {
    logger.error("Invalid response structure:", res);
    throw new CustomError(
      "Invalid response from GitHub API.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  throwIfGraphQLErrors(
    res,
    "Something went wrong while trying to retrieve the language data using the GraphQL API.",
  );

  // Check if user data exists
  if (!res.data?.data?.user) {
    logger.error("Missing user data in response:", res.data);
    throw new CustomError(
      "Could not fetch user data from GitHub API. The user might not exist or the API token might be invalid.",
      CustomError.USER_NOT_FOUND,
    );
  }

  // Check if repositories data exists
  if (!res.data.data.user.repositories?.nodes) {
    logger.error("Missing repositories data in response:", res.data.data.user);
    throw new CustomError(
      "Could not fetch repositories data from GitHub API.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  const repoNodes: RepoNode[] = res.data.data.user.repositories.nodes;
  /** @type {Record<string, boolean>} */
  const repoToHide: Record<string, boolean> = {};
  const allExcludedRepos = [...exclude_repo, ...excludeRepositories];

  // populate repoToHide map for quick lookup
  // while filtering out
  if (allExcludedRepos) {
    allExcludedRepos.forEach((repoName) => {
      repoToHide[repoName] = true;
    });
  }

  // filter out repositories to be hidden
  const visibleNodes = repoNodes
    .sort((a: RepoNode, b: RepoNode) => b.size - a.size)
    .filter((name: RepoNode) => !repoToHide[name.name]);

  let repoCount = 0;

  const langMap = visibleNodes
    .filter((node: RepoNode) => node.languages.edges.length > 0)
    // flatten the list of language nodes
    .reduce(
      (acc: LanguageEdge[], curr: RepoNode) => curr.languages.edges.concat(acc),
      [] as LanguageEdge[],
    )
    .reduce(
      (acc: Record<string, LangEntry>, prev: LanguageEdge) => {
        // get the size of the language (bytes)
        let langSize = prev.size;

        // if we already have the language in the accumulator
        // & the current language name is same as previous name
        // add the size to the language size and increase repoCount.
        if (
          acc[prev.node.name] &&
          prev.node.name === acc[prev.node.name].name
        ) {
          langSize = prev.size + acc[prev.node.name].size;
          repoCount += 1;
        } else {
          // reset repoCount to 1
          // language must exist in at least one repo to be detected
          repoCount = 1;
        }
        return {
          ...acc,
          [prev.node.name]: {
            name: prev.node.name,
            color: prev.node.color,
            size: langSize,
            count: repoCount,
          },
        };
      },
      {} as Record<string, LangEntry>,
    );

  Object.keys(langMap).forEach((name) => {
    // comparison index calculation
    langMap[name].size =
      langMap[name].size ** size_weight * langMap[name].count ** count_weight;
  });

  const topLangs = Object.keys(langMap)
    .sort((a: string, b: string) => langMap[b].size - langMap[a].size)
    .reduce(
      (result: Record<string, LangEntry>, key) => {
        result[key] = langMap[key];
        return result;
      },
      {} as Record<string, LangEntry>,
    );

  return topLangs;
};

export { fetchTopLanguages };
export default fetchTopLanguages;
