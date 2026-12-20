// @ts-check
import type { Context } from "hono";
import type { HttpRequest, MockResponse } from "./http-types.js";
/**
 * Adapter utilities to convert Express-style handlers to Hono handlers.
 */

import { encodeHTML } from "./html.js";

const DEFAULT_SVG_CONTENT_TYPE = "image/svg+xml; charset=utf-8";

/**
 * Resolves the response Content-Type for adapter responses.
 *
 * @param {Record<string, string>} headers Express-style response headers.
 * @param {unknown} body Response body.
 * @returns {string} Content-Type header value.
 */
const resolveResponseContentType = (
  headers: Record<string, string | number | string[] | undefined>,
  body: unknown,
) => {
  const explicitType =
    headers["Content-Type"] ||
    headers["content-type"] ||
    headers["CONTENT-TYPE"];

  if (explicitType) {
    return String(explicitType);
  }

  if (typeof body === "object" && body !== null) {
    return "application/json";
  }

  return DEFAULT_SVG_CONTENT_TYPE;
};

/**
 * Serializes a response body for the adapter Response object.
 *
 * @param {unknown} body Response body.
 * @returns {string} Serialized body.
 */
const serializeResponseBody = (body: unknown) => {
  if (typeof body === "string") {
    return body;
  }

  if (body === null || body === undefined) {
    return "";
  }

  if (typeof body === "object") {
    return JSON.stringify(body);
  }

  if (
    typeof body === "number" ||
    typeof body === "boolean" ||
    typeof body === "bigint"
  ) {
    return `${body}`;
  }

  if (typeof body === "symbol" || typeof body === "function") {
    return body.toString();
  }

  return "";
};

const headersToResponse = (
  headers: Record<string, string | number | string[] | undefined>,
  body: unknown,
  statusCode: number,
) => {
  const contentType = resolveResponseContentType(headers, body);
  const responseHeaders = new Headers();
  responseHeaders.set("Content-Type", contentType);

  const cacheControl = headers["Cache-Control"] || headers["cache-control"];
  if (cacheControl) {
    responseHeaders.set("Cache-Control", String(cacheControl));
  } else if (contentType === DEFAULT_SVG_CONTENT_TYPE) {
    responseHeaders.set("Cache-Control", "public, max-age=3600");
  }

  for (const [name, value] of Object.entries(headers)) {
    const lowerName = name.toLowerCase();
    if (lowerName !== "content-type" && lowerName !== "cache-control") {
      responseHeaders.set(name, String(value));
    }
  }

  return new Response(serializeResponseBody(body), {
    status: statusCode,
    headers: responseHeaders,
  });
};

export const svgErrorResponse = (
  message: unknown,
  status = 500,
  label = "Error",
) => {
  const safeMessage = encodeHTML(String(message || "Unknown error"));
  return new Response(
    `<svg width="400" height="100" xmlns="http://www.w3.org/2000/svg"><text x="20" y="50" font-family="Arial" font-size="16" fill="red">${label}: ${safeMessage}</text></svg>`,
    { status, headers: { "Content-Type": DEFAULT_SVG_CONTENT_TYPE } },
  );
};

/**
 * Creates a mock Express response object that works with Hono context.
 *
 * @returns {any} Mock Express response object
 */
export function createMockResponse(): MockResponse {
  const headers: Record<string, string | number | string[] | undefined> = {};
  let responseSent = false;
  let responseBody: unknown = null;
  let statusCode = 200;

  return {
    set statusCode(value: number) {
      statusCode = value;
    },
    get statusCode() {
      return statusCode;
    },
    setHeader: (name: string, value: string | number | string[]) => {
      headers[name] = value;
    },
    send: (body: unknown) => {
      responseSent = true;
      responseBody = body;
      return headersToResponse(headers, body, statusCode);
    },
    _wasSent: () => responseSent,
    _getBody: () => responseBody,
    _getHeaders: () => headers,
    _getStatusCode: () => statusCode,
  };
}

/**
 * Creates a mock Express request object from Hono context.
 *
 * @param {import('hono').Context} c Hono context
 * @returns {any} Mock Express request object
 */
export function createMockRequest(c: Context): HttpRequest {
  return {
    query: c.req.query(),
  };
}

/**
 * Builds a fallback Response when the adapter cannot reconstruct one.
 *
 * @param {any} res Mock Express response.
 * @returns {Response} Hono-compatible response.
 */
const buildFallbackResponse = (res: MockResponse) => {
  const body = res._getBody();
  if (body !== null) {
    return headersToResponse(res._getHeaders(), body, res._getStatusCode());
  }

  return svgErrorResponse("No response generated");
};

/**
 * Adapts an Express-style handler to work with Hono.
 *
 * @param {Function} expressHandler Express handler function (req, res) => {}
 * @returns {Function} Hono handler function
 */
export function adaptExpressHandler(
  expressHandler: (req: HttpRequest, res: MockResponse) => unknown,
) {
  return async (c: Context) => {
    const req = createMockRequest(c);
    const res = createMockResponse();

    try {
      const result = await expressHandler(req, res);

      if (res._wasSent()) {
        if (result instanceof Response) {
          return result;
        }

        return buildFallbackResponse(res);
      }

      if (result !== undefined) {
        if (result instanceof Response) {
          return result;
        }
        return result as Response; // Hono passes non-Response handler results through unchanged
      }

      return buildFallbackResponse(res);
    } catch (error) {
      console.error("Adapter error:", error);
      console.error("Error stack:", error.stack);
      console.error("Request URL:", c.req.url);
      console.error("Request query:", c.req.query());

      return svgErrorResponse(error.message || "Unknown error");
    }
  };
}
