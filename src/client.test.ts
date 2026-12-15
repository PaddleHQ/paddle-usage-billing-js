import { describe, expect, it, vi } from "vitest";
import { createPaddleUBBClient, PaddleUBBError } from "./client.ts";

function stubFetch(body: string, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(body, { status }));
}

describe("createPaddleUBBClient", () => {
  it("returns the wallet from { data }", async () => {
    const fetch = stubFetch(JSON.stringify({ data: { customerId: "ctm_1", balances: [], fetchedAt: "" } }));
    const wallet = await createPaddleUBBClient({ fetch }).getWallet();
    expect(wallet.customerId).toBe("ctm_1");
    expect(fetch).toHaveBeenCalledWith("/api/paddle-ubb/wallet", expect.objectContaining({ credentials: "same-origin" }));
  });

  it("throws the server's error code and detail", async () => {
    const fetch = stubFetch(JSON.stringify({ error: { code: "not_signed_in", detail: "Sign in first" } }), 401);
    await expect(createPaddleUBBClient({ fetch }).getWallet()).rejects.toMatchObject({
      name: "PaddleUBBError",
      message: "Sign in first",
      status: 401,
      code: "not_signed_in",
    });
  });

  it("falls back to the status when the error body isn't JSON", async () => {
    const fetch = stubFetch("Bad gateway", 502);
    await expect(createPaddleUBBClient({ fetch }).getWallet()).rejects.toMatchObject({ message: "Request failed (502)" });
  });

  it.each([
    ["not JSON", "<html>Log in</html>"],
    ["missing data", "{}"],
    ["null", "null"],
  ])("throws a PaddleUBBError for a successful response that is %s", async (_, body) => {
    await expect(createPaddleUBBClient({ fetch: stubFetch(body) }).getWallet()).rejects.toBeInstanceOf(PaddleUBBError);
  });

  it("rethrows an abort or dropped connection while reading the body, unwrapped", async () => {
    const abort = new DOMException("The operation was aborted.", "AbortError");
    const body = new ReadableStream({ start: (controller) => controller.error(abort) });
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(body, { status: 200 }));
    await expect(createPaddleUBBClient({ fetch }).getWallet()).rejects.toBe(abort);
  });

  it("asks for JSON unless the caller sets Accept", async () => {
    const fetch = stubFetch(JSON.stringify({ data: {} }));
    await createPaddleUBBClient({ fetch, headers: { "X-Custom": "1" } }).getWallet();
    await createPaddleUBBClient({ fetch, headers: { Accept: "application/vnd.x+json" } }).getWallet();
    const accept = fetch.mock.calls.map(([, init]) => new Headers(init?.headers).get("accept"));
    expect(accept).toEqual(["application/json", "application/vnd.x+json"]);
    expect(new Headers(fetch.mock.calls[0][1]?.headers).get("x-custom")).toBe("1");
  });

  it("passes credentials and the abort signal through", async () => {
    const fetch = stubFetch(JSON.stringify({ data: {} }));
    const signal = new AbortController().signal;
    await createPaddleUBBClient({ fetch, credentials: "include", walletEndpoint: "/w" }).getWallet({ signal });
    expect(fetch).toHaveBeenCalledWith("/w", expect.objectContaining({ credentials: "include", signal }));
  });
});
