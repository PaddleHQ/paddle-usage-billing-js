import type { Wallet } from "./types.ts";

export interface PaddleUBBClientOptions {
  /**
   * Your backend route for the signed-in customer's balances. It answers a GET with `{ data: Wallet }`,
   * or an error as `{ error: { code, detail } }`. Defaults to `/api/paddle-ubb/wallet`.
   * @see https://github.com/PaddleHQ/paddle-usage-billing-js#your-wallet-route
   */
  walletEndpoint?: string;
  headers?: HeadersInit;
  /** Defaults to `same-origin`. Use `include` if your wallet route is on another origin. */
  credentials?: RequestCredentials;
  fetch?: typeof fetch;
}

/** Browser-side client. It only calls your backend, never Paddle directly. */
export interface PaddleUBBClient {
  getWallet(options?: { signal?: AbortSignal }): Promise<Wallet>;
}

/** Thrown for an error status or a response that isn't `{ data: ... }`. Network errors and aborts are not wrapped. */
export class PaddleUBBError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "PaddleUBBError";
  }
}

export function createPaddleUBBClient({
  walletEndpoint = "/api/paddle-ubb/wallet",
  headers,
  credentials = "same-origin",
  fetch: fetchImpl,
}: PaddleUBBClientOptions = {}): PaddleUBBClient {
  async function request<T>(endpoint: string, signal?: AbortSignal): Promise<T> {
    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has("accept")) requestHeaders.set("accept", "application/json");

    const res = await (fetchImpl ?? fetch)(endpoint, { headers: requestHeaders, credentials, signal });
    // Only a parse failure is caught: an abort or dropped connection while reading must propagate.
    const json = parseJson(await res.text());
    if (!res.ok) {
      throw new PaddleUBBError(json?.error?.detail ?? `Request failed (${res.status})`, res.status, json?.error?.code);
    }
    if (json === null || typeof json !== "object" || json.data == null) {
      throw new PaddleUBBError(`Invalid response from ${endpoint}: expected { data }`, res.status);
    }
    return json.data as T;
  }

  return {
    getWallet: ({ signal } = {}) => request<Wallet>(walletEndpoint, signal),
  };
}

function parseJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
