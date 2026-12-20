// Test double for the global fetch, mirroring the axios-mock-adapter API the
// suites use. GitHub calls go through @octokit/request, which is fetch-based,
// so axios-mock-adapter cannot intercept them.

const NO_BODY_STATUSES = new Set([204, 205, 304]);

/**
 * Decode percent-encoding so `author:foo` matches `author%3Afoo`.
 *
 * @param {string} url URL to normalize.
 * @returns {string} Decoded URL.
 */
const normalizeUrl = (url) => {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
};

const serializeBody = (data: unknown): string =>
  typeof data === "string" ? data : JSON.stringify(data);

/**
 * @param {number} status HTTP status.
 * @param {unknown} data Response body.
 * @param {Record<string, string>} [headers] Extra response headers.
 * @returns {Response} Fetch response.
 */
const toResponse = (
  status: number,
  data: unknown,
  headers: Record<string, string> = {},
) => {
  const isBodyless = NO_BODY_STATUSES.has(status) || data === undefined;
  const body = isBodyless ? null : serializeBody(data);
  const contentType =
    typeof data === "string" ? "text/plain" : "application/json";
  return new Response(body, {
    status,
    headers: { "content-type": contentType, ...headers },
  });
};

const emptyHistory = () => ({
  get: [],
  post: [],
  put: [],
  patch: [],
  delete: [],
});

/**
 * Create a fetch mock with an axios-mock-adapter-like API and install it as
 * `globalThis.fetch`.
 *
 * @returns {any} Mock with onGet/onPost/reply/replyOnce/networkError/history.
 */
const createFetchMock = () => {
  /** @type {Array<{method: string, url: string, once: boolean, responder: any}>} */
  let handlers = [];
  let history = emptyHistory();
  const originalFetch = globalThis.fetch;

  /** @type {any} */
  const mock: Record<string, any> = {};

  /**
   * @param {string} method HTTP method (lowercase).
   * @param {string} url Exact URL to match.
   * @returns {any} Chainable step; every method returns the mock.
   */
  const on = (method, url) => {
    const normalized = normalizeUrl(url);

    /**
     * @param {any} responder Function, or a [status, data, headers] tuple.
     * @param {boolean} once Whether the handler is consumed after one call.
     * @returns {any} The mock, for chaining.
     */
    const add = (responder, once) => {
      if (!once) {
        // Persistent handlers replace earlier ones for the same route.
        handlers = handlers.filter(
          (h) => h.once || h.method !== method || h.url !== normalized,
        );
      }
      handlers.push({ method, url: normalized, once, responder });
      return mock;
    };

    /**
     * @param {any} status Status code, or a responder function.
     * @param {unknown} [data] Response body.
     * @param {Record<string, string>} [headers] Response headers.
     * @returns {any} Responder function or tuple.
     */
    const tuple = (status, data, headers) =>
      typeof status === "function" ? status : [status, data, headers];

    return {
      reply: (status, data, headers) =>
        add(tuple(status, data, headers), false),
      replyOnce: (status, data, headers) =>
        add(tuple(status, data, headers), true),
      networkError: () => add({ networkError: true }, false),
      networkErrorOnce: () => add({ networkError: true }, true),
    };
  };

  /** @type {typeof globalThis.fetch} */
  const fetchStub = async (input: any, init: any = {}) => {
    const url =
      typeof input === "string" || input instanceof URL
        ? String(input)
        : input.url;
    const method = (init.method || "GET").toLowerCase();
    const config = {
      url,
      method,
      data: init.body,
      headers: init.headers ?? {},
      fetchOptions: { cache: init.cache },
    };
    history[method] ??= [];
    history[method].push(config);

    const handler = handlers.find(
      (h) => h.method === method && h.url === normalizeUrl(url),
    );
    if (!handler) {
      return toResponse(404, { message: "Not Found" });
    }
    if (handler.once) {
      handlers = handlers.filter((h) => h !== handler);
    }

    const { responder } = handler;
    if (responder?.networkError) {
      throw new TypeError("fetch failed");
    }
    const [status, data, headers] =
      typeof responder === "function" ? await responder(config) : responder;
    return toResponse(status, data, headers);
  };

  globalThis.fetch = fetchStub;

  Object.defineProperty(mock, "history", {
    get: () => history,
    enumerable: true,
  });
  Object.assign(mock, {
    onGet: (/** @type {string} */ url) => on("get", url),
    onPost: (/** @type {string} */ url) => on("post", url),
    onPut: (/** @type {string} */ url) => on("put", url),
    onDelete: (/** @type {string} */ url) => on("delete", url),
    reset() {
      handlers = [];
      history = emptyHistory();
    },
    resetHandlers() {
      handlers = [];
    },
    resetHistory() {
      history = emptyHistory();
    },
    restore() {
      globalThis.fetch = originalFetch;
    },
  });
  return mock;
};

export { createFetchMock };
