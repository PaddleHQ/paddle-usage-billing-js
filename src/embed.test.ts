import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEmbedUrl, decodePayload, encodePayload, hostReferrer, isEmbedView, resolveBaseUrl } from "./embed.ts";

describe("encodePayload and decodePayload", () => {
  it("round-trip the token and referrer", () => {
    const payload = { customerAuthToken: "pca_xyz", referrer: "https://merchant.example" };
    expect(decodePayload(`#${encodePayload(payload)}`)).toEqual(payload);
  });

  it("handle characters outside Latin-1", () => {
    const payload = { customerAuthToken: "pca_€£漢字", referrer: "https://merchant.example" };
    expect(decodePayload(encodePayload(payload))).toEqual(payload);
  });

  it.each([
    ["an empty hash", ""],
    ["something that isn't base64", "#not base64!"],
    ["base64 that isn't JSON", `#${btoa("hello")}`],
    ["JSON without a customer auth token", `#${btoa(JSON.stringify({ referrer: "https://merchant.example" }))}`],
    ["an empty customer auth token", `#${btoa(JSON.stringify({ customerAuthToken: "" }))}`],
  ])("return null for %s", (_, hash) => {
    expect(decodePayload(hash)).toBeNull();
  });

  it("drop fields of the wrong type, and views and modes the embed doesn't have", () => {
    const hash = btoa(JSON.stringify({ customerAuthToken: "pca_xyz", referrer: false, view: "settings", mode: "popup" }));
    expect(decodePayload(hash)).toEqual({ customerAuthToken: "pca_xyz" });
  });
});

describe("resolveBaseUrl", () => {
  it("defaults to production", () => {
    expect(resolveBaseUrl({})).toBe("https://retain-widgets.paddle.com");
  });

  it("picks the environment's host", () => {
    expect(resolveBaseUrl({ environment: "sandbox" })).toBe("https://sandbox-retain-widgets.paddle.com");
  });

  it("prefers _baseUrl", () => {
    expect(resolveBaseUrl({ environment: "sandbox", _baseUrl: "/" })).toBe("/");
  });
});

describe("buildEmbedUrl", () => {
  const payload = {
    customerAuthToken: "pca_xyz",
    referrer: "https://merchant.example",
    view: "top-up" as const,
    mode: "dialog" as const,
  };

  it("puts everything in the hash, with no query string", () => {
    const url = buildEmbedUrl("https://embed.example", "billing", payload);
    expect(url.origin).toBe("https://embed.example");
    expect(url.pathname).toBe("/embed/billing");
    expect(url.search).toBe("");
    expect(decodePayload(url.hash)).toEqual(payload);
  });

  it("resolves a relative base URL against the host page", () => {
    const url = buildEmbedUrl("/", "invoices", { ...payload, mode: "inline" });
    expect(url.href.split("#")[0]).toBe("https://merchant.example/embed/invoices");
  });

  it("falls back to the current page without a referrer", () => {
    const url = buildEmbedUrl("/", "invoices", { customerAuthToken: "pca_xyz" });
    expect(url.origin).toBe(window.location.origin);
  });
});

describe("hostReferrer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is the page's origin", () => {
    expect(hostReferrer()).toBe(window.location.origin);
  });

  it("is left out for an opaque origin, such as a sandboxed or file: page", () => {
    vi.stubGlobal("location", { origin: "null", href: "about:srcdoc" });
    expect(hostReferrer()).toBeUndefined();
  });
});

describe("isEmbedView", () => {
  it("knows the embed's views", () => {
    expect(isEmbedView("top-up")).toBe(true);
    expect(isEmbedView("settings")).toBe(false);
  });
});
