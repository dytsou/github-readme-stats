import type { WakaTimeData } from "./types.js";
// @ts-check

import axios from "axios";
import { CustomError, MissingParamError } from "../common/error.js";
import { cloudflareFetchOptions } from "../common/http.js";

/**
 * Allowed WakaTime API domains whitelist.
 * Only these domains are permitted to prevent SSRF attacks.
 */
const ALLOWED_WAKATIME_DOMAINS = new Set(["wakatime.com", "api.wakatime.com"]);

/**
 * Validates that the provided domain is in the allowed whitelist.
 * Uses URL parsing to extract only the hostname, preventing SSRF attacks
 * by stripping protocol, port, path, and other components.
 *
 * @param {string} domain The domain to validate.
 * @returns {boolean} True if domain is allowed, false otherwise.
 */
const isValidWakatimeDomain = (domain: string) => {
  if (!domain) {
    return true; // Default to wakatime.com if not provided
  }

  // Parse as a URL and extract hostname to prevent SSRF
  let hostname: string;
  try {
    // Remove any existing protocol and ensure we have one for parsing
    const domainWithoutProtocol = domain.replace(/^(https?:\/\/)/i, "");
    // Use URL constructor to parse and extract only the hostname
    const urlObj = new URL(`https://${domainWithoutProtocol}`);
    hostname = urlObj.hostname.toLowerCase();
  } catch {
    // Invalid URL format - reject
    return false;
  }

  // Check against whitelist using only the extracted hostname
  return ALLOWED_WAKATIME_DOMAINS.has(hostname);
};

/**
 * WakaTime data fetcher.
 *
 * @param {{username: string, api_domain: string }} props Fetcher props.
 * @returns {Promise<import("./types").WakaTimeData>} WakaTime data response.
 */
const fetchWakatimeStats = async ({
  username,
  api_domain,
}: {
  username: string;
  api_domain?: string;
}) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  // Validate api_domain against whitelist to prevent SSRF
  if (api_domain && !isValidWakatimeDomain(api_domain)) {
    throw new CustomError(
      "Invalid API domain. Only whitelisted WakaTime domains are allowed.",
      "WAKATIME_ERROR",
    );
  }

  // Extract and sanitize hostname using URL parsing
  // After validation, select domain from whitelist to prevent SSRF
  // This ensures CodeQL recognizes that domain is not user-controlled
  let domain = "wakatime.com"; // Default safe domain
  if (api_domain) {
    try {
      // Remove any existing protocol and ensure we have one for parsing
      const domainWithoutProtocol = api_domain.replace(/^(https?:\/\/)/i, "");
      // Use URL constructor to extract only the hostname (validated by isValidWakatimeDomain)
      const urlObj = new URL(`https://${domainWithoutProtocol}`);
      const extractedHostname = urlObj.hostname.toLowerCase();

      const ALLOWED_DOMAINS: Record<string, string> = {
        "wakatime.com": "wakatime.com",
        "api.wakatime.com": "api.wakatime.com",
      };
      domain = ALLOWED_DOMAINS[extractedHostname] ?? domain;
    } catch {
      // Should not happen if validation passed, but domain already set to safe default
    }
  }

  // URL-encode username to prevent path injection
  const encodedUsername = encodeURIComponent(username);

  // Construct URL using only whitelisted domain constants
  // Domain is guaranteed to be from ALLOWED_WAKATIME_DOMAINS, preventing SSRF
  const apiUrl = `https://${domain}/api/v1/users/${encodedUsername}/stats?is_including_today=true`;

  try {
    const { data } = await axios.get<{ data: WakaTimeData }>(apiUrl, {
      fetchOptions: cloudflareFetchOptions,
    });

    return data.data;
  } catch (err) {
    if (err.response?.status < 200 || err.response?.status > 299) {
      throw new CustomError(
        `Could not resolve to a User with the login of '${username}'`,
        "WAKATIME_USER_NOT_FOUND",
      );
    }
    throw err;
  }
};

export { fetchWakatimeStats };
export default fetchWakatimeStats;
