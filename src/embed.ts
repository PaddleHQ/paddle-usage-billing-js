// Contract between the host page (PaddleUBBProvider) and the embeddable service.

export type EmbedPage = "billing" | "invoices";

export const EMBED_PATHS: Record<EmbedPage, string> = {
  billing: "/embed/billing",
  invoices: "/embed/invoices",
};

export const EMBED_BILLING_PATH = EMBED_PATHS.billing;

export type EmbedView = "billing" | "top-up" | "change-plan" | "payment-method";

export const EMBED_VIEWS: readonly EmbedView[] = ["billing", "top-up", "change-plan", "payment-method"];

/** `dialog`: the embed shows its own close button. `inline`: it sits in the page and doesn't. */
export type EmbedMode = "dialog" | "inline";

export type Environment = "production" | "sandbox" | "staging" | "development";

// The Retain widgets hosts, where Paddle's embeds are served.
const ENVIRONMENT_URLS: Record<Environment, string> = {
  production: "https://retain-widgets.paddle.com",
  sandbox: "https://sandbox-retain-widgets.paddle.com",
  staging: "https://staging-retain-widgets.paddle.dev",
  development: "https://development-retain-widgets.paddle.dev",
};

export interface EmbedLocation {
  /** Defaults to `production`. */
  environment?: Environment;
  /** Overrides the embed's host, such as `/` when this app serves it. For local development. */
  _baseUrl?: string;
}

export function resolveBaseUrl({ environment, _baseUrl }: EmbedLocation): string {
  return _baseUrl || ENVIRONMENT_URLS[environment ?? "production"];
}

/**
 * What the embed needs to call Paddle's gateway on the customer's behalf: a short-lived customer
 * auth token from your server. It identifies both you and the customer, so no client token is needed.
 */
export interface EmbedAuth {
  customerAuthToken: string;
}

/** Everything the embed is told, in the URL hash. */
export interface EmbedPayload extends EmbedAuth {
  /** The host page's origin, set by `mountEmbed`. The embed posts its messages only to this origin. */
  referrer?: string;
  /** Which screen of the page to open. */
  view?: EmbedView;
  mode?: EmbedMode;
}

/** Base64 JSON for the URL hash. The hash is never sent to the embed's server or written to its logs. */
export function encodePayload(payload: EmbedPayload): string {
  // Through UTF-8 first, since btoa only takes Latin-1.
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

/** Reads the payload from a URL hash such as `location.hash`; null if it's missing, malformed or has no token. */
export function decodePayload(hash: string): EmbedPayload | null {
  try {
    const payload: unknown = JSON.parse(decodeURIComponent(escape(atob(hash.replace(/^#/, "")))));
    if (!payload || typeof payload !== "object") return null;
    const { customerAuthToken, referrer, view, mode } = payload as Record<string, unknown>;
    if (typeof customerAuthToken !== "string" || !customerAuthToken) return null;
    return {
      customerAuthToken,
      referrer: typeof referrer === "string" ? referrer : undefined,
      view: isEmbedView(view) ? view : undefined,
      mode: mode === "dialog" || mode === "inline" ? mode : undefined,
    };
  } catch {
    return null;
  }
}

export function isEmbedView(value: unknown): value is EmbedView {
  return typeof value === "string" && (EMBED_VIEWS as readonly string[]).includes(value);
}

/**
 * `baseUrl` may be absolute or relative to the host page (e.g. "/" when the embed is served by
 * the same app). Everything the embed needs goes in the hash payload, as in @paddle/retain-widgets.
 */
export function buildEmbedUrl(baseUrl: string, page: EmbedPage, payload: EmbedPayload): URL {
  const url = new URL(EMBED_PATHS[page], new URL(baseUrl, payload.referrer ?? globalThis.location?.href));
  url.hash = encodePayload(payload);
  return url;
}

/** The host page's origin for the payload, or undefined for an opaque origin (a sandboxed or file: page). */
export function hostReferrer(): string | undefined {
  const origin = globalThis.location?.origin;
  return origin && origin !== "null" ? origin : undefined;
}
