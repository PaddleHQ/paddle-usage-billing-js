import type { Wallet } from "./types.ts";

export interface PaddleUBBClientOptions {
  /**
   * Your backend route for the signed-in customer's balances. It answers a GET with `{ data: Wallet }`,
   * or an error as `{ error: { code, detail } }`. Defaults to `/api/paddle-ubb/wallet`.
   * @see https://github.com/PaddleHQ-Playground/paddle-usage-billing-js#your-wallet-route
   */
  walletEndpoint?: string;
  headers?: HeadersInit;
  fetch?: typeof fetch;
}

/** Browser-side client. It only calls your backend, never Paddle directly. */
export interface PaddleUBBClient {
  getWallet(options?: { signal?: AbortSignal }): Promise<Wallet>;
}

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
  fetch: fetchImpl,
}: PaddleUBBClientOptions = {}): PaddleUBBClient {
  async function request<T>(endpoint: string, signal?: AbortSignal): Promise<T> {
    const res = await (fetchImpl ?? fetch)(endpoint, {
      headers: { Accept: "application/json", ...Object.fromEntries(new Headers(headers)) },
      credentials: "same-origin",
      signal,
    });
    const json = await res.json().catch(() => undefined);
    if (!res.ok) {
      throw new PaddleUBBError(json?.error?.detail ?? `Request failed (${res.status})`, res.status, json?.error?.code);
    }
    return json.data as T;
  }

  return {
    getWallet: ({ signal } = {}) => request<Wallet>(walletEndpoint, signal),
  };
}
