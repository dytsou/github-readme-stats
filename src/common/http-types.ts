/**
 * Minimal Express-style response surface used by the card handlers and the
 * Workers adapter. Only the members this project calls are declared.
 */
export interface HttpResponse {
  setHeader(name: string, value: string | number | readonly string[]): unknown;
  set?(name: string, value: string): unknown;
  send(body?: unknown): unknown;
  statusCode?: number;
  headersSent?: boolean;
}

/**
 * Minimal Express-style request surface. `query` holds the parsed URL params.
 */
export interface HttpRequest {
  query: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | undefined>;
  params?: Record<string, string | undefined>;
}

/**
 * The mock response built by the Workers adapter. It implements only the
 * members the Express-style handlers call, plus accessors the adapter reads
 * back after the handler finishes.
 */
export interface MockResponse {
  statusCode: number;
  setHeader(name: string, value: string | number | readonly string[]): void;
  send(body?: unknown): Response;
  _wasSent(): boolean;
  _getBody(): unknown;
  _getHeaders(): Record<string, string | number | string[] | undefined>;
  _getStatusCode(): number;
}

/** Response headers as the adapter and GitHub responses carry them. */
export type ResponseHeaders = Record<
  string,
  string | number | string[] | undefined
>;
